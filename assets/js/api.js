/**
 * Lapisan komunikasi dengan backend Apps Script.
 * - GET  ?action=data  : seluruh data (publik)
 * - POST {action,...}  : aksi admin (butuh ID token Google)
 * POST dikirim sebagai text/plain agar tidak memicu CORS preflight
 * (Apps Script tidak melayani OPTIONS).
 */
const Api = (function () {
  const CACHE_KEY = 'akreditasi_data_v1';

  function url() {
    const u = (window.APP_CONFIG && APP_CONFIG.API_URL) || '';
    if (!u || u.indexOf('GANTI') !== -1) throw new Error('API_URL belum diisi di assets/js/config.js');
    return u;
  }

  function simpanLokal(data) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data: data })); } catch (e) { /* penuh / diblokir */ }
  }

  function bacaLokal() {
    try {
      const s = localStorage.getItem(CACHE_KEY);
      return s ? JSON.parse(s).data : null;
    } catch (e) { return null; }
  }

  async function getData() {
    const res = await fetch(url() + '?action=data&_=' + Date.now(), { method: 'GET', redirect: 'follow' });
    if (!res.ok) throw new Error('Server mengembalikan status ' + res.status);
    const body = await res.json();
    if (!body.ok) throw new Error(body.error || 'Gagal memuat data');
    simpanLokal(body.data);
    return body.data;
  }

  async function post(action, payload) {
    const body = Object.assign({ action: action, idToken: Auth.token() }, payload || {});
    const res = await fetch(url(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow'
    });
    if (!res.ok) throw new Error('Server mengembalikan status ' + res.status);
    const out = await res.json();
    if (!out.ok) {
      const err = new Error(out.error || 'Permintaan gagal');
      err.auth = !!out.auth;
      throw err;
    }
    if (out.data) simpanLokal(out.data);
    return out;
  }

  return { getData: getData, post: post, bacaLokal: bacaLokal };
})();
