// =====================================================================
//  KOD AKSES: aplikasi penuh dibuka dengan kod yang diberi dalam emel ToyyibPay
//  selepas pembayaran. Tanpa kod, aplikasi berjalan sebagai versi percubaan
//  (level pertama sahaja, sama seperti demo).
//
//  Kod sebenar TIDAK disimpan di sini (repo awam), hanya cincangnya:
//    SHA-256("bijaku:" + KOD tanpa sengkang, huruf besar)
//  Tukar kod: tambah cincang baharu dalam KOD_SAH (kekalkan yang lama supaya
//  pembeli terdahulu tidak terkunci). Jana cincang:
//    node -e "console.log(require('crypto').createHash('sha256').update('bijaku:'+'ABCD1234').digest('hex'))"
// =====================================================================
const KEY = 'bijaku-akses';
export const KOD_SAH = [
  'dc23400b0f8d21dd9152a2a973bdd9854c8c01ea2de58dc6e1971adccff603c4', // promosi pelancaran (Dis 2026)
];

export const normKod = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function stored() { try { return localStorage.getItem(KEY); } catch { return null; } }
const LOC = typeof location !== 'undefined' ? location : null;
// pembangunan & ujian automatik (localhost) dianggap sudah dibuka; tambah ?kunci untuk menguji versi percubaan
const DEV = !!LOC && /^(localhost|127\.0\.0\.1)$/.test(LOC.hostname) && !new URLSearchParams(LOC.search).has('kunci');
export const UNLOCKED = DEV || KOD_SAH.includes(stored());

async function sha(t) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// Semak kod; jika sah, simpan & pulangkan true (muat semula aplikasi untuk berkuat kuasa)
export async function tryKod(code) {
  const n = normKod(code);
  if (n.length < 4 || !globalThis.crypto?.subtle) return false;
  const h = await sha('bijaku:' + n);
  if (!KOD_SAH.includes(h)) return false;
  try { localStorage.setItem(KEY, h); } catch { return false; }
  return true;
}
