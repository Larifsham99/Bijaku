// Komponen UI bersama
import { h, emo, modal } from '../ui.js';
import { go } from '../nav.js';
import { AVATARS, COSTUMES, CHARACTERS } from '../data/content.js';
import { speak, sfx } from '../audio.js';
import { playerLevel } from '../store.js';
import { DEMO_MAX, DEMO_TXT, SALES_URL, TRIAL, LIMITED } from '../demo.js';
import { tryKod, GUNA_KOD_LAMA, KOD_LAMA_TAMAT, TARIKH_LAMA_PAPAR } from '../akses.js';
import { icon } from '../icons.js';

export function avatarEl(p, cls = '') {
  const av = AVATARS.find((a) => a.id === p.avatar) || AVATARS[0];
  const hat = COSTUMES.find((c) => c.id === p.wear?.hat);
  const acc = COSTUMES.find((c) => c.id === p.wear?.acc);
  return h('div', { class: `avatar ${cls}`, 'data-avatar': av.id }, av.e,
    hat && hat.e ? h('span', { class: 'hat emo' }, hat.show || hat.e) : null,
    acc && acc.e ? h('span', { class: 'acc emo' }, acc.e) : null);
}

export function topbar(title, backTo = '/', right = null) {
  return h('div', { class: 'topbar' },
    backTo !== null ? h('button', { class: 'btn-round', type: 'button', 'aria-label': 'Kembali', onclick: () => { sfx.tap(); go(backTo); } }, icon('back')) : h('div', { class: 'spacer' }),
    h('div', { class: 'title' }, title),
    right || h('div', { class: 'spacer' }));
}

export function charOf(id) { return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0]; }

// Karakter dengan gelembung kata. Mengembalikan { el, say(text, sub) }
export function guide(charId, text = '', { speakNow = false } = {}) {
  const ch = charOf(charId);
  const bubbleText = h('span', {}, text);
  const sub = h('small', {});
  const charBtn = h('button', { class: 'char', type: 'button', 'aria-label': ch.n }, ch.e);
  const el = h('div', { class: 'guide' }, charBtn, h('div', { class: 'bubble' }, bubbleText, sub));
  let last = text, lastMood = 'arahan';
  charBtn.addEventListener('click', () => { if (last) speak(last, { mood: lastMood }); });
  const say = (t, s = '', { voice = true, mood = 'arahan' } = {}) => {
    last = t; lastMood = mood;
    bubbleText.textContent = t;
    sub.textContent = s;
    el.querySelector('.bubble').animate([{ transform: 'scale(.96)' }, { transform: 'scale(1)' }], { duration: 200 });
    if (voice) speak(t, { mood });
  };
  if (speakNow && text) speak(text);
  return { el, say, repeat: () => last && speak(last, { mood: lastMood }) };
}

export function statPills(p) {
  const lv = playerLevel(p);
  return h('div', { class: 'stats' },
    h('span', { class: 'pill', title: 'Bintang' }, icon('star'), p.stars),
    h('span', { class: 'pill', title: 'Syiling' }, icon('coin'), p.coins),
    h('span', { class: 'pill', title: 'Trofi' }, icon('trophy'), p.trophies.length),
    h('span', { class: 'pill', title: 'Level pemain' }, icon('medal'), `Lv ${lv.lvl}`));
}

let parentOkAt = 0;
export const parentOkRecently = () => Date.now() - parentOkAt < 15 * 60 * 1000;
export const lockParent = () => { parentOkAt = 0; };

// Pintu ibu bapa: soalan darab dua digit yang sukar dijawab kanak-kanak 4–5 tahun
export function parentGate(onPass, { reason = 'Ruang ini untuk ibu bapa sahaja.' } = {}) {
  const a = 6 + Math.floor(Math.random() * 7), b = 3 + Math.floor(Math.random() * 7);
  const words = ['', '', '', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'lapan', 'sembilan', 'sepuluh', 'sebelas', 'dua belas'];
  const input = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-label': 'jawapan', style: { fontSize: '28px', textAlign: 'center', width: '160px', padding: '10px', borderRadius: '16px', border: '3px solid #e1d8ef' } });
  const msg = h('p', { style: { color: '#d35400', minHeight: '24px' } }, '');
  const content = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' } },
    h('div', { class: 'emo', style: { fontSize: '54px' } }, '🔒'),
    h('h2', {}, 'Pengesahan Ibu Bapa'),
    h('p', {}, reason),
    h('p', { style: { color: '#3d3256', fontSize: '22px' } }, `Taip jawapan bagi: ${words[a]} darab ${words[b]}`),
    input, msg,
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', type: 'button', onclick: () => m.close() }, 'Batal'),
      h('button', { class: 'btn green', type: 'button', onclick: check }, 'Sahkan')));
  const m = modal(content);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
  setTimeout(() => input.focus(), 50);
  function check() {
    if (parseInt(input.value, 10) === a * b) { parentOkAt = Date.now(); m.close(); onPass(); }
    else { msg.textContent = 'Jawapan tidak tepat. Sila cuba lagi.'; input.value = ''; }
  }
  return m;
}

export function confirmBox(text, onYes, { yes = 'Ya', no = 'Tidak', emoji = '🤔' } = {}) {
  const m = modal(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px', alignItems: 'center' } },
    h('div', { class: 'emo', style: { fontSize: '60px' } }, emoji),
    h('h2', { style: { fontSize: '26px' } }, text),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', type: 'button', onclick: () => m.close() }, no),
      h('button', { class: 'btn green', type: 'button', onclick: () => { m.close(); onYes(); } }, yes))));
  return m;
}

// Tetingkap kod akses. opts: { kod, sebab } (cth. dari pautan ?kod= yang gagal)
const MESEJ_KOD = {
  format: 'Kod akses ada 16 aksara, cth. ABCD-EFGH-JKMN-PQRS.',
  'tidak-sah': 'Kod tidak sah. Semak semula kod pada halaman Tahniah atau dalam emel anda.',
  batal: 'Kod ini telah dibatalkan. Sila hubungi kami jika anda pembeli asal.',
  'luar-talian': 'Tiada internet. Sambung ke internet sekali untuk mengaktifkan kod, kemudian BIJAKU boleh dimainkan tanpa internet.',
  'belum-sedia': 'Pengaktifan kod belum dibuka. Sila cuba lagi nanti atau hubungi kami.',
};
const mesejKod = (r) => r.sebab === 'penuh'
  ? `Kod ini sudah digunakan pada ${r.had || 'semua'} peranti. Tukar telefon baharu? Hubungi kami${r.whatsapp ? ` di WhatsApp ${r.whatsapp}` : ''} untuk tetapan semula.`
  : MESEJ_KOD[r.sebab] || MESEJ_KOD['tidak-sah'];
export function kodModal(opts = {}) {
  const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'XXXX-XXXX-XXXX-XXXX', 'aria-label': 'Kod akses', maxlength: 24,
    style: { fontSize: '22px', textAlign: 'center', letterSpacing: '2px', width: '300px', maxWidth: '86vw', padding: '10px', borderRadius: '16px', border: '3px solid #e1d8ef', textTransform: 'uppercase', fontWeight: '800' } });
  if (opts.kod) input.value = opts.kod;
  let dibatal = false; try { dibatal = !!localStorage.getItem('bijaku-lesen-batal'); } catch { /* */ }
  const msg = h('p', { style: { color: '#d35400', minHeight: '22px', margin: 0, fontWeight: 700 } }, opts.sebab ? mesejKod(opts) : dibatal ? MESEJ_KOD.batal : '');
  const go1 = h('button', { class: 'btn green', type: 'button', onclick: check }, 'Buka');
  const m = modal(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center', textAlign: 'center' } },
    h('div', { class: 'emo', style: { fontSize: '54px' } }, '🔑'),
    h('h2', {}, 'Masukkan kod akses'),
    h('p', { style: { margin: 0 } }, 'Kod akses peribadi (16 aksara) terpapar sebaik bayaran berjaya (pautan untuk melihatnya semula ada dalam emel resit).'),
    GUNA_KOD_LAMA ? h('p', { style: { margin: 0, color: '#d35400', fontWeight: 700 } }, KOD_LAMA_TAMAT ? `Kod promosi lama telah tamat pada ${TARIKH_LAMA_PAPAR}. Sila hubungi kami untuk kod peribadi baharu.` : `Kod promosi lama sah sehingga ${TARIKH_LAMA_PAPAR}. Sila masukkan kod peribadi baharu yang kami hantar.`) : null,
    input, msg,
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', type: 'button', onclick: () => m.close() }, 'Batal'), go1),
    h('a', { href: SALES_URL, target: '_top', style: { fontWeight: 800, color: '#7a4ee0' } }, 'Belum ada kod? Dapatkan BIJAKU')));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
  setTimeout(() => input.focus(), 50);
  async function check() {
    go1.disabled = true; msg.style.color = '#7a4ee0'; msg.textContent = 'Menyemak kod…';
    const r = await tryKod(input.value).catch(() => ({ ok: false, sebab: 'luar-talian' }));
    go1.disabled = false;
    if (!r.ok) { msg.style.color = '#d35400'; msg.textContent = mesejKod(r); sfx.wrong?.(); return; }
    msg.style.color = '#1fa45f'; msg.textContent = r.had ? `✓ Kod sah! Peranti ${r.guna} daripada ${r.had}. Membuka versi penuh…` : '✓ Kod sah! Membuka versi penuh…';
    try { sessionStorage.setItem('bijaku-baru-buka', '1'); localStorage.removeItem('bijaku-lesen-batal'); } catch { /* */ }
    setTimeout(() => location.reload(), 1200);
  }
  return m;
}

// Ayat untuk ibu bapa selepas level terakhir yang dibuka dalam demo/percubaan (level 1).
// Teks sahaja (tiada suara) kerana ia ditujukan kepada ibu bapa, bukan anak.
export const PROMO_IBUBAPA = 'Macam mana Ibu Ayah? Berminat? Jangan tunggu-tunggu lagi, promosi ini bakal berakhir!';
export function demoPromo(level) {
  if (!LIMITED || level !== DEMO_MAX) return null;
  return h('div', { class: 'demo-promo' },
    h('p', {}, PROMO_IBUBAPA),
    h('a', { class: 'btn green', href: SALES_URL, target: '_top', style: { textDecoration: 'none' } }, 'Dapatkan versi penuh'));
}

export function demoUpgrade(text = `Versi ${TRIAL ? 'percubaan' : 'demo'} membuka ${DEMO_TXT}.`) {
  speak('Jom dapatkan versi penuh Bijaku!');
  const m = modal(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' } },
    h('div', { class: 'emo float', style: { fontSize: '64px' } }, '🔓'),
    h('h2', {}, 'Buka 750 Level!'),
    h('p', {}, text),
    h('p', {}, 'Versi penuh: 15 permainan × 50 level, Cabaran Harian, trofi, sijil dan Ruang Ibu Bapa.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', type: 'button', onclick: () => m.close() }, 'Teruskan demo'),
      h('a', { class: 'btn green', href: SALES_URL, target: '_top', style: { textDecoration: 'none' } }, 'Dapatkan versi penuh')),
    TRIAL ? h('button', { class: 'btn purple', type: 'button', onclick: () => { m.close(); kodModal(); } }, '🔑 Saya ada kod akses') : null));
  return m;
}
