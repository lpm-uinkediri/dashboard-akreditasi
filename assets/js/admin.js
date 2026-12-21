/**
 * FITUR ADMIN
 * - Auth : login username & password (akun di sheet "Akun").
 * - Admin: form tambah/ubah/hapus data + pengaturan banner mitra.
 */

// =====================================================================
// 1. AUTENTIKASI (username & password)
// =====================================================================
// Server memeriksa username/password di sheet "Akun", lalu menerbitkan token
// sesi bertanda tangan. Token disimpan di sessionStorage (hilang saat tab
// ditutup) dan otomatis tidak berlaku bila password diganti/akun dinonaktifkan.
const Auth = (function () {
  const KEY = 'akreditasi_token';
  const KEY_INFO = 'akreditasi_admin_info';
  let token = null;
  let payload = null;
  let info = {};

  function decode(t) {
    try {
      let b = String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      return JSON.parse(decodeURIComponent(atob(b).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')));
    } catch (e) { return null; }
  }

  function valid() { return !!(token && payload && payload.exp * 1000 > Date.now() + 30000); }

  function terapkan() {
    const admin = valid();
    document.body.classList.toggle('is-admin', admin);
    document.getElementById('admin-email').textContent = admin ? (info.nama || payload.n || payload.u) + ' (' + payload.u + ')' : '';
    const link = document.getElementById('link-spreadsheet');
    const url = admin && info.spreadsheetUrl ? info.spreadsheetUrl : '';
    link.href = url || '#';
    link.classList.toggle('d-none', !url);
  }

  function simpan(t, result) {
    token = t; payload = decode(t);
    info = { nama: (result && result.nama) || '', username: (result && result.username) || '', spreadsheetUrl: (result && result.spreadsheetUrl) || '' };
    try { sessionStorage.setItem(KEY, t); sessionStorage.setItem(KEY_INFO, JSON.stringify(info)); } catch (e) { /* abaikan */ }
    terapkan();
  }

  function hapus() {
    token = null; payload = null; info = {};
    try { sessionStorage.removeItem(KEY); sessionStorage.removeItem(KEY_INFO); } catch (e) { /* abaikan */ }
    terapkan();
  }

  /** Dipanggil saat aplikasi dimuat: pulihkan sesi dari tab ini, lalu cek ke server. */
  function restore() {
    let t = null;
    try { t = sessionStorage.getItem(KEY); info = JSON.parse(sessionStorage.getItem(KEY_INFO) || '{}'); } catch (e) { info = {}; }
    if (t) { token = t; payload = decode(t); if (!valid()) hapus(); }
    terapkan();
    if (valid()) {
      Api.post('whoami').then(out => simpan(token, out.result)).catch(err => {
        if (err.auth) { hapus(); toast(err.message, 'warn'); renderUlang(); }
      });
    }
  }

  function status(msg, jenis) {
    const el = document.getElementById('login-status');
    el.className = 'small mt-3 text-' + (jenis || 'muted');
    el.textContent = msg || '';
  }

  function login() {
    status('');
    document.getElementById('login-password').value = '';
    const modalEl = document.getElementById('loginModal');
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
    modalEl.addEventListener('shown.bs.modal', () => {
      const u = document.getElementById('login-username');
      (u.value ? document.getElementById('login-password') : u).focus();
    }, { once: true });
  }

  async function kirimLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    if (!username || !password) { status('Username dan password wajib diisi.', 'danger'); return; }
    const btn = document.getElementById('login-submit');
    btn.disabled = true;
    document.getElementById('login-spinner').classList.remove('d-none');
    status('Memeriksa akun...', 'muted');
    try {
      const out = await Api.post('login', { username: username, password: password });
      simpan(out.result.token, out.result);
      document.getElementById('login-password').value = '';
      bootstrap.Modal.getOrCreateInstance(document.getElementById('loginModal')).hide();
      toast('Selamat datang, ' + (out.result.nama || out.result.username) + '.');
      renderUlang();
    } catch (err) {
      status(err.message, 'danger');
      document.getElementById('login-password').select();
    } finally {
      btn.disabled = false;
      document.getElementById('login-spinner').classList.add('d-none');
    }
  }

  document.getElementById('login-form').addEventListener('submit', kirimLogin);
  document.getElementById('login-toggle-pass').addEventListener('click', () => {
    const inp = document.getElementById('login-password');
    const tampil = inp.type === 'password';
    inp.type = tampil ? 'text' : 'password';
    document.querySelector('#login-toggle-pass i').className = 'fa-solid ' + (tampil ? 'fa-eye-slash' : 'fa-eye');
  });

  function logout(diam) {
    hapus();
    if (!diam) toast('Anda telah keluar dari mode admin.');
    if (/^#\/(banner|akun)/.test(location.hash)) location.hash = '#/prodi';
  }

  return {
    token: () => token,
    username: () => (payload ? payload.u : ''),
    isAdmin: valid,
    restore: restore,
    login: login,
    logout: logout,
    /** Pastikan sesi masih berlaku sebelum aksi admin. */
    ensure() {
      if (valid()) return true;
      hapus();
      toast('Sesi admin berakhir. Silakan masuk ulang.', 'warn');
      login();
      return false;
    }
  };
})();

// =====================================================================
// 2. DEFINISI FORM (nama field = nama kolom di spreadsheet)
// =====================================================================
const PERINGKAT_PRODI = ['Unggul', 'Baik Sekali', 'Baik', 'Terakreditasi', 'Terakreditasi Pertama', 'A', 'B', 'C'];
const PERINGKAT_PT = ['Unggul', 'Baik Sekali', 'Baik', 'A', 'B', 'C'];

const FORMS = {
  prodi: {
    judul: 'Program Studi', sheet: 'List_Prodi', aksi: 'saveProdi',
    fields: () => [
      { name: 'Code', label: 'Kode Prodi', required: true, col: 6,
        help: 'Contoh: "S1 Ilmu Hadis". Dipakai untuk menghubungkan riwayat akreditasi.' },
      { name: 'Nama Prodi', label: 'Nama Prodi', required: true, col: 6 },
      { name: 'Jenjang', label: 'Jenjang', type: 'datalist', options: Store.meta().jenjang, required: true, col: 6 },
      { name: 'Fakultas', label: 'Fakultas', type: 'datalist', options: Store.meta().fakultas, col: 6,
        help: 'Disimpan pada kolom Fakultas di List_Akreditasi.' },
      { name: 'SK Ijin Pendirian Prodi', label: 'Nomor SK Izin Pendirian', col: 6 },
      { name: 'Tanggal Pendirian', label: 'Tanggal SK Pendirian', type: 'date', col: 6 },
      { name: 'Link PDDIKTI', label: 'Link PDDIKTI', type: 'url', col: 12 },
      { name: 'URL File Prodi', label: 'Dokumen SK Pendirian', type: 'doc', col: 12 }
    ]
  },
  akred: {
    judul: 'Riwayat Akreditasi Prodi', sheet: 'List_Akreditasi', aksi: 'save',
    fields: () => [
      { name: 'Nama PT/Program Studi', label: 'Program Studi', type: 'select', options: Store.meta().kodeProdi, required: true, col: 12 },
      { name: 'Hasil Akreditasi', label: 'Peringkat', type: 'select', options: PERINGKAT_PRODI, required: true, col: 6 },
      { name: 'Lembaga', label: 'Lembaga Akreditasi', type: 'datalist', options: Store.meta().lembaga, required: true, col: 6 },
      { name: 'Tahun Mulai', label: 'Berlaku Mulai', type: 'date', required: true, col: 6 },
      { name: 'Tahun Berakhir', label: 'Berlaku Sampai', type: 'date', required: true, col: 6 },
      { name: 'Nomor SK', label: 'Nomor SK Akreditasi', required: true, col: 12 },
      { name: 'URL', label: 'Sertifikat Akreditasi', type: 'doc', col: 12 },
      { name: 'URL SK', label: 'SK Akreditasi', type: 'doc', col: 12 }
    ]
  },
  pt: {
    judul: 'Profil Institusi', sheet: 'Informasi_PT', aksi: 'save',
    fields: () => [
      { name: 'Nama Institusi', label: 'Nama Institusi', required: true, col: 12 },
      { name: 'SK Pendirian', label: 'Nomor SK Pendirian', col: 6 },
      { name: 'Tanggal Pendirian', label: 'Tanggal SK Pendirian', type: 'date', col: 6 },
      { name: 'Link PDDIKTI', label: 'Link PDDIKTI', type: 'url', col: 12 },
      { name: 'URL SK Pendirian', label: 'Dokumen SK Pendirian', type: 'doc', col: 12 }
    ]
  },
  akredpt: {
    judul: 'Riwayat Akreditasi Institusi', sheet: 'Akreditasi_PT', aksi: 'save',
    fields: () => [
      { name: 'Nomor SK', label: 'Nomor SK Akreditasi', required: true, col: 12 },
      { name: 'Peringkat', label: 'Peringkat', type: 'select', options: PERINGKAT_PT, required: true, col: 6 },
      { name: 'Lembaga Akreditasi', label: 'Lembaga Akreditasi', type: 'datalist', options: Store.meta().lembaga, required: true, col: 6 },
      { name: 'Tahun Mulai', label: 'Berlaku Mulai', type: 'date', required: true, col: 6 },
      { name: 'Tahun Berakhir', label: 'Berlaku Sampai', type: 'date', required: true, col: 6 },
      { name: 'URL', label: 'Sertifikat Akreditasi', type: 'doc', col: 12 },
      { name: 'URL SK', label: 'SK Akreditasi', type: 'doc', col: 12 }
    ]
  },
  instrumen: {
    judul: 'Instrumen Lembaga', sheet: 'Instrumen_Lembaga', aksi: 'save',
    fields: () => [
      { name: 'Lembaga Akreditasi', label: 'Nama Lembaga / Instrumen', required: true, col: 12,
        help: 'Contoh: "BAN-PT (Instrumen APS 5.1)" atau "LAMDIK".' },
      { name: 'Sumber Instrumen', label: 'Tautan', type: 'url', col: 12 }
    ]
  },
  akun: {
    judul: 'Akun Admin', sheet: 'Akun', aksi: 'saveAkun',
    fields: (rec) => [
      { name: 'Username', label: 'Username', required: true, col: 6,
        help: '3–30 karakter: huruf, angka, titik, garis bawah, atau minus.' },
      { name: 'Nama', label: 'Nama', col: 6 },
      { name: 'Password', label: rec ? 'Password baru' : 'Password', type: 'password', required: !rec, col: 12,
        help: rec ? 'Kosongkan jika tidak ingin mengganti password. Minimal 6 karakter.' : 'Minimal 6 karakter.' },
      { name: 'Aktif', label: 'Akun aktif', type: 'toggle', col: 12 }
    ]
  },
  banner: {
    judul: 'Mitra (Banner)', sheet: 'Mitra_Banner', aksi: 'saveBanner',
    fields: () => [
      { name: 'Nama', label: 'Nama Mitra', required: true, col: 8 },
      { name: 'Urutan', label: 'Urutan', type: 'number', col: 4, help: 'Kosongkan untuk taruh di akhir.' },
      { name: '__gambar', label: 'Gambar / Logo', type: 'image', col: 12,
        help: 'PNG/JPG/SVG/WEBP. Disarankan latar transparan. Diperkecil otomatis.' },
      { name: 'Aktif', label: 'Tampilkan di banner', type: 'toggle', col: 12 }
    ]
  }
};

// =====================================================================
// 3. MESIN FORM
// =====================================================================
const Admin = (function () {
  let ctx = null; // { kind, rec, gambar }

  function idField(name) { return 'f_' + name.replace(/[^a-zA-Z0-9]/g, '_'); }

  function nilaiAwal(field, rec, preset) {
    if (preset && field.name in preset) return preset[field.name];
    if (!rec) return field.type === 'toggle' ? 'Ya' : '';
    if (field.type === 'date') return (rec._iso && rec._iso[field.name]) || '';
    return rec[field.name] === undefined ? '' : rec[field.name];
  }

  function htmlField(f, val) {
    const id = idField(f.name);
    const req = f.required ? ' required' : '';
    const bintang = f.required ? ' <span class="text-danger">*</span>' : '';
    const help = f.help ? `<div class="form-text">${esc(f.help)}</div>` : '';
    let input = '';
    switch (f.type) {
      case 'select': {
        const opts = (f.options || []).slice();
        if (val && !opts.includes(val)) opts.unshift(val);
        input = `<select class="form-select" id="${id}" name="${esc(f.name)}"${req}>
            <option value="">-- Pilih --</option>
            ${opts.map(o => `<option value="${esc(o)}"${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}
          </select>`;
        break;
      }
      case 'datalist':
        input = `<input type="text" class="form-control" id="${id}" name="${esc(f.name)}" value="${esc(val)}" list="${id}_list" autocomplete="off"${req}>
          <datalist id="${id}_list">${(f.options || []).map(o => `<option value="${esc(o)}">`).join('')}</datalist>`;
        break;
      case 'date':
        input = `<input type="date" class="form-control" id="${id}" name="${esc(f.name)}" value="${esc(val)}"${req}>`;
        break;
      case 'password':
        input = `<input type="password" class="form-control" id="${id}" name="${esc(f.name)}" value="" autocomplete="new-password" minlength="6"${req}>`;
        break;
      case 'number':
        input = `<input type="number" class="form-control" id="${id}" name="${esc(f.name)}" value="${esc(val)}" min="0" step="1"${req}>`;
        break;
      case 'url':
        input = `<input type="url" class="form-control" id="${id}" name="${esc(f.name)}" value="${esc(val)}" placeholder="https://..."${req}>`;
        break;
      case 'doc':
        input = `<div class="input-group">
            <input type="url" class="form-control" id="${id}" name="${esc(f.name)}" value="${esc(val)}" placeholder="Tempel tautan Google Drive atau unggah PDF"${req}>
            <button type="button" class="btn btn-outline-primary" data-upload="${id}"><i class="fa-solid fa-upload me-1"></i>Unggah</button>
            <input type="file" class="d-none" id="${id}_file" accept="application/pdf,image/*">
          </div>`;
        break;
      case 'toggle':
        input = `<div class="form-check form-switch">
            <input class="form-check-input" type="checkbox" role="switch" id="${id}" name="${esc(f.name)}"${String(val).toLowerCase() !== 'tidak' ? ' checked' : ''}>
            <label class="form-check-label" for="${id}">Ya</label>
          </div>`;
        return `<div class="col-md-${f.col || 12}"><label class="form-label fw-semibold small" for="${id}">${esc(f.label)}</label>${input}${help}</div>`;
      case 'image': {
        const src = ctx && ctx.rec ? urlGambarBanner(ctx.rec) : '';
        input = `<div class="d-flex align-items-center gap-3 flex-wrap">
            <img id="${id}_preview" class="form-image-preview${src ? '' : ' d-none'}" src="${esc(src)}" alt="Pratinjau logo">
            <input type="file" class="form-control" id="${id}" accept="image/*" style="max-width: 360px;">
          </div>`;
        break;
      }
      default:
        input = `<input type="text" class="form-control" id="${id}" name="${esc(f.name)}" value="${esc(val)}"${req}>`;
    }
    return `<div class="col-md-${f.col || 12}"><label class="form-label fw-semibold small" for="${id}">${esc(f.label)}${bintang}</label>${input}${help}</div>`;
  }

  function bukaForm(kind, rec, preset) {
    if (!Auth.ensure()) return;
    const def = FORMS[kind];
    ctx = { kind: kind, rec: rec || null, gambar: null };
    const fields = def.fields(rec);
    document.getElementById('formModalLabel').innerHTML =
      `<i class="fa-solid ${rec ? 'fa-pen' : 'fa-plus'} text-primary me-2"></i>${rec ? 'Ubah' : 'Tambah'} ${esc(def.judul)}`;
    document.getElementById('form-fields').innerHTML = fields.map(f => htmlField(f, nilaiAwal(f, rec, preset))).join('');
    document.getElementById('form-error').classList.add('d-none');
    sibuk(false);

    // Unggah dokumen
    document.querySelectorAll('#form-fields [data-upload]').forEach(btn => {
      const target = btn.getAttribute('data-upload');
      const fileInput = document.getElementById(target + '_file');
      btn.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', () => unggahDokumen(fileInput, document.getElementById(target)));
    });
    // Gambar banner
    const img = document.getElementById(idField('__gambar'));
    if (img) img.addEventListener('change', () => siapkanGambar(img));

    bootstrap.Modal.getOrCreateInstance(document.getElementById('formModal')).show();
  }

  function sibuk(ya) {
    document.getElementById('form-submit').disabled = ya;
    document.getElementById('form-spinner').classList.toggle('d-none', !ya);
  }

  function tampilkanGalat(msg) {
    const el = document.getElementById('form-error');
    el.textContent = msg;
    el.classList.remove('d-none');
    el.scrollIntoView({ block: 'nearest' });
  }

  function bacaBerkas(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error('Gagal membaca berkas'));
      r.readAsDataURL(file);
    });
  }

  async function unggahDokumen(fileInput, urlInput) {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { tampilkanGalat('Ukuran berkas maksimal 10 MB.'); return; }
    if (!Auth.ensure()) return;
    overlay(true, 'Mengunggah Dokumen...', file.name);
    try {
      const dataUrl = await bacaBerkas(file);
      const out = await Api.post('uploadDokumen', {
        file: { name: file.name, mimeType: file.type || 'application/pdf', base64: dataUrl.split(',')[1] }
      });
      urlInput.value = out.result.url;
      if (out.data) terapkanDataBaru(out.data);
      toast('Dokumen berhasil diunggah ke folder aplikasi.');
    } catch (err) {
      tanganiGalat(err, true);
    } finally {
      overlay(false);
    }
  }

  /** Perkecil gambar (maks 600x240 px) dan ubah ke PNG agar ringan dan transparansi tetap terjaga. */
  async function siapkanGambar(input) {
    const file = input.files[0];
    ctx.gambar = null;
    if (!file) return;
    if (!/^image\//.test(file.type)) { tampilkanGalat('Berkas harus berupa gambar.'); return; }
    try {
      const dataUrl = await bacaBerkas(file);
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
      const w0 = img.naturalWidth || 600, h0 = img.naturalHeight || 240;
      const skala = Math.min(1, 600 / w0, 240 / h0);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w0 * skala));
      canvas.height = Math.max(1, Math.round(h0 * skala));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      const png = canvas.toDataURL('image/png');
      const nama = (document.getElementById(idField('Nama')).value || file.name).replace(/\.[^.]+$/, '');
      ctx.gambar = { name: nama + '.png', mimeType: 'image/png', base64: png.split(',')[1] };
      const prev = document.getElementById(idField('__gambar') + '_preview');
      prev.src = png;
      prev.classList.remove('d-none');
    } catch (e) {
      tampilkanGalat('Gambar tidak dapat dibaca.');
    }
  }

  function kumpulkanNilai() {
    const def = FORMS[ctx.kind];
    const data = {};
    const kosong = [];
    def.fields(ctx.rec).forEach(f => {
      if (f.type === 'image') return;
      const el = document.getElementById(idField(f.name));
      if (!el) return;
      let v = f.type === 'toggle' ? (el.checked ? 'Ya' : 'Tidak') : el.value.trim();
      if (f.required && !v) kosong.push(f.label);
      if ((f.type === 'url' || f.type === 'doc') && v && !/^https?:\/\//i.test(v)) kosong.push(f.label + ' (harus diawali https://)');
      data[f.name] = v;
    });
    if (kosong.length) throw new Error('Lengkapi isian: ' + kosong.join(', '));
    if (data['Password'] && data['Password'].length < 6) throw new Error('Password minimal 6 karakter.');
    if (data['Tahun Mulai'] && data['Tahun Berakhir'] && data['Tahun Berakhir'] < data['Tahun Mulai']) {
      throw new Error('Tanggal "Berlaku Sampai" tidak boleh sebelum "Berlaku Mulai".');
    }
    if (ctx.kind === 'banner' && !ctx.rec && !ctx.gambar) throw new Error('Pilih gambar/logo mitra.');
    return data;
  }

  async function simpan(e) {
    e.preventDefault();
    if (!ctx) return;
    let data;
    try { data = kumpulkanNilai(); } catch (err) { tampilkanGalat(err.message); return; }
    if (!Auth.ensure()) return;
    const def = FORMS[ctx.kind];
    const payload = { sheet: def.sheet, row: ctx.rec ? ctx.rec._row : null, sig: ctx.rec ? ctx.rec._sig : null, data: data };
    if (ctx.kind === 'banner') payload.image = ctx.gambar;

    sibuk(true);
    try {
      const out = await Api.post(def.aksi, payload);
      terapkanDataBaru(out.data);
      if (out.akun) { akunList = out.akun; renderAkunPage(true); }
      bootstrap.Modal.getOrCreateInstance(document.getElementById('formModal')).hide();
      toast('Data berhasil disimpan.');
      if (ctx.kind === 'akun' && out.result && out.result.diriSendiri && out.result.passwordDiganti) {
        Auth.logout(true);
        toast('Password Anda telah diganti. Silakan masuk dengan password baru.', 'warn');
        Auth.login();
        return;
      }
      if (ctx.kind === 'prodi' && halamanAktif.page === 'detail') goToPage('detail', { id: data['Code'] });
    } catch (err) {
      tanganiGalat(err, false);
    } finally {
      sibuk(false);
    }
  }

  function tanganiGalat(err, pakaiToast) {
    if (err.auth) { Auth.logout(true); Auth.login(); }
    if (pakaiToast) toast(err.message, 'error'); else tampilkanGalat(err.message);
  }

  async function hapus(aksi, rec, pesan, setelah) {
    if (!Auth.ensure()) return;
    if (!rec) { toast('Data tidak ditemukan. Muat ulang halaman.', 'error'); return; }
    if (!window.confirm(pesan)) return;
    overlay(true, 'Menghapus Data...', 'Mohon tunggu sebentar.');
    try {
      const sheet = rec.__sheet;
      const out = await Api.post(aksi, { sheet: sheet, row: rec._row, sig: rec._sig });
      terapkanDataBaru(out.data);
      if (out.akun) { akunList = out.akun; renderAkunPage(true); }
      toast('Data berhasil dihapus.');
      if (setelah) setelah(out);
    } catch (err) {
      tanganiGalat(err, true);
    } finally {
      overlay(false);
    }
  }

  function rec(el) {
    const sheet = el.getAttribute('data-sheet');
    const row = el.getAttribute('data-row');
    const r = sheet === 'Akun'
      ? (akunList || []).find(a => String(a._row) === String(row)) || null
      : Store.record(sheet, row);
    if (r) r.__sheet = sheet;
    return r;
  }

  // -------------------------------------------------------------------
  // Halaman pengaturan banner
  // -------------------------------------------------------------------
  function renderBannerPage() {
    const tbody = document.getElementById('body-banner');
    const list = Store.sheet('Mitra_Banner').filter(r => String(r['Nama'] || '').trim())
      .sort((a, b) => (parseFloat(a['Urutan']) || 9999) - (parseFloat(b['Urutan']) || 9999));
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">Belum ada mitra. Klik "Tambah Mitra".</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(r => {
      const aktif = String(r['Aktif'] || 'Ya').trim().toLowerCase() !== 'tidak';
      const src = urlGambarBanner(r);
      return `<tr>
          <td class="text-center text-muted fw-bold">${esc(r['Urutan'] || '-')}</td>
          <td class="text-center">${src ? `<img class="banner-thumb" src="${esc(src)}" alt="${esc(r['Nama'])}" loading="lazy">` : '<span class="text-muted small">-</span>'}</td>
          <td><span class="fw-bold text-dark">${esc(r['Nama'])}</span></td>
          <td class="text-center">${aktif ? '<span class="badge bg-success">Ya</span>' : '<span class="badge bg-secondary">Tidak</span>'}</td>
          <td class="text-center">
            <button type="button" class="btn btn-outline-secondary btn-admin" data-act="edit-banner" data-sheet="Mitra_Banner" data-row="${r._row}"><i class="fa-solid fa-pen"></i> Edit</button>
            <button type="button" class="btn btn-outline-danger btn-admin" data-act="del-banner" data-sheet="Mitra_Banner" data-row="${r._row}"><i class="fa-solid fa-trash"></i> Hapus</button>
          </td>
        </tr>`;
    }).join('');
  }

  // -------------------------------------------------------------------
  // Halaman kelola akun
  // -------------------------------------------------------------------
  let akunList = null;

  async function renderAkunPage(dariCache) {
    const tbody = document.getElementById('body-akun');
    if (!dariCache || !akunList) {
      if (!akunList) tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">Memuat daftar akun...</td></tr>';
      try {
        akunList = (await Api.post('listAkun')).result;
      } catch (err) {
        if (err.auth) { Auth.logout(true); Auth.login(); }
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-danger">' + esc(err.message) + '</td></tr>';
        return;
      }
    }
    if (!akunList.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">Belum ada akun.</td></tr>';
      return;
    }
    const saya = String(Auth.username()).toLowerCase();
    tbody.innerHTML = akunList.map((a, i) => {
      const diriSendiri = String(a.Username).toLowerCase() === saya;
      return `<tr>
          <td class="text-center text-muted fw-bold">${i + 1}</td>
          <td><span class="fw-bold text-dark">${esc(a.Username)}</span>${diriSendiri ? ' <span class="badge bg-primary ms-1">Anda</span>' : ''}</td>
          <td>${esc(a.Nama || '-')}</td>
          <td class="text-center">${a.Aktif === 'Ya' ? '<span class="badge bg-success">Aktif</span>' : '<span class="badge bg-secondary">Nonaktif</span>'}</td>
          <td class="text-center">
            <button type="button" class="btn btn-outline-secondary btn-admin" data-act="edit-akun" data-sheet="Akun" data-row="${a._row}"><i class="fa-solid fa-pen"></i> ${diriSendiri ? 'Ganti Password' : 'Edit'}</button>
            ${diriSendiri ? '' : `<button type="button" class="btn btn-outline-danger btn-admin" data-act="del-akun" data-sheet="Akun" data-row="${a._row}"><i class="fa-solid fa-trash"></i> Hapus</button>`}
          </td>
        </tr>`;
    }).join('');
  }

  // -------------------------------------------------------------------
  // Pengendali aksi (dipanggil dari app.js lewat data-act)
  // -------------------------------------------------------------------
  function handle(act, el) {
    switch (act) {
      case 'login': return Auth.login();
      case 'logout': return Auth.logout();

      case 'add-prodi': return bukaForm('prodi', null);
      case 'edit-prodi': {
        const r = rec(el);
        const p = Store.prodi.find(x => x.rec._row === (r && r._row));
        return bukaForm('prodi', r, { Fakultas: p && p.fakultas !== 'Lainnya' ? p.fakultas : '' });
      }
      case 'del-prodi': {
        const r = rec(el);
        const p = Store.prodi.find(x => x.rec._row === (r && r._row));
        const n = p ? p.riwayat.length : 0;
        return hapus('deleteProdi', r,
          `Hapus prodi "${r ? r['Nama Prodi'] : ''}"?\n\n${n} riwayat akreditasinya di List_Akreditasi juga akan ikut terhapus. Tindakan ini tidak bisa dibatalkan.`,
          () => goToPage('prodi'));
      }

      case 'add-akred': return bukaForm('akred', null, { 'Nama PT/Program Studi': el.getAttribute('data-code') || '' });
      case 'edit-akred': return bukaForm('akred', rec(el));
      case 'del-akred': { const r = rec(el); return hapus('delete', r, `Hapus riwayat akreditasi "${r ? r['Nomor SK'] : ''}"?`); }

      case 'edit-pt': return bukaForm('pt', rec(el));
      case 'add-akredpt': return bukaForm('akredpt', null);
      case 'edit-akredpt': return bukaForm('akredpt', rec(el));
      case 'del-akredpt': { const r = rec(el); return hapus('delete', r, `Hapus riwayat akreditasi institusi "${r ? r['Nomor SK'] : ''}"?`); }

      case 'add-instrumen': return bukaForm('instrumen', null);
      case 'edit-instrumen': return bukaForm('instrumen', rec(el));
      case 'del-instrumen': { const r = rec(el); return hapus('delete', r, `Hapus instrumen "${r ? r['Lembaga Akreditasi'] : ''}"?`); }

      case 'add-akun': return bukaForm('akun', null);
      case 'edit-akun': return bukaForm('akun', rec(el));
      case 'del-akun': { const r = rec(el); return hapus('deleteAkun', r, `Hapus akun "${r ? r.Username : ''}"? Akun ini tidak bisa lagi masuk ke aplikasi.`); }

      case 'add-banner': return bukaForm('banner', null);
      case 'edit-banner': return bukaForm('banner', rec(el));
      case 'del-banner': { const r = rec(el); return hapus('deleteBanner', r, `Hapus mitra "${r ? r['Nama'] : ''}" dari banner? Gambarnya di folder Banner Mitra ikut dibuang ke sampah.`); }
    }
  }

  document.getElementById('admin-form').addEventListener('submit', simpan);

  return { handle: handle, renderBannerPage: renderBannerPage, renderAkunPage: () => renderAkunPage(false) };
})();

// Diekspos ke window agar bisa dideteksi app.js
window.Auth = Auth;
window.Admin = Admin;
