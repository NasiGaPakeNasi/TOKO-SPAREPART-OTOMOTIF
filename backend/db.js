const mongoose = require('mongoose');

const opts = { serverSelectionTimeoutMS: 3000 };

const connections = {
  BEKASI_PUSAT: mongoose.createConnection('mongodb://100.121.248.106:27017/BEKASI', opts),
  SEMARANG: mongoose.createConnection('mongodb://100.125.226.52:27017/SEMARANG', opts),
  JAKARTA: mongoose.createConnection('mongodb://100.109.223.50:27017/JAKARTA', opts),
  MALANG: mongoose.createConnection('mongodb://100.97.163.17:27017/MALANG', opts),
};

Object.entries(connections).forEach(([nama, conn]) => {
  conn.on('error', (err) => {
    console.log(`[OFFLINE] Node ${nama} belum terhubung: ${err.message}`);
  });
});

function getDB(kodeCabang) {
  const db = connections[kodeCabang];
  if (!db) throw new Error(`Koneksi cabang ${kodeCabang} belum aktif`);
  return db;
}

module.exports = { connections, getDB };