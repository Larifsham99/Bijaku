// =====================================================================
//  TUTORIAL PERTAMA (senyap, tanpa audio): sekali sahaja selepas profil
//  baharu dibuat. Cahaya menyorot satu bahagian skrin utama, tangan
//  penunjuk menunjuk, dan kawan bermain anak memberi ayat pendek.
//  Anak tekan bahagian bercahaya (atau "Faham!") untuk langkah seterusnya.
// =====================================================================
import { h } from './ui.js';
import { profile, save } from './store.js';
import { avatarEl } from './screens/shared.js';

const HAND = '<svg viewBox="0 0 48 48"><path d="M19 6c2 0 3.5 1.6 3.5 3.6V22l1.2-.2c.6-1.6 2-2.6 3.6-2.6 1.4 0 2.6.7 3.2 1.8.7-.4 1.4-.6 2.2-.6 1.6 0 3 .9 3.6 2.3.5-.2 1-.3 1.6-.3 2.2 0 4 1.8 4 4v7.6C42 42 36.4 46 30 46h-3.2c-4 0-7.6-1.9-9.9-5.1L9.3 30.2c-1-1.5-.7-3.5.8-4.6 1.4-1 3.3-.8 4.5.4l.9 1V9.6C15.5 7.6 17 6 19 6z" fill="#fff" stroke="#2b2350" stroke-width="2.6" stroke-linejoin="round"/></svg>';

const STEPS = [
  { t: (p) => `Hai, ${p.name}!`, s: 'Jom saya tunjukkan cara bermain BIJAKU.' },
  { el: '.bj-hero', t: () => 'Butang Mula', s: 'Tekan sini untuk mula belajar hari ini.' },
  { el: '.bj-shelf', t: () => 'Pilih permainan', s: 'Atau pilih mana-mana permainan kegemaran kamu.' },
  { el: '.bj-quicks', t: () => 'Lagi permainan', s: 'Cabaran Harian, Trofi dan Main Bebas ada di sini.' },
  { el: '.bj-top .bj-pill', t: () => 'Kumpul bintang', s: 'Setiap jawapan betul dapat bintang. Kumpul banyak-banyak!' },
  { el: '.bj-tabs .bj-tab:last-child', t: () => 'Untuk ibu bapa', s: 'Yang ini untuk ibu dan ayah sahaja, ya.' },
  { t: () => 'Dah sedia?', s: 'Pandainya! Jom kita mula main!', end: true },
];

let minta = false; // "Tunjuk tutorial semula" dari Tetapan
export function mintaTutor() { minta = true; }

// Dipanggil oleh skrin utama. baru = profil baru sahaja dibuat.
export function mungkinTutor(scr, { baru = false } = {}) {
  const p = profile();
  if (!p) return;
  const paksa = minta; minta = false;
  if (!paksa && (!baru || p.tutor)) return;
  if (navigator.webdriver && !globalThis.__tutorPaksa) return; // ujian automatik tidak diganggu
  setTimeout(() => { if (scr.isConnected) jalankan(scr, p); }, paksa ? 400 : 1600);
}

function jalankan(scr, p) {
  let i = 0, raf = 0, dead = false;
  const hole = h('div', { class: 'tt-hole' });
  const hand = h('div', { class: 'tt-hand', 'aria-hidden': 'true' }); hand.innerHTML = HAND;
  const judul = h('b'), ayat = h('span');
  const dots = h('div', { class: 'tt-dots', 'aria-hidden': 'true' }, STEPS.map(() => h('i')));
  const langkau = h('button', { class: 'tt-skip', type: 'button', onclick: (e) => { e.stopPropagation(); tamat(); } }, 'Langkau');
  const okBtn = h('button', { class: 'tt-ok', type: 'button', onclick: (e) => { e.stopPropagation(); seterusnya(); } }, 'Faham!');
  const bub = h('div', { class: 'tt-bub', role: 'dialog', 'aria-live': 'polite' },
    h('div', { class: 'tt-pal' }, avatarEl(p)),
    h('div', { class: 'tt-box' }, h('div', { class: 'tt-say' }, judul, ayat), h('div', { class: 'tt-ctrl' }, dots, langkau, okBtn)));
  const conf = h('div', { class: 'tt-conf', 'aria-hidden': 'true' });
  const lapis = h('div', { class: 'tt-layer' }, hole, hand, bub, conf);
  const target = () => { const s = STEPS[i].el; if (!s) return null; const el = scr.querySelector(s); return el && el.getClientRects().length ? el : null; };

  // sentuh bahagian bercahaya = langkah seterusnya; sentuhan lain diabaikan
  lapis.addEventListener('click', (e) => {
    if (bub.contains(e.target)) return;
    const el = target();
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8) seterusnya();
  });

  const letak = () => {
    if (dead) return;
    if (!scr.isConnected) { tamat(); return; }
    const el = target(), W = innerWidth, H = innerHeight;
    if (el) {
      const r = el.getBoundingClientRect(), pad = 8;
      Object.assign(hole.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
      hole.classList.add('on'); hand.style.opacity = '1';
      hand.style.transform = `translate(${Math.min(W - 52, r.left + r.width / 2 - 8)}px, ${Math.min(H - 52, r.top + r.height / 2)}px)`;
      const bh = bub.offsetHeight, atas = r.top + r.height / 2 > H / 2;
      const y = atas ? Math.max(8, r.top - pad - bh - 14) : Math.min(H - bh - 8, r.bottom + pad + 14);
      bub.style.top = `${y}px`;
    } else {
      hole.classList.remove('on'); hand.style.opacity = '0';
      bub.style.top = `${Math.max(8, (H - bub.offsetHeight) / 2)}px`;
    }
    raf = requestAnimationFrame(letak);
  };

  const tunjuk = () => {
    const st = STEPS[i];
    judul.textContent = st.t(p); ayat.textContent = st.s;
    [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
    okBtn.textContent = st.end ? 'Jom main!' : 'Faham!';
    langkau.style.visibility = st.end ? 'hidden' : 'visible';
    const el = target();
    if (el) el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (st.end) conf.replaceChildren(...Array.from({ length: 36 }, (_, k) => h('i', { style: { left: `${Math.random() * 100}%`, background: ['#ff8fab', '#feca57', '#54a0ff', '#4cd18a', '#a77bff'][k % 5], animationDelay: `${Math.random() * 0.6}s` } })));
  };
  const seterusnya = () => { if (STEPS[i].end) { tamat(); return; } i++; tunjuk(); };
  function tamat() {
    if (dead) return;
    dead = true; cancelAnimationFrame(raf); lapis.remove();
    removeEventListener('hashchange', tamat);
    p.tutor = 1; save();
    scrollTo(0, 0);
  }
  addEventListener('hashchange', tamat);
  document.body.append(lapis);
  tunjuk();
  letak();
}
