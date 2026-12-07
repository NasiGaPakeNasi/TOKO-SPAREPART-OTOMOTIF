const express = require('express');
const cors = require('cors');
const { getDB } = require('./db');

const app = express();
app.use(cors()); // Biar frontend port 3000 boleh ngambil data dari backend port 5000
app.use(express.json());

// Ambil data dari database cabang yang dipilih di UI
app.get('/api/data/:cabang', async (req, res) => {
  try {
    const db = getDB(req.params.cabang);
    const barang = await db.collection('barang').find().toArray();
    const stok = await db.collection('stok_barang').find().toArray();
    const permintaan = await db.collection('permintaan_barang').find().toArray();
    const pengiriman = await db.collection('pengiriman_barang').find().toArray();

    res.json({ barang, stok, permintaan, pengiriman });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(5000, () => console.log('Backend jalan di http://localhost:5000'));