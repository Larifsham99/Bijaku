// =====================================================================
//  KURSOR COMEL (PC sahaja): anak panah bulat merah jambu, tapak kucing
//  atas butang, tangan buka/genggam semasa menyeret, dan percikan bintang
//  bila klik. Hanya aktif pada peranti bertetikus (pointer: fine).
//  Boleh dimatikan di Ruang Ibu Bapa → Tetapan (settings.kursor = false).
// =====================================================================
import { settings } from './store.js';

const svg = (inner) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${inner}</svg>`)}")`;
const ARROW = 'M4 3.5c0-1 1.1-1.6 2-1l19.5 13c.9.6.6 2-.5 2.2l-8 1.4-4.3 7.3c-.6 1-2 .8-2.3-.3L4 4z';
const CUR = {
  def: svg(`<path d="${ARROW}" fill="#ff8fab" stroke="#fff" stroke-width="3.2" stroke-linejoin="round"/><path d="${ARROW}" fill="#ff8fab" stroke="#3d3256" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 7.5l3 2" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M26 3l.9 2.1 2.1.9-2.1.9L26 9l-.9-2.1L23 6l2.1-.9z" fill="#feca57" stroke="#3d3256" stroke-width=".8"/>`),
  ptr: svg('<g stroke="#3d3256" stroke-width="1.6"><ellipse cx="16" cy="21" rx="8" ry="7" fill="#feca57"/><ellipse cx="7" cy="12" rx="3.2" ry="4" fill="#feca57" transform="rotate(-20 7 12)"/><ellipse cx="13" cy="7.5" rx="3.2" ry="4.2" fill="#feca57"/><ellipse cx="20.5" cy="7.5" rx="3.2" ry="4.2" fill="#feca57"/><ellipse cx="26" cy="12.5" rx="3.2" ry="4" fill="#feca57" transform="rotate(20 26 12.5)"/></g><ellipse cx="16" cy="22" rx="4.5" ry="3.6" fill="#ff8fab"/><circle cx="13" cy="7" r="1.3" fill="#ff8fab"/><circle cx="20.5" cy="7" r="1.3" fill="#ff8fab"/>'),
  grab: svg('<path d="M9 14V7.5a2 2 0 0 1 4 0V13V5.5a2 2 0 0 1 4 0V13V6.5a2 2 0 0 1 4 0V14V9.5a2 2 0 0 1 4 0V19c0 5.5-3.5 9-8.5 9h-1.5c-3 0-5-1.4-6.6-3.8L4.6 19c-.8-1.2-.4-2.6.8-3.2 1-.5 2.2-.2 2.9.7L9 17.5z" fill="#fff" stroke="#3d3256" stroke-width="1.8" stroke-linejoin="round"/>'),
  grabbing: svg('<path d="M8 15c0-2 1-3 2.5-3s2.5 1 2.5 2.2v-1c0-1.2 1-2.2 2.2-2.2s2.3 1 2.3 2.2v-.4c0-1.2 1-2 2.2-2s2.3.8 2.3 2v.6c0-1 1-1.8 2-1.8s2 .8 2 2V20c0 4.8-3.4 8-8 8h-2c-3.6 0-6.5-2.6-7.3-6L8 18z" fill="#fff" stroke="#3d3256" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 19h8" stroke="#ff8fab" stroke-width="2" stroke-linecap="round"/>'),
};
const COLS = ['#ff8fab', '#feca57', '#54a0ff', '#4cd18a', '#a77bff'];
let dipasang = false;

const PETA = { pointer: 'ptr', grab: 'grab', default: 'def' };
const pulih = () => document.querySelectorAll('[data-kc]').forEach((el) => { el.style.cursor = el.dataset.kcAsal || ''; delete el.dataset.kc; delete el.dataset.kcAsal; });

// Kursor ialah sifat warisan: badan mendapat anak panah comel, dan setiap elemen yang
// meminta "pointer"/"grab"/"default" sendiri ditukar (sekali) kepada versi comel melalui gaya sebaris.
function tukar(el) {
  if (!el || el.nodeType !== 1 || el.dataset.kc) return;
  const jenis = PETA[getComputedStyle(el).cursor];
  if (!jenis) return;
  el.dataset.kc = jenis; el.dataset.kcAsal = el.style.cursor || '';
  el.style.cursor = `var(--kc-${jenis})`;
}

export function kemasKursor() {
  const root = document.documentElement;
  const hidup = matchMedia('(pointer: fine)').matches && settings()?.kursor !== false;
  root.classList.toggle('kc', hidup);
  if (!hidup) pulih();
  if (dipasang) return;
  dipasang = true;
  root.style.setProperty('--kc-def', `${CUR.def} 4 3, auto`);
  root.style.setProperty('--kc-ptr', `${CUR.ptr} 16 6, pointer`);
  root.style.setProperty('--kc-grab', `${CUR.grab} 16 14, grab`);
  root.style.setProperty('--kc-grabbing', `${CUR.grabbing} 16 16, grabbing`);
  addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && root.classList.contains('kc')) tukar(e.target); }, true);
  // percikan bintang bila klik (tetikus sahaja)
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || !root.classList.contains('kc')) return;
    root.classList.add('kc-down');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const s = document.createElement('div');
    s.className = 'kc-spark'; s.setAttribute('aria-hidden', 'true');
    s.style.left = `${e.clientX}px`; s.style.top = `${e.clientY}px`;
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2, r = 20 + Math.random() * 12, i = document.createElement('i');
      i.style.cssText = `--c:${COLS[k % 5]};--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r}px`;
      s.appendChild(i);
    }
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 650);
  }, true);
  const lepas = () => root.classList.remove('kc-down');
  addEventListener('pointerup', lepas, true);
  addEventListener('pointercancel', lepas, true);
  matchMedia('(pointer: fine)').addEventListener?.('change', kemasKursor);
}
