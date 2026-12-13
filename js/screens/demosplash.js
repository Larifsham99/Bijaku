// Skrin sambutan demo SOLO (halaman jualan): maskot comel menyapa & memberi arahan,
// kemudian butang "Jom Main!" membuka level 1 permainan itu.
import { h } from '../ui.js';
import { go } from '../nav.js';
import { speak, stopSpeak, sfx } from '../audio.js';
import { DEMO_GAMES } from '../demo.js';
import { charOf, PROMO_IBUBAPA } from './shared.js';

export function demoSplash(id) {
  const g = DEMO_GAMES[id];
  if (!g) { setTimeout(() => go('/'), 0); return h('div'); }
  const ch = charOf(g.char);
  const line = `${g.hi} ${g.say}`;
  const talk = () => speak(line, { mood: 'pujian' });
  const mascot = h('button', { class: 'ds-char', type: 'button', 'aria-label': `${ch.n}: dengar sekali lagi`, onclick: () => { sfx.tap(); talk(); } }, ch.e);
  const scr = h('div', { class: 'screen ds-screen', style: `--c:${g.c}` },
    h('div', { class: 'ds-sparkles', 'aria-hidden': 'true' }, ['✨', '⭐', '🎈', '✨', '💖'].map((e) => h('span', {}, e))),
    h('div', { class: 'ds-title' }, g.n),
    mascot,
    h('div', { class: 'ds-bubble' }, h('b', {}, g.hi), h('span', {}, g.say)),
    h('button', { class: 'btn green big ds-go', type: 'button', onclick: () => { sfx.tap(); stopSpeak(); go(g.route); } }, 'Jom Main! ▶'),
    h('div', { class: 'ds-hint' }, '🔊 Hidupkan bunyi · tekan ', ch.e, ' untuk dengar lagi'));
  // sapaan bersuara sebaik skrin muncul (halaman jualan sudah memberi gerak isyarat pengguna)
  setTimeout(talk, 450);
  return scr;
}

// Skrin penutup demo SOLO: selepas level 1, anak tidak dibawa ke aplikasi penuh.
// Semua ayat yang disebut di sini sudah ada rakaman suara.
export function demoEnd(id) {
  const g = DEMO_GAMES[id];
  if (!g) { setTimeout(() => go('/'), 0); return h('div'); }
  const ch = charOf(g.char);
  const line = 'Alhamdulillah! Wah, pandainya! Jom dapatkan versi penuh BIJAKU!';
  const talk = () => speak(line, { mood: 'pujian' });
  const scr = h('div', { class: 'screen ds-screen ds-end', style: `--c:${g.c}` },
    h('div', { class: 'ds-sparkles', 'aria-hidden': 'true' }, ['🎉', '⭐', '🏅', '✨', '🎈'].map((e) => h('span', {}, e))),
    h('div', { class: 'ds-title' }, g.n),
    h('button', { class: 'ds-char', type: 'button', 'aria-label': `${ch.n}: dengar sekali lagi`, onclick: () => { sfx.tap(); talk(); } }, ch.e),
    h('div', { class: 'ds-bubble' }, h('b', {}, 'Alhamdulillah! Wah, pandainya!'), h('span', {}, 'Kamu dapat pelekat 🏅')),
    h('button', { class: 'btn green big ds-go', type: 'button', onclick: () => { sfx.tap(); stopSpeak(); go(g.route); } }, 'Main lagi ▶'),
    h('div', { class: 'ds-hint' }, 'Ada 2,000 level lagi dalam BIJAKU penuh'),
    h('div', { class: 'demo-promo' }, h('p', {}, PROMO_IBUBAPA)));
  setTimeout(talk, 450);
  return scr;
}
