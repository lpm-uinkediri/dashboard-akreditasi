/**
 * SISTEM INFORMASI AKREDITASI - LPM UIN SYEKH WASIL KEDIRI
 * Logika utama tampilan: router, halaman Prodi / PT / Detail / Instrumen,
 * banner mitra, pratinjau dokumen, dan PWA.
 */

// =====================================================================
// 1. UTILITAS
// =====================================================================
const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus',
                  'September', 'Oktober', 'November', 'Desember'];

function esc(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function norm(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }

/** 'yyyy-mm-dd' -> Date lokal (akhir hari), atau null */
function isoKeDate(iso, akhirHari) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return null;
  return akhirHari ? new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59) : new Date(+m[1], +m[2] - 1, +m[3]);
}

function iso(rec, field) { return (rec && rec._iso && rec._iso[field]) || ''; }

/** Selisih kalender (tahun, bulan, hari, jam) dari a ke b. Dipakai tabel & countdown agar angkanya sama. */
function selisihKalender(a, b) {
  if (b <= a) return { th: 0, bl: 0, hr: 0, jam: 0 };
  let th = b.getFullYear() - a.getFullYear();
  let cursor = new Date(a); cursor.setFullYear(a.getFullYear() + th);
  if (cursor > b) { th--; cursor = new Date(a); cursor.setFullYear(a.getFullYear() + th); }
  let bl = 0;
  while (true) {
    const next = new Date(cursor); next.setMonth(cursor.getMonth() + 1);
    if (next > b) break;
    cursor = next; bl++;
  }
  const ms = b - cursor;
  const hr = Math.floor(ms / 86400000);
  const jam = Math.floor((ms % 86400000) / 3600000);
  return { th: th, bl: bl, hr: hr, jam: jam };
}

function konversiKeUrlPreview(url) {
  if (!url) return '';
  if (url.includes('drive.google.com') || url.includes('docs.google.com')) {
    const m = url.match(/\/d\/([a-zA-Z0-9-_]+)/) || url.match(/[?&]id=([a-zA-Z0-9-_]+)/);
    if (m && m[1]) return 'https://drive.google.com/file/d/' + m[1] + '/preview';
  }
  return url;
}

function konversiKeUrlDownload(url) {
  if (!url) return '#';
  if (url.includes('drive.google.com')) {
    const m = url.match(/\/file\/d\/([a-zA-Z0-9-_]+)/) || url.match(/[?&]id=([a-zA-Z0-9-_]+)/);
    if (m && m[1]) return 'https://drive.google.com/uc?export=download&id=' + m[1];
  }
  return url;
}

function adaLink(u) { return !!(u && String(u).trim() && String(u).trim() !== '-' && /^https?:\/\//i.test(String(u).trim())); }

function toast(pesan, jenis) {
  const area = document.getElementById('toast-area');
  const el = document.createElement('div');
  const warna = jenis === 'error' ? 'text-bg-danger' : jenis === 'warn' ? 'text-bg-warning' : 'text-bg-success';
  el.className = 'toast align-items-center border-0 ' + warna;
  el.setAttribute('role', 'alert');
  el.innerHTML = '<div class="d-flex"><div class="toast-body">' + esc(pesan) +
    '</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>';
  area.appendChild(el);
  const t = new bootstrap.Toast(el, { delay: jenis === 'error' ? 8000 : 4000 });
  el.addEventListener('hidden.bs.toast', () => el.remove());
  t.show();
}

function overlay(tampil, judul, sub) {
  const o = document.getElementById('download-overlay');
  if (!o) return;
  if (judul) document.getElementById('overlay-title').textContent = judul;
  if (sub !== undefined) document.getElementById('overlay-sub').textContent = sub;
  o.classList.toggle('d-none', !tampil);
}

function pemicuLoadingDownload() {
  overlay(true, 'Sedang Memproses Unduhan...', 'Mohon tunggu, berkas Anda sedang disiapkan.');
  setTimeout(() => overlay(false), 3500);
}

function toggleSidebar() {
  document.getElementById('appSidebar').classList.toggle('show');
  document.getElementById('sidebarBackdrop').classList.toggle('show');
}

// =====================================================================
// 2. STORE DATA
// =====================================================================
const Store = {
  raw: null,
  loadedAt: 0,
  prodi: [],

  set(data) {
    this.raw = data;
    this.prodi = hitungDaftarProdi(data);
  },

  sheet(name) { return (this.raw && this.raw.sheets && this.raw.sheets[name]) || []; },

  record(sheet, row) { return this.sheet(sheet).find(r => String(r._row) === String(row)) || null; },

  meta() {
    const akred = this.sheet('List_Akreditasi');
    const uniq = arr => [...new Set(arr.map(s => String(s || '').trim()).filter(Boolean))].sort();
    return {
      fakultas: uniq(akred.map(r => r['Fakultas'])),
      lembaga: uniq(akred.map(r => r['Lembaga'])
        .concat(this.sheet('Akreditasi_PT').map(r => r['Lembaga Akreditasi']))
        .concat(['BAN-PT', 'LAMDIK', 'LAMEMBA', 'LAMSPAK', 'LAMGAMA', 'LAMWISATA'])),
      jenjang: uniq(this.sheet('List_Prodi').map(r => r['Jenjang']).concat(['S1', 'S2', 'S3'])),
      kodeProdi: this.sheet('List_Prodi').filter(r => r['Code']).map(r => r['Code'])
    };
  }
};

/** Menyusun daftar prodi + status akreditasi terbaru langsung dari List_Akreditasi. */
function hitungDaftarProdi(data) {
  const prodiRows = (data.sheets.List_Prodi || []).filter(p => String(p['Code'] || '').trim() && String(p['Nama Prodi'] || '').trim());
  const akred = data.sheets.List_Akreditasi || [];
  const byCode = {};
  akred.forEach(a => {
    const k = norm(a['Nama PT/Program Studi']);
    if (!k) return;
    (byCode[k] = byCode[k] || []).push(a);
  });

  return prodiRows.map(p => {
    const rows = byCode[norm(p['Code'])] || [];
    const fakRow = rows.find(r => String(r['Fakultas'] || '').trim());
    const valid = rows.filter(r => iso(r, 'Tahun Berakhir'))
      .sort((a, b) => iso(b, 'Tahun Mulai').localeCompare(iso(a, 'Tahun Mulai')) ||
                      iso(b, 'Tahun Berakhir').localeCompare(iso(a, 'Tahun Berakhir')));
    const latest = valid[0];
    const riwayat = rows.filter(r => String(r['Nomor SK'] || '').trim() || iso(r, 'Tahun Berakhir'));

    return {
      rec: p,
      idProdi: String(p['Code']).trim(),
      namaProdi: p['Nama Prodi'],
      fakultas: fakRow ? fakRow['Fakultas'] : 'Lainnya',
      jenjang: p['Jenjang'],
      noSKPendirian: p['SK Ijin Pendirian Prodi'],
      tglSKPendirian: p['Tanggal Pendirian'],
      linkSKPendirian: p['URL File Prodi'] || '',
      linkPDDIKTI: p['Link PDDIKTI'] || '',
      peringkat: (latest && String(latest['Hasil Akreditasi'] || '').trim()) || 'Prodi Baru',
      noSKAkred: latest ? latest['Nomor SK'] : '-',
      tglBerlaku: latest ? latest['Tahun Mulai'] : '-',
      tglBerakhir: latest ? latest['Tahun Berakhir'] : '-',
      isoBerakhir: latest ? iso(latest, 'Tahun Berakhir') : '',
      riwayat: riwayat
    };
  });
}

async function muatData(paksa) {
  const umur = Date.now() - Store.loadedAt;
  if (!paksa && Store.raw && umur < (APP_CONFIG.REFRESH_SECONDS || 60) * 1000) return;
  try {
    const data = await Api.getData();
    Store.set(data);
    Store.loadedAt = Date.now();
    document.getElementById('offline-bar').classList.add('d-none');
    renderUlang();
  } catch (err) {
    console.error(err);
    if (!Store.raw) {
      const lokal = Api.bacaLokal();
      if (!lokal) { tampilkanGalatMuat(err); return; }
      Store.set(lokal);
      renderUlang();
    }
    // Data yang tampil berasal dari simpanan terakhir
    document.getElementById('offline-bar').classList.remove('d-none');
    if (Store.loadedAt) toast('Gagal memperbarui data: ' + err.message, 'warn');
  }
}

/** Dipanggil admin.js setelah simpan/hapus berhasil (server mengirim data terbaru). */
function terapkanDataBaru(data) {
  Store.set(data);
  Store.loadedAt = Date.now();
  renderUlang();
}

function tampilkanGalatMuat(err) {
  const html = '<div class="alert alert-danger text-center shadow-sm m-4"><i class="fa-solid fa-triangle-exclamation me-2"></i>' +
    'Gagal memuat data: ' + esc(err.message) + '</div>';
  document.getElementById('prodi-loading').innerHTML = html;
  document.getElementById('pt-content').innerHTML = html;
  document.getElementById('detail-content').innerHTML = html;
}

// =====================================================================
// 3. ROUTER (hash: #/prodi, #/pt, #/instrumen, #/detail/<kode>, #/banner)
// =====================================================================
let halamanAktif = { page: 'prodi', id: '' };

function bacaHash() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const [page, ...rest] = h.split('/');
  const valid = ['prodi', 'pt', 'instrumen', 'detail', 'banner', 'akun'];
  return { page: valid.includes(page) ? page : 'prodi', id: rest.join('/') };
}

function goToPage(page, opts) {
  const id = opts && opts.id ? opts.id : '';
  const target = '#/' + page + (id ? '/' + encodeURIComponent(id) : '');
  if (location.hash !== target) location.hash = target;
  else tampilkanHalaman();
}

function bukaDetail(kode) { goToPage('detail', { id: kode }); }

function tampilkanHalaman() {
  halamanAktif = bacaHash();
  if ((halamanAktif.page === 'banner' || halamanAktif.page === 'akun') && !Auth.isAdmin()) halamanAktif.page = 'prodi';

  document.querySelectorAll('.app-page').forEach(el => el.classList.remove('active-page'));
  document.getElementById('page-' + halamanAktif.page).classList.add('active-page');

  document.querySelectorAll('.nav-menu li').forEach(li => li.classList.remove('active'));
  const menuKey = halamanAktif.page === 'detail' ? 'prodi' : halamanAktif.page;
  const nav = document.querySelector('.nav-' + menuKey);
  if (nav) nav.classList.add('active');

  const sidebar = document.getElementById('appSidebar');
  if (sidebar.classList.contains('show')) toggleSidebar();
  window.scrollTo(0, 0);

  if (Store.raw) renderHalaman(halamanAktif.page);
  muatData(false);
}

function renderHalaman(page) {
  if (page === 'prodi') renderProdiPage();
  if (page === 'pt') renderPTPage();
  if (page === 'instrumen') renderInstrumenPage();
  if (page === 'detail') renderDetailPage(halamanAktif.id);
  if (page === 'banner' && window.Admin) Admin.renderBannerPage();
  if (page === 'akun' && window.Admin) Admin.renderAkunPage();
}

function renderUlang() {
  renderBannerFooter();
  renderHalaman(halamanAktif.page);
}

// =====================================================================
// 4. HALAMAN PRODI (DASHBOARD)
// =====================================================================
if (window.Chart && window.ChartDataLabels) Chart.register(ChartDataLabels);
let chartPieInstance = null;
let chartBarInstance = null;
let _fakultasTerisi = '';

function renderProdiPage() {
  document.getElementById('prodi-loading').style.display = 'none';
  document.getElementById('prodi-main-content').style.display = 'block';
  isiOpsiFakultas(Store.prodi);
  jalankanFilterData();
}

function klasifikasiPredikat(peringkat) {
  const p = peringkat ? String(peringkat).trim() : '';
  if (p === 'Unggul' || p === 'A') return 'Unggul';
  if (p === 'Baik Sekali' || p === 'B') return 'Baik Sekali';
  if (p === 'Baik' || p === 'C') return 'Baik';
  if (p === 'Terakreditasi') return 'Terakreditasi';
  if (p === 'Prodi Baru') return 'Prodi Baru';
  return 'Terakreditasi Pertama';
}

function hitungSisaTahun(isoBerakhir, peringkat) {
  const isProdiBaru = (peringkat && peringkat.trim().toLowerCase() === 'prodi baru') || !isoBerakhir;
  if (isProdiBaru) {
    return { sisaHari: -999999, thn: 0, isProdiBaru: true, teksHtml: '<span class="text-muted small">-</span>' };
  }
  const target = isoKeDate(isoBerakhir);
  const now = new Date();
  const hariIni = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sisaHari = Math.round((target - hariIni) / 86400000);

  if (sisaHari < 0) {
    return { sisaHari: sisaHari, thn: -1, isProdiBaru: false,
      teksHtml: '<span class="badge-kadaluarsa"><i class="fa-regular fa-circle-xmark"></i> Kadaluarsa</span>' };
  }
  const d = selisihKalender(hariIni, target);
  const totalBulan = d.th * 12 + d.bl;
  const teks = d.th < 1 ? (Math.max(totalBulan, 1) + ' Bulan Lagi') : (d.th + ' Tahun Lagi');
  return { sisaHari: sisaHari, thn: d.th, isProdiBaru: false,
    teksHtml: '<span class="badge-sisa-tahun"><i class="fa-regular fa-clock me-1"></i>' + teks + '</span>' };
}

function hitungStatistik(data) {
  const counts = { 'Unggul': 0, 'Baik Sekali': 0, 'Baik': 0, 'Terakreditasi': 0, 'Terakreditasi Pertama': 0, 'Prodi Baru': 0 };
  const total = data.length;
  data.forEach(p => { counts[klasifikasiPredikat(p.peringkat)]++; });
  const setStat = (idNum, idPct, n) => {
    document.getElementById(idNum).innerText = n;
    document.getElementById(idPct).innerText = (total > 0 ? (n / total * 100).toFixed(1) : '0.0') + '%';
  };
  setStat('stat-unggul', 'pct-unggul', counts['Unggul']);
  setStat('stat-baiksekali', 'pct-baiksekali', counts['Baik Sekali']);
  setStat('stat-baik', 'pct-baik', counts['Baik']);
  setStat('stat-terakreditasi', 'pct-terakreditasi', counts['Terakreditasi']);
  setStat('stat-pertama', 'pct-pertama', counts['Terakreditasi Pertama']);
  setStat('stat-prodibaru', 'pct-prodibaru', counts['Prodi Baru']);
}

function renderGrafik(data) {
  if (!window.Chart) return;
  const labels = ['Unggul', 'Baik Sekali', 'Baik', 'Terakreditasi', 'Terakreditasi Pertama', 'Prodi Baru'];
  const colors = ['#198754', '#0dcaf0', '#0d6efd', '#ffc107', '#6c757d', '#6f42c1'];
  const totalCounts = [0, 0, 0, 0, 0, 0];
  data.forEach(p => { totalCounts[labels.indexOf(klasifikasiPredikat(p.peringkat))]++; });

  const daftarFakultas = [...new Set(data.map(p => p.fakultas))].filter(Boolean).sort();
  const labelsBar = daftarFakultas.map(fak => {
    if (fak.includes('Ekonomi')) return ['Fakultas Ekonomi', 'dan Bisnis Islam'];
    if (fak.includes('Tarbiyah')) return ['Fakultas Tarbiyah', 'dan Ilmu Keguruan'];
    if (fak.includes('Ushuluddin')) return ['Fakultas Ushuluddin', 'dan Dakwah'];
    if (fak.includes('Syariah')) return ['Fakultas Syariah'];
    if (fak.length > 20) {
      const w = fak.split(' '); const mid = Math.ceil(w.length / 2);
      return [w.slice(0, mid).join(' '), w.slice(mid).join(' ')];
    }
    return fak;
  });
  const datasetsBar = labels.map((label, i) => ({
    label: label, backgroundColor: colors[i],
    data: daftarFakultas.map(fak => data.filter(d => d.fakultas === fak && klasifikasiPredikat(d.peringkat) === label).length)
  }));

  if (chartPieInstance) chartPieInstance.destroy();
  if (chartBarInstance) chartBarInstance.destroy();

  chartPieInstance = new Chart(document.getElementById('pieChart').getContext('2d'), {
    type: 'doughnut',
    data: { labels: labels, datasets: [{ data: totalCounts, backgroundColor: colors, borderWidth: 1 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'right', labels: { boxWidth: 12, usePointStyle: true, pointStyle: 'rect', font: { size: 10 } } },
        datalabels: {
          color: '#fff', font: { weight: 'bold', size: 10 },
          formatter: (value, ctx) => {
            const sum = ctx.chart.data.datasets[0].data.reduce((a, b) => a + b, 0);
            return value === 0 ? null : (value * 100 / sum).toFixed(1) + '%';
          }
        }
      }
    }
  });

  chartBarInstance = new Chart(document.getElementById('barChart').getContext('2d'), {
    type: 'bar',
    data: { labels: labelsBar, datasets: datasetsBar },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { font: { size: 9 }, maxRotation: 0, autoSkip: false } },
        y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }
      },
      plugins: {
        legend: { labels: { boxWidth: 10, usePointStyle: true, pointStyle: 'rect', font: { size: 9 } } },
        datalabels: { color: '#fff', font: { weight: 'bold', size: 10 }, formatter: v => (v === 0 ? null : v) }
      }
    }
  });
}

function isiOpsiFakultas(data) {
  const select = document.getElementById('select-fakultas');
  const daftar = [...new Set(data.map(p => p.fakultas))].filter(Boolean).sort();
  const kunci = daftar.join('|');
  if (kunci === _fakultasTerisi) return; // jangan reset pilihan pengguna
  const terpilih = select.value;
  select.innerHTML = '<option value="">-- Semua Fakultas --</option>' +
    daftar.map(f => '<option value="' + esc(f) + '">' + esc(f) + '</option>').join('');
  if (daftar.includes(terpilih)) select.value = terpilih;
  _fakultasTerisi = kunci;
}

function jalankanFilterData() {
  const keyword = document.getElementById('input-cari').value.toLowerCase().trim();
  const fak = document.getElementById('select-fakultas').value;
  const status = document.getElementById('select-status').value;
  const masa = document.getElementById('select-masa-berlaku').value;

  const hasil = Store.prodi.filter(p => {
    const cocokKata = String(p.namaProdi).toLowerCase().includes(keyword) || p.idProdi.toLowerCase().includes(keyword);
    const cocokFak = fak === '' || p.fakultas === fak;
    const cocokStatus = status === '' || klasifikasiPredikat(p.peringkat) === status;
    let cocokMasa = true;
    if (masa !== '') {
      const info = hitungSisaTahun(p.isoBerakhir, p.peringkat);
      // Prodi baru tidak punya masa berlaku; yang sudah kedaluwarsa ikut ditampilkan karena paling mendesak
      cocokMasa = !info.isProdiBaru && (info.sisaHari < 0 || info.thn < parseInt(masa, 10));
    }
    return cocokKata && cocokFak && cocokStatus && cocokMasa;
  });

  hasil.sort((a, b) => hitungSisaTahun(a.isoBerakhir, a.peringkat).sisaHari - hitungSisaTahun(b.isoBerakhir, b.peringkat).sisaHari);
  tampilkanTabel(hasil);
  hitungStatistik(hasil);
  renderGrafik(hasil);
}

function dapatkanBadgeKelas(peringkat) {
  switch (klasifikasiPredikat(peringkat)) {
    case 'Unggul': return 'bg-success text-white';
    case 'Baik Sekali': return 'bg-info text-dark';
    case 'Baik': return 'bg-primary text-white';
    case 'Terakreditasi': return 'bg-warning text-dark';
    case 'Prodi Baru': return 'badge-prodi-baru';
    default: return 'bg-secondary text-white';
  }
}

function tampilkanTabel(data) {
  const tbody = document.getElementById('body-tabel');
  if (data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="text-center py-4 text-muted">Tidak ditemukan program studi yang cocok dengan pencarian.</td></tr>';
    return;
  }
  tbody.innerHTML = data.map((row, index) => {
    const info = hitungSisaTahun(row.isoBerakhir, row.peringkat);
    const btnPDDIKTI = adaLink(row.linkPDDIKTI)
      ? '<a href="' + esc(row.linkPDDIKTI) + '" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-primary fw-semibold px-2 py-1" style="font-size: 0.75rem;">PDDIKTI</a>'
      : '<button class="btn btn-sm btn-secondary fw-semibold px-2 py-1 disabled" disabled style="font-size: 0.75rem; opacity: 0.65;">PDDIKTI</button>';
    const kode = esc(row.idProdi);
    const badge = dapatkanBadgeKelas(row.peringkat);

    return `
      <tr>
        <td class="text-center text-muted fw-semibold">${index + 1}</td>
        <td class="text-start">
          <div class="fw-bold text-dark text-break mb-1" style="font-size: 0.88rem;">
            <span class="d-none d-md-inline">${esc(row.namaProdi)}</span>
            <a href="#/detail/${encodeURIComponent(row.idProdi)}" class="d-md-none text-primary text-decoration-none fw-bold me-1" style="font-size: 0.88rem;">
              ${esc(row.namaProdi)} <i class="fa-solid fa-arrow-up-right-from-square ms-1" style="font-size: 0.65rem;"></i>
            </a>
            <span class="badge bg-light text-dark border ms-1" style="font-size: 0.65rem; vertical-align: middle;">${esc(row.jenjang)}</span>
          </div>
          <div class="d-flex d-md-none justify-content-between align-items-center gap-2 mt-1">
            <span class="text-secondary" style="font-size: 0.68rem;">
              <i class="fa-solid fa-hand-pointer text-primary me-1"></i>Ketuk nama prodi untuk lihat detail
            </span>
            <div class="text-nowrap ms-auto">${btnPDDIKTI}</div>
          </div>
          <div class="border-top pt-2 mt-2 d-md-none">
            <div class="d-flex align-items-center gap-2 flex-nowrap" style="font-size: 0.8rem;">
              <span class="fw-semibold text-secondary text-nowrap m-0">Akreditasi:</span>
              <div style="min-width: 105px;" class="d-flex align-items-center">
                <span class="badge badge-akred ${badge} text-wrap m-0">${esc(row.peringkat)}</span>
              </div>
              <div class="d-inline-block text-wrap text-center" style="max-width: 100%;">${info.teksHtml}</div>
            </div>
          </div>
        </td>
        <td class="text-center d-none d-lg-table-cell"><span class="text-secondary fw-semibold">${esc(row.fakultas)}</span></td>
        <td class="text-center d-none d-md-table-cell"><span class="badge bg-light text-dark border px-2 py-1">${esc(row.jenjang)}</span></td>
        <td class="text-center d-none d-md-table-cell"><span class="badge badge-akred ${badge}">${esc(row.peringkat)}</span></td>
        <td class="text-center d-none d-md-table-cell"><small class="text-dark">${esc(row.tglBerakhir || '-')}</small></td>
        <td class="text-center d-none d-md-table-cell">${info.teksHtml}</td>
        <td class="text-center d-none d-md-table-cell">${btnPDDIKTI}</td>
        <td class="text-center d-none d-md-table-cell">
          <a href="#/detail/${encodeURIComponent(row.idProdi)}" class="btn btn-sm btn-primary btn-detail shadow-sm fw-semibold" title="Detail ${kode}">
            <i class="fa-solid fa-circle-info"></i><span class="d-none d-sm-inline ms-1">Detail</span>
          </a>
        </td>
      </tr>`;
  }).join('');
}

// =====================================================================
// 5. KOMPONEN BERSAMA: TOMBOL DOKUMEN, TABEL RIWAYAT, COUNTDOWN
// =====================================================================
function tombolDokumen(namaDokumen, link, kecil) {
  if (!adaLink(link)) return '<span class="text-muted small">-</span>';
  const cls = kecil ? 'btn btn-xs btn-action' : 'btn btn-sm rounded-circle';
  return `
    <div class="d-inline-flex gap-1">
      <button type="button" data-act="preview" data-name="${esc(namaDokumen)}" data-url="${esc(link)}" class="${cls} btn-outline-primary" title="Pratinjau"><i class="fa-solid fa-eye"></i></button>
      <a href="${esc(konversiKeUrlDownload(link))}" target="_blank" rel="noopener" data-act="download" class="${cls} btn-outline-success" title="Unduh"><i class="fa-solid fa-download"></i></a>
    </div>`;
}

function tombolDokumenMobile(label, namaDokumen, link, warna) {
  if (!adaLink(link)) return '<span class="text-muted small d-block text-center py-1">-</span>';
  return `<button type="button" data-act="preview" data-name="${esc(namaDokumen)}" data-url="${esc(link)}" class="btn btn-sm btn-outline-${warna} w-100 py-1 px-2 fw-semibold" style="font-size: 0.72rem;">
            <i class="fa-solid fa-eye me-1"></i>${esc(label)}
          </button>`;
}

function tombolAdminBaris(actEdit, actDel, sheet, row) {
  return `<div class="admin-only">
      <div class="d-flex justify-content-center gap-1 mt-2">
        <button type="button" class="btn btn-outline-secondary btn-admin" data-act="${actEdit}" data-sheet="${sheet}" data-row="${row}"><i class="fa-solid fa-pen"></i> Edit</button>
        <button type="button" class="btn btn-outline-danger btn-admin" data-act="${actDel}" data-sheet="${sheet}" data-row="${row}"><i class="fa-solid fa-trash"></i> Hapus</button>
      </div>
    </div>`;
}

/**
 * Baris riwayat akreditasi (PT dan Prodi memakai format yang sama).
 * items: [{rec, noSK, peringkat, tglMulai, tglBerakhir, isoBerakhir, lembaga, linkSertifikat, linkSK}]
 */
function barisRiwayat(items, sheet, actEdit, actDel) {
  const now = Date.now();
  return items.map((row, index) => {
    const berakhir = isoKeDate(row.isoBerakhir, true);
    const aktif = index === 0 && berakhir && berakhir.getTime() >= now;
    const badgeAktif = aktif
      ? '<span class="badge bg-success rounded-pill px-2 py-1 ms-md-2" style="font-size: 0.68rem;"><i class="fa-solid fa-circle-check me-1"></i>Aktif</span>'
      : '';
    const badge = dapatkanBadgeKelas(row.peringkat);
    const admin = tombolAdminBaris(actEdit, actDel, sheet, row.rec._row);
    return `
      <tr>
        <td class="text-muted text-center align-middle fw-semibold" style="font-size: 0.85rem;">${index + 1}</td>
        <td class="align-middle">
          <div class="d-none d-md-flex align-items-center">
            <span class="fw-bold">${esc(row.noSK || '-')}</span> ${badgeAktif}
          </div>
          <div class="d-md-none py-1">
            <div class="fw-bold text-dark pb-2 mb-2 border-bottom" style="font-size: 0.8rem; word-break: keep-all; overflow-wrap: anywhere;">${esc(row.noSK || '-')}</div>
            <div class="d-flex justify-content-between align-items-center gap-2 mb-1" style="font-size: 0.78rem;">
              <span class="text-muted"><i class="fa-regular fa-calendar-alt me-1"></i>${esc(row.tglMulai || '-')} s.d <strong>${esc(row.tglBerakhir || '-')}</strong></span>
              <div class="flex-shrink-0">${badgeAktif}</div>
            </div>
            <div class="d-flex justify-content-between align-items-center gap-2" style="font-size: 0.78rem;">
              <span class="text-secondary fw-semibold"><i class="fa-solid fa-building-flag me-1"></i>${esc(row.lembaga || '-')}</span>
              <span class="badge badge-akred ${badge} flex-shrink-0" style="font-size: 0.75rem;">${esc(row.peringkat || '-')}</span>
            </div>
            <div class="d-flex gap-2 mt-2 pt-2 border-top">
              <div class="flex-fill">${tombolDokumenMobile('Sertifikat', 'Sertifikat (' + (row.peringkat || '-') + ')', row.linkSertifikat, 'primary')}</div>
              <div class="flex-fill">${tombolDokumenMobile('SK', 'SK Akred ' + (row.noSK || ''), row.linkSK, 'secondary')}</div>
            </div>
            ${admin}
          </div>
        </td>
        <td class="small text-center align-middle d-none d-md-table-cell">${esc(row.tglMulai || '-')} s.d<br><strong>${esc(row.tglBerakhir || '-')}</strong></td>
        <td class="text-center align-middle d-none d-md-table-cell"><span class="badge badge-akred ${badge}">${esc(row.peringkat || '-')}</span></td>
        <td class="text-center align-middle small d-none d-md-table-cell">${esc(row.lembaga || '-')}</td>
        <td class="text-center align-middle d-none d-md-table-cell">
          <div class="d-flex justify-content-center align-items-center gap-3">
            <div class="text-center">
              <div class="text-muted mb-1" style="font-size: 0.65rem; font-weight: 600;">SERTIFIKAT</div>
              ${tombolDokumen('Sertifikat (' + (row.peringkat || '-') + ')', row.linkSertifikat, true)}
            </div>
            <div class="text-center">
              <div class="text-muted mb-1" style="font-size: 0.65rem; font-weight: 600;">SK</div>
              ${tombolDokumen('SK Akred ' + (row.noSK || ''), row.linkSK, true)}
            </div>
          </div>
          ${admin}
        </td>
      </tr>`;
  }).join('');
}

function urutkanRiwayat(items) {
  return items.sort((a, b) => (b.isoBerakhir || '').localeCompare(a.isoBerakhir || ''));
}

let _countdownInterval = null;
function mulaiCountdown(isoBerakhir, ids) {
  if (_countdownInterval) { clearInterval(_countdownInterval); _countdownInterval = null; }
  const target = isoKeDate(isoBerakhir, true);
  if (!target) return;
  const tick = () => {
    const els = ids.map(id => document.getElementById(id));
    if (els.some(e => !e)) { clearInterval(_countdownInterval); _countdownInterval = null; return; }
    const d = selisihKalender(new Date(), target);
    [d.th, d.bl, d.hr, d.jam].forEach((v, i) => { els[i].innerText = String(v).padStart(2, '0'); });
  };
  tick();
  _countdownInterval = setInterval(tick, 60000);
}

// =====================================================================
// 6. HALAMAN AKREDITASI PT
// =====================================================================
function renderPTPage() {
  const info = Store.sheet('Informasi_PT')[0] || null;
  const container = document.getElementById('pt-content');
  if (!info) {
    container.innerHTML = '<div class="alert alert-danger text-center shadow-sm" role="alert"><i class="fa-solid fa-triangle-exclamation me-2"></i> Data Institusi tidak ditemukan di database.</div>';
    return;
  }

  const riwayat = urutkanRiwayat(Store.sheet('Akreditasi_PT').map(a => ({
    rec: a,
    noSK: a['Nomor SK'], peringkat: a['Peringkat'] || a['Hasil Akreditasi'],
    tglMulai: a['Tahun Mulai'], tglBerakhir: a['Tahun Berakhir'], isoBerakhir: iso(a, 'Tahun Berakhir'),
    lembaga: a['Lembaga Akreditasi'] || a['Lembaga'], linkSertifikat: a['URL'], linkSK: a['URL SK']
  })));
  const aktif = riwayat[0] && isoKeDate(riwayat[0].isoBerakhir, true) && isoKeDate(riwayat[0].isoBerakhir, true) >= new Date() ? riwayat[0] : null;

  const linkPDDIKTI = adaLink(info['Link PDDIKTI'])
    ? `<a href="${esc(info['Link PDDIKTI'])}" target="_blank" rel="noopener" class="text-primary text-decoration-none fw-bold">Kunjungi PDDIKTI <i class="fa-solid fa-arrow-up-right-from-square small ms-1"></i></a>`
    : '-';
  const rows = riwayat.length
    ? barisRiwayat(riwayat, 'Akreditasi_PT', 'edit-akredpt', 'del-akredpt')
    : '<tr><td colspan="6" class="text-center text-muted py-4">Belum memiliki riwayat sertifikasi akreditasi institusi yang terekam.</td></tr>';

  container.innerHTML = `
    <div class="row g-4 mb-4">
      <div class="col-lg-7">
        <div class="card border-0 shadow-sm p-4 h-100" style="border-radius: 16px; background: white;">
          <div class="mb-3 d-flex justify-content-between align-items-start">
            <span class="badge bg-success px-3 py-2 rounded-3 fs-6">Institusi</span>
            <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill admin-only" data-act="edit-pt" data-sheet="Informasi_PT" data-row="${info._row}"><i class="fa-solid fa-pen me-1"></i>Edit Profil</button>
          </div>
          <h3 class="fw-bold text-dark mb-4">${esc(info['Nama Institusi'] || 'Data Institusi Belum Diisi')}</h3>
          <div class="row g-3">
            <div class="col-md-8">
              <div class="d-flex align-items-start mb-3">
                <i class="fa-solid fa-file-lines text-muted fs-5 me-3 mt-1"></i>
                <div><div class="text-muted small">SK Izin Pendirian</div><div class="fw-bold text-dark">${esc(info['SK Pendirian'] || '-')}</div></div>
              </div>
              <div class="d-flex align-items-start">
                <i class="fa-solid fa-link text-muted fs-5 me-3 mt-1"></i>
                <div><div class="text-muted small">Laman PDDIKTI</div><div>${linkPDDIKTI}</div></div>
              </div>
            </div>
            <div class="col-md-4">
              <div class="d-flex align-items-start mb-3">
                <i class="fa-regular fa-calendar-check text-muted fs-5 me-3 mt-1"></i>
                <div><div class="text-muted small">Tanggal SK Pendirian</div><div class="fw-bold text-dark">${esc(info['Tanggal Pendirian'] || '-')}</div></div>
              </div>
              <div class="d-flex align-items-start">
                <i class="fa-solid fa-file-pdf text-muted fs-5 me-3 mt-1"></i>
                <div><div class="text-muted small">Dokumen Pendirian</div><div class="mt-1">${tombolDokumen('SK Pendirian', info['URL SK Pendirian'], true)}</div></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="col-lg-5">
        <div class="card border-0 shadow-sm p-4 h-100 d-flex flex-column justify-content-between" style="border-radius: 16px; background: white;">
          <div>
            <div class="text-center fw-bold text-dark text-uppercase mb-2" style="letter-spacing: 0.5px;">
              <i class="fa-solid fa-hourglass-half text-primary me-2"></i>WAKTU MENUJU HABIS AKREDITASI
            </div>
            <div class="text-center mb-3">
              <div class="text-muted small">Akreditasi berlaku sampai</div>
              <div class="fw-bold text-dark fs-6 mt-1"><i class="fa-regular fa-calendar me-1"></i> ${esc(aktif ? aktif.tglBerakhir : '-')}</div>
            </div>
            <div class="row g-2 text-center my-3">
              ${['years:TAHUN', 'months:BULAN', 'days:HARI', 'hours:JAM'].map(x => {
                const [id, label] = x.split(':');
                return `<div class="col-3"><div class="border rounded-3 p-2 bg-light"><div class="fs-3 fw-bold text-primary" id="cd-${id}">00</div><div class="text-muted fw-bold" style="font-size: 0.65rem;">${label}</div></div></div>`;
              }).join('')}
            </div>
          </div>
          <div class="text-center py-2 px-3 rounded-3 mt-3" style="background-color: #fde8e8; color: #e53e3e; font-size: 0.85rem; font-weight: 500;">
            Sebelum habis masa akreditasi terbaru
          </div>
        </div>
      </div>
    </div>

    <div class="card shadow-sm border-0 mb-4" style="border-radius: 16px; overflow: hidden;">
      <div class="card-header bg-white py-3 border-bottom-0 d-flex justify-content-between align-items-center">
        <h5 class="mb-0 text-dark fw-bold"><i class="fa-solid fa-clock-rotate-left me-2"></i>Rekam Jejak Akreditasi Institusi</h5>
        <button type="button" class="btn btn-sm btn-success rounded-pill px-3 fw-semibold admin-only" data-act="add-akredpt"><i class="fa-solid fa-plus me-1"></i>Tambah Riwayat</button>
      </div>
      <div class="table-responsive p-3 pt-0">
        <table class="table table-hover align-middle mb-0" style="border: 1px solid #e3e6f0;">
          <thead class="table-light text-uppercase text-muted" style="font-size: 0.75rem;">
            <tr>
              <th class="align-middle text-center" style="width: 6%;">No</th>
              <th class="align-middle"><span class="d-none d-md-inline">Nomor SK Akreditasi</span><span class="d-md-none">Akreditasi</span></th>
              <th class="align-middle text-center d-none d-md-table-cell" style="width: 15%;">Masa Berlaku</th>
              <th class="align-middle text-center d-none d-md-table-cell" style="width: 12%;">Peringkat</th>
              <th class="align-middle text-center d-none d-md-table-cell" style="width: 12%;">Lembaga</th>
              <th class="align-middle text-center d-none d-md-table-cell" style="width: 25%;">Aksi Dokumen</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;

  if (aktif) mulaiCountdown(aktif.isoBerakhir, ['cd-years', 'cd-months', 'cd-days', 'cd-hours']);
}

// =====================================================================
// 7. HALAMAN DETAIL PRODI
// =====================================================================
function renderDetailPage(kode) {
  const container = document.getElementById('detail-content');
  const data = Store.prodi.find(p => norm(p.idProdi) === norm(kode));
  if (!data) {
    container.innerHTML = '<div class="alert alert-danger text-center shadow-sm" role="alert"><i class="fa-solid fa-triangle-exclamation me-2"></i> Data Program Studi tidak ditemukan di database.</div>' +
      '<div class="text-center"><a href="#/prodi" class="btn btn-back px-3"><i class="fa-solid fa-arrow-left me-1"></i> Kembali ke daftar prodi</a></div>';
    return;
  }

  const riwayat = urutkanRiwayat(data.riwayat.map(a => ({
    rec: a,
    noSK: a['Nomor SK'], peringkat: a['Hasil Akreditasi'],
    tglMulai: a['Tahun Mulai'], tglBerakhir: a['Tahun Berakhir'], isoBerakhir: iso(a, 'Tahun Berakhir'),
    lembaga: a['Lembaga'] || a['Lembaga Akreditasi'], linkSertifikat: a['URL'], linkSK: a['URL SK']
  })));
  const terbaru = riwayat[0] || null;

  const linkPDDIKTI = adaLink(data.linkPDDIKTI)
    ? `<a href="${esc(data.linkPDDIKTI)}" target="_blank" rel="noopener" class="text-decoration-none">Buka Laman <i class="fa-solid fa-arrow-up-right-from-square small ms-1"></i></a>`
    : '-';
  const rows = riwayat.length
    ? barisRiwayat(riwayat, 'List_Akreditasi', 'edit-akred', 'del-akred')
    : '<tr><td colspan="6" class="text-center text-muted py-4">Belum memiliki riwayat sertifikasi akreditasi yang terekam.</td></tr>';

  const infoItem = (ikon, label, nilai, mb) => `
    <div class="d-flex${mb ? ' mb-3' : ''}">
      <div class="text-muted me-2" style="width: 25px;"><i class="${ikon}"></i></div>
      <div><small class="text-muted d-block">${label}</small><span class="fw-bold text-dark">${nilai}</span></div>
    </div>`;

  container.innerHTML = `
    <div class="row g-4 mb-4">
      <div class="col-xl-7">
        <div class="card shadow-sm border-0 h-100 p-4" style="border-radius: 12px;">
          <div class="d-flex justify-content-between align-items-start mb-3">
            <span class="badge bg-primary px-3 py-2 fs-6" style="width: fit-content; border-radius: 8px;">${esc(data.jenjang)}</span>
            <div class="admin-only">
              <div class="d-flex gap-1">
                <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill" data-act="edit-prodi" data-sheet="List_Prodi" data-row="${data.rec._row}"><i class="fa-solid fa-pen me-1"></i>Edit Prodi</button>
                <button type="button" class="btn btn-sm btn-outline-danger rounded-pill" data-act="del-prodi" data-sheet="List_Prodi" data-row="${data.rec._row}"><i class="fa-solid fa-trash"></i></button>
              </div>
            </div>
          </div>
          <h3 class="fw-bold text-dark mb-4">${esc(data.namaProdi)}</h3>
          <div class="row g-3">
            <div class="col-md-6">
              ${infoItem('fa-solid fa-building-columns', 'Fakultas', esc(data.fakultas), true)}
              ${infoItem('fa-solid fa-graduation-cap', 'Jenjang Pendidikan', esc(data.jenjang), true)}
              ${infoItem('fa-solid fa-link', 'Laman PDDIKTI', linkPDDIKTI, false)}
            </div>
            <div class="col-md-6">
              ${infoItem('fa-solid fa-file-contract', 'SK Izin Pendirian', esc(data.noSKPendirian || '-'), true)}
              ${infoItem('fa-regular fa-calendar-check', 'Tanggal SK Pendirian', esc(data.tglSKPendirian || '-'), true)}
              <div class="d-flex">
                <div class="text-muted me-2" style="width: 25px;"><i class="fa-solid fa-file-pdf"></i></div>
                <div><small class="text-muted d-block mb-1">Dokumen Pendirian</small>${tombolDokumen('SK Pendirian', data.linkSKPendirian, false)}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="col-xl-5">
        <div class="countdown-wrapper">
          <h6 class="fw-bold text-dark mb-3 text-center"><i class="fa-solid fa-hourglass-half text-primary me-2"></i>WAKTU MENUJU HABIS AKREDITASI</h6>
          <div class="text-center mb-3">
            <small class="text-muted d-block">Akreditasi berlaku sampai</small>
            <span class="fw-bold text-dark"><i class="fa-regular fa-calendar me-1"></i> ${esc(terbaru ? terbaru.tglBerakhir : '-')}</span>
          </div>
          <div class="d-flex justify-content-between gap-2 mb-4">
            <div class="cd-box"><div class="cd-num" id="cd-tahun">00</div><div class="cd-label">Tahun</div></div>
            <div class="cd-box"><div class="cd-num" id="cd-bulan">00</div><div class="cd-label">Bulan</div></div>
            <div class="cd-box"><div class="cd-num" id="cd-hari">00</div><div class="cd-label">Hari</div></div>
            <div class="cd-box"><div class="cd-num" id="cd-jam">00</div><div class="cd-label">Jam</div></div>
          </div>
          <div class="alert alert-danger text-center p-2 mb-0" style="font-size: 0.8rem; background-color: #fee2e2; border: none; color: #dc3545; border-radius: 8px;">
            Sebelum habis masa akreditasi terbaru
          </div>
        </div>
      </div>
    </div>

    <div class="card shadow-sm border-0 mb-4" style="border-radius: 12px;">
      <div class="card-header bg-white py-3 border-bottom-0 d-flex justify-content-between align-items-center">
        <h6 class="mb-0 text-secondary fw-bold text-uppercase"><i class="fa-solid fa-clock-rotate-left me-2"></i>Rekam Jejak &amp; Riwayat Akreditasi</h6>
        <button type="button" class="btn btn-sm btn-success rounded-pill px-3 fw-semibold admin-only" data-act="add-akred" data-code="${esc(data.idProdi)}"><i class="fa-solid fa-plus me-1"></i>Tambah Riwayat</button>
      </div>
      <div class="table-responsive p-3 pt-0">
        <table class="table table-hover align-middle mb-0" style="border: 1px solid #e3e6f0;">
          <thead class="table-light text-uppercase text-muted" style="font-size: 0.75rem;">
            <tr>
              <th class="align-middle text-center" style="width: 6%;">No</th>
              <th class="align-middle"><span class="d-none d-md-inline">Nomor SK Akreditasi</span><span class="d-md-none">Akreditasi</span></th>
              <th class="align-middle text-center d-none d-md-table-cell" style="width: 15%;">Masa Berlaku</th>
              <th class="align-middle text-center d-none d-md-table-cell" style="width: 12%;">Peringkat</th>
              <th class="align-middle text-center d-none d-md-table-cell" style="width: 12%;">Lembaga</th>
              <th class="align-middle text-center d-none d-md-table-cell" style="width: 25%;">Aksi Dokumen</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;

  if (terbaru && terbaru.isoBerakhir) mulaiCountdown(terbaru.isoBerakhir, ['cd-tahun', 'cd-bulan', 'cd-hari', 'cd-jam']);
}

// =====================================================================
// 8. HALAMAN INSTRUMEN
// =====================================================================
function renderInstrumenPage() {
  const tbody = document.getElementById('body-instrumen');
  const data = Store.sheet('Instrumen_Lembaga').filter(r => String(r['Lembaga Akreditasi'] || '').trim());
  if (!data.length) {
    tbody.innerHTML = '<tr><td colspan="3" class="text-center py-4 text-muted">Belum ada data instrumen lembaga yang ditambahkan.</td></tr>';
    return;
  }
  tbody.innerHTML = data.map((item, i) => {
    const link = item['Sumber Instrumen'] || item['Link'] || item['Tautan'];
    const tombol = adaLink(link)
      ? `<a href="${esc(link)}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-primary rounded-pill px-3 fw-semibold shadow-sm">Kunjungi Situs <i class="fa-solid fa-arrow-up-right-from-square ms-1 small"></i></a>`
      : '<span class="text-muted small">Tautan Belum Tersedia</span>';
    return `
      <tr>
        <td class="text-center text-muted fw-bold">${i + 1}</td>
        <td><span class="fw-bold text-dark fs-6">${esc(item['Lembaga Akreditasi'])}</span></td>
        <td class="text-center">${tombol}${tombolAdminBaris('edit-instrumen', 'del-instrumen', 'Instrumen_Lembaga', item._row)}</td>
      </tr>`;
  }).join('');
}

// =====================================================================
// 9. BANNER MITRA (FOOTER)
// =====================================================================
function urlGambarBanner(rec) {
  const id = String(rec['File ID'] || '').trim();
  if (id) return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w400';
  return String(rec['URL Gambar'] || '').trim();
}

function bannerAktif() {
  return Store.sheet('Mitra_Banner')
    .filter(r => String(r['Nama'] || '').trim() && String(r['Aktif'] || 'Ya').trim().toLowerCase() !== 'tidak' && urlGambarBanner(r))
    .sort((a, b) => (parseFloat(a['Urutan']) || 9999) - (parseFloat(b['Urutan']) || 9999));
}

let _bannerKey = '';
function renderBannerFooter() {
  const list = bannerAktif();
  const key = list.map(r => r['Nama'] + urlGambarBanner(r)).join('|');
  if (key === _bannerKey) return; // hindari animasi melompat bila tidak berubah
  _bannerKey = key;
  const el = document.getElementById('marquee-content');
  const imgs = list.map(r => `<img src="${esc(urlGambarBanner(r))}" alt="${esc(r['Nama'])}" title="${esc(r['Nama'])}" loading="lazy">`).join('');
  // Diulang 2x agar animasi translateX(-50%) berjalan mulus tanpa jeda
  el.innerHTML = imgs + imgs;
  el.style.animationDuration = Math.max(15, list.length * 3) + 's';
}

// =====================================================================
// 10. PRATINJAU DOKUMEN
// =====================================================================
function bukaPreview(namaDokumen, linkAsli) {
  document.getElementById('previewModalLabel').innerHTML = '<i class="fa-solid fa-file-pdf text-danger me-2"></i>Pratinjau: ' + esc(namaDokumen);
  document.getElementById('iframe-loader').classList.remove('d-none');
  document.getElementById('preview-iframe').src = konversiKeUrlPreview(linkAsli);
  const dl = document.getElementById('download-modal-btn');
  dl.href = konversiKeUrlDownload(linkAsli);
  dl.onclick = () => {
    pemicuLoadingDownload();
    const m = bootstrap.Modal.getInstance(document.getElementById('previewModal'));
    if (m) m.hide();
  };
  bootstrap.Modal.getOrCreateInstance(document.getElementById('previewModal')).show();
}

// =====================================================================
// 11. EVENT GLOBAL & PWA
// =====================================================================
document.addEventListener('click', function (e) {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.getAttribute('data-act');
  if (act === 'preview') { e.preventDefault(); bukaPreview(el.dataset.name, el.dataset.url); return; }
  if (act === 'download') { pemicuLoadingDownload(); return; }
  if (window.Admin) { e.preventDefault(); Admin.handle(act, el); }
});

document.addEventListener('DOMContentLoaded', function () {
  const iframe = document.getElementById('preview-iframe');
  iframe.addEventListener('load', () => document.getElementById('iframe-loader').classList.add('d-none'));
  document.getElementById('previewModal').addEventListener('hidden.bs.modal', () => { iframe.src = ''; });

  // Kompatibilitas tautan lama: ?page=pt atau ?id=KODE_PRODI
  const q = new URLSearchParams(location.search);
  if (q.get('id')) { history.replaceState(null, '', location.pathname + '#/detail/' + encodeURIComponent(q.get('id'))); }
  else if (q.get('page')) { history.replaceState(null, '', location.pathname + '#/' + q.get('page')); }

  // Tampilkan data tersimpan dulu (cepat & bisa luring), lalu perbarui dari server
  const lokal = Api.bacaLokal();
  if (lokal) Store.set(lokal);
  if (window.Auth) Auth.restore();
  window.addEventListener('hashchange', tampilkanHalaman);
  tampilkanHalaman();
  if (lokal) renderBannerFooter();
});

window.addEventListener('online', () => muatData(true));
window.addEventListener('offline', () => document.getElementById('offline-bar').classList.remove('d-none'));

// Pemasangan PWA
let _installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  _installPrompt = e;
  document.getElementById('btn-install').classList.remove('d-none');
});
document.getElementById('btn-install').addEventListener('click', async () => {
  if (!_installPrompt) return;
  _installPrompt.prompt();
  await _installPrompt.userChoice;
  _installPrompt = null;
  document.getElementById('btn-install').classList.add('d-none');
});
window.addEventListener('appinstalled', () => document.getElementById('btn-install').classList.add('d-none'));

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW gagal:', err)));
}
