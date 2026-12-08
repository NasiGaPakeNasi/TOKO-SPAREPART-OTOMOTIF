const express = require('express');
const cors = require('cors');
const { connections, getDB } = require('./db');

const app = express();
app.use(
  cors({
    origin: '*',
    allowedHeaders: ['Content-Type', 'x-active-node'],
  })
);
app.use(express.json());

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

const MASTER_NODE = 'BKS-01';

function getActiveNode(req) {
  return String(req.headers['x-active-node'] || MASTER_NODE).toUpperCase();
}

app.get('/api/sync', async (req, res) => {
  try {
    const activeNode = getActiveNode(req);
    const isMaster = activeNode === MASTER_NODE;

    const entries = Object.entries(connections);
    const onlineNodes = new Set();
    const branchMap = new Map();
    const catalogMap = new Map();
    const allStock = [];
    const reqMap = new Map();
    const rawShipments = [];
    const allSales = [];

    await Promise.allSettled(
      entries.map(async ([dbBranchCode, db]) => {
        const stokDocs = await db.collection('stok_barang').find().toArray();
        onlineNodes.add(dbBranchCode);

        const nowLabel =
          new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          }) + ' WIB';

        stokDocs.forEach((s) => {
          allStock.push({
            branchCode: TO_UI_BRANCH[s.kode_cabang] || TO_UI_BRANCH[dbBranchCode],
            partCode: s.kode_part,
            stokFisik: s.stok_fisik ?? 0,
            stokDipesan: s.stok_dipesan ?? 0,
            minStock: s.stok_minimum ?? 5,
            updatedAt: nowLabel,
          });
        });

        const cabangDocs = await db.collection('cabang').find().toArray();
        cabangDocs.forEach((c) => {
          const uiCode = TO_UI_BRANCH[c.kode_cabang];
          if (uiCode && !branchMap.has(uiCode)) {
            branchMap.set(uiCode, {
              dbCode: c.kode_cabang,
              code: uiCode,
              name: c.nama_cabang,
              role: c.tipe_cabang === 'PUSAT' ? 'Pusat' : 'Cabang',
              city: c.kota,
              lastSync: nowLabel,
              status: 'Online',
            });
          }
        });

        const barangDocs = await db.collection('barang').find().toArray();
        barangDocs.forEach((b) => {
          if (!catalogMap.has(b.kode_part)) {
            catalogMap.set(b.kode_part, {
              code: b.kode_part,
              name: b.nama_barang,
              category: b.kategori || 'Umum',
              unit: b.satuan || 'Pcs',
              unitPrice: b.harga_jual ?? 0,
            });
          }
        });

        const reqDocs = await db.collection('permintaan_barang').find().toArray();
        reqDocs.forEach((r) => {
          if (!reqMap.has(r.no_permintaan)) {
            const statusMap = {
              menunggu: 'Menunggu Persetujuan',
              dikirim: 'Disetujui & Dikirim',
              selesai: 'Disetujui & Dikirim',
              ditolak: 'Ditolak',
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

        const shpDocs = await db.collection('pengiriman_barang').find().toArray();
        shpDocs.forEach((p) => rawShipments.push(p));

        const salesDocs = await db.collection('transaksi_keluar').find().toArray();
        salesDocs.forEach((t) => {
          allSales.push({
            id: t.no_invoice,
            branchCode: TO_UI_BRANCH[t.kode_cabang] || TO_UI_BRANCH[dbBranchCode],
            customerName: t.nama_pelanggan,
            paymentMethod: t.metode_bayar || 'Tunai',
            dateLabel: new Date(t.tanggal_transaksi).toLocaleDateString('id-ID', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            }),
            totalAmount: t.total_bayar ?? 0,
            items: t.detail_barang || [],
          });
        });
      })
    );

    const branches = Array.from(branchMap.values()).map(({ dbCode, ...rest }) => ({
      ...rest,
      status: onlineNodes.has(dbCode) ? 'Online' : 'Sinkronisasi',
    }));

    const shpMap = new Map();
    const statusShpMap = {
      dikirim: 'Dalam Perjalanan',
      tiba: 'Tiba di Tujuan',
      diterima: 'Selesai QC',
    };

    rawShipments.forEach((p) => {
      if (!shpMap.has(p.no_pengiriman)) {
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
          status: statusShpMap[p.status_pengiriman] || 'Dalam Perjalanan',
          items: (p.detail_barang || []).map((d) => ({
            partCode: d.kode_part,
            partName: catalogMap.get(d.kode_part)?.name || d.nama_barang || d.kode_part,
            unit: d.satuan,
            qty: d.jumlah_dikirim,
          })),
        });
      }
    });

    const allRequests = Array.from(reqMap.values());
    const allShipments = Array.from(shpMap.values());

    // ENFORCE READ POLICY: Master = Global Read, Slave = Local Read
    const visibleStock = isMaster
      ? allStock
      : allStock.filter((s) => s.branchCode === activeNode);

    const visibleSales = isMaster
      ? allSales
      : allSales.filter((t) => t.branchCode === activeNode);

    const visibleRequests = isMaster
      ? allRequests
      : allRequests.filter(
          (r) => r.requesterBranch === activeNode || r.providerBranch === activeNode
        );

    const visibleShipments = isMaster
      ? allShipments
      : allShipments.filter(
          (s) => s.originBranch === activeNode || s.destinationBranch === activeNode
        );

    res.json({
      policy: {
        activeNode,
        role: isMaster ? 'MASTER' : 'SLAVE',
        readScope: isMaster ? 'GLOBAL_READ' : 'LOCAL_READ',
        writeScope: 'LOCAL_WRITE',
      },
      branches,
      catalog: Array.from(catalogMap.values()),
      stock: visibleStock,
      requests: visibleRequests,
      shipments: visibleShipments,
      sales: visibleSales,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// WRITE POLICY 1: Hanya node peminta itu sendiri yang boleh mengajukan permintaan
app.post('/api/requests', async (req, res) => {
  try {
    const activeNode = getActiveNode(req);
    const { id, requesterBranch, providerBranch, priority, items } = req.body;

    if (activeNode !== requesterBranch) {
      return res.status(403).json({
        error: `Policy Ditolak: Node ${activeNode} tidak boleh mengajukan permintaan atas nama ${requesterBranch}.`,
      });
    }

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

    await getDB(dbPeminta).collection('permintaan_barang').insertOne({ ...doc });
    if (connections[dbPenyedia] && connections[dbPenyedia].readyState === 1) {
      await getDB(dbPenyedia)
        .collection('permintaan_barang')
        .insertOne({ ...doc, is_replica: true });
    }

    res.status(201).json({ message: 'Permintaan tersimpan & tereplikasi' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// WRITE POLICY 2: Hanya node penyedia yang boleh merevisi jumlah disetujui
app.patch('/api/requests/:id', async (req, res) => {
  try {
    const activeNode = getActiveNode(req);
    const { items } = req.body;

    for (const db of Object.values(connections)) {
      if (db.readyState !== 1) continue;
      const found = await db
        .collection('permintaan_barang')
        .findOne({ no_permintaan: req.params.id });
      if (found) {
        const providerUi = TO_UI_BRANCH[found.cabang_penyedia] || found.cabang_penyedia;
        if (activeNode !== providerUi) {
          return res.status(403).json({
            error: `Policy Ditolak: Hanya node penyedia (${providerUi}) yang berhak merevisi permintaan ini.`,
          });
        }
        break;
      }
    }

    const detailBaru = items.map((i) => ({
      kode_part: i.partCode,
      nama_barang: i.partName,
      jumlah_diminta: i.requestedQty,
      satuan: i.unit,
      jumlah_disetujui: i.approvedQty,
    }));

    await Promise.allSettled(
      Object.values(connections)
        .filter((db) => db.readyState === 1)
        .map((db) =>
          db.collection('permintaan_barang').updateOne(
            { no_permintaan: req.params.id },
            { $set: { detail_barang: detailBaru, last_synced_at: new Date() } }
          )
        )
    );
    res.json({ message: 'Revisi permintaan tersimpan' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// WRITE POLICY 3: Hanya node penyedia (originBranch) yang boleh menyetujui & mengunci stok_dipesan
app.post('/api/dispatch', async (req, res) => {
  try {
    const activeNode = getActiveNode(req);
    const { requestId, shipment } = req.body;

    if (activeNode !== shipment.originBranch) {
      return res.status(403).json({
        error: `Policy Ditolak: Node ${activeNode} tidak berhak menyetujui pengiriman dari gudang ${shipment.originBranch}.`,
      });
    }

    const dbAsal = TO_DB_BRANCH[shipment.originBranch];
    const dbTujuan = TO_DB_BRANCH[shipment.destinationBranch];

    for (const item of shipment.items) {
      await getDB(dbAsal).collection('stok_barang').updateOne(
        { kode_cabang: dbAsal, kode_part: item.partCode },
        { $inc: { stok_dipesan: item.qty }, $set: { updated_at: new Date() } }
      );
    }

    for (const code of [dbAsal, dbTujuan]) {
      if (connections[code] && connections[code].readyState === 1) {
        await getDB(code)
          .collection('permintaan_barang')
          .updateOne({ no_permintaan: requestId }, { $set: { status_permintaan: 'dikirim' } });
      }
    }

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
    if (connections[dbTujuan] && connections[dbTujuan].readyState === 1) {
      await getDB(dbTujuan)
        .collection('pengiriman_barang')
        .insertOne({ ...shpDoc, is_replica: true });
    }

    res.json({ message: 'Pengiriman diproses' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// WRITE POLICY 4: Hanya node tujuan pengiriman yang boleh menandai barang tiba
app.patch('/api/shipments/:id/arrive', async (req, res) => {
  try {
    const activeNode = getActiveNode(req);

    for (const db of Object.values(connections)) {
      if (db.readyState !== 1) continue;
      const found = await db
        .collection('pengiriman_barang')
        .findOne({ no_pengiriman: req.params.id });
      if (found) {
        const destUi = TO_UI_BRANCH[found.cabang_tujuan] || found.cabang_tujuan;
        if (activeNode !== destUi) {
          return res.status(403).json({
            error: `Policy Ditolak: Hanya node tujuan (${destUi}) yang berhak menandai pengiriman tiba.`,
          });
        }
        break;
      }
    }

    await Promise.allSettled(
      Object.values(connections)
        .filter((db) => db.readyState === 1)
        .map((db) =>
          db.collection('pengiriman_barang').updateOne(
            { no_pengiriman: req.params.id },
            { $set: { status_pengiriman: 'tiba', last_synced_at: new Date() } }
          )
        )
    );
    res.json({ message: 'Status tiba diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// WRITE POLICY 5: Hanya node tujuan pengiriman yang boleh menyelesaikan QC
app.post('/api/qc', async (req, res) => {
  try {
    const activeNode = getActiveNode(req);
    const { shipment, receivedQtys } = req.body;

    if (activeNode !== shipment.destinationBranch) {
      return res.status(403).json({
        error: `Policy Ditolak: Hanya node tujuan (${shipment.destinationBranch}) yang berhak menyelesaikan QC.`,
      });
    }

    const dbAsal = TO_DB_BRANCH[shipment.originBranch];
    const dbTujuan = TO_DB_BRANCH[shipment.destinationBranch];

    for (const item of shipment.items) {
      const receivedGood = receivedQtys[item.partCode] ?? item.qty;

      if (connections[dbAsal] && connections[dbAsal].readyState === 1) {
        await getDB(dbAsal).collection('stok_barang').updateOne(
          { kode_cabang: dbAsal, kode_part: item.partCode },
          {
            $inc: { stok_fisik: -item.qty, stok_dipesan: -item.qty },
            $set: { updated_at: new Date() },
          }
        );
      }

      if (connections[dbTujuan] && connections[dbTujuan].readyState === 1) {
        await getDB(dbTujuan).collection('stok_barang').updateOne(
          { kode_cabang: dbTujuan, kode_part: item.partCode },
          {
            $inc: { stok_fisik: receivedGood },
            $set: { updated_at: new Date() },
          }
        );
      }
    }

    for (const code of [dbAsal, dbTujuan]) {
      if (connections[code] && connections[code].readyState === 1) {
        await getDB(code).collection('pengiriman_barang').updateOne(
          { no_pengiriman: shipment.id },
          { $set: { status_pengiriman: 'diterima', tanggal_diterima: new Date() } }
        );
      }
    }

    res.json({ message: 'QC selesai & stok diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// WRITE POLICY 6: Hanya node itu sendiri yang boleh mencatat penjualan kasir lokal
app.post('/api/sales', async (req, res) => {
  try {
    const activeNode = getActiveNode(req);
    const { invoice } = req.body;

    if (activeNode !== invoice.branchCode) {
      return res.status(403).json({
        error: `Policy Ditolak: Node ${activeNode} hanya boleh mencatat transaksi kasir cabangnya sendiri.`,
      });
    }

    const dbCabang = TO_DB_BRANCH[invoice.branchCode];
    const db = getDB(dbCabang);

    await db.collection('transaksi_keluar').insertOne({
      no_invoice: invoice.id,
      kode_cabang: dbCabang,
      nama_pelanggan: invoice.customerName,
      metode_bayar: invoice.paymentMethod,
      total_bayar: invoice.totalAmount,
      detail_barang: invoice.items,
      tanggal_transaksi: new Date(),
    });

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