// Mod demo (dibuka dengan ?demo dalam URL) — digunakan oleh halaman jualan.
// Demo menggunakan storan berasingan dan hanya membuka beberapa level pertama setiap mod.
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
import { UNLOCKED } from './akses.js';
import { ditangguh } from './tangguh.js';
export const DEMO = Q.has('demo');
// Sekatan level: demo halaman jualan ATAU aplikasi penuh yang belum dibuka dengan kod akses
export const LIMITED = DEMO || !UNLOCKED;
export const TRIAL = !DEMO && !UNLOCKED; // aplikasi sebenar, versi percubaan
export const DEMO_MAX = 1;
// teks untuk sepanduk & tetingkap ("level 1 sahaja" / "N level pertama")
export const DEMO_TXT = DEMO_MAX === 1 ? 'level 1 sahaja bagi setiap permainan' : `${DEMO_MAX} level pertama setiap permainan`;
export const SALES_URL = 'jualan/#harga';
export const demoLocked = (level) => LIMITED && level > DEMO_MAX;

// ---- Demo SOLO: satu permainan dalam bingkai telefon di halaman jualan ----
//   index.html?demo&solo=abc#/demo/abc
// Skrin sambutan comel (maskot + arahan bersuara) -> "Jom Main!" -> level 1.
// Apabila level selesai, halaman jualan dimaklumkan (postMessage) untuk memberi pelekat.
export const SOLO = DEMO ? Q.get('solo') : null;
export const DEMO_GAMES = {
  // Semua ayat sapaan di bawah sudah ada rakaman suara (audio/ms-MY); semak dengan hasClip().
  abc: {
    n: 'ABC Ceria', char: 'mimi', c: '#ff6b6b', route: '/main/abc/1',
    hi: 'Assalamualaikum, kawan! Saya Mimi.',
    say: 'Jom main ABC Ceria! Dengar baik-baik, kemudian tekan huruf yang betul, ya!',
  },
  bunyi: {
    n: 'Teka Bunyi', char: 'coco', c: '#48dbfb', route: '/main/bunyi/1',
    hi: 'Assalamualaikum, kawan! Hai, saya Coco!',
    say: 'Jom main Teka Bunyi! Dengar baik-baik, ya.',
  },
  nombor: {
    n: 'Dunia Nombor', char: 'bobo', c: '#54a0ff', route: '/main/nombor/1',
    hi: 'Assalamualaikum, kawan! Saya Bobo.',
    say: 'Jom main Dunia Nombor! Dengar baik-baik, ya.',
  },
  soleh: {
    n: 'Si Cilik Soleh', char: 'lala', c: '#00b894', route: '/main/soleh/1',
    hi: 'Assalamualaikum, Adik!',
    say: 'Jom main Si Cilik Soleh! Jom belajar sambil bermain!',
  },
  warna: {
    n: 'Warna & Bentuk', char: 'coco', c: '#ff9ff3', route: '/main/warna/1',
    hi: 'Assalamualaikum, kawan! Hai, saya Coco!',
    say: 'Jom main Warna dan Bentuk! Dengar baik-baik, ya.',
  },
  haiwan: {
    n: 'Dunia Haiwan', char: 'dino', c: '#feca57', route: '/main/haiwan/1',
    hi: 'Assalamualaikum, kawan! Saya Dino.',
    say: 'Jom main Dunia Haiwan! Jom belajar sambil bermain!',
  },
  ingatan: {
    n: 'Ingatan Hebat', char: 'mimi', c: '#a29bfe', route: '/main/ingatan/1',
    hi: 'Assalamualaikum, kawan! Saya Mimi.',
    say: 'Jom main Ingatan Hebat! Dengar baik-baik, ya.',
  },
  harian: {
    n: 'Kehidupan Harian', char: 'bobo', c: '#ff9f43', route: '/main/harian/1',
    hi: 'Assalamualaikum, kawan! Saya Bobo.',
    say: 'Jom main Kehidupan Harian! Jom belajar sambil bermain!',
  },
  puzzle: {
    n: 'Puzzle Pintar', char: 'dino', c: '#1dd1a1', route: '/main/puzzle/1',
    hi: 'Assalamualaikum, kawan! Saya Dino.',
    say: 'Jom main Puzzle Pintar! Jom belajar sambil bermain!',
  },
  makmal: {
    n: 'Makmal Cilik', char: 'dino', c: '#18b7c9', route: '/g/makmal/1',
    hi: 'Wah, hari ini kita jadi saintis cilik!',
    say: 'Saya Dino. Campur dua warna cat, dan lihat warna baharu muncul. Ajaib!',
  },
  kedai: {
    n: 'Kedai Runcit Cilik', char: 'bobo', c: '#ff8a3d', route: '/g/kedai/1',
    hi: 'Assalamualaikum, kawan! Saya Bobo.',
    say: 'Jom belajar sambil bermain! Tekan duit. Kemudian tekan bayar!',
  },
  wuduk: {
    n: 'Jom Berwuduk', char: 'bobo', c: '#2f9eea', route: '/g/wuduk/1',
    hi: 'Assalamualaikum, kawan! Saya Bobo.',
    say: 'Jom kita berwuduk sama-sama, ikut langkah satu demi satu, ya!',
  },
};
// ciri ditangguh (js/tangguh.js) tiada dalam demo
Object.keys(DEMO_GAMES).forEach((id) => { if (ditangguh(id)) delete DEMO_GAMES[id]; });

// Demo SOLO terkunci pada satu permainan: hanya skrin sambutan, level 1 & skrin penutup.
// Butang lain (Seterusnya, Peta, Rumah, kembali) dibawa ke skrin penutup / sambutan,
// supaya anak tidak tersesat ke dalam aplikasi penuh di dalam bingkai telefon kecil.
let soloFinished = false;
export function soloRedirect(parts) {
  const g = SOLO && DEMO_GAMES[SOLO];
  if (!g) return null;
  const here = '/' + parts.join('/');
  if ((parts[0] === 'demo' || parts[0] === 'demo-tamat') && parts[1] === SOLO) return null;
  if (here === g.route) return null;
  return soloFinished ? `/demo-tamat/${SOLO}` : `/demo/${SOLO}`;
}

// Maklumkan halaman jualan bahawa satu level demo selesai (hanya dalam bingkai demo)
export function demoDone(game, stars = 3) {
  if (!DEMO) return;
  soloFinished = true;
  try { if (window.parent !== window) window.parent.postMessage({ bijakuDemo: 'done', game, solo: SOLO, stars }, '*'); } catch { /* */ }
}
