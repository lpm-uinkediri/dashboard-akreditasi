/**
 * =====================================================================
 *  SISTEM INFORMASI AKREDITASI - LPM UIN SYEKH WASIL KEDIRI
 *  Backend Google Apps Script (API untuk frontend di GitHub Pages)
 * =====================================================================
 *  Cara pasang singkat (lengkapnya di gas/PANDUAN-GAS.md):
 *   1. Login sebagai lpm@uinkediri.ac.id, buat proyek baru di
 *      script.google.com, tempel file ini sebagai Code.gs dan
 *      appsscript.json (Project Settings > tampilkan manifest).
 *   2. Jalankan fungsi setupAplikasi() SEKALI dari editor. Username dan
 *      password admin pertama tampil di Execution log.
 *   3. Deploy > New deployment > Web app
 *        Execute as : Me      Who has access : Anyone
 *   4. Salin URL /exec ke API_URL di assets/js/config.js (repo GitHub).
 * =====================================================================
 */

const CONFIG = {
  // Lama sesi admin setelah login (jam)
  SESSION_HOURS: 8,

  // Batas salah password berturut-turut sebelum akun dikunci sementara
  MAX_GAGAL_LOGIN: 5,
  KUNCI_MENIT: 15,

  // Spreadsheet lama (sumber data yang akan disalin saat setup).
  OLD_SPREADSHEET_ID: '16yVpxhZwvnLhJKGugKCcl1UQ1Mp5ONCYebJzDzNeMFw',

  // Folder aplikasi di Google Drive (sudah ada). Kosongkan ('') agar setup membuat folder baru.
  APP_FOLDER_ID: '1MCE0Bs365woUxhzZ7A7MOOVIKdHPa-63',
  APP_FOLDER_NAME: 'Aplikasi Akreditasi LPM',
  NEW_SPREADSHEET_NAME: 'Aplikasi Data Akreditasi UIN Syekh Wasil Kediri',
  BANNER_FOLDER_NAME: 'Banner Mitra',
  DOC_FOLDER_NAME: 'Dokumen Akreditasi',

  MAX_UPLOAD_MB: 10,
  CACHE_SECONDS: 21600 // 6 jam; cache dibersihkan otomatis setiap ada perubahan
};

// Nama-nama sheet (sama seperti spreadsheet lama)
const SH = {
  PRODI: 'List_Prodi',
  AKRED: 'List_Akreditasi',
  INFO_PT: 'Informasi_PT',
  AKRED_PT: 'Akreditasi_PT',
  INSTRUMEN: 'Instrumen_Lembaga',
  BANNER: 'Mitra_Banner',
  AKUN: 'Akun'
};
const AKUN_HEADERS = ['Username', 'Password', 'Nama', 'Aktif'];

// Kolom yang boleh diubah lewat aplikasi + kolom kunci (penentu baris terisi).
// Kolom yang berisi formula TIDAK pernah ditimpa oleh aplikasi.
const SCHEMA = {
  List_Prodi: {
    key: 'Code',
    fields: ['Code', 'Nama Prodi', 'Jenjang', 'SK Ijin Pendirian Prodi', 'Tanggal Pendirian',
             'Link PDDIKTI', 'URL File Prodi']
  },
  List_Akreditasi: {
    key: 'Nama PT/Program Studi',
    fields: ['Nama PT/Program Studi', 'Fakultas', 'Hasil Akreditasi', 'Lembaga', 'Tahun Mulai',
             'Tahun Berakhir', 'Nomor SK', 'URL', 'URL SK']
  },
  Informasi_PT: {
    key: 'Nama Institusi', single: true,
    fields: ['Nama Institusi', 'SK Pendirian', 'Tanggal Pendirian', 'URL SK Pendirian', 'Link PDDIKTI']
  },
  Akreditasi_PT: {
    key: 'Nomor SK',
    fields: ['Nomor SK', 'Peringkat', 'Tahun Mulai', 'Tahun Berakhir', 'Lembaga Akreditasi', 'URL', 'URL SK']
  },
  Instrumen_Lembaga: {
    key: 'Lembaga Akreditasi',
    fields: ['Lembaga Akreditasi', 'Sumber Instrumen']
  },
  Mitra_Banner: {
    key: 'Nama',
    fields: ['Urutan', 'Nama', 'File ID', 'URL Gambar', 'Aktif']
  }
};

const DATE_FIELDS = ['Tahun Mulai', 'Tahun Berakhir', 'Tanggal Pendirian', 'Tanggal Berlaku', 'Tanggal Berakhir'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus',
               'September', 'Oktober', 'November', 'Desember'];
const BULAN_MAP = {
  januari: 0, jan: 0, februari: 1, feb: 1, maret: 2, mar: 2, april: 3, apr: 3, mei: 4,
  juni: 5, jun: 5, juli: 6, jul: 6, agustus: 7, agu: 7, ags: 7, aug: 7, september: 8, sep: 8,
  oktober: 9, okt: 9, oct: 9, november: 10, nov: 10, desember: 11, des: 11, dec: 11
};

// Logo mitra pada banner lama (dipakai sebagai isi awal sheet Mitra_Banner)
const BANNER_AWAL = [
  ['Kemenag', '1ksFyisHlr5XNB7fEkCdJ0pe6HjLZoHx-'],
  ['Unggul', '1VSUkyll9u2oA_YNO4A-AFMn2fJZNJ7NI'],
  ['Dikti', '1cprYjgtCwfR7zdtZUSzXNjhAq_S0dQTU'],
  ['Sister', '1LAe6bU89LOnFrJmkhZGXr6d_lHqtqL_X'],
  ['KAN', '1cZ42G5PX8RQAVyZteSPldFR3-Zeh5YNn'],
  ['BAN-PT', '1bGqo7_Y0j3aS1Vtdih5me_tc8a64mrt7'],
  ['LAMDIK', '19IB8dfvPCpQAmrugxfK1gcvCJ16u0Axn'],
  ['LAMEMBA', '1foj2xp_HDXRrotKz03I3GEQOg4YsMqLm'],
  ['LAMSPAK', '1Z7fGI-9pJS7eISFQXL3tdi6vo8DyqXrr'],
  ['LAMGAMA', '10WN9IBP84Aut54aJbiotX0MUjC_oIs_4']
];

// =====================================================================
// 1. ENDPOINT WEB APP
// =====================================================================
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'data';
  try {
    if (action === 'data') return json_({ ok: true, data: getAllData_() });
    if (action === 'ping') return json_({ ok: true, time: new Date().toISOString() });
    return json_({ ok: false, error: 'Aksi tidak dikenal: ' + action });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'Format permintaan tidak valid.' });
  }
  try {
    // Login tidak butuh token
    if (body.action === 'login') return json_({ ok: true, result: loginPassword_(body.username, body.password) });

    const akun = verifyAdmin_(body.token || body.idToken);
    const handlers = {
      whoami: () => infoAkun_(akun),
      listAkun: () => daftarAkun_(),
      save: () => saveRecord_(body.sheet, body.row, body.sig, body.data),
      delete: () => deleteRecord_(body.sheet, body.row, body.sig),
      saveProdi: () => saveProdi_(body.row, body.sig, body.data),
      deleteProdi: () => deleteProdi_(body.row, body.sig),
      saveBanner: () => saveBanner_(body.row, body.sig, body.data, body.image),
      deleteBanner: () => deleteBanner_(body.row, body.sig),
      uploadDokumen: () => uploadDokumen_(body.file),
      saveAkun: () => saveAkun_(akun, body.row, body.sig, body.data),
      deleteAkun: () => deleteAkun_(akun, body.row, body.sig)
    };
    const fn = handlers[body.action];
    if (!fn) throw new Error('Aksi tidak dikenal: ' + body.action);

    // Aksi baca: tanpa kunci & tanpa data lengkap
    if (body.action === 'whoami' || body.action === 'listAkun') return json_({ ok: true, result: fn() });

    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const result = fn();
      if (['save', 'delete', 'saveProdi', 'deleteProdi'].indexOf(body.action) !== -1) {
        const sh = body.sheet || SH.PRODI;
        if (sh === SH.PRODI || sh === SH.AKRED) sinkronkanListProdi_();
      }
      SpreadsheetApp.flush();
      clearCache_();
      const out = { ok: true, result: result, data: getAllData_() };
      if (body.action === 'saveAkun' || body.action === 'deleteAkun') out.akun = daftarAkun_();
      return json_(out);
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err), auth: !!err.isAuth });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// =====================================================================
// 2. AUTENTIKASI (username & password dari sheet "Akun")
// =====================================================================
// Sheet "Akun" berisi kolom: Username | Password | Nama | Aktif (Ya/Tidak).
// Password disimpan apa adanya (tanpa hash) sesuai keputusan pengelola,
// sehingga sheet ini disembunyikan dan isinya tidak pernah dikirim ke
// pengunjung; aplikasi juga tidak pernah menampilkan password.
//
// Setelah login berhasil, server menerbitkan token sesi bertanda tangan
// HMAC-SHA256 (berlaku SESSION_HOURS jam). Token otomatis tidak berlaku
// bila password diganti atau akun dinonaktifkan/dihapus.

function authErr_(msg) { const e = new Error(msg); e.isAuth = true; return e; }

function sheetAkun_() {
  const ss = ss_();
  let sh = ss.getSheetByName(SH.AKUN);
  if (!sh) throw new Error('Sheet "Akun" belum ada. Jalankan fungsi buatSheetAkun dari editor Apps Script.');
  return sh;
}

/** Semua akun: [{row, username, password, nama, aktif}] */
function bacaAkun_() {
  const sh = sheetAkun_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const map = headerMap_(sh);
  AKUN_HEADERS.forEach(h => { if (!map[h]) throw new Error('Kolom "' + h + '" tidak ada di sheet Akun.'); });
  const vals = sh.getRange(1, 1, last, sh.getLastColumn()).getDisplayValues();
  const out = [];
  for (let i = 1; i < vals.length; i++) {
    const r = vals[i];
    const username = String(r[map['Username'] - 1]).trim();
    if (!username) continue;
    out.push({
      row: i + 1,
      sig: rowSig_(r),
      username: username,
      password: String(r[map['Password'] - 1]),
      nama: String(r[map['Nama'] - 1]).trim(),
      aktif: String(r[map['Aktif'] - 1]).trim().toLowerCase() !== 'tidak'
    });
  }
  return out;
}

function cariAkun_(username) {
  const u = norm_(username);
  return bacaAkun_().filter(a => norm_(a.username) === u)[0] || null;
}

function loginPassword_(username, password) {
  username = String(username || '').trim();
  password = String(password || '');
  if (!username || !password) throw authErr_('Username dan password wajib diisi.');

  const cache = CacheService.getScriptCache();
  const kunciGagal = 'gagal_' + hash_(norm_(username));
  const gagal = Number(cache.get(kunciGagal) || 0);
  if (gagal >= CONFIG.MAX_GAGAL_LOGIN) {
    throw authErr_('Terlalu banyak percobaan gagal. Coba lagi dalam ' + CONFIG.KUNCI_MENIT + ' menit.');
  }

  const akun = cariAkun_(username);
  if (!akun || !akun.aktif || akun.password !== password) {
    cache.put(kunciGagal, String(gagal + 1), CONFIG.KUNCI_MENIT * 60);
    const sisa = CONFIG.MAX_GAGAL_LOGIN - gagal - 1;
    throw authErr_('Username atau password salah' + (sisa > 0 && sisa <= 2 ? ' (sisa ' + sisa + ' percobaan).' : '.'));
  }
  cache.remove(kunciGagal);
  return Object.assign({ token: buatToken_(akun) }, infoAkun_(akun));
}

function infoAkun_(akun) {
  return { username: akun.username, nama: akun.nama || akun.username, spreadsheetUrl: urlSpreadsheet_() };
}

function rahasiaSesi_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('SESSION_SECRET');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('SESSION_SECRET', s);
  }
  return s;
}

function tandaTangan_(data) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(data, rahasiaSesi_())).replace(/=+$/, '');
}

/** Sidik password: token lama tidak berlaku begitu password diganti. */
function sidikPassword_(akun) { return hash_(akun.username + '|' + akun.password).slice(0, 10); }

function buatToken_(akun) {
  const payload = {
    u: akun.username,
    n: akun.nama || akun.username,
    pv: sidikPassword_(akun),
    exp: Math.floor(Date.now() / 1000) + CONFIG.SESSION_HOURS * 3600
  };
  const p = Utilities.base64EncodeWebSafe(JSON.stringify(payload), Utilities.Charset.UTF_8).replace(/=+$/, '');
  return 'v2.' + p + '.' + tandaTangan_(p);
}

/** Memeriksa token; mengembalikan objek akun yang masih aktif. */
function verifyAdmin_(token) {
  if (!token) throw authErr_('Silakan masuk sebagai admin terlebih dahulu.');
  const parts = String(token).split('.');
  if (parts.length !== 3 || parts[0] !== 'v2' || tandaTangan_(parts[1]) !== parts[2]) {
    throw authErr_('Sesi login tidak valid. Silakan masuk ulang.');
  }
  let payload;
  try {
    let b = parts[1];
    while (b.length % 4) b += '=';
    payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
  } catch (e) {
    throw authErr_('Sesi login tidak valid. Silakan masuk ulang.');
  }
  if (!payload.exp || payload.exp * 1000 < Date.now()) throw authErr_('Sesi login sudah berakhir. Silakan masuk ulang.');

  const akun = cariAkun_(payload.u);
  if (!akun || !akun.aktif) throw authErr_('Akun tidak ditemukan atau sudah dinonaktifkan.');
  if (sidikPassword_(akun) !== payload.pv) throw authErr_('Password akun telah diganti. Silakan masuk ulang.');
  return akun;
}

// ---------------------------------------------------------------------
// Kelola akun (dari aplikasi)
// ---------------------------------------------------------------------
function daftarAkun_() {
  // Password TIDAK pernah dikirim ke aplikasi
  return bacaAkun_().map(a => ({ _row: a.row, _sig: a.sig, Username: a.username, Nama: a.nama, Aktif: a.aktif ? 'Ya' : 'Tidak' }));
}

function saveAkun_(pelaku, row, sig, data) {
  data = data || {};
  const sh = sheetAkun_();
  const map = headerMap_(sh);
  const username = String(data['Username'] || '').trim();
  const nama = String(data['Nama'] || '').trim();
  const password = String(data['Password'] || '');
  const aktif = data['Aktif'] === 'Tidak' || data['Aktif'] === false ? 'Tidak' : 'Ya';

  if (!/^[A-Za-z0-9._-]{3,30}$/.test(username)) {
    throw new Error('Username 3–30 karakter: huruf, angka, titik, garis bawah, atau tanda minus (tanpa spasi).');
  }
  if (password && password.length < 6) throw new Error('Password minimal 6 karakter.');

  const semua = bacaAkun_();
  const sama = semua.filter(a => norm_(a.username) === norm_(username))[0];

  if (row) {
    row = assertRowUnchanged_(sh, row, sig);
    if (sama && sama.row !== row) throw new Error('Username "' + username + '" sudah dipakai.');
    const lama = semua.filter(a => a.row === row)[0];
    const diriSendiri = lama && norm_(lama.username) === norm_(pelaku.username);
    if (diriSendiri && aktif === 'Tidak') throw new Error('Anda tidak bisa menonaktifkan akun sendiri.');
    if (lama && lama.aktif && aktif === 'Tidak' && semua.filter(a => a.aktif).length <= 1) {
      throw new Error('Harus ada minimal satu akun aktif.');
    }
    sh.getRange(row, map['Username']).setValue(username);
    sh.getRange(row, map['Nama']).setValue(nama);
    sh.getRange(row, map['Aktif']).setValue(aktif);
    if (password) sh.getRange(row, map['Password']).setNumberFormat('@').setValue(password);
    return { row: row, diriSendiri: diriSendiri, passwordDiganti: !!password };
  }

  if (sama) throw new Error('Username "' + username + '" sudah dipakai.');
  if (!password) throw new Error('Password wajib diisi untuk akun baru.');
  const r = findInsertRow_(sh, map['Username']);
  sh.getRange(r, map['Password']).setNumberFormat('@');
  sh.getRange(r, map['Username']).setValue(username);
  sh.getRange(r, map['Password']).setValue(password);
  sh.getRange(r, map['Nama']).setValue(nama);
  sh.getRange(r, map['Aktif']).setValue(aktif);
  return { row: r };
}

function deleteAkun_(pelaku, row, sig) {
  const sh = sheetAkun_();
  row = assertRowUnchanged_(sh, row, sig);
  const semua = bacaAkun_();
  const target = semua.filter(a => a.row === row)[0];
  if (target && norm_(target.username) === norm_(pelaku.username)) throw new Error('Anda tidak bisa menghapus akun sendiri.');
  if (target && target.aktif && semua.filter(a => a.aktif).length <= 1) throw new Error('Harus ada minimal satu akun aktif.');
  sh.deleteRow(row);
  return { deleted: row };
}

/**
 * Jalankan dari editor SEKALI (untuk instalasi yang sudah ada) agar sheet
 * "Akun" dibuat beserta akun admin pertama. Username & password tampil di
 * Execution log.
 */
function buatSheetAkun() {
  const ss = ss_();
  let sh = ss.getSheetByName(SH.AKUN);
  if (sh && sh.getLastRow() >= 2) {
    console.log('Sheet "Akun" sudah ada dan berisi akun. Tidak ada yang diubah.');
    return;
  }
  if (!sh) sh = ss.insertSheet(SH.AKUN);
  sh.getRange(1, 1, 1, AKUN_HEADERS.length).setValues([AKUN_HEADERS]).setFontWeight('bold');
  sh.setFrozenRows(1);
  sh.getRange(2, 2, 200, 1).setNumberFormat('@'); // password sebagai teks apa adanya
  sh.getRange(2, 4, 200, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['Ya', 'Tidak'], true).build());
  const password = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  sh.getRange(2, 1, 1, AKUN_HEADERS.length).setValues([['lpm', password, 'Admin LPM', 'Ya']]);
  try { sh.hideSheet(); } catch (e) { /* abaikan */ }
  const msg = 'Sheet "Akun" dibuat (tersembunyi).\nUsername: lpm\nPassword: ' + password +
    '\nSegera ganti password lewat menu "Akun Admin" di aplikasi.';
  console.log(msg);
  return msg;
}

/** Jalankan dari editor untuk memaksa semua admin login ulang. */
function cabutSemuaSesi() {
  PropertiesService.getScriptProperties().deleteProperty('SESSION_SECRET');
  console.log('Semua sesi admin dicabut. Admin perlu login ulang.');
}

// =====================================================================
// 3. MEMBACA DATA
// =====================================================================
function ss_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Aplikasi belum di-setup. Jalankan setupAplikasi() dari editor Apps Script.');
  return SpreadsheetApp.openById(id);
}

/** URL spreadsheet data (hanya dikirim ke admin yang sudah login). */
function urlSpreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  return id ? 'https://docs.google.com/spreadsheets/d/' + id + '/edit' : '';
}

function getAllData_() {
  const cached = cacheGet_('allData');
  if (cached) return cached;

  const ss = ss_();
  const data = { sheets: {}, generatedAt: new Date().toISOString() };
  Object.keys(SCHEMA).forEach(name => {
    const sheet = ss.getSheetByName(name);
    data.sheets[name] = sheet ? readSheet_(sheet) : [];
  });
  cachePut_('allData', data);
  return data;
}

/** Membaca sheet menjadi array objek. Tiap objek punya _row, _sig, dan _iso (tanggal ISO). */
function readSheet_(sheet) {
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  const range = sheet.getRange(1, 1, lastRow, lastCol);
  const raw = range.getValues();
  const disp = range.getDisplayValues();
  const headers = disp[0].map(h => String(h).trim());
  const out = [];

  for (let r = 1; r < raw.length; r++) {
    if (disp[r].every(v => String(v).trim() === '')) continue;
    const obj = { _row: r + 1, _sig: rowSig_(disp[r]), _iso: {} };
    headers.forEach((h, c) => {
      if (!h) return;
      const v = raw[r][c];
      if (v instanceof Date) {
        obj[h] = formatTanggal_(v);
        obj._iso[h] = isoDate_(v);
      } else {
        obj[h] = String(disp[r][c]).trim();
        if (DATE_FIELDS.indexOf(h) !== -1) {
          const d = parseTanggal_(obj[h]);
          if (d) { obj._iso[h] = isoDate_(d); obj[h] = formatTanggal_(d); }
        }
      }
    });
    out.push(obj);
  }
  return out;
}

// =====================================================================
// 4. MENULIS DATA (generik)
// =====================================================================
function headerMap_(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  const map = {};
  headers.forEach((h, i) => { h = String(h).trim(); if (h && !(h in map)) map[h] = i + 1; });
  return map;
}

function getSheetOrFail_(name) {
  if (!SCHEMA[name]) throw new Error('Sheet tidak boleh diubah lewat aplikasi: ' + name);
  const sheet = ss_().getSheetByName(name);
  if (!sheet) throw new Error('Sheet tidak ditemukan: ' + name);
  return sheet;
}

/** Memastikan baris belum diubah orang lain (mis. diedit manual di spreadsheet) sejak dimuat. */
function assertRowUnchanged_(sheet, row, sig) {
  row = Number(row);
  if (!row || row < 2 || row > sheet.getLastRow()) throw new Error('Baris data tidak ditemukan. Muat ulang halaman.');
  const disp = sheet.getRange(row, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  if (rowSig_(disp) !== sig) {
    throw new Error('Data ini baru saja diubah di tempat lain (mungkin langsung di spreadsheet). Muat ulang halaman lalu coba lagi.');
  }
  return row;
}

/** Baris kosong pertama setelah baris terakhir yang kolom kuncinya terisi. */
function findInsertRow_(sheet, keyCol) {
  const lastRow = Math.max(sheet.getLastRow(), 1);
  const keys = sheet.getRange(1, keyCol, lastRow, 1).getDisplayValues();
  let last = 1;
  for (let i = keys.length - 1; i >= 1; i--) {
    if (String(keys[i][0]).trim() !== '') { last = i + 1; break; }
  }
  const target = last + 1;
  if (target > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 20);
  return target;
}

/** Menulis nilai ke satu baris. Sel berformula dilewati; kolom No diisi otomatis saat tambah baru. */
function writeRow_(sheet, row, data, isNew) {
  const schema = SCHEMA[sheet.getName()];
  const map = headerMap_(sheet);
  const lastCol = sheet.getLastColumn();
  const rowRange = sheet.getRange(row, 1, 1, lastCol);
  const formulas = rowRange.getFormulas()[0];

  // Untuk baris baru: salin formula dari baris di atasnya (mis. kolom Habis/Notifikasi)
  if (isNew && row > 2) {
    const above = sheet.getRange(row - 1, 1, 1, lastCol).getFormulasR1C1()[0];
    above.forEach((f, i) => {
      if (f && !formulas[i]) {
        sheet.getRange(row, i + 1).setFormulaR1C1(f);
        formulas[i] = f;
      }
    });
  }

  schema.fields.forEach(field => {
    if (!(field in data) || !map[field]) return;
    const col = map[field];
    if (formulas[col - 1]) return; // jangan timpa formula
    const cell = sheet.getRange(row, col);
    let val = data[field];
    if (val === null || val === undefined) val = '';
    if (DATE_FIELDS.indexOf(field) !== -1) {
      const d = parseTanggal_(String(val));
      if (d) {
        cell.setValue(d).setNumberFormat(dateFormatForColumn_(sheet, col, row));
      } else {
        cell.setValue(String(val));
      }
    } else {
      // Teks diawali '=' atau '+' disimpan sebagai teks biasa, bukan formula
      val = String(val).trim();
      if (/^[=+]/.test(val)) val = "'" + val;
      cell.setValue(val);
    }
  });

  if (isNew && map['No'] && !formulas[map['No'] - 1]) {
    const noVals = sheet.getRange(2, map['No'], Math.max(row - 2, 1), 1).getValues();
    const maxNo = noVals.reduce((m, r) => (typeof r[0] === 'number' && r[0] > m ? r[0] : m), 0);
    sheet.getRange(row, map['No']).setValue(maxNo + 1);
  }
}

function dateFormatForColumn_(sheet, col, exceptRow) {
  const n = Math.min(sheet.getLastRow(), 300);
  if (n >= 2) {
    const range = sheet.getRange(2, col, n - 1, 1);
    const vals = range.getValues();
    const fmts = range.getNumberFormats();
    for (let i = 0; i < vals.length; i++) {
      if (i + 2 !== exceptRow && vals[i][0] instanceof Date && fmts[i][0] && fmts[i][0] !== 'General') return fmts[i][0];
    }
  }
  return 'd mmmm yyyy';
}

function saveRecord_(sheetName, row, sig, data) {
  if (sheetName === SH.PRODI || sheetName === SH.BANNER) throw new Error('Gunakan aksi khusus untuk sheet ini.');
  const sheet = getSheetOrFail_(sheetName);
  const schema = SCHEMA[sheetName];
  data = data || {};
  if (!String(data[schema.key] || '').trim() && !(schema.single && row)) {
    throw new Error('Kolom "' + schema.key + '" wajib diisi.');
  }

  if (sheetName === SH.AKRED) {
    const code = String(data['Nama PT/Program Studi'] || '').trim();
    if (!findProdiRow_(code)) throw new Error('Program studi "' + code + '" tidak ada di List_Prodi.');
    if (!String(data['Fakultas'] || '').trim()) data['Fakultas'] = fakultasOf_(code);
  }

  if (row) {
    row = assertRowUnchanged_(sheet, row, sig);
    writeRow_(sheet, row, data, false);
  } else {
    if (schema.single) throw new Error('Sheet ini hanya punya satu baris data.');
    row = findInsertRow_(sheet, headerMap_(sheet)[schema.key]);
    writeRow_(sheet, row, data, true);
  }
  return { row: row };
}

function deleteRecord_(sheetName, row, sig) {
  if (sheetName === SH.PRODI || sheetName === SH.BANNER) throw new Error('Gunakan aksi khusus untuk sheet ini.');
  const sheet = getSheetOrFail_(sheetName);
  if (SCHEMA[sheetName].single) throw new Error('Data ini tidak boleh dihapus.');
  row = assertRowUnchanged_(sheet, row, sig);
  sheet.deleteRow(row);
  return { deleted: row };
}

// =====================================================================
// 5. AKSI KHUSUS PRODI (Fakultas disimpan di List_Akreditasi seperti sebelumnya)
// =====================================================================
function findProdiRow_(code) {
  if (!code) return 0;
  const sheet = ss_().getSheetByName(SH.PRODI);
  const col = headerMap_(sheet)['Code'];
  const vals = sheet.getRange(1, col, sheet.getLastRow(), 1).getDisplayValues();
  const target = norm_(code);
  for (let i = 1; i < vals.length; i++) if (norm_(vals[i][0]) === target) return i + 1;
  return 0;
}

function akredRowsOf_(code) {
  const sheet = ss_().getSheetByName(SH.AKRED);
  const map = headerMap_(sheet);
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const vals = sheet.getRange(2, map['Nama PT/Program Studi'], last - 1, 1).getDisplayValues();
  const rows = [];
  vals.forEach((v, i) => { if (norm_(v[0]) === norm_(code)) rows.push(i + 2); });
  return rows;
}

function fakultasOf_(code) {
  const sheet = ss_().getSheetByName(SH.AKRED);
  const map = headerMap_(sheet);
  const rows = akredRowsOf_(code);
  for (let i = 0; i < rows.length; i++) {
    const f = String(sheet.getRange(rows[i], map['Fakultas']).getDisplayValue()).trim();
    if (f) return f;
  }
  return '';
}

function saveProdi_(row, sig, data) {
  data = data || {};
  const sheet = getSheetOrFail_(SH.PRODI);
  const code = String(data['Code'] || '').trim();
  const nama = String(data['Nama Prodi'] || '').trim();
  if (!code || !nama) throw new Error('Kode dan Nama Prodi wajib diisi.');

  const existing = findProdiRow_(code);
  let oldCode = '';
  if (row) {
    row = assertRowUnchanged_(sheet, row, sig);
    oldCode = String(sheet.getRange(row, headerMap_(sheet)['Code']).getDisplayValue()).trim();
    if (existing && existing !== row) throw new Error('Kode "' + code + '" sudah dipakai prodi lain.');
    writeRow_(sheet, row, data, false);
  } else {
    if (existing) throw new Error('Kode "' + code + '" sudah ada.');
    row = findInsertRow_(sheet, headerMap_(sheet)['Code']);
    writeRow_(sheet, row, data, true);
  }

  // Kode berubah -> ikut ubah kunci di List_Akreditasi agar riwayat tetap tersambung
  const akred = ss_().getSheetByName(SH.AKRED);
  const amap = headerMap_(akred);
  if (oldCode && norm_(oldCode) !== norm_(code)) {
    akredRowsOf_(oldCode).forEach(r => akred.getRange(r, amap['Nama PT/Program Studi']).setValue(code));
  }

  // Fakultas
  const fak = String(data['Fakultas'] || '').trim();
  if (fak) {
    const rows = akredRowsOf_(code);
    if (rows.length) {
      rows.forEach(r => akred.getRange(r, amap['Fakultas']).setValue(fak));
    } else {
      const r = findInsertRow_(akred, amap['Nama PT/Program Studi']);
      writeRow_(akred, r, { 'Nama PT/Program Studi': code, 'Fakultas': fak }, true);
    }
  }
  return { row: row };
}

function deleteProdi_(row, sig) {
  const sheet = getSheetOrFail_(SH.PRODI);
  row = assertRowUnchanged_(sheet, row, sig);
  const code = String(sheet.getRange(row, headerMap_(sheet)['Code']).getDisplayValue()).trim();
  const akred = ss_().getSheetByName(SH.AKRED);
  const rows = akredRowsOf_(code).sort((a, b) => b - a); // hapus dari bawah
  rows.forEach(r => akred.deleteRow(r));
  sheet.deleteRow(row);
  return { deleted: row, riwayatTerhapus: rows.length };
}

// =====================================================================
// 6. BANNER MITRA & UNGGAH DOKUMEN
// =====================================================================
function folderId_(prop) {
  const id = PropertiesService.getScriptProperties().getProperty(prop);
  if (!id) throw new Error('Folder belum di-setup (' + prop + '). Jalankan setupAplikasi().');
  return id;
}

function createFileFromUpload_(file, folderProp, allowedPrefix) {
  if (!file || !file.base64) throw new Error('Berkas tidak ditemukan.');
  const mime = String(file.mimeType || '');
  if (allowedPrefix && !allowedPrefix.some(p => mime.indexOf(p) === 0)) {
    throw new Error('Jenis berkas tidak diizinkan: ' + mime);
  }
  const bytes = Utilities.base64Decode(file.base64);
  if (bytes.length > CONFIG.MAX_UPLOAD_MB * 1024 * 1024) {
    throw new Error('Ukuran berkas melebihi ' + CONFIG.MAX_UPLOAD_MB + ' MB.');
  }
  const name = String(file.name || 'berkas').replace(/[\\/:*?"<>|]/g, '_');
  const blob = Utilities.newBlob(bytes, mime, name);
  const f = DriveApp.getFolderById(folderId_(folderProp)).createFile(blob);
  bukaAksesPublik_(f);
  return f;
}

function bukaAksesPublik_(file) {
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    console.warn('Tidak bisa membuka akses publik (kebijakan domain?): ' + e);
  }
}

function uploadDokumen_(file) {
  const f = createFileFromUpload_(file, 'DOC_FOLDER_ID', ['application/pdf', 'image/']);
  return { id: f.getId(), url: 'https://drive.google.com/file/d/' + f.getId() + '/view' };
}

function saveBanner_(row, sig, data, image) {
  data = data || {};
  const sheet = getSheetOrFail_(SH.BANNER);
  const map = headerMap_(sheet);
  if (!String(data['Nama'] || '').trim()) throw new Error('Nama mitra wajib diisi.');

  let oldFileId = '';
  if (row) {
    row = assertRowUnchanged_(sheet, row, sig);
    oldFileId = String(sheet.getRange(row, map['File ID']).getDisplayValue()).trim();
  } else if (!image && !String(data['URL Gambar'] || '').trim()) {
    throw new Error('Gambar mitra wajib diunggah.');
  }

  const clean = {
    'Nama': data['Nama'],
    'Urutan': data['Urutan'] === '' || data['Urutan'] === undefined ? '' : Number(data['Urutan']),
    'Aktif': data['Aktif'] === false || data['Aktif'] === 'Tidak' ? 'Tidak' : 'Ya'
  };

  if (image) {
    const f = createFileFromUpload_(image, 'BANNER_FOLDER_ID', ['image/']);
    clean['File ID'] = f.getId();
    clean['URL Gambar'] = 'https://drive.google.com/thumbnail?id=' + f.getId() + '&sz=w400';
  }

  if (row) {
    writeRow_(sheet, row, clean, false);
    if (image && oldFileId) trashIfInBannerFolder_(oldFileId);
  } else {
    if (clean['Urutan'] === '') clean['Urutan'] = sheet.getLastRow(); // taruh di akhir
    row = findInsertRow_(sheet, map['Nama']);
    writeRow_(sheet, row, clean, true);
  }
  // Urutan sebagai angka biasa
  sheet.getRange(row, map['Urutan']).setNumberFormat('0');
  return { row: row };
}

function deleteBanner_(row, sig) {
  const sheet = getSheetOrFail_(SH.BANNER);
  row = assertRowUnchanged_(sheet, row, sig);
  const fileId = String(sheet.getRange(row, headerMap_(sheet)['File ID']).getDisplayValue()).trim();
  sheet.deleteRow(row);
  if (fileId) trashIfInBannerFolder_(fileId);
  return { deleted: row };
}

function trashIfInBannerFolder_(fileId) {
  try {
    const f = DriveApp.getFileById(fileId);
    const folderId = folderId_('BANNER_FOLDER_ID');
    const parents = f.getParents();
    while (parents.hasNext()) {
      if (parents.next().getId() === folderId) { f.setTrashed(true); return; }
    }
  } catch (e) {
    console.warn('Gagal membuang file banner lama: ' + e);
  }
}

// =====================================================================
// 7. SETUP & MIGRASI (dijalankan SEKALI dari editor)
// =====================================================================
/**
 * Membuat folder aplikasi + spreadsheet baru, menyalin seluruh sheet dari
 * spreadsheet lama, mengganti fungsi kustom (penyebab error "Invalid argument:
 * range") dengan formula bawaan Sheets, membuat sheet Mitra_Banner, dan
 * memasang trigger pembersih cache.
 */
function setupAplikasi() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('SPREADSHEET_ID')) {
    throw new Error('Setup sudah pernah dijalankan (SPREADSHEET_ID sudah ada). ' +
      'Jika ingin mengulang, hapus properti SPREADSHEET_ID di Project Settings > Script Properties.');
  }

  const oldSS = SpreadsheetApp.openById(CONFIG.OLD_SPREADSHEET_ID);

  // 1. Folder aplikasi (pakai folder yang sudah ada jika APP_FOLDER_ID diisi)
  let root;
  if (CONFIG.APP_FOLDER_ID) {
    try {
      root = DriveApp.getFolderById(CONFIG.APP_FOLDER_ID);
      root.getName();
    } catch (e) {
      throw new Error('Folder aplikasi (CONFIG.APP_FOLDER_ID) tidak bisa dibuka. ' +
        'Pastikan akun ini punya akses Editor ke folder tersebut. Detail: ' + e.message);
    }
  } else {
    root = DriveApp.createFolder(CONFIG.APP_FOLDER_NAME);
  }
  const bannerFolder = subfolder_(root, CONFIG.BANNER_FOLDER_NAME);
  const docFolder = subfolder_(root, CONFIG.DOC_FOLDER_NAME);

  // 2. Spreadsheet baru
  const newSS = SpreadsheetApp.create(CONFIG.NEW_SPREADSHEET_NAME);
  DriveApp.getFileById(newSS.getId()).moveTo(root);
  newSS.setSpreadsheetLocale('id_ID');
  newSS.setSpreadsheetTimeZone('Asia/Jakarta');
  const defaultSheet = newSS.getSheets()[0];

  // 3. Salin semua sheet (format, link, validasi ikut tersalin)
  const pairs = [];
  oldSS.getSheets().forEach(oldSheet => {
    const copy = oldSheet.copyTo(newSS);
    copy.setName(oldSheet.getName());
    pairs.push([oldSheet, copy]);
  });
  newSS.deleteSheet(defaultSheet);

  // 4. Pasang ulang formula (referensi antar-sheet) & bekukan hasil fungsi kustom
  const CUSTOM = /AMBIL_LINK|DAPATKAN_KOLOM_TERBARU/i;
  pairs.forEach(([oldSheet, newSheet]) => {
    const lr = oldSheet.getLastRow(), lc = oldSheet.getLastColumn();
    if (lr < 1 || lc < 1) return;
    const formulas = oldSheet.getRange(1, 1, lr, lc).getFormulas();
    const disp = oldSheet.getRange(1, 1, lr, lc).getDisplayValues();
    for (let r = 0; r < lr; r++) {
      for (let c = 0; c < lc; c++) {
        const f = formulas[r][c];
        if (!f) continue;
        const cell = newSheet.getRange(r + 1, c + 1);
        if (CUSTOM.test(f)) cell.setValue(disp[r][c]); // dibekukan; List_Prodi H:K diganti di langkah 6
        else cell.setFormula(f);
      }
    }
  });

  // Sel hasil "spill" dari DAPATKAN_KOLOM_TERBARU tidak punya formula sendiri,
  // jadi ikut tersalin sebagai nilai statis -> dibersihkan di langkah 6.

  // 5. Rapikan tanggal berupa teks menjadi tanggal sungguhan
  normalisasiTanggal_(newSS.getSheetByName(SH.AKRED), ['Tahun Mulai', 'Tahun Berakhir']);
  normalisasiTanggal_(newSS.getSheetByName(SH.AKRED_PT), ['Tahun Mulai', 'Tahun Berakhir']);
  normalisasiTanggal_(newSS.getSheetByName(SH.INFO_PT), ['Tanggal Pendirian']);

  // 6. Isi kolom SK Terbaru/Predikat/Tanggal di List_Prodi (pengganti DAPATKAN_KOLOM_TERBARU)
  sinkronkanListProdi_(newSS);

  // 7. Sheet Mitra_Banner
  buatSheetBanner_(newSS, bannerFolder);

  // 8. Simpan konfigurasi
  props.setProperties({
    SPREADSHEET_ID: newSS.getId(),
    APP_FOLDER_ID: root.getId(),
    BANNER_FOLDER_ID: bannerFolder.getId(),
    DOC_FOLDER_ID: docFolder.getId()
  });

  rahasiaSesi_();
  const infoAkun = buatSheetAkun();

  // 9. Trigger: bersihkan cache setiap kali spreadsheet diedit manual
  pasangTrigger_();
  clearCache_();

  const msg = [
    'SETUP SELESAI',
    'Folder aplikasi : ' + root.getUrl(),
    'Spreadsheet baru: ' + newSS.getUrl(),
    infoAkun,
    'Langkah berikut : Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).'
  ].join('\n');
  console.log(msg);
  return msg;
}

/** Ambil subfolder berdasarkan nama, buat jika belum ada. */
function subfolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function normalisasiTanggal_(sheet, fields) {
  if (!sheet || sheet.getLastRow() < 2) return;
  const map = headerMap_(sheet);
  fields.forEach(field => {
    const col = map[field];
    if (!col) return;
    const range = sheet.getRange(2, col, sheet.getLastRow() - 1, 1);
    const vals = range.getValues();
    const formulas = range.getFormulas();
    const fmt = dateFormatForColumn_(sheet, col, -1);
    vals.forEach((v, i) => {
      if (formulas[i][0] || v[0] instanceof Date || String(v[0]).trim() === '') return;
      const d = parseTanggal_(String(v[0]));
      if (d) sheet.getRange(i + 2, col).setValue(d).setNumberFormat(fmt);
    });
  });
}

/**
 * List_Prodi kolom SK Terbaru / Predikat / Tanggal Berlaku / Tanggal Berakhir
 * diisi oleh skrip (bukan formula Sheets) dengan logika yang sama seperti
 * dashboard: ambil baris List_Akreditasi dengan kode yang sama dan tanggal
 * berakhir yang terbaca, urutkan Tahun Mulai terbaru lalu Tahun Berakhir terbaru.
 *
 * Kenapa bukan formula: formula FILTER/ISNUMBER gagal bila tanggal di
 * List_Akreditasi tersimpan sebagai teks atau hasil formula, dan pemisah
 * argumennya bergantung locale. Skrip membaca tanggal dalam format apa pun.
 *
 * Dijalankan otomatis: saat setup, setiap data diubah lewat aplikasi, dan
 * setiap spreadsheet diedit manual (trigger onSheetChange_).
 */
function sinkronkanListProdi_(ss) {
  ss = ss || ss_();
  const prodi = ss.getSheetByName(SH.PRODI);
  const akred = ss.getSheetByName(SH.AKRED);
  if (!prodi || !akred) return;
  const pm = headerMap_(prodi);
  if (!pm['Code']) throw new Error('Kolom "Code" tidak ada di ' + SH.PRODI);

  // Kelompokkan riwayat per kode prodi
  const perKode = {};
  readSheet_(akred).forEach(a => {
    const k = norm_(a['Nama PT/Program Studi']);
    if (!k || !a._iso['Tahun Berakhir']) return;
    (perKode[k] = perKode[k] || []).push(a);
  });
  Object.keys(perKode).forEach(k => perKode[k].sort((a, b) =>
    String(b._iso['Tahun Mulai'] || '').localeCompare(String(a._iso['Tahun Mulai'] || '')) ||
    String(b._iso['Tahun Berakhir'] || '').localeCompare(String(a._iso['Tahun Berakhir'] || ''))));

  const lastRow = prodi.getLastRow();
  if (lastRow < 2) return;
  const n = lastRow - 1;
  const kodes = prodi.getRange(2, pm['Code'], n, 1).getDisplayValues();
  const keDate = iso => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : '';
  };

  const kolom = [
    ['SK Terbaru', a => (a ? a['Nomor SK'] : 'Tidak ditemukan')],
    ['Predikat', a => (a ? a['Hasil Akreditasi'] : '')],
    ['Tanggal Berlaku', a => (a ? keDate(a._iso['Tahun Mulai']) : '')],
    ['Tanggal Berakhir', a => (a ? keDate(a._iso['Tahun Berakhir']) : '')]
  ].filter(k => pm[k[0]]);

  const DESKRIPSI = 'Otomatis dari List_Akreditasi - jangan diketik manual';
  kolom.forEach(([header, ambil]) => {
    const vals = kodes.map(([kode]) => {
      if (!String(kode).trim()) return [''];
      const list = perKode[norm_(kode)];
      return [ambil(list ? list[0] : null)];
    });
    const col = pm[header];
    // Bersihkan sisa formula lama di bawah data
    const max = prodi.getMaxRows();
    if (max > lastRow) prodi.getRange(lastRow + 1, col, max - lastRow, 1).clearContent();
    const range = prodi.getRange(2, col, n, 1);
    range.setValues(vals);
    if (/Tanggal/.test(header)) range.setNumberFormat('d mmmm yyyy');
  });

  // Proteksi peringatan (sekali saja)
  try {
    const ada = prodi.getProtections(SpreadsheetApp.ProtectionType.RANGE)
      .filter(p => p.getDescription() === DESKRIPSI);
    if (!ada.length) {
      kolom.forEach(([header]) => {
        prodi.getRange(2, pm[header], prodi.getMaxRows() - 1, 1).protect()
          .setDescription(DESKRIPSI).setWarningOnly(true);
      });
    }
  } catch (e) { /* abaikan */ }
}

function buatSheetBanner_(ss, bannerFolder) {
  let sheet = ss.getSheetByName(SH.BANNER);
  if (!sheet) sheet = ss.insertSheet(SH.BANNER);
  const headers = ['Urutan', 'Nama', 'File ID', 'URL Gambar', 'Aktif'];
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  sheet.setFrozenRows(1);

  const rows = BANNER_AWAL.map(([nama, oldId], i) => {
    let id = oldId;
    try {
      const copy = DriveApp.getFileById(oldId).makeCopy(nama, bannerFolder);
      bukaAksesPublik_(copy);
      id = copy.getId();
    } catch (e) {
      console.warn('Logo "' + nama + '" tidak bisa disalin, memakai file lama: ' + e);
    }
    return [i + 1, nama, id, 'https://drive.google.com/thumbnail?id=' + id + '&sz=w400', 'Ya'];
  });
  sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  sheet.getRange(2, 5, 200, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['Ya', 'Tidak'], true).build());
  sheet.autoResizeColumns(1, headers.length);
}

function pasangTrigger_() {
  const ssId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'onSheetChange_') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('onSheetChange_').forSpreadsheet(ssId).onEdit().create();
  ScriptApp.newTrigger('onSheetChange_').forSpreadsheet(ssId).onChange().create();
}

/**
 * Trigger: edit manual di spreadsheet -> kolom otomatis List_Prodi diperbarui
 * dan cache dibersihkan agar aplikasi langsung menampilkan data baru.
 */
function onSheetChange_(e) {
  clearCache_();
  const nama = e && e.range ? e.range.getSheet().getName() : '';
  if (nama && nama !== SH.PRODI && nama !== SH.AKRED) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    sinkronkanListProdi_();
  } catch (err) {
    console.warn('Sinkron List_Prodi gagal: ' + err);
  } finally {
    lock.releaseLock();
  }
}

/** Jalankan dari editor jika trigger onSheetChange_ hilang dari menu Triggers. */
function pasangUlangTrigger() {
  pasangTrigger_();
  console.log('Trigger onSheetChange_ (On edit & On change) sudah dipasang.');
}

/** Jalankan dari editor untuk memeriksa konfigurasi setelah setup. */
function cekKonfigurasi() {
  const p = PropertiesService.getScriptProperties().getProperties();
  const data = getAllData_();
  const ringkas = Object.keys(data.sheets).map(k => k + ': ' + data.sheets[k].length + ' baris').join('\n');
  let akun = '(sheet Akun belum ada - jalankan buatSheetAkun)';
  try { akun = bacaAkun_().map(a => a.username + (a.aktif ? '' : ' [nonaktif]')).join(', ') || '(kosong)'; } catch (e) { /* abaikan */ }
  const msg = 'Akun admin: ' + akun + '\n' +
    'Spreadsheet: https://docs.google.com/spreadsheets/d/' + p.SPREADSHEET_ID + '\n' + ringkas;
  console.log(msg);
  return msg;
}

/**
 * Isi ulang kolom SK Terbaru / Predikat / Tanggal Berlaku / Tanggal Berakhir di
 * List_Prodi dari List_Akreditasi. Jalankan dari editor jika isinya terlihat salah.
 */
function perbaikiFormulaProdi() {
  sinkronkanListProdi_(ss_());
  clearCache_();
  console.log('Kolom otomatis List_Prodi sudah diperbarui.');
}

// =====================================================================
// 8. UTILITAS
// =====================================================================
function parseTanggal_(s) {
  s = String(s || '').trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); // yyyy-mm-dd
  if (m) return safeDate_(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/); // dd/mm/yyyy
  if (m) return safeDate_(+m[3], +m[2] - 1, +m[1]);
  m = s.match(/^(\d{1,2})[\s\-]+([A-Za-z]+)[\s\-]+(\d{2,4})$/); // 8 Mei 2025 / 28-Jun-26
  if (m) {
    const b = BULAN_MAP[m[2].toLowerCase()];
    let y = +m[3];
    if (y < 100) y += 2000;
    if (b !== undefined) return safeDate_(y, b, +m[1]);
  }
  return null;
}

function safeDate_(y, m, d) {
  const dt = new Date(y, m, d);
  return (dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d) ? dt : null;
}

function formatTanggal_(d) {
  const z = Utilities.formatDate(d, 'Asia/Jakarta', 'yyyy-M-d').split('-');
  return Number(z[2]) + ' ' + BULAN[Number(z[1]) - 1] + ' ' + z[0];
}

function isoDate_(d) {
  return Utilities.formatDate(d, 'Asia/Jakarta', 'yyyy-MM-dd');
}

function norm_(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function rowSig_(arr) {
  return hash_(JSON.stringify(arr.map(v => String(v))));
}

function hash_(s) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8)).slice(0, 22);
}

function columnLetter_(col) {
  let s = '';
  while (col > 0) { const m = (col - 1) % 26; s = String.fromCharCode(65 + m) + s; col = Math.floor((col - 1) / 26); }
  return s;
}

// Cache dipecah per 90 KB (batas CacheService 100 KB per kunci)
function cachePut_(key, obj) {
  try {
    const s = JSON.stringify(obj);
    const size = 90000;
    const parts = {};
    const n = Math.ceil(s.length / size);
    for (let i = 0; i < n; i++) parts[key + '_' + i] = s.substr(i * size, size);
    parts[key + '_n'] = String(n);
    CacheService.getScriptCache().putAll(parts, CONFIG.CACHE_SECONDS);
  } catch (e) {
    console.warn('Cache gagal: ' + e);
  }
}

function cacheGet_(key) {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get(key + '_n') || 0);
  if (!n) return null;
  const keys = [];
  for (let i = 0; i < n; i++) keys.push(key + '_' + i);
  const got = cache.getAll(keys);
  let s = '';
  for (let i = 0; i < n; i++) { if (got[keys[i]] == null) return null; s += got[keys[i]]; }
  try { return JSON.parse(s); } catch (e) { return null; }
}

function clearCache_() {
  CacheService.getScriptCache().remove('allData_n');
}
