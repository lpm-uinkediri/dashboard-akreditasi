/**
 * KONFIGURASI APLIKASI
 * Isi setelah backend Apps Script di-deploy (lihat PANDUAN.md).
 */
window.APP_CONFIG = {
  // URL Web App Apps Script (berakhiran /exec)
  API_URL: 'GANTI_DENGAN_URL_WEB_APP/exec',

  // Client ID OAuth yang sama dengan CONFIG.OAUTH_CLIENT_ID di Code.gs
  GOOGLE_CLIENT_ID: 'GANTI_DENGAN_CLIENT_ID.apps.googleusercontent.com',

  // Akun admin (hanya untuk petunjuk login; pemeriksaan sebenarnya ada di server)
  ADMIN_EMAIL: 'lpm@uinkediri.ac.id',

  // Data dimuat ulang dari server paling cepat setiap N detik saat berpindah halaman
  REFRESH_SECONDS: 60
};
