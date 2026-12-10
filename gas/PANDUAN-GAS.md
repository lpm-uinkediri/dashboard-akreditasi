# Panduan Backend Google Apps Script (GAS)

Panduan ini khusus untuk bagian **backend** di folder `gas/`. Panduan menyeluruh (termasuk GitHub Pages) ada di [`../PANDUAN.md`](../PANDUAN.md).

Semua langkah dikerjakan saat **login sebagai lpm@uinkediri.ac.id**. Akun inilah yang akan menjadi pemilik skrip, spreadsheet baru, dan folder Drive aplikasi.

---

## Daftar isi

1. [Prasyarat](#1-prasyarat)
2. [Membuat proyek Apps Script](#2-membuat-proyek-apps-script)
3. [Mengisi konfigurasi](#3-mengisi-konfigurasi)
4. [Menjalankan setup & migrasi data](#4-menjalankan-setup--migrasi-data)
5. [Deploy sebagai Web App](#5-deploy-sebagai-web-app)
6. [Menguji backend](#6-menguji-backend)
7. [Memperbarui kode](#7-memperbarui-kode)
8. [Fungsi yang bisa dijalankan dari editor](#8-fungsi-yang-bisa-dijalankan-dari-editor)
9. [Script Properties & trigger](#9-script-properties--trigger)
10. [Mengatasi masalah](#10-mengatasi-masalah)

---

## 1. Prasyarat

| Kebutuhan | Keterangan |
|---|---|
| Akses ke spreadsheet lama | Akun LPM minimal bisa **melihat** spreadsheet `Aplikasi Data Akreditasi UIN Syekh Wasil Kediri` (ID `16yVpxhZwvnLhJKGugKCcl1UQ1Mp5ONCYebJzDzNeMFw`). |
| OAuth Client ID | Dibuat di Google Cloud Console (lihat `PANDUAN.md` langkah 1). Bentuknya `xxxx.apps.googleusercontent.com`. |
| Izin domain | Apps Script boleh di-deploy dengan akses **Anyone**. Jika tidak, minta admin Workspace/TIK. |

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
  OAUTH_CLIENT_ID: 'GANTI_DENGAN_CLIENT_ID.apps.googleusercontent.com', // ← WAJIB diisi
  ADMIN_EMAILS: ['lpm@uinkediri.ac.id'],                                // akun yang boleh mengubah data
  OLD_SPREADSHEET_ID: '16yVpxhZwvnLhJKGugKCcl1UQ1Mp5ONCYebJzDzNeMFw',   // sumber data yang disalin
  APP_FOLDER_NAME: 'Aplikasi Akreditasi LPM',
  NEW_SPREADSHEET_NAME: 'Aplikasi Data Akreditasi UIN Syekh Wasil Kediri',
  BANNER_FOLDER_NAME: 'Banner Mitra',
  DOC_FOLDER_NAME: 'Dokumen Akreditasi',
  MAX_UPLOAD_MB: 10,
  CACHE_SECONDS: 21600
};
```

- **`OAUTH_CLIENT_ID`** harus sama persis dengan `GOOGLE_CLIENT_ID` di `assets/js/config.js`.
- **`ADMIN_EMAILS`**: untuk menambah admin lain, tambahkan email di array ini, mis. `['lpm@uinkediri.ac.id', 'kepala.lpm@uinkediri.ac.id']`, lalu deploy versi baru (langkah 7).

Simpan setelah mengubah.

## 4. Menjalankan setup & migrasi data

> Jalankan **satu kali saja**. Fungsi akan menolak berjalan lagi jika setup sudah pernah dilakukan.

1. Di toolbar editor, pilih fungsi **`setupAplikasi`** pada dropdown, lalu klik **▶ Run**.
2. Muncul jendela **Authorization required** → **Review permissions** → pilih akun LPM → **Allow**.
   Izin yang diminta:
   - *Spreadsheets*: membaca spreadsheet lama dan mengelola spreadsheet baru;
   - *Drive*: membuat folder, menyimpan dokumen & gambar banner;
   - *External request*: memverifikasi login Google (`oauth2.googleapis.com`);
   - *Script triggers*: memasang trigger pembersih cache.
3. Tunggu sampai **Execution log** menampilkan `SETUP SELESAI` beserta tautan folder dan spreadsheet baru (umumnya 1–3 menit).

Yang dikerjakan `setupAplikasi`:

| Langkah | Hasil |
|---|---|
| Membuat folder | `Aplikasi Akreditasi LPM/` berisi `Banner Mitra/` dan `Dokumen Akreditasi/` |
| Membuat spreadsheet baru | Di dalam folder aplikasi, locale Indonesia, zona waktu Jakarta |
| Menyalin semua sheet | `List_Prodi`, `List_Akreditasi`, `Informasi_PT`, `Akreditasi_PT`, `Instrumen_Lembaga`, `Laporan` (format & hyperlink ikut tersalin) |
| Memasang ulang formula | Formula antar-sheet yang rusak saat disalin dipasang kembali |
| Mengganti fungsi kustom | Hasil `AMBIL_LINK` dibekukan sebagai teks; kolom `SK Terbaru`, `Predikat`, `Tanggal Berlaku`, `Tanggal Berakhir` di `List_Prodi` diisi formula bawaan (`FILTER` + `SORTN`) |
| Merapikan tanggal | Tanggal berupa teks (mis. `29 September 2026`) diubah menjadi tanggal sungguhan |
| Membuat `Mitra_Banner` | Berisi 10 logo mitra lama, disalin ke folder `Banner Mitra` |
| Menyimpan konfigurasi | ID spreadsheet & folder di **Script Properties** |
| Memasang trigger | Cache dibersihkan otomatis setiap spreadsheet diedit manual |

4. Buka spreadsheet baru dan periksa sekilas: jumlah baris tiap sheet sama dengan spreadsheet lama, dan kolom H–K `List_Prodi` sudah terisi.

## 5. Deploy sebagai Web App

1. Klik **Deploy → New deployment**.
2. Klik ⚙️ di samping *Select type* → pilih **Web app**.
3. Isi:
   - **Description**: `v1`
   - **Execute as**: **Me (lpm@uinkediri.ac.id)**
   - **Who has access**: **Anyone**
4. Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).
5. Tempel URL tersebut ke `API_URL` di `assets/js/config.js` pada repo GitHub.

> Gunakan URL **`/exec`**, bukan `/dev`. URL `/dev` hanya bisa dibuka oleh pemilik skrip.

## 6. Menguji backend

**Dari editor**: jalankan fungsi **`cekKonfigurasi`**. Log akan menampilkan apakah Client ID sudah terisi, tautan spreadsheet, dan jumlah baris tiap sheet.

**Dari browser**: buka

```
<WEB_APP_URL>?action=ping   →  {"ok":true,"time":"..."}
<WEB_APP_URL>?action=data   →  {"ok":true,"data":{"sheets":{...}}}
```

Jika keduanya mengembalikan `"ok":true`, backend siap dipakai oleh tampilan di GitHub Pages.

## 7. Memperbarui kode

Setiap kali `Code.gs` diubah (mis. menambah admin):

1. Simpan perubahan.
2. **Deploy → Manage deployments** → pilih deployment aktif → ✏️ **Edit**.
3. **Version** → **New version** → **Deploy**.

URL `/exec` **tidak berubah**, jadi `config.js` tidak perlu diubah. Jangan membuat *New deployment* baru, karena itu menghasilkan URL baru.

## 8. Fungsi yang bisa dijalankan dari editor

| Fungsi | Kapan dipakai |
|---|---|
| `setupAplikasi` | Sekali, saat pemasangan pertama |
| `cekKonfigurasi` | Memeriksa konfigurasi & isi data |
| `perbaikiFormulaProdi` | Jika formula kolom H–K `List_Prodi` terhapus/rusak karena edit manual |

Fungsi berakhiran `_` (mis. `saveProdi_`) adalah fungsi internal dan tidak dijalankan langsung.

## 9. Script Properties & trigger

Diisi otomatis oleh `setupAplikasi`. Lihat di **Project Settings → Script Properties**.

| Properti | Isi |
|---|---|
| `SPREADSHEET_ID` | ID spreadsheet baru |
| `APP_FOLDER_ID` | Folder `Aplikasi Akreditasi LPM` |
| `BANNER_FOLDER_ID` | Folder `Banner Mitra` |
| `DOC_FOLDER_ID` | Folder `Dokumen Akreditasi` |

Trigger (lihat ikon ⏰ **Triggers**): dua trigger `onSheetChange_` (On edit & On change) pada spreadsheet baru. Fungsinya membersihkan cache agar edit manual langsung terlihat di aplikasi.

**Mengulang setup dari awal** (mis. saat uji coba): hapus keempat properti di atas dan trigger `onSheetChange_`, lalu jalankan `setupAplikasi` lagi. Folder dan spreadsheet hasil setup sebelumnya tidak dihapus otomatis; buang manual jika tidak dipakai.

## 10. Mengatasi masalah

| Gejala / pesan | Penyebab & solusi |
|---|---|
| `Setup sudah pernah dijalankan` | `SPREADSHEET_ID` sudah ada. Lihat bagian 9 jika memang ingin mengulang. |
| `Exception: You do not have permission to access the requested document` saat setup | Akun LPM tidak punya akses ke spreadsheet lama. Minta pemiliknya membagikan minimal sebagai *Viewer*. |
| `Aplikasi belum di-setup` di `?action=data` | `setupAplikasi` belum dijalankan, atau dijalankan di proyek lain. |
| Aplikasi minta login akun Google saat dibuka pengunjung | Deployment belum **Who has access: Anyone**. Edit deployment (bagian 7). |
| `Token bukan untuk aplikasi ini` saat login | `OAUTH_CLIENT_ID` di `Code.gs` berbeda dengan `GOOGLE_CLIENT_ID` di `config.js`, atau belum deploy versi baru setelah mengubahnya. |
| `Akun ... tidak memiliki hak admin` | Email tidak ada di `ADMIN_EMAILS`. |
| `Data ini baru saja diubah di tempat lain` | Baris diedit di spreadsheet setelah halaman dibuka. Muat ulang halaman, lalu ulangi. |
| `Program studi "..." tidak ada di List_Prodi` | Kode prodi pada riwayat akreditasi tidak sama dengan kolom `Code` di `List_Prodi`. |
| Kolom `Predikat` di `List_Prodi` kosong/`Tidak ditemukan` | Belum ada baris di `List_Akreditasi` dengan kode yang sama **dan** `Tahun Berakhir` berupa tanggal. Periksa ejaan kode dan format tanggal. |
| Gambar banner/dokumen tidak tampil untuk pengunjung | Kebijakan domain melarang berbagi *Anyone with the link*. Minta admin Workspace mengizinkan berbagi publik untuk folder aplikasi. |
| Masih menerima email error `Invalid argument: range` | Email itu berasal dari skrip **spreadsheet lama**. Setelah migrasi selesai, hapus fungsi `DAPATKAN_KOLOM_TERBARU` dan `AMBIL_LINK` dari skrip lama atau arsipkan spreadsheet lama. |
| Perubahan kode tidak berpengaruh | Belum deploy **New version** (bagian 7). |

Log eksekusi lengkap bisa dilihat di menu **Executions** (ikon ☰ di kiri editor).
