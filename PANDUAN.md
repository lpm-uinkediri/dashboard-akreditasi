# Panduan Pemasangan — Sistem Informasi Akreditasi LPM

Aplikasi terdiri dari dua bagian:

| Bagian | Lokasi | Isi |
|---|---|---|
| Tampilan (frontend + PWA) | Repo GitHub ini → GitHub Pages | `index.html`, `assets/`, `icons/`, `manifest.webmanifest`, `sw.js` |
| Backend (API data + login) | Google Apps Script milik **lpm@uinkediri.ac.id** | `gas/Code.gs`, `gas/appsscript.json` |

Data tetap disimpan di Google Spreadsheet dengan nama sheet dan kolom yang sama seperti sebelumnya, ditambah satu sheet baru `Mitra_Banner`.

Login admin memakai login bawaan Apps Script, sehingga **tidak memerlukan Google Cloud Console**.

---

## 1. Pasang backend Apps Script

Ikuti [`gas/PANDUAN-GAS.md`](gas/PANDUAN-GAS.md) bagian 2–6. Ringkasnya:

1. Login sebagai lpm@uinkediri.ac.id, buat proyek baru di <https://script.google.com/>, lalu tempel `gas/Code.gs` dan `gas/appsscript.json`.
2. Jalankan fungsi **`setupAplikasi`** satu kali. Fungsi ini menyalin semua data ke spreadsheet baru di folder aplikasi Drive (`CONFIG.APP_FOLDER_ID`); spreadsheet lama tidak diubah.
3. Buat **dua deployment** Web App:
   - **DATA**: Execute as *Me*, Who has access *Anyone*;
   - **LOGIN**: Execute as *User accessing the web app*, Who has access *Anyone within UIN Syekh Wasil Kediri*.

## 2. Hubungkan tampilan di GitHub

1. Edit `assets/js/config.js`:
   ```js
   API_URL:   '<URL /exec deployment DATA>',
   LOGIN_URL: '<URL /exec deployment LOGIN>',
   ```
2. Commit dan push ke branch `main`.
3. Di repo GitHub, buka **Settings → Pages**: Source **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. Buka <https://lpm-uinkediri.github.io/dashboard-akreditasi/>.

## 3. Uji coba

- Dashboard, Akreditasi PT, Detail Prodi, dan Instrumen tampil untuk semua pengunjung.
- Klik **Masuk Admin** → **Masuk dengan Akun Google LPM**. Halaman Google/Apps Script terbuka; setelah tampil "Berhasil masuk", klik **Lanjutkan ke aplikasi**. Akun selain admin akan ditolak.
- Setelah masuk, tombol **Tambah / Edit / Hapus**, menu **Banner Mitra**, dan tombol **Buka Spreadsheet** (di sidebar) muncul. Tombol ini membuka spreadsheet data untuk diisi/diubah langsung; perubahannya tampil di aplikasi dalam ±1 menit. Sesi berlaku 8 jam atau sampai tab ditutup.
- Jika browser login dengan beberapa akun Google kampus, gunakan jendela **Samaran/Incognito** atau profil browser terpisah khusus akun LPM.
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

- **Backend**: lihat [`gas/PANDUAN-GAS.md`](gas/PANDUAN-GAS.md) bagian 7 (perbarui **kedua** deployment ke *New version*; URL tidak berubah).
- **Tampilan**: push ke GitHub. Jika mengubah file CSS/JS, naikkan `VERSION` di `sw.js` (mis. `akreditasi-v1.1.1`) agar aplikasi yang sudah terinstal ikut diperbarui.

## Spreadsheet lama

Spreadsheet lama tidak lagi dipakai aplikasi. Email error *Invalid argument: range* berasal dari fungsi kustom di skrip spreadsheet lama. Untuk menghentikannya, hapus fungsi `DAPATKAN_KOLOM_TERBARU` dan `AMBIL_LINK` dari skrip lama **setelah** `setupAplikasi` selesai (atau arsipkan spreadsheet lama).
