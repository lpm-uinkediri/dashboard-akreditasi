# Panduan Backend Google Apps Script (GAS)

Panduan ini khusus untuk bagian **backend** di folder `gas/`. Panduan menyeluruh (termasuk GitHub Pages) ada di [`../PANDUAN.md`](../PANDUAN.md).

Semua langkah dikerjakan saat **login sebagai lpm@uinkediri.ac.id**. Akun inilah yang akan menjadi pemilik skrip, spreadsheet baru, dan folder Drive aplikasi.

> **Tidak perlu Google Cloud Console.** Login admin memakai login bawaan Apps Script: akun Google yang sedang membuka halaman login dibaca langsung oleh skrip, jadi tidak perlu OAuth Client ID dan tidak terkena kewajiban 2-Step Verification di Google Cloud.

---

## Daftar isi

1. [Prasyarat](#1-prasyarat)
2. [Membuat proyek Apps Script](#2-membuat-proyek-apps-script)
3. [Mengisi konfigurasi](#3-mengisi-konfigurasi)
4. [Menjalankan setup & migrasi data](#4-menjalankan-setup--migrasi-data)
5. [Membuat dua deployment Web App](#5-membuat-dua-deployment-web-app)
6. [Menguji backend](#6-menguji-backend)
7. [Memperbarui kode](#7-memperbarui-kode)
8. [Fungsi yang bisa dijalankan dari editor](#8-fungsi-yang-bisa-dijalankan-dari-editor)
9. [Cara kerja login & keamanan](#9-cara-kerja-login--keamanan)
10. [Script Properties & trigger](#10-script-properties--trigger)
11. [Mengatasi masalah](#11-mengatasi-masalah)

---

## 1. Prasyarat

| Kebutuhan | Keterangan |
|---|---|
| Akses ke spreadsheet lama | Akun LPM minimal bisa **melihat** spreadsheet `Aplikasi Data Akreditasi UIN Syekh Wasil Kediri` (ID `16yVpxhZwvnLhJKGugKCcl1UQ1Mp5ONCYebJzDzNeMFw`). |
| Izin deploy domain | Apps Script boleh di-deploy dengan akses **Anyone** (untuk dashboard publik). Jika pilihan ini tidak muncul, minta admin Workspace/TIK. |

## 2. Membuat proyek Apps Script

Backend dibuat sebagai proyek **mandiri (standalone)**, tidak menempel di spreadsheet, agar tidak membawa fungsi kustom lama.

1. Buka <https://script.google.com/> lalu klik **New project**.
2. Klik judul `Untitled project`, ganti menjadi **Backend Akreditasi LPM**.
3. Buka **⚙️ Project Settings**:
   - centang **Show "appsscript.json" manifest file in editor**;
   - pastikan **Time zone** = `(GMT+07:00) Jakarta`.
4. Kembali ke **Editor** (ikon `< >`):
   - buka `appsscript.json`, hapus isinya, tempel isi [`appsscript.json`](appsscript.json);
   - buka `Code.gs`, hapus isinya, tempel seluruh isi [`Code.gs`](Code.gs).
5. Klik **💾 Save** (Ctrl+S).

## 3. Mengisi konfigurasi

Di bagian paling atas `Code.gs` ada objek `CONFIG`:

```js
const CONFIG = {
  ALLOWED_RETURN_URLS: ['https://lpm-uinkediri.github.io/dashboard-akreditasi/'],
  SESSION_HOURS: 8,
  ADMIN_EMAILS: ['lpm@uinkediri.ac.id'],
  APP_FOLDER_ID: '1MCE0Bs365woUxhzZ7A7MOOVIKdHPa-63',
  OLD_SPREADSHEET_ID: '16yVpxhZwvnLhJKGugKCcl1UQ1Mp5ONCYebJzDzNeMFw',
  ...
};
```

| Kunci | Fungsi |
|---|---|
| `ALLOWED_RETURN_URLS` | Alamat aplikasi di GitHub Pages. Token login **hanya** dikirim ke alamat yang diawali salah satu nilai ini. Ubah jika alamat GitHub Pages berbeda atau memakai domain sendiri. |
| `SESSION_HOURS` | Lama admin tetap masuk sebelum diminta login ulang. |
| `ADMIN_EMAILS` | Akun yang boleh mengubah data. Contoh menambah admin: `['lpm@uinkediri.ac.id', 'kepala.lpm@uinkediri.ac.id']`. |
| `APP_FOLDER_ID` | Folder aplikasi di Google Drive yang sudah ada. Spreadsheet baru dan subfolder dibuat di dalamnya. Akun LPM harus punya akses **Editor**. Kosongkan (`''`) jika ingin setup membuat folder baru. |
| `OLD_SPREADSHEET_ID` | Spreadsheet lama yang disalin saat setup. |

Simpan setelah mengubah.

## 4. Menjalankan setup & migrasi data

> Jalankan **satu kali saja**. Fungsi akan menolak berjalan lagi jika setup sudah pernah dilakukan.

1. Di toolbar editor, pilih fungsi **`setupAplikasi`** pada dropdown, lalu klik **▶ Run**.
2. Muncul jendela **Authorization required** → **Review permissions** → pilih akun LPM → **Allow**.
   Izin yang diminta:
   - *Spreadsheets*: membaca spreadsheet lama dan mengelola spreadsheet baru;
   - *Drive*: membuat folder, menyimpan dokumen & gambar banner;
   - *Script triggers*: memasang trigger pembersih cache;
   - *Email address*: membaca email akun yang login di deployment LOGIN.
3. Tunggu sampai **Execution log** menampilkan `SETUP SELESAI` beserta tautan folder dan spreadsheet baru (umumnya 1–3 menit).

Yang dikerjakan `setupAplikasi`:

| Langkah | Hasil |
|---|---|
| Menyiapkan folder | Memakai folder `APP_FOLDER_ID`, lalu membuat subfolder `Banner Mitra/` dan `Dokumen Akreditasi/` di dalamnya (jika belum ada) |
| Membuat spreadsheet baru | Di dalam folder aplikasi, locale Indonesia, zona waktu Jakarta |
| Menyalin semua sheet | `List_Prodi`, `List_Akreditasi`, `Informasi_PT`, `Akreditasi_PT`, `Instrumen_Lembaga`, `Laporan` (format & hyperlink ikut tersalin) |
| Memasang ulang formula | Formula antar-sheet yang rusak saat disalin dipasang kembali |
| Mengganti fungsi kustom | Hasil `AMBIL_LINK` dibekukan sebagai teks; kolom `SK Terbaru`, `Predikat`, `Tanggal Berlaku`, `Tanggal Berakhir` di `List_Prodi` diisi **oleh skrip** dari `List_Akreditasi` (tanpa formula) |
| Merapikan tanggal | Tanggal berupa teks (mis. `29 September 2026`) diubah menjadi tanggal sungguhan |
| Membuat `Mitra_Banner` | Berisi 10 logo mitra lama, disalin ke folder `Banner Mitra` |
| Menyimpan konfigurasi | ID spreadsheet, folder, dan kunci sesi login di **Script Properties** |
| Memasang trigger | Setiap spreadsheet diedit manual: kolom otomatis `List_Prodi` diperbarui dan cache dibersihkan |

4. Buka spreadsheet baru dan periksa sekilas: jumlah baris tiap sheet sama dengan spreadsheet lama, dan kolom H–K `List_Prodi` sudah terisi.

## 5. Membuat dua deployment Web App

Proyek yang **sama** di-deploy **dua kali** dengan pengaturan berbeda:

| | Deployment **DATA** | Deployment **LOGIN** |
|---|---|---|
| Kegunaan | Menyajikan data ke semua pengunjung & menerima perubahan dari admin | Membaca akun Google admin lalu menerbitkan token sesi |
| Description | `data` | `login` |
| Execute as | **Me (lpm@uinkediri.ac.id)** | **User accessing the web app** |
| Who has access | **Anyone** | **Anyone within UIN Syekh Wasil Kediri** |
| Diisi ke `config.js` | `API_URL` | `LOGIN_URL` |

Langkahnya (ulangi untuk masing-masing deployment):

1. Klik **Deploy → New deployment**.
2. Klik ⚙️ di samping *Select type* → pilih **Web app**.
3. Isi *Description*, *Execute as*, dan *Who has access* sesuai tabel.
4. Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).

Lalu isi `assets/js/config.js` di repo GitHub:

```js
API_URL:   'https://script.google.com/macros/s/<ID_DEPLOYMENT_DATA>/exec',
LOGIN_URL: 'https://script.google.com/a/macros/uinkediri.ac.id/s/<ID_DEPLOYMENT_LOGIN>/exec',
```

> Untuk `LOGIN_URL`, URL yang diberikan Apps Script biasanya sudah berbentuk `.../a/macros/uinkediri.ac.id/...`. Pertahankan bentuk itu, karena Google lalu otomatis memakai akun kampus.
>
> Gunakan URL **`/exec`**, bukan `/dev`.

## 6. Menguji backend

**Dari editor**: jalankan **`cekKonfigurasi`**. Log menampilkan daftar admin, alamat aplikasi yang diizinkan, tautan spreadsheet, dan jumlah baris tiap sheet.

**Deployment DATA**, buka di browser:

```
<API_URL>?action=ping   →  {"ok":true,"time":"..."}
<API_URL>?action=data   →  {"ok":true,"data":{"sheets":{...}}}
```

**Deployment LOGIN**, buka:

```
<LOGIN_URL>?action=login&return=https://lpm-uinkediri.github.io/dashboard-akreditasi/
```

Hasil yang benar: kartu **"Berhasil masuk — Masuk sebagai lpm@uinkediri.ac.id"** dengan tombol **Lanjutkan ke aplikasi**.

## 7. Memperbarui kode

Setiap kali `Code.gs` diubah (mis. menambah admin), **kedua** deployment perlu diperbarui:

1. Simpan perubahan.
2. **Deploy → Manage deployments**.
3. Pilih deployment `data` → ✏️ **Edit** → **Version: New version** → **Deploy**.
4. Ulangi untuk deployment `login`.

URL `/exec` **tidak berubah**, jadi `config.js` tidak perlu diubah. Jangan membuat *New deployment* baru, karena itu menghasilkan URL baru.

## 8. Fungsi yang bisa dijalankan dari editor

| Fungsi | Kapan dipakai |
|---|---|
| `setupAplikasi` | Sekali, saat pemasangan pertama |
| `cekKonfigurasi` | Memeriksa konfigurasi & isi data |
| `perbaikiFormulaProdi` | Mengisi ulang kolom H–K `List_Prodi` dari `List_Akreditasi` (mis. setelah memperbarui `Code.gs`, atau jika isinya terlihat salah) |
| `pasangUlangTrigger` | Memasang kembali trigger `onSheetChange_` jika hilang |
| `izinkanLogin` | Menyetujui izin membaca email akun admin (jika login gagal karena izin) |
| `cabutSemuaSesi` | Memaksa semua admin login ulang (mis. laptop admin hilang atau dipinjam) |

Fungsi berakhiran `_` (mis. `saveProdi_`) adalah fungsi internal dan tidak dijalankan langsung.

## 9. Cara kerja login & keamanan

1. Admin klik **Masuk Admin** → **Masuk dengan Akun Google LPM** di aplikasi.
2. Browser membuka deployment **LOGIN**. Jika belum masuk, Google menampilkan halaman login kampus seperti biasa; password diketik di halaman Google.
3. Skrip membaca email akun yang sedang membuka halaman (`Session.getActiveUser()`).
   - Jika termasuk `ADMIN_EMAILS`, skrip membuat **token sesi** bertanda tangan (HMAC-SHA256, berlaku `SESSION_HOURS` jam).
   - Jika bukan, muncul pesan "Bukan akun admin".
4. Tombol **Lanjutkan ke aplikasi** membawa admin kembali ke GitHub Pages dengan token di bagian `#login=...`. Aplikasi menyimpan token di *sessionStorage* (hilang saat tab ditutup) dan langsung menghapusnya dari alamat.
5. Setiap simpan/hapus mengirim token itu ke deployment **DATA**, yang memeriksa tanda tangan, masa berlaku, dan email.

Pengamanan yang berlaku:
- Token hanya dikirim ke alamat di `ALLOWED_RETURN_URLS`.
- Token tidak bisa dipalsukan tanpa kunci rahasia `SESSION_SECRET`, yang hanya ada di Script Properties.
- Pengunjung tanpa token hanya bisa membaca data.

## 10. Script Properties & trigger

Diisi otomatis oleh `setupAplikasi`. Lihat di **Project Settings → Script Properties**.

| Properti | Isi |
|---|---|
| `SPREADSHEET_ID` | ID spreadsheet baru |
| `APP_FOLDER_ID` | Folder aplikasi |
| `BANNER_FOLDER_ID` | Folder `Banner Mitra` |
| `DOC_FOLDER_ID` | Folder `Dokumen Akreditasi` |
| `SESSION_SECRET` | Kunci rahasia penanda tangan token login. **Jangan dibagikan.** Menghapusnya sama dengan `cabutSemuaSesi`. |

Trigger (lihat ikon ⏰ **Triggers**): dua trigger `onSheetChange_` (On edit & On change) pada spreadsheet baru. Fungsinya memperbarui kolom H–K `List_Prodi` dan membersihkan cache, agar edit manual langsung terlihat di spreadsheet dan aplikasi.

**Mengulang setup dari awal** (mis. saat uji coba): hapus properti `SPREADSHEET_ID`, `APP_FOLDER_ID`, `BANNER_FOLDER_ID`, `DOC_FOLDER_ID` dan trigger `onSheetChange_`, lalu jalankan `setupAplikasi` lagi. Folder dan spreadsheet hasil setup sebelumnya tidak dihapus otomatis; buang manual jika tidak dipakai.

## 11. Mengatasi masalah

| Gejala / pesan | Penyebab & solusi |
|---|---|
| `Setup sudah pernah dijalankan` | `SPREADSHEET_ID` sudah ada. Lihat bagian 10 jika memang ingin mengulang. |
| `Folder aplikasi (CONFIG.APP_FOLDER_ID) tidak bisa dibuka` | Akun LPM tidak punya akses Editor ke folder aplikasi, atau ID salah. |
| `You do not have permission to access the requested document` saat setup | Akun LPM tidak punya akses ke spreadsheet lama. Minta pemiliknya membagikan minimal sebagai *Viewer*. |
| `Aplikasi belum di-setup` di `?action=data` | `setupAplikasi` belum dijalankan, atau dijalankan di proyek lain. |
| Pengunjung diminta login Google saat membuka dashboard | Deployment **DATA** belum **Who has access: Anyone**. |
| Halaman login: **Bukan akun admin** padahal sudah login akun LPM | Browser login dengan beberapa akun kampus dan Google memakai akun lain. Gunakan jendela **Samaran/Incognito** atau profil browser terpisah yang hanya login lpm@uinkediri.ac.id. |
| Halaman login: **Akun tidak terbaca** | `LOGIN_URL` mengarah ke deployment DATA, atau deployment LOGIN tidak memakai **Execute as: User accessing the web app**. |
| Halaman login: **Alamat kembali tidak diizinkan** | Alamat aplikasi belum ada di `CONFIG.ALLOWED_RETURN_URLS`. Tambahkan, simpan, lalu deploy versi baru. |
| Halaman Google: *Sorry, unable to open the file at this time* | Gejala khas login beberapa akun Google sekaligus. Gunakan jendela Samaran/Incognito. |
| Login berhasil tetapi saat menyimpan muncul **Sesi login tidak valid** | Deployment DATA dan LOGIN berbeda versi kode, atau `SESSION_SECRET` baru dihapus. Perbarui kedua deployment ke versi terbaru (bagian 7), lalu login ulang. |
| `Data ini baru saja diubah di tempat lain` | Baris diedit di spreadsheet setelah halaman dibuka. Muat ulang halaman, lalu ulangi. |
| `Program studi "..." tidak ada di List_Prodi` | Kode prodi pada riwayat akreditasi tidak sama dengan kolom `Code` di `List_Prodi`. |
| Kolom H–K `List_Prodi` berisi `#ERROR!` atau semuanya `Tidak ditemukan` | Masih memakai `Code.gs` versi lama (berbasis formula). Tempel `Code.gs` terbaru, jalankan `perbaikiFormulaProdi`, lalu perbarui kedua deployment. |
| Satu prodi `Tidak ditemukan` | Belum ada baris di `List_Akreditasi` dengan kode yang **sama persis** (spasi/ejaan) dan `Tahun Berakhir` yang terbaca sebagai tanggal (mis. `08/05/2025` atau `8 Mei 2025`). |
| Kolom H–K tidak berubah setelah edit manual | Trigger `onSheetChange_` belum terpasang di spreadsheet. Periksa menu ⏰ **Triggers**; jika kosong, jalankan `pasangUlangTrigger`. |
| Gambar banner/dokumen tidak tampil untuk pengunjung | Kebijakan domain melarang berbagi *Anyone with the link*. Minta admin Workspace mengizinkan berbagi publik untuk folder aplikasi. |
| Masih menerima email error `Invalid argument: range` | Email itu berasal dari skrip **spreadsheet lama**. Setelah migrasi selesai, hapus fungsi `DAPATKAN_KOLOM_TERBARU` dan `AMBIL_LINK` dari skrip lama atau arsipkan spreadsheet lama. |
| Halaman login: *Izin yang ditentukan tidak cukup untuk memanggil Session.getActiveUser* | `appsscript.json` di proyek belum memuat izin `userinfo.email`. Tempel `appsscript.json` terbaru, lalu perbarui kedua deployment ke *New version*. |
| Halaman login: *Anda tidak memiliki izin untuk memanggil Session.getActiveUser* atau *Perlu persetujuan izin* | Izin email sudah tercantum tetapi belum **disetujui** akun Anda (di layar izin Google, setiap izin punya kotak centang). Jalankan `izinkanLogin` dari editor dan **centang semua izin**, atau klik tombol **Berikan izin** di halaman login. Lalu klik *Masuk Admin* lagi. |
| Perubahan kode tidak berpengaruh | Belum deploy **New version** pada kedua deployment (bagian 7). |

Log eksekusi lengkap bisa dilihat di menu **Executions** (ikon ☰ di kiri editor).
