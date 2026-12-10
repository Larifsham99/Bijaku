// =====================================================================
//  KONFIGURASI JUALAN AUTOMATIK (lihat server/README.md)
//  API_URL: alamat Cloudflare Worker, cth. 'https://bijaku-api.NAMA.workers.dev'
//           Kosong = jualan automatik belum dihidupkan (laman jualan guna pautan
//           ToyyibPay tetap lama; kod hanya boleh diaktifkan bila API_URL diisi).
//  KUNCI_AWAM: kunci awam Ed25519 dari `node server/jana-kunci.mjs` (boleh didedahkan).
//              Senarai: tambah kunci baharu di hadapan, kekalkan yang lama.
// =====================================================================
export const API_URL = '';
export const KUNCI_AWAM = [];
export const PAYMENT_URL_LAMA = 'https://toyyibpay.com/Bijaku-Edu-Kidz-Promo';
