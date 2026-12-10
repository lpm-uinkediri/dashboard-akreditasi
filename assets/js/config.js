/**
 * KONFIGURASI APLIKASI
 * Isi setelah backend Apps Script di-deploy (lihat gas/PANDUAN-GAS.md).
 */
window.APP_CONFIG = {
  // URL deployment DATA (Execute as: Me, Who has access: Anyone) - berakhiran /exec
  API_URL: 'GANTI_DENGAN_URL_DEPLOYMENT_DATA/exec',

  // URL deployment LOGIN (Execute as: User accessing the web app,
  // Who has access: Anyone within UIN Syekh Wasil Kediri) - berakhiran /exec
  LOGIN_URL: 'GANTI_DENGAN_URL_DEPLOYMENT_LOGIN/exec',

  // Akun admin (hanya untuk petunjuk; pemeriksaan sebenarnya ada di server)
  ADMIN_EMAIL: 'lpm@uinkediri.ac.id',

  // Data dimuat ulang dari server paling cepat setiap N detik saat berpindah halaman
  REFRESH_SECONDS: 60
};
