/**
 * =====================================================================
 *  SISTEM INFORMASI AKREDITASI - LPM UIN SYEKH WASIL KEDIRI
 *  Backend Google Apps Script (API untuk frontend di GitHub Pages)
 * =====================================================================
 *  Cara pasang singkat (lengkapnya di PANDUAN.md):
 *   1. Login sebagai lpm@uinkediri.ac.id, buat proyek baru di
 *      script.google.com, tempel file ini sebagai Code.gs dan
 *      appsscript.json (Project Settings > tampilkan manifest).
 *   2. Periksa CONFIG.ALLOWED_RETURN_URLS di bawah.
 *   3. Jalankan fungsi setupAplikasi() SEKALI dari editor.
 *   4. Buat DUA deployment Web app (lihat gas/PANDUAN-GAS.md):
 *        a. Data  : Execute as "Me", Who has access "Anyone"
 *        b. Login : Execute as "User accessing the web app",
 *                   Who has access "Anyone within UIN Syekh Wasil Kediri"
 *   5. Salin kedua URL /exec ke assets/js/config.js di repo GitHub.
 * =====================================================================
 */

const CONFIG = {
  // Alamat aplikasi yang boleh menerima token login (awal URL).
  // Mencegah token dikirim ke situs lain.
  ALLOWED_RETURN_URLS: ['https://lpm-uinkediri.github.io/dashboard-akreditasi/'],

  // Lama sesi admin setelah login (jam)
  SESSION_HOURS: 8,

  // Hanya email ini yang boleh menambah/mengubah/menghapus data.
  ADMIN_EMAILS: ['lpm@uinkediri.ac.id'],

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
  BANNER: 'Mitra_Banner'
};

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
    if (action === 'login') return handleLogin_(e);
    if (action === 'data') return json_({ ok: true, data: getAllData_() });
    if (action === 'ping') return json_({ ok: true, time: new Date().toISOString() });
    return json_({ ok: false, error: 'Aksi tidak dikenal: ' + action });
  } catch (err) {
    if (action === 'login') return halamanLogin_('Terjadi kesalahan', String(err.message || err), '', '');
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
    const email = verifyAdmin_(body.idToken);
    const handlers = {
      login: () => ({ email: email, spreadsheetUrl: urlSpreadsheet_() }),
      save: () => saveRecord_(body.sheet, body.row, body.sig, body.data),
      delete: () => deleteRecord_(body.sheet, body.row, body.sig),
      saveProdi: () => saveProdi_(body.row, body.sig, body.data),
      deleteProdi: () => deleteProdi_(body.row, body.sig),
      saveBanner: () => saveBanner_(body.row, body.sig, body.data, body.image),
      deleteBanner: () => deleteBanner_(body.row, body.sig),
      uploadDokumen: () => uploadDokumen_(body.file)
    };
    const fn = handlers[body.action];
    if (!fn) throw new Error('Aksi tidak dikenal: ' + body.action);

    if (body.action === 'login') return json_({ ok: true, result: fn() });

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
      return json_({ ok: true, result: result, data: getAllData_() });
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
// 2. AUTENTIKASI (login bawaan Apps Script, tanpa Google Cloud Console)
// =====================================================================
// Alur:
//  1. Tombol "Masuk Admin" membuka deployment LOGIN (Execute as: User accessing).
//     Google meminta login akun kampus seperti biasa.
//  2. handleLogin_ membaca email akun yang sedang login. Jika termasuk
//     ADMIN_EMAILS, dibuatkan token sesi bertanda tangan HMAC (berlaku
//     SESSION_HOURS jam) lalu pengguna diarahkan kembali ke aplikasi.
//  3. Setiap aksi admin mengirim token itu; verifyAdmin_ memeriksa tanda
//     tangan, masa berlaku, dan email.

function handleLogin_(e) {
  const kembali = String((e.parameter && e.parameter.return) || '');
  const izin = CONFIG.ALLOWED_RETURN_URLS.some(p => kembali.indexOf(p) === 0);
  if (!izin) {
    return halamanLogin_('Alamat kembali tidak diizinkan',
      'Alamat aplikasi belum terdaftar di CONFIG.ALLOWED_RETURN_URLS pada Code.gs.', '', '');
  }

  // Pastikan akun yang membuka halaman ini sudah menyetujui izin (termasuk izin email).
  const urlIzin = urlIzinDiperlukan_();
  if (urlIzin) {
    return halamanLogin_('Perlu persetujuan izin',
      'Akun Anda belum menyetujui izin aplikasi ini (termasuk membaca alamat email untuk login). ' +
      'Klik tombol di bawah, centang SEMUA izin yang diminta, lalu klik "Masuk Admin" lagi di aplikasi.',
      urlIzin, 'Berikan izin');
  }

  let email = '';
  try {
    email = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  } catch (err) {
    return halamanLogin_('Izin email belum diberikan',
      'Jalankan fungsi izinkanLogin dari editor Apps Script (login sebagai akun admin), ' +
      'centang semua izin saat diminta, lalu coba lagi. Detail: ' + err.message, kembali, '');
  }
  if (!email) {
    return halamanLogin_('Akun tidak terbaca',
      'Pastikan tautan login memakai deployment "Execute as: User accessing the web app" ' +
      'dan Anda sudah masuk dengan akun Google kampus.', kembali, '');
  }
  const admins = CONFIG.ADMIN_EMAILS.map(a => a.toLowerCase());
  if (admins.indexOf(email) === -1) {
    return halamanLogin_('Bukan akun admin',
      'Anda sedang masuk sebagai ' + email + '. Hanya ' + CONFIG.ADMIN_EMAILS.join(', ') +
      ' yang dapat mengubah data. Jika browser ini login dengan beberapa akun Google, ' +
      'gunakan jendela Samaran/Incognito atau profil browser terpisah yang hanya login akun LPM, ' +
      'lalu klik "Masuk Admin" lagi.', kembali, '');
  }

  const token = buatToken_(email);
  const tujuan = kembali.split('#')[0] + '#login=' + encodeURIComponent(token);
  return halamanLogin_('Berhasil masuk', 'Masuk sebagai ' + email + '.', tujuan, 'Lanjutkan ke aplikasi');
}

/** URL persetujuan jika akun yang sedang mengakses belum menyetujui semua izin; '' jika sudah. */
function urlIzinDiperlukan_() {
  try {
    let info;
    try {
      info = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL,
        ['https://www.googleapis.com/auth/userinfo.email']);
    } catch (e) {
      info = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL);
    }
    if (info.getAuthorizationStatus() === ScriptApp.AuthorizationStatus.REQUIRED) {
      return info.getAuthorizationUrl() || '';
    }
  } catch (e) {
    console.warn('Cek otorisasi gagal: ' + e);
  }
  return '';
}

/**
 * Jalankan dari editor (sebagai akun admin) untuk menyetujui izin membaca email.
 * Saat layar izin Google muncul, pastikan SEMUA izin dicentang.
 */
function izinkanLogin() {
  const email = Session.getActiveUser().getEmail();
  console.log('Izin email aktif. Akun terbaca: ' + (email || '(kosong)'));
  return email;
}

function halamanLogin_(judul, pesan, url, label) {
  const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const sukses = label === 'Lanjutkan ke aplikasi';
  const tombol = url
    ? '<a class="btn" href="' + e(url) + '" target="' + (label === 'Berikan izin' ? '_blank' : '_top') + '">' + e(label || 'Kembali ke aplikasi') + '</a>'
    : '';
  const html =
    '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' +
    'body{font-family:Segoe UI,Tahoma,sans-serif;background:#f4f6f9;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center}' +
    '.card{background:#fff;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,.08);padding:32px;max-width:440px;text-align:center}' +
    'h2{color:' + (sukses ? '#198754' : '#dc3545') + ';margin:0 0 12px}p{color:#555;line-height:1.5}' +
    '.btn{display:inline-block;margin-top:16px;background:#0d6efd;color:#fff;text-decoration:none;padding:10px 24px;border-radius:24px;font-weight:600}' +
    '.top{background:#0d233a;color:#fff;font-size:13px;padding:6px 12px;border-radius:6px;display:inline-block;margin-bottom:16px}' +
    '</style></head><body><div class="card"><div class="top">Sistem Informasi Akreditasi - LPM</div>' +
    '<h2>' + e(judul) + '</h2><p>' + e(pesan) + '</p>' + tombol + '</div></body></html>';
  return HtmlService.createHtmlOutput(html)
    .setTitle('Masuk Admin - Akreditasi LPM')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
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

function buatToken_(email) {
  const payload = { email: email, exp: Math.floor(Date.now() / 1000) + CONFIG.SESSION_HOURS * 3600 };
  const p = Utilities.base64EncodeWebSafe(JSON.stringify(payload), Utilities.Charset.UTF_8).replace(/=+$/, '');
  return 'v1.' + p + '.' + tandaTangan_(p);
}

function verifyAdmin_(token) {
  const authErr = (msg) => { const e = new Error(msg); e.isAuth = true; return e; };
  if (!token) throw authErr('Silakan masuk dengan akun Google LPM terlebih dahulu.');

  const parts = String(token).split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') throw authErr('Sesi login tidak valid. Silakan masuk ulang.');
  if (tandaTangan_(parts[1]) !== parts[2]) throw authErr('Sesi login tidak valid. Silakan masuk ulang.');

  let payload;
  try {
    let b = parts[1];
    while (b.length % 4) b += '=';
    payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
  } catch (e) {
    throw authErr('Sesi login tidak valid. Silakan masuk ulang.');
  }
  if (!payload.exp || payload.exp * 1000 < Date.now()) throw authErr('Sesi login sudah berakhir. Silakan masuk ulang.');

  const email = String(payload.email || '').toLowerCase();
  const admins = CONFIG.ADMIN_EMAILS.map(a => a.toLowerCase());
  if (admins.indexOf(email) === -1) throw authErr('Akun ' + email + ' tidak memiliki hak admin.');
  return email;
}

/** Jalankan dari editor untuk memaksa semua admin login ulang (mis. jika laptop hilang). */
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

  // 9. Trigger: bersihkan cache setiap kali spreadsheet diedit manual
  pasangTrigger_();
  clearCache_();

  const msg = [
    'SETUP SELESAI',
    'Folder aplikasi : ' + root.getUrl(),
    'Spreadsheet baru: ' + newSS.getUrl(),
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
  const msg = 'Admin: ' + CONFIG.ADMIN_EMAILS.join(', ') + '\n' +
    'Alamat aplikasi diizinkan: ' + CONFIG.ALLOWED_RETURN_URLS.join(', ') + '\n' +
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
