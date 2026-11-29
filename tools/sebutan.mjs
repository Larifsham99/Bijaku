// KAMUS SEBUTAN VO: audio/sebutan.json
// Teks paparan tidak pernah diubah. Skrip TTS sahaja yang memakai teks_sebutan (status DISAHKAN).
// Ayat yang mengandungi perkataan PERLU PENGESAHAN dikembalikan dengan `tahan` supaya tidak dijana sebagai audio akhir.
import { readFileSync } from 'node:fs';
const K = JSON.parse(readFileSync(new URL('../audio/sebutan.json', import.meta.url), 'utf8'));
export const LETTER = Object.fromEntries(Object.entries(K.huruf).map(([k, v]) => [k, v.teks_sebutan]));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rx = (w) => new RegExp(`(^|[^\\p{L}'’-])(${esc(w)})((?:nya|lah|kah)?)(?=$|[^\\p{L}'’-])`, 'giu');
const ENTRI = K.perkataan.map((e) => ({ ...e, re: rx(e.ejaan) }));
export const KAMUS = K;
const HURUF_TAHAN = Object.entries(K.huruf).filter(([, v]) => v.status !== 'DISAHKAN').map(([k]) => k);
// -> { teks, tahan: [ejaan...] }
export function sebutan(teks) {
  let s = teks; const tahan = [];
  for (const e of ENTRI) {
    e.re.lastIndex = 0;
    if (!e.re.test(s)) continue;
    if (e.status === 'DISAHKAN' && e.teks_sebutan) s = s.replace(e.re, (m, pre, w, suf) => pre + (/^\p{Lu}/u.test(w) ? e.teks_sebutan.charAt(0).toUpperCase() + e.teks_sebutan.slice(1) : e.teks_sebutan) + suf); // kekal huruf besar awal
    else tahan.push(e.ejaan);
  }
  for (const L of HURUF_TAHAN) if (new RegExp(`(^|[^A-Za-z'’-])${L}(?=$|[^A-Za-z'’-])`, 'i').test(teks)) tahan.push(`huruf ${L}`);
  return { teks: s, tahan };
}
