/**
 * KONFIGURASI APLIKASI
 * Isi setelah backend Apps Script di-deploy (lihat gas/PANDUAN-GAS.md).
 */
window.APP_CONFIG = {
  // URL deployment DATA (Execute as: Me, Who has access: Anyone) - berakhiran /exec
  API_URL: 'https://script.google.com/macros/s/AKfycbwihhVpRFCKKg1saUN8sGgKaXCYDeRn5k69mJyBPEsT2EBVAUzQ2JFIcaulCs38fhTa/exec',

  // URL deployment LOGIN (Execute as: User accessing the web app,
  // Who has access: Anyone within UIN Syekh Wasil Kediri) - berakhiran /exec
  LOGIN_URL: 'https://script.google.com/a/macros/uinkediri.ac.id/s/AKfycbx4T59k8thszr7gw7PZkl5EEBI_5o7UZOow2VVEEwgvGFoqT-ruLP9JL103Mn1DqJVi/exec',

  // Akun admin (hanya untuk petunjuk; pemeriksaan sebenarnya ada di server)
  ADMIN_EMAIL: 'lpm@uinkediri.ac.id',

  // Data dimuat ulang dari server paling cepat setiap N detik saat berpindah halaman
  REFRESH_SECONDS: 60
};
