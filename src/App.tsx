const express = require('express');
const cors = require('cors');
const { connections, getDB } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// Mapping kode cabang antara format MongoDB dan format UI React
const TO_UI_BRANCH = {
  BEKASI_PUSAT: 'BKS-01',
  SURABAYA: 'SBY-02',
  BANDUNG: 'BDG-03',
  SEMARANG: 'SMG-04',
  JAKARTA: 'JKT-05',
  MALANG: 'MLG-06',
};

const TO_DB_BRANCH = Object.fromEntries(
  Object.entries(TO_UI_BRANCH).map(([k, v]) => [v, k])
);

// 1. ENDPOINT SYNC: Ambil stok, permintaan, & pengiriman dari semua node aktif
app.get('/api/sync', async (req, res) => {
  try {
    const entries = Object.entries(connections);
    const allStock = [];
    const reqMap = new Map();
    const shpMap = new Map();

    await Promise.allSettled(
      entries.map(async ([dbBranchCode, db]) => {
        // Ambil stok lokal masing-masing laptop
        const stokDocs = await db.collection('stok_barang').find().toArray();
        stokDocs.forEach((s) => {
          allStock.push({
            branchCode: TO_UI_BRANCH[s.kode_cabang] || TO_UI_BRANCH[dbBranchCode],
            partCode: s.kode_part,
            stokFisik: s.stok_fisik ?? 0,
            stokDipesan: s.stok_dipesan ?? 0,
            stokMinimum: s.stok_minimum ?? 5,
            rakLocation: s.lokasi_rak || '-',
            updatedAt: 'Tersinkron',
          });
        });

        // Ambil permintaan_barang (deduplikasi pakai no_permintaan karena tereplikasi)
        const reqDocs = await db.collection('permintaan_barang').find().toArray();
        reqDocs.forEach((r) => {
          if (!reqMap.has(r.no_permintaan)) {
            const statusMap = {
              menunggu: 'Menunggu Persetujuan',
              dikirim: 'Disetujui & Dikirim',
              selesai: 'Disetujui & Dikirim',
            };
            reqMap.set(r.no_permintaan, {
              id: r.no_permintaan,
              requesterBranch: TO_UI_BRANCH[r.cabang_peminta] || r.cabang_peminta,
              providerBranch: TO_UI_BRANCH[r.cabang_penyedia] || r.cabang_penyedia,
              dateLabel: new Date(r.tanggal_permintaan).toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              }),
              priority: r.prioritas === 'tinggi' ? 'Tinggi' : 'Normal',
              status: statusMap[r.status_permintaan] || 'Menunggu Persetujuan',
              items: (r.detail_barang || []).map((d) => ({
                partCode: d.kode_part,
                partName: d.nama_barang,
                unit: d.satuan,
                requestedQty: d.jumlah_diminta,
                approvedQty: d.jumlah_disetujui ?? d.jumlah_diminta,
              })),
            });
          }
        });

        // Ambil pengiriman_barang (deduplikasi pakai no_pengiriman)
        const shpDocs = await db.collection('pengiriman_barang').find().toArray();
        shpDocs.forEach((p) => {
          if (!shpMap.has(p.no_pengiriman)) {
            const statusMap = {
              dikirim: 'Dalam Perjalanan',
              tiba: 'Tiba di Tujuan',
              diterima: 'Selesai QC',
            };
            shpMap.set(p.no_pengiriman, {
              id: p.no_pengiriman,
              requestId: p.no_permintaan,
              originBranch: TO_UI_BRANCH[p.cabang_asal] || p.cabang_asal,
              destinationBranch: TO_UI_BRANCH[p.cabang_tujuan] || p.cabang_tujuan,
              courier: p.nama_ekspedisi,
              trackingNumber: p.nomor_resi,
              dispatchedBy: p.dikirim_oleh,
              dispatchedDate: new Date(p.tanggal_pengiriman).toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              }),
              status: statusMap[p.status_pengiriman] || 'Dalam Perjalanan',
              items: (p.detail_barang || []).map((d) => ({
                partCode: d.kode_part,
                partName: d.nama_barang || d.kode_part,
                unit: d.satuan,
                qty: d.jumlah_dikirim,
              })),
            });
          }
        });
      })
    );

    res.json({
      stock: allStock,
      requests: Array.from(reqMap.values()),
      shipments: Array.from(shpMap.values()),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. BUAT PERMINTAAN BARU: Tulis ke server peminta & replikasi ke server penyedia
app.post('/api/requests', async (req, res) => {
  try {
    const { id, requesterBranch, providerBranch, priority, items } = req.body;
    const dbPeminta = TO_DB_BRANCH[requesterBranch];
    const dbPenyedia = TO_DB_BRANCH[providerBranch];

    const doc = {
      no_permintaan: id,
      cabang_peminta: dbPeminta,
      cabang_penyedia: dbPenyedia,
      tanggal_permintaan: new Date(),
      detail_barang: items.map((i) => ({
        kode_part: i.partCode,
        nama_barang: i.partName,
        jumlah_diminta: i.requestedQty,
        satuan: i.unit,
        jumlah_disetujui: i.approvedQty,
      })),
      total_jenis_barang: items.length,
      total_unit: items.reduce((sum, i) => sum + i.requestedQty, 0),
      prioritas: priority.toLowerCase(),
      status_permintaan: 'menunggu',
      source_server: `SERVER_${dbPeminta.replace('_PUSAT', '')}`,
      is_replica: false,
      last_synced_at: new Date(),
    };

    // Simpan asli di laptop peminta
    await getDB(dbPeminta).collection('permintaan_barang').insertOne({ ...doc });
    // Replikasi ke laptop penyedia (jika sedang online)
    if (connections[dbPenyedia]) {
      await getDB(dbPenyedia)
        .collection('permintaan_barang')
        .insertOne({ ...doc, is_replica: true });
    }

    res.status(201).json({ message: 'Permintaan tersimpan & tereplikasi' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. APPROVE & KIRIM BARANG: Kunci stok_dipesan di penyedia + buat dokumen pengiriman
app.post('/api/dispatch', async (req, res) => {
  try {
    const { requestId, shipment } = req.body;
    const dbAsal = TO_DB_BRANCH[shipment.originBranch];
    const dbTujuan = TO_DB_BRANCH[shipment.destinationBranch];

    // Kunci stok_dipesan di laptop penyedia
    for (const item of shipment.items) {
      await getDB(dbAsal).collection('stok_barang').updateOne(
        { kode_cabang: dbAsal, kode_part: item.partCode },
        { $inc: { stok_dipesan: item.qty }, $set: { updated_at: new Date() } }
      );
    }

    // Update status permintaan di kedua server
    for (const code of [dbAsal, dbTujuan]) {
      if (connections[code]) {
        await getDB(code)
          .collection('permintaan_barang')
          .updateOne({ no_permintaan: requestId }, { $set: { status_permintaan: 'dikirim' } });
      }
    }

    // Simpan pengiriman_barang ke asal & replika ke tujuan
    const shpDoc = {
      no_pengiriman: shipment.id,
      no_permintaan: requestId,
      cabang_asal: dbAsal,
      cabang_tujuan: dbTujuan,
      tanggal_pengiriman: new Date(),
      detail_barang: shipment.items.map((i) => ({
        kode_part: i.partCode,
        nama_barang: i.partName,
        jumlah_dikirim: i.qty,
        satuan: i.unit,
      })),
      nama_ekspedisi: shipment.courier,
      nomor_resi: shipment.trackingNumber,
      status_pengiriman: 'dikirim',
      dikirim_oleh: shipment.dispatchedBy,
      source_server: `SERVER_${dbAsal.replace('_PUSAT', '')}`,
      is_replica: false,
      last_synced_at: new Date(),
    };

    await getDB(dbAsal).collection('pengiriman_barang').insertOne({ ...shpDoc });
    if (connections[dbTujuan]) {
      await getDB(dbTujuan)
        .collection('pengiriman_barang')
        .insertOne({ ...shpDoc, is_replica: true });
    }

    res.json({ message: 'Pengiriman diproses di database node' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. KONFIRMASI QC: Lepas stok_dipesan & kurangi stok asal, tambah stok tujuan
app.post('/api/qc', async (req, res) => {
  try {
    const { shipment, receivedQtys } = req.body;
    const dbAsal = TO_DB_BRANCH[shipment.originBranch];
    const dbTujuan = TO_DB_BRANCH[shipment.destinationBranch];

    for (const item of shipment.items) {
      const receivedGood = receivedQtys[item.partCode] ?? item.qty;

      // Potong stok fisik & lepas kunci stok_dipesan di asal
      if (connections[dbAsal]) {
        await getDB(dbAsal).collection('stok_barang').updateOne(
          { kode_cabang: dbAsal, kode_part: item.partCode },
          {
            $inc: { stok_fisik: -item.qty, stok_dipesan: -item.qty },
            $set: { updated_at: new Date() },
          }
        );
      }

      // Tambah stok fisik di tujuan
      if (connections[dbTujuan]) {
        await getDB(dbTujuan).collection('stok_barang').updateOne(
          { kode_cabang: dbTujuan, kode_part: item.partCode },
          {
            $inc: { stok_fisik: receivedGood },
            $set: { updated_at: new Date() },
          }
        );
      }
    }

    // Tandai pengiriman diterima di kedua node
    for (const code of [dbAsal, dbTujuan]) {
      if (connections[code]) {
        await getDB(code).collection('pengiriman_barang').updateOne(
          { no_pengiriman: shipment.id },
          { $set: { status_pengiriman: 'diterima', tanggal_diterima: new Date() } }
        );
      }
    }

    res.json({ message: 'QC selesai & stok antar node diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. KASIR PENJUALAN LOKAL: Simpan ke collection unik cabang & potong stok cabang itu saja
app.post('/api/sales', async (req, res) => {
  try {
    const { invoice } = req.body;
    const dbCabang = TO_DB_BRANCH[invoice.branchCode];
    const db = getDB(dbCabang);

    // Simpan ke collection lokal cabang (tidak direplikasi ke cabang lain)
    await db.collection('transaksi_keluar').insertOne({
      no_invoice: invoice.id,
      kode_cabang: dbCabang,
      nama_pelanggan: invoice.customerName,
      metode_bayar: invoice.paymentMethod,
      total_bayar: invoice.totalAmount,
      detail_barang: invoice.items,
      tanggal_transaksi: new Date(),
    });

    // Potong stok lokal cabang
    for (const item of invoice.items) {
      await db.collection('stok_barang').updateOne(
        { kode_cabang: dbCabang, kode_part: item.partCode },
        { $inc: { stok_fisik: -item.qty }, $set: { updated_at: new Date() } }
      );
    }

    res.status(201).json({ message: 'Penjualan lokal tersimpan' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(5000, () => console.log('Backend terdistribusi jalan di http://localhost:5000'));