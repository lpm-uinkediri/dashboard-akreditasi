# Panduan Pemasangan — Sistem Informasi Akreditasi LPM

Aplikasi terdiri dari dua bagian:

| Bagian | Lokasi | Isi |
|---|---|---|
| Tampilan (frontend + PWA) | Repo GitHub ini → GitHub Pages | `index.html`, `assets/`, `icons/`, `manifest.webmanifest`, `sw.js` |
| Backend (API data) | Google Apps Script milik **lpm@uinkediri.ac.id** | `gas/Code.gs`, `gas/appsscript.json` |

Data tetap disimpan di Google Spreadsheet dengan nama sheet dan kolom yang sama seperti sebelumnya, ditambah satu sheet baru `Mitra_Banner`.

Semua langkah di bawah dikerjakan saat **login sebagai lpm@uinkediri.ac.id**.

---

## 1. Buat OAuth Client ID (untuk tombol "Masuk dengan Google")

1. Buka <https://console.cloud.google.com/>, lalu buat proyek baru, misalnya `Akreditasi LPM`.
2. Buka **APIs & Services → OAuth consent screen**:
   - User type: **Internal** (hanya akun @uinkediri.ac.id).
   - Nama aplikasi: `Sistem Informasi Akreditasi LPM`. Isi email dukungan, lalu simpan.
3. Buka **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized JavaScript origins**: `https://lpm-uinkediri.github.io`
     (tambahkan juga `http://localhost:8000` jika ingin uji coba di komputer sendiri).
   - Redirect URI tidak perlu diisi.
4. Salin **Client ID** (berakhiran `.apps.googleusercontent.com`).

> Jika akun LPM tidak diizinkan membuat proyek Google Cloud (kebijakan kampus), minta bantuan admin Google Workspace/TIK untuk membuatkan Client ID dengan origin di atas.

## 2. Pasang backend Apps Script

> Versi rinci langkah 2–3, termasuk cara memperbarui kode dan mengatasi masalah, ada di [`gas/PANDUAN-GAS.md`](gas/PANDUAN-GAS.md).

1. Buka <https://script.google.com/> → **New project**, beri nama `Backend Akreditasi LPM`.
2. Hapus isi `Code.gs`, lalu tempel seluruh isi `gas/Code.gs` dari repo ini.
3. Buka **Project Settings** → centang **Show "appsscript.json" manifest file in editor**. Kembali ke Editor dan ganti isi `appsscript.json` dengan isi `gas/appsscript.json`.
4. Di bagian atas `Code.gs`, isi `CONFIG.OAUTH_CLIENT_ID` dengan Client ID dari langkah 1. Simpan.
5. Pilih fungsi **`setupAplikasi`**, lalu klik **Run** dan setujui izin yang diminta. Fungsi ini:
   - membuat folder **Aplikasi Akreditasi LPM** di Drive (berisi subfolder `Banner Mitra` dan `Dokumen Akreditasi`);
   - membuat spreadsheet baru dan **menyalin semua sheet dan data** dari spreadsheet lama (spreadsheet lama tidak diubah);
   - mengganti fungsi `DAPATKAN_KOLOM_TERBARU` dan `AMBIL_LINK` (penyebab error *Invalid argument: range*) dengan formula bawaan Sheets;
   - mengubah tanggal yang masih berupa teks menjadi tanggal sungguhan;
   - membuat sheet `Mitra_Banner` berisi 10 logo mitra yang lama.

   Tautan folder dan spreadsheet baru tercetak di **Execution log**.
6. (Opsional) Jalankan **`cekKonfigurasi`** untuk melihat jumlah baris tiap sheet.

## 3. Deploy sebagai Web App

1. **Deploy → New deployment → Select type: Web app**.
   - Execute as: **Me (lpm@uinkediri.ac.id)**
   - Who has access: **Anyone**
2. Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).

> Jika pilihan **Anyone** tidak tersedia, domain kampus membatasinya. Minta admin Workspace mengizinkan akses publik Apps Script. Tanpa itu, pengunjung yang tidak login akun kampus tidak bisa melihat dashboard.

## 4. Hubungkan tampilan di GitHub

1. Edit `assets/js/config.js`:
   ```js
   API_URL: 'https://script.google.com/macros/s/XXXX/exec',
   GOOGLE_CLIENT_ID: 'XXXX.apps.googleusercontent.com',
   ```
2. Commit dan push ke branch `main`.
3. Di repo GitHub, buka **Settings → Pages**: Source **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. Buka <https://lpm-uinkediri.github.io/dashboard-akreditasi/>.

## 5. Uji coba

- Dashboard, Akreditasi PT, Detail Prodi, dan Instrumen tampil untuk semua pengunjung.
- Klik **Masuk Admin** di sidebar, lalu masuk dengan akun Google lpm@uinkediri.ac.id. Password diketik di halaman Google. Akun lain akan ditolak.
- Setelah masuk, tombol **Tambah / Edit / Hapus** dan menu **Banner Mitra** muncul.
- Di Chrome/Edge, tombol **Instal Aplikasi** muncul di sidebar. Di iPhone: Safari → Bagikan → *Tambah ke Layar Utama*.

---

## Mengisi data langsung di spreadsheet

Spreadsheet baru tetap boleh diisi manual. Perubahan langsung terlihat di aplikasi.

- **List_Prodi** kolom `SK Terbaru`, `Predikat`, `Tanggal Berlaku`, `Tanggal Berakhir` terisi **otomatis** dari `List_Akreditasi`. Jangan diketik manual; Sheets akan menampilkan peringatan. Jika formulanya terhapus, jalankan `perbaikiFormulaProdi` dari editor Apps Script.
- Nilai kolom **`Nama PT/Program Studi`** di `List_Akreditasi` harus **sama persis** dengan kolom `Code` di `List_Prodi`.
- **Fakultas** sebuah prodi diambil dari kolom `Fakultas` di `List_Akreditasi`. Untuk prodi yang belum terakreditasi, cukup buat satu baris berisi kode prodi dan fakultasnya saja (aplikasi melakukannya otomatis saat menambah prodi).
- Isi tanggal sebagai tanggal sungguhan (mis. `08/05/2025` atau `8 Mei 2025`), bukan teks bebas.
- **Mitra_Banner**: `Aktif` = `Ya`/`Tidak`, `Urutan` = angka. Jika gambar tidak diunggah lewat aplikasi, isi kolom `URL Gambar` dengan tautan gambar publik.
- Jika aplikasi menolak menyimpan dengan pesan *"Data ini baru saja diubah di tempat lain"*, artinya baris itu diedit di spreadsheet setelah halaman dibuka. Muat ulang halaman, lalu ulangi.

## Memperbarui aplikasi di kemudian hari

- **Backend**: ubah kode → **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. URL `/exec` tidak berubah.
- **Tampilan**: push ke GitHub. Jika mengubah file CSS/JS, naikkan `VERSION` di `sw.js` (mis. `akreditasi-v1.0.1`) agar aplikasi yang sudah terinstal ikut diperbarui.

## Spreadsheet lama

Spreadsheet lama tidak lagi dipakai aplikasi. Email error *Invalid argument: range* berasal dari fungsi kustom di skrip spreadsheet lama. Untuk menghentikannya, hapus fungsi `DAPATKAN_KOLOM_TERBARU` dan `AMBIL_LINK` dari skrip lama setelah migrasi selesai (atau arsipkan spreadsheet lama).
