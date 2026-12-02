// Garis masa iklan #2: segmen narator diletakkan berturutan dengan jeda pendek.
import vo from './vo.json';
export const FPS = 30;
export type Seg = { f: string; dur: number; src: number; sub: { a: number; b: number; t: string }[]; start: number; end: number };
const GAP_AFTER: Record<number, number> = { 3: 0.25, 6: 1.1 }; // selepas "Masa skrin?" lebih rapat; selepas Makmal ada ruang untuk "Hebat!"
let t = 0.5;
export const SEGS: Seg[] = (vo as any[]).map((s, i) => {
  const seg = { ...s, start: t, end: t + s.dur };
  t = seg.end + (GAP_AFTER[i] ?? 0.45);
  return seg;
});
export const END_HOLD = 3.2;
export const TOTAL = SEGS[SEGS.length - 1].end + END_HOLD;
export const sec = (s: number) => Math.round(s * FPS);
// babak: dari mula segmen hingga mula babak seterusnya
const SC = [[0], [1], [2], [3, 4], [5], [6], [7], [8], [9]];
export const SCENES = SC.map((ix, k) => ({
  segs: ix, start: SEGS[ix[0]].start - (k === 0 ? 0.5 : 0.15),
  end: k + 1 < SC.length ? SEGS[SC[k + 1][0]].start - 0.15 : TOTAL,
}));
// masa (dalam babak) frasa sari kata yang mengandungi perkataan tertentu
export const at = (segIx: number, word: string, scene: number) => {
  const s = SEGS[segIx]; const p = s.sub.find((x) => x.t.toLowerCase().includes(word.toLowerCase()));
  return (p ? s.start + p.a : s.start) - SCENES[scene].start;
};
