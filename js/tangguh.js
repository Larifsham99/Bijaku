// =====================================================================
//  CIRI DITANGGUH — disembunyikan SEMENTARA daripada aplikasi live sementara
//  menunggu sesi semakan kandungan. Kod, data, audio dan seni TIDAK dibuang.
//  Untuk memaparkan semula sesuatu ciri, buang id-nya daripada senarai di bawah.
//
//   'hijaiyah' : pusingan huruf hijaiyah dalam Si Cilik Soleh,
//                kategori Hijaiyah dalam Main Bebas → Teroka
//   'wuduk'    : permainan Jom Berwuduk (katalog, Laluan Bijak, demo, cadangan),
//                pusingan wuduk dalam Si Cilik Soleh, bab Wuduk dalam Teka Silang
// =====================================================================
export const TANGGUH = new Set(['hijaiyah', 'wuduk']);
export const ditangguh = (id) => TANGGUH.has(id);
