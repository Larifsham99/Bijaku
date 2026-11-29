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
// -> { teks, tahan: [ejaan...] }
export function sebutan(teks) {
  let s = teks; const tahan = [];
  for (const e of ENTRI) {
    e.re.lastIndex = 0;
    if (!e.re.test(s)) continue;
    if (e.status === 'DISAHKAN' && e.teks_sebutan) s = s.replace(e.re, (m, pre, w, suf) => pre + e.teks_sebutan + suf);
    else tahan.push(e.ejaan);
  }
  return { teks: s, tahan };
}
