# Panduan Pemasangan — Sistem Informasi Akreditasi LPM

Aplikasi terdiri dari dua bagian:

| Bagian | Lokasi | Isi |
|---|---|---|
| Tampilan (frontend + PWA) | Repo GitHub ini → GitHub Pages | `index.html`, `assets/`, `icons/`, `manifest.webmanifest`, `sw.js` |
| Backend (API data) | Google Apps Script milik **lpm@uinkediri.ac.id** | `gas/Code.gs`, `gas/appsscript.json` |

Data tetap disimpan di Google Spreadsheet dengan nama sheet dan kolom yang sama seperti sebelumnya, ditambah sheet baru `Mitra_Banner` dan `Akun` (tersembunyi).

Login admin memakai **username & password** yang disimpan di sheet `Akun` (tersembunyi) pada spreadsheet.

---

## 1. Pasang backend Apps Script

Ikuti [`gas/PANDUAN-GAS.md`](gas/PANDUAN-GAS.md) bagian 2–6. Ringkasnya:

1. Login sebagai lpm@uinkediri.ac.id, buat proyek baru di <https://script.google.com/>, lalu tempel `gas/Code.gs` dan `gas/appsscript.json`.
2. Jalankan fungsi **`setupAplikasi`** satu kali. Fungsi ini menyalin semua data ke spreadsheet baru di folder aplikasi Drive (`CONFIG.APP_FOLDER_ID`); spreadsheet lama tidak diubah.
   Execution log juga menampilkan **username `lpm` dan password admin pertama**; catat password itu.
3. Buat **satu deployment** Web App: Execute as *Me*, Who has access *Anyone*.

> Sudah memasang versi login Google sebelumnya? Ikuti [`gas/PANDUAN-GAS.md` bagian 0](gas/PANDUAN-GAS.md#0-peralihan-dari-login-google-ke-username--password).

## 2. Hubungkan tampilan di GitHub

1. Edit `assets/js/config.js` → isi `API_URL` dengan URL `/exec` deployment.
2. Commit dan push ke branch `main`.
3. Di repo GitHub, buka **Settings → Pages**: Source **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. Buka <https://lpm-uinkediri.github.io/dashboard-akreditasi/>.

## 3. Uji coba

- Dashboard, Akreditasi PT, Detail Prodi, dan Instrumen tampil untuk semua pengunjung.
- Klik **Masuk Admin**, isi username & password. Setelah 5 kali salah, username dikunci 15 menit.
- Setelah masuk, tombol **Tambah / Edit / Hapus**, menu **Banner Mitra**, menu **Akun Admin**, dan tombol **Buka Spreadsheet** (di sidebar) muncul. Sesi berlaku 8 jam atau sampai tab ditutup.
- Di menu **Akun Admin**, segera ganti password awal, dan tambahkan akun untuk staf lain bila perlu.
- **Password disimpan tanpa hash** di sheet `Akun`: batasi akses ke spreadsheet dan gunakan password khusus aplikasi ini (jangan sama dengan password Gmail/SIAKAD).
- Di Chrome/Edge, tombol **Instal Aplikasi** muncul di sidebar. Di iPhone: Safari → Bagikan → *Tambah ke Layar Utama*.

---

## Mengisi data langsung di spreadsheet

Spreadsheet baru tetap boleh diisi manual. Perubahan langsung terlihat di aplikasi.

- **List_Prodi** kolom `SK Terbaru`, `Predikat`, `Tanggal Berlaku`, `Tanggal Berakhir` diisi **otomatis oleh skrip** dari `List_Akreditasi` setiap ada perubahan. Jangan diketik manual; Sheets akan menampilkan peringatan. Jika isinya terlihat salah, jalankan `perbaikiFormulaProdi` dari editor Apps Script.
- Nilai kolom **`Nama PT/Program Studi`** di `List_Akreditasi` harus **sama persis** dengan kolom `Code` di `List_Prodi`.
- **Fakultas** sebuah prodi diambil dari kolom `Fakultas` di `List_Akreditasi`. Untuk prodi yang belum terakreditasi, cukup buat satu baris berisi kode prodi dan fakultasnya saja (aplikasi melakukannya otomatis saat menambah prodi).
- Isi tanggal sebagai tanggal sungguhan (mis. `08/05/2025` atau `8 Mei 2025`), bukan teks bebas.
- **Mitra_Banner**: `Aktif` = `Ya`/`Tidak`, `Urutan` = angka. Jika gambar tidak diunggah lewat aplikasi, isi kolom `URL Gambar` dengan tautan gambar publik.
- Jika aplikasi menolak menyimpan dengan pesan *"Data ini baru saja diubah di tempat lain"*, artinya baris itu diedit di spreadsheet setelah halaman dibuka. Muat ulang halaman, lalu ulangi.

## Memperbarui aplikasi di kemudian hari

- **Backend**: lihat [`gas/PANDUAN-GAS.md`](gas/PANDUAN-GAS.md) bagian 7 (perbarui deployment ke *New version*; URL tidak berubah).
- **Tampilan**: push ke GitHub. Jika mengubah file CSS/JS, naikkan `VERSION` di `sw.js` (mis. `akreditasi-v1.1.1`) agar aplikasi yang sudah terinstal ikut diperbarui.

## Spreadsheet lama

Spreadsheet lama tidak lagi dipakai aplikasi. Email error *Invalid argument: range* berasal dari fungsi kustom di skrip spreadsheet lama. Untuk menghentikannya, hapus fungsi `DAPATKAN_KOLOM_TERBARU` dan `AMBIL_LINK` dari skrip lama **setelah** `setupAplikasi` selesai (atau arsipkan spreadsheet lama).
