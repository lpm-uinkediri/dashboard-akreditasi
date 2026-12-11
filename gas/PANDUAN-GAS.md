# Panduan Backend Google Apps Script (GAS)

Panduan ini khusus untuk bagian **backend** di folder `gas/`. Panduan menyeluruh (termasuk GitHub Pages) ada di [`../PANDUAN.md`](../PANDUAN.md).

Semua langkah dikerjakan saat **login sebagai lpm@uinkediri.ac.id**. Akun inilah yang menjadi pemilik skrip, spreadsheet, dan folder Drive aplikasi.

> **Sudah memasang versi sebelumnya (login Google)?** Langsung ke [bagian 0](#0-peralihan-dari-login-google-ke-username--password).

---

## Daftar isi

0. [Peralihan dari login Google ke username & password](#0-peralihan-dari-login-google-ke-username--password)
1. [Prasyarat](#1-prasyarat)
2. [Membuat proyek Apps Script](#2-membuat-proyek-apps-script)
3. [Mengisi konfigurasi](#3-mengisi-konfigurasi)
4. [Menjalankan setup & migrasi data](#4-menjalankan-setup--migrasi-data)
5. [Deploy sebagai Web App](#5-deploy-sebagai-web-app)
6. [Menguji backend](#6-menguji-backend)
7. [Memperbarui kode](#7-memperbarui-kode)
8. [Fungsi yang bisa dijalankan dari editor](#8-fungsi-yang-bisa-dijalankan-dari-editor)
9. [Akun admin & keamanan login](#9-akun-admin--keamanan-login)
10. [Script Properties & trigger](#10-script-properties--trigger)
11. [Mengatasi masalah](#11-mengatasi-masalah)

---

## 0. Peralihan dari login Google ke username & password

Untuk instalasi yang sudah berjalan (spreadsheet sudah dibuat, deployment DATA sudah ada). **Jangan** menjalankan `setupAplikasi` lagi.

1. Di editor Apps Script, ganti isi `Code.gs` dan `appsscript.json` dengan versi terbaru → **Save**.
2. Pilih fungsi **`buatSheetAkun`** → **▶ Run** (setujui izin jika diminta).
   Execution log menampilkan:
   ```
   Sheet "Akun" dibuat (tersembunyi).
   Username: lpm
   Password: xxxxxxxxxx
   ```
   **Catat password ini.**
3. **Deploy → Manage deployments** → deployment `data` → ✏️ **Edit** → **Version: New version** → **Deploy**.
4. Deployment `login` tidak dipakai lagi: di **Manage deployments**, pilih `login` → **Archive**.
5. Merge PR di GitHub, buka aplikasi, klik **Masuk Admin**, lalu masuk dengan `lpm` dan password dari langkah 2.
6. Buka menu **Akun Admin** → **Ganti Password** untuk mengganti password awal.

## 1. Prasyarat

| Kebutuhan | Keterangan |
|---|---|
| Akses ke spreadsheet lama | Akun LPM minimal bisa **melihat** spreadsheet `Aplikasi Data Akreditasi UIN Syekh Wasil Kediri` (ID `16yVpxhZwvnLhJKGugKCcl1UQ1Mp5ONCYebJzDzNeMFw`). |
| Akses ke folder aplikasi | Akun LPM punya akses **Editor** ke folder Drive aplikasi (`CONFIG.APP_FOLDER_ID`). |
| Izin deploy domain | Apps Script boleh di-deploy dengan akses **Anyone** (untuk dashboard publik). Jika pilihan ini tidak muncul, minta admin Workspace/TIK. |

## 2. Membuat proyek Apps Script

Backend dibuat sebagai proyek **mandiri (standalone)**, tidak menempel di spreadsheet.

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

| Kunci | Fungsi |
|---|---|
| `SESSION_HOURS` | Lama admin tetap masuk sebelum diminta login ulang (default 8 jam). |
| `MAX_GAGAL_LOGIN`, `KUNCI_MENIT` | Setelah `MAX_GAGAL_LOGIN` kali salah password berturut-turut, username itu dikunci selama `KUNCI_MENIT` menit (default 5 kali / 15 menit). |
| `OLD_SPREADSHEET_ID` | Spreadsheet lama yang disalin saat setup. |
| `APP_FOLDER_ID` | Folder aplikasi di Google Drive. Spreadsheet baru dan subfolder dibuat di dalamnya. Kosongkan (`''`) jika ingin setup membuat folder baru. |

Simpan setelah mengubah.

## 4. Menjalankan setup & migrasi data

> Jalankan **satu kali saja**. Fungsi akan menolak berjalan lagi jika setup sudah pernah dilakukan.

1. Pilih fungsi **`setupAplikasi`** → **▶ Run**.
2. **Authorization required** → **Review permissions** → pilih akun LPM → centang semua izin → **Allow**.
   Izin yang diminta:
   - *Spreadsheets*: membaca spreadsheet lama dan mengelola spreadsheet baru;
   - *Drive*: menyiapkan folder, menyimpan dokumen & gambar banner;
   - *Script triggers*: memasang trigger pembaruan otomatis.
3. Tunggu sampai **Execution log** menampilkan `SETUP SELESAI`, tautan folder & spreadsheet, serta **username dan password admin pertama** (umumnya 1–3 menit). Catat password tersebut.

Yang dikerjakan `setupAplikasi`:

| Langkah | Hasil |
|---|---|
| Menyiapkan folder | Memakai folder `APP_FOLDER_ID`, lalu membuat subfolder `Banner Mitra/` dan `Dokumen Akreditasi/` di dalamnya (jika belum ada) |
| Membuat spreadsheet baru | Di dalam folder aplikasi, locale Indonesia, zona waktu Jakarta |
| Menyalin semua sheet | `List_Prodi`, `List_Akreditasi`, `Informasi_PT`, `Akreditasi_PT`, `Instrumen_Lembaga`, `Laporan` (format & hyperlink ikut tersalin) |
| Memasang ulang formula | Formula antar-sheet yang rusak saat disalin dipasang kembali |
| Mengganti fungsi kustom | Hasil `AMBIL_LINK` dibekukan sebagai teks; kolom `SK Terbaru`, `Predikat`, `Tanggal Berlaku`, `Tanggal Berakhir` di `List_Prodi` diisi **oleh skrip** dari `List_Akreditasi` |
| Merapikan tanggal | Tanggal berupa teks (mis. `29 September 2026`) diubah menjadi tanggal sungguhan |
| Membuat `Mitra_Banner` | Berisi 10 logo mitra lama, disalin ke folder `Banner Mitra` |
| Membuat `Akun` | Sheet akun admin (tersembunyi) berisi akun `lpm` dengan password acak |
| Menyimpan konfigurasi | ID spreadsheet, folder, dan kunci sesi login di **Script Properties** |
| Memasang trigger | Setiap spreadsheet diedit manual: kolom otomatis `List_Prodi` diperbarui dan cache dibersihkan |

## 5. Deploy sebagai Web App

Cukup **satu** deployment:

1. **Deploy → New deployment** → ⚙️ → **Web app**.
2. Isi:
   - **Description**: `data`
   - **Execute as**: **Me (lpm@uinkediri.ac.id)**
   - **Who has access**: **Anyone**
3. **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`) ke `API_URL` di `assets/js/config.js` pada repo GitHub.

> Gunakan URL **`/exec`**, bukan `/dev`.

## 6. Menguji backend

- **Dari editor**: jalankan **`cekKonfigurasi`**. Log menampilkan daftar akun admin, tautan spreadsheet, dan jumlah baris tiap sheet.
- **Dari browser**:
  ```
  <API_URL>?action=ping   →  {"ok":true,"time":"..."}
  <API_URL>?action=data   →  {"ok":true,"data":{"sheets":{...}}}
  ```
- **Dari aplikasi**: klik **Masuk Admin**, lalu masuk dengan username & password dari sheet `Akun`.

## 7. Memperbarui kode

Setiap kali `Code.gs` diubah:

1. Simpan perubahan.
2. **Deploy → Manage deployments** → deployment `data` → ✏️ **Edit** → **Version: New version** → **Deploy**.

URL `/exec` **tidak berubah**. Jangan membuat *New deployment* baru, karena itu menghasilkan URL baru.

## 8. Fungsi yang bisa dijalankan dari editor

| Fungsi | Kapan dipakai |
|---|---|
| `setupAplikasi` | Sekali, saat pemasangan pertama |
| `buatSheetAkun` | Sekali, saat beralih dari login Google (bagian 0). Tidak mengubah apa pun jika sheet `Akun` sudah berisi akun |
| `cekKonfigurasi` | Memeriksa konfigurasi & isi data |
| `perbaikiFormulaProdi` | Mengisi ulang kolom H–K `List_Prodi` dari `List_Akreditasi` |
| `pasangUlangTrigger` | Memasang kembali trigger `onSheetChange_` jika hilang |
| `cabutSemuaSesi` | Memaksa semua admin login ulang (mis. laptop admin hilang) |

Fungsi berakhiran `_` (mis. `saveProdi_`) adalah fungsi internal dan tidak dijalankan langsung.

## 9. Akun admin & keamanan login

### Sheet `Akun`

| Username | Password | Nama | Aktif |
|---|---|---|---|
| lpm | (password) | Admin LPM | Ya |

- Sheet ini **tersembunyi**. Untuk membukanya: di spreadsheet, menu **View/Tampilan → Hidden sheets/Sheet tersembunyi → Akun**.
- **Password disimpan apa adanya (tanpa hash).** Siapa pun yang bisa membuka spreadsheet (termasuk akses lihat dan riwayat versi) dapat membaca password. Karena itu:
  - batasi siapa yang diberi akses ke spreadsheet;
  - gunakan password **khusus aplikasi ini**, jangan sama dengan password Gmail/SIAKAD.
- Akun bisa dikelola di dua tempat:
  - **Aplikasi → menu Akun Admin**: tambah akun, ganti password, nonaktifkan, hapus. Password tidak pernah ditampilkan di aplikasi.
  - **Langsung di sheet `Akun`**: tambah baris, ubah kolom `Password`, atau isi `Aktif` = `Tidak`.

### Aturan yang berlaku

- Username 3–30 karakter (huruf, angka, `.`, `_`, `-`), tidak membedakan huruf besar/kecil. Password minimal 6 karakter.
- Admin tidak bisa menghapus/menonaktifkan akunnya sendiri, dan selalu harus ada minimal satu akun aktif.
- Setelah 5 kali salah password berturut-turut, username dikunci 15 menit.
- Sesi berlaku 8 jam atau sampai tab ditutup. Sesi **langsung tidak berlaku** bila password akun diganti, akun dinonaktifkan, atau akun dihapus, termasuk bila diubah langsung di spreadsheet.
- Data publik (`?action=data`) tidak pernah memuat sheet `Akun`.

## 10. Script Properties & trigger

Diisi otomatis. Lihat di **Project Settings → Script Properties**.

| Properti | Isi |
|---|---|
| `SPREADSHEET_ID` | ID spreadsheet data |
| `APP_FOLDER_ID` | Folder aplikasi |
| `BANNER_FOLDER_ID` | Folder `Banner Mitra` |
| `DOC_FOLDER_ID` | Folder `Dokumen Akreditasi` |
| `SESSION_SECRET` | Kunci rahasia penanda tangan token sesi. **Jangan dibagikan.** Menghapusnya sama dengan `cabutSemuaSesi`. |

Trigger (ikon ⏰ **Triggers**): dua trigger `onSheetChange_` (On edit & On change) pada spreadsheet data. Fungsinya memperbarui kolom H–K `List_Prodi` dan membersihkan cache, agar edit manual langsung terlihat di aplikasi.

**Mengulang setup dari awal** (mis. saat uji coba): hapus properti `SPREADSHEET_ID`, `APP_FOLDER_ID`, `BANNER_FOLDER_ID`, `DOC_FOLDER_ID` dan trigger `onSheetChange_`, lalu jalankan `setupAplikasi` lagi. Spreadsheet hasil setup sebelumnya tidak dihapus otomatis.

## 11. Mengatasi masalah

| Gejala / pesan | Penyebab & solusi |
|---|---|
| `Setup sudah pernah dijalankan` | `SPREADSHEET_ID` sudah ada. Untuk instalasi lama cukup jalankan `buatSheetAkun` (bagian 0). |
| `Sheet "Akun" belum ada` saat login | Jalankan `buatSheetAkun` dari editor. |
| `Username atau password salah` | Periksa di sheet `Akun`: ejaan username, password (perhatikan spasi di awal/akhir), dan kolom `Aktif` = `Ya`. |
| Password berupa angka (mis. `123456`) tidak cocok | Sheets mungkin mengubahnya menjadi angka berformat. Pastikan kolom `Password` berformat **Teks biasa** (Format → Angka → Teks biasa), lalu ketik ulang. |
| `Terlalu banyak percobaan gagal` | Tunggu 15 menit, atau minta admin lain mengganti password akun tersebut. |
| `Password akun telah diganti` / `Akun ... dinonaktifkan` | Sesi lama otomatis berakhir. Masuk ulang dengan password terbaru. |
| `You do not have permission to access the requested document` saat setup | Akun LPM tidak punya akses ke spreadsheet lama. Minta pemiliknya membagikan minimal sebagai *Viewer*. |
| `Folder aplikasi (CONFIG.APP_FOLDER_ID) tidak bisa dibuka` | Akun LPM tidak punya akses Editor ke folder aplikasi, atau ID salah. |
| `Aplikasi belum di-setup` di `?action=data` | `setupAplikasi` belum dijalankan, atau dijalankan di proyek lain. |
| Pengunjung diminta login Google saat membuka dashboard | Deployment belum **Who has access: Anyone**. |
| Tombol **Buka Spreadsheet** tidak muncul | Deployment `data` belum diperbarui ke *New version*. Setelah diperbarui, **Keluar** lalu **Masuk Admin** lagi. |
| `Data ini baru saja diubah di tempat lain` | Baris diedit di spreadsheet setelah halaman dibuka. Muat ulang halaman, lalu ulangi. |
| `Program studi "..." tidak ada di List_Prodi` | Kode prodi pada riwayat akreditasi tidak sama dengan kolom `Code` di `List_Prodi`. |
| Satu prodi `Tidak ditemukan` di kolom H–K | Belum ada baris di `List_Akreditasi` dengan kode yang **sama persis** dan `Tahun Berakhir` yang terbaca sebagai tanggal (mis. `08/05/2025` atau `8 Mei 2025`). |
| Kolom H–K tidak berubah setelah edit manual | Trigger `onSheetChange_` tidak ada di menu ⏰ **Triggers**. Jalankan `pasangUlangTrigger`. |
| Gambar banner/dokumen tidak tampil untuk pengunjung | Kebijakan domain melarang berbagi *Anyone with the link*. Minta admin Workspace mengizinkan berbagi publik untuk folder aplikasi. |
| Masih menerima email error `Invalid argument: range` | Berasal dari skrip **spreadsheet lama**. Hapus fungsi `DAPATKAN_KOLOM_TERBARU` dan `AMBIL_LINK` dari skrip lama atau arsipkan spreadsheet lama. |
| Perubahan kode tidak berpengaruh | Belum deploy **New version** (bagian 7). |

Log eksekusi lengkap bisa dilihat di menu **Executions** (ikon ☰ di kiri editor).
