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
//
//  Peranti menyimpan KOD itu sendiri (bukan cincang) dan aplikasi mencincangnya
//  setiap kali dibuka. Cincang dalam repo awam tidak membuka apa-apa jika
//  disalin ke localStorage; yang diperlukan ialah kod sebenar.
//  Ini tetap kunci lembut (kod boleh dikongsi); kod unik setiap pembeli perlukan pelayan.
// =====================================================================
const KEY = 'bijaku-akses';
export const KOD_SAH = [
  'dc23400b0f8d21dd9152a2a973bdd9854c8c01ea2de58dc6e1971adccff603c4', // promosi pelancaran (Dis 2026)
];

export const normKod = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// SHA-256 segerak (tanpa crypto.subtle): UNLOCKED perlu diketahui semasa modul dimuat,
// dan crypto.subtle tiada pada pelayar lama / konteks bukan HTTPS.
const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
export function sha256(str) {
  const msg = unescape(encodeURIComponent(String(str))); // UTF-8 sebagai bait
  const len = msg.length, nBlk = ((len + 9 + 63) >> 6);
  const bytes = new Uint8Array(nBlk * 64);
  for (let i = 0; i < len; i++) bytes[i] = msg.charCodeAt(i);
  bytes[len] = 0x80;
  const bits = len * 8, dv = new DataView(bytes.buffer);
  dv.setUint32(bytes.length - 8, Math.floor(bits / 0x100000000));
  dv.setUint32(bytes.length - 4, bits >>> 0);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const W = new Uint32Array(64);
  const ror = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < bytes.length; o += 64) {
    for (let t = 0; t < 16; t++) W[t] = dv.getUint32(o + t * 4);
    for (let t = 16; t < 64; t++) {
      const a = W[t - 15], b = W[t - 2];
      W[t] = (ror(b, 17) ^ ror(b, 19) ^ (b >>> 10)) + W[t - 7] + (ror(a, 7) ^ ror(a, 18) ^ (a >>> 3)) + W[t - 16];
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + K256[t] + W[t]) >>> 0;
      const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return [...H].map((x) => x.toString(16).padStart(8, '0')).join('');
}
export const kodHash = (code) => sha256('bijaku:' + normKod(code));
export const kodSah = (code) => normKod(code).length >= 4 && KOD_SAH.includes(kodHash(code));

function stored() { try { return localStorage.getItem(KEY); } catch { return null; } }
const LOC = typeof location !== 'undefined' ? location : null;
// Pembangunan & ujian automatik (localhost) dianggap sudah dibuka; tambah ?kunci untuk menguji versi percubaan.
// Binaan produksi (.github/workflows/pages.yml) menukar DEV_OK kepada false, jadi salinan laman yang
// dimuat turun dan dijalankan di localhost tidak terbuka secara automatik.
const DEV_OK = true;
const DEV = DEV_OK && !!LOC && /^(localhost|127\.0\.0\.1)$/.test(LOC.hostname) && !new URLSearchParams(LOC.search).has('kunci');

const saved = stored();
// Format lama menyimpan cincang terus (boleh disalin dari repo awam): tidak diterima lagi, buang.
if (saved && KOD_SAH.includes(saved)) { try { localStorage.removeItem(KEY); } catch { /* abaikan */ } }
export const UNLOCKED = DEV || (!!saved && kodSah(saved));

// Semak kod; jika sah, simpan & pulangkan true (muat semula aplikasi untuk berkuat kuasa)
export async function tryKod(code) {
  if (!kodSah(code)) return false;
  try { localStorage.setItem(KEY, normKod(code)); } catch { return false; }
  return true;
}
