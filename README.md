# Sistem Manajemen & Distribusi Sparepart Otomotif (Basis Data Terdistribusi)

Aplikasi manajemen inventori, permintaan stok, pengiriman antar-cabang, penerimaan Quality Control (QC), dan kasir penjualan lokal untuk jaringan toko sparepart otomotif. Sistem ini mengimplementasikan arsitektur **Basis Data Terdistribusi** menggunakan **MongoDB** yang terhubung antar-laptop melalui jaringan virtual **Tailscale**.

---

## Arsitektur & Topologi Node

Sistem terdiri dari **6 node cabang** (1 Pusat dan 5 Cabang) yang masing-masing menjalankan instance MongoDB lokal dan dihubungkan melalui satu REST API Backend (Express.js) ke antarmuka React.

| Kode UI | Kode DB | Nama Cabang | Peran | Nama Database | IP Tailscale |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `BKS-01` | `BEKASI_PUSAT` | Pusat Bekasi | Pusat (Master) | `BEKASI` | `100.121.248.106` |
| `SMG-04` | `SEMARANG` | Toko Semarang | Cabang | `SEMARANG` | `100.125.226.52` |
| `JKT-05` | `JAKARTA` | Toko Jakarta | Cabang | `JAKARTA` | `100.109.223.50` |
| `MLG-06` | `MALANG` | Toko Malang | Cabang | `MALANG` | `100.97.163.17` |
| `BDG-03` | `BANDUNG` | Toko Bandung | Cabang | `BANDUNG` | *Menunggu aktif* |
| `SBY-02` | `SURABAYA` | Toko Surabaya | Cabang | `SURABAYA` | *Menunggu aktif* |

### Struktur Koleksi Database
* **5 Koleksi Inti (Tersebar & Tereplikasi Antar-Node):**
  * `barang` — Katalog master suku cadang (`SP001` – `SP008`).
  * `cabang` — Daftar identitas dan metadata seluruh node cabang.
  * `stok_barang` — Fragmentasi horizontal data stok fisik, `stok_dipesan`, dan batas minimum per cabang.
  * `permintaan_barang` — Dokumen pengajuan restock antar-cabang (ditulis di peminta dan direplikasi ke penyedia).
  * `pengiriman_barang` — Dokumen ekspedisi dan pelacakan pengiriman antar-cabang.
* **Koleksi Lokal Cabang (Tidak Direplikasi):**
  * `transaksi_keluar` — Transaksi kasir penjualan langsung di masing-masing cabang.
  * `supplier`, `pembelian_barang`, `penerimaan_pembelian`, `event_sinkronisasi` — Operasional pengadaan dan log sinkronisasi node pusat.

---

## Prasyarat Setup Tiap Node (Anggota Kelompok)

Sebelum menjalankan aplikasi, setiap anggota kelompok wajib menyiapkan node lokalnya:
1. Nyalakan **Tailscale** dan pastikan status terhubung ke jaringan kelompok.
2. Jalankan layanan MongoDB lokal agar menerima koneksi dari jaringan Tailscale:
   ```bash
   mongod --bind_ip_all
