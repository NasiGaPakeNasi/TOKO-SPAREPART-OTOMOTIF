const mongoose = require('mongoose');

// Koneksi ke masing-masing MongoDB via IP Tailscale
const connections = {
  BEKASI_PUSAT: mongoose.createConnection('mongodb://100.121.248.106:27017/BEKASI'),
  SEMARANG: mongoose.createConnection('mongodb://100.125.226.52:27017/SEMARANG'),
  // Buka komentar di bawah ini kalau IP Tailscale 4 temanmu udah siap:
  // JAKARTA: mongoose.createConnection('mongodb://100.x.x.x:27017/JAKARTA'),
  // BANDUNG: mongoose.createConnection('mongodb://100.x.x.x:27017/BANDUNG'),
  // SURABAYA: mongoose.createConnection('mongodb://100.x.x.x:27017/SURABAYA'),
  // MALANG: mongoose.createConnection('mongodb://100.x.x.x:27017/MALANG'),
};

// Fungsi helper biar backend gampang milih database sesuai cabang yang dipilih di UI
function getDB(kodeCabang) {
  const db = connections[kodeCabang];
  if (!db) throw new Error(`Koneksi cabang ${kodeCabang} belum diatur`);
  return db;
}

module.exports = { connections, getDB };