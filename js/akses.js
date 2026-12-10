// =====================================================================
//  KOD AKSES PERIBADI: setiap pembeli diberi kod unik 16 aksara
//  (XXXX-XXXX-XXXX-XXXX). Tanpa kod sah, aplikasi berjalan sebagai versi
//  percubaan (level pertama sahaja, sama seperti demo).
//
//  • Kod sebenar TIDAK disimpan dalam repo, hanya cincangnya (js/kod-senarai.js).
//  • localStorage menyimpan KOD itu sendiri dan ia disemak semula setiap kali
//    aplikasi dibuka, jadi menampal cincang dari kod sumber tidak membuka apa-apa.
//  • Kod yang dikongsi/bocor: batalkan dengan `node tools/jana-kod.mjs --batal KOD`.
//  • Jana kod baharu: `node tools/jana-kod.mjs --bilangan 200`.
//  Ini masih kunci di peranti (tiada pelayan), tetapi kod tidak boleh diteka
//  atau dicipta, dan setiap kod boleh dijejak kepada seorang pembeli.
// =====================================================================
import { KOD, BATAL } from './kod-senarai.js';
import { cincangKod, sha256Hex } from './kod-hash.js';

const KEY = 'bijaku-akses';

// ---- Kod promosi lama (satu kod untuk semua, Dis 2026) ----
// Diterima sementara supaya pembeli awal tidak terkunci, sehingga TARIKH_TAMAT_LAMA.
// Selepas tarikh itu mereka perlu kod peribadi (hantar melalui WhatsApp).
const KOD_LAMA = 'dc23400b0f8d21dd9152a2a973bdd9854c8c01ea2de58dc6e1971adccff603c4';
export const TARIKH_TAMAT_LAMA = '2027-01-15';
const lamaMasihSah = () => new Date() < new Date(TARIKH_TAMAT_LAMA + 'T00:00:00+08:00');

export const normKod = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const SAH = new Set(KOD), DIBATAL = new Set(BATAL);
function kodSah(n) {
  if (n.length !== 16) return false;
  const h = cincangKod(n);
  return SAH.has(h) && !DIBATAL.has(h);
}

function stored() { try { return localStorage.getItem(KEY); } catch { return null; } }
const LOC = typeof location !== 'undefined' ? location : null;
// pembangunan & ujian automatik (localhost) dianggap sudah dibuka; tambah ?kunci untuk menguji versi percubaan
const DEV = !!LOC && /^(localhost|127\.0\.0\.1)$/.test(LOC.hostname) && !new URLSearchParams(LOC.search).has('kunci');

function semakSimpanan() {
  const s = stored();
  if (!s) return { ok: false };
  if (s === KOD_LAMA) return { ok: lamaMasihSah(), lama: true };
  return { ok: kodSah(normKod(s)), lama: false };
}
const ST = semakSimpanan();
export const UNLOCKED = DEV || ST.ok;
// pembeli awal yang masih guna kod promosi lama (untuk peringatan dalam aplikasi)
export const GUNA_KOD_LAMA = !DEV && !!ST.lama;
export const TARIKH_LAMA_PAPAR = TARIKH_TAMAT_LAMA.split('-').reverse().join('/');
export const KOD_LAMA_TAMAT = GUNA_KOD_LAMA && !lamaMasihSah();

// Semak kod; jika sah, simpan & pulangkan true (muat semula aplikasi untuk berkuat kuasa)
export async function tryKod(code) {
  const n = normKod(code);
  let simpan = null;
  if (kodSah(n)) simpan = n;
  else if (n.length >= 4 && lamaMasihSah() && sha256Hex('bijaku:' + n) === KOD_LAMA) simpan = KOD_LAMA;
  if (!simpan) return false;
  try { localStorage.setItem(KEY, simpan); } catch { return false; }
  return true;
}
