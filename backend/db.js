const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');

const opts = { serverSelectionTimeoutMS: 3000 };

const rawUris = {
  BEKASI_PUSAT: process.env.URI_BEKASI,
  SEMARANG: process.env.URI_SEMARANG,
  JAKARTA: process.env.URI_JAKARTA,
  MALANG: process.env.URI_MALANG,
};

const connections = {};

Object.entries(rawUris).forEach(([nama, uri]) => {
  if (!uri) {
    console.log(`[SKIP] ${nama} belum diatur di file .env`);
    return;
  }
  const conn = mongoose.createConnection(uri, opts);
  conn.on('error', (err) => {
    console.log(`[OFFLINE] Node ${nama} belum terhubung: ${err.message}`);
  });
  connections[nama] = conn;
});

function getDB(kodeCabang) {
  const db = connections[kodeCabang];
  if (!db) throw new Error(`Koneksi cabang ${kodeCabang} belum aktif`);
  return db;
}

module.exports = { connections, getDB };