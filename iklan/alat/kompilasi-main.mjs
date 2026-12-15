// =====================================================================
//  KOMPILASI "ANAK BERMAIN" — 5 babak dari iklan/main/ dalam mockup telefon & tablet
//  (9:16, 1080x1920): tajuk permainan, sari kata ikut masa suara, muzik latar asli, kad penutup.
//    node iklan/alat/kompilasi-main.mjs
//  Hasil: iklan/bijaku-anak-bermain.mp4
//  Perlu: rakaman babak (node iklan/alat/rakam-main.mjs), ffmpeg, python3 + numpy.
// =====================================================================
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const SRC = join(ROOT, 'iklan/main');
const TMP = join(ROOT, 'iklan/.main-tmp');
const OUT = join(ROOT, 'iklan/bijaku-anak-bermain.mp4');
const LINK = 'bijaku.online/jualan';
const XF = 0.35;      // tempoh peralihan antara babak
const END = 3.6;      // kad penutup

// susunan babak + tajuk
const BABAK = [
  { id: 'abc-telefon', nama: 'ABC Ceria' },
  { id: 'warna-tablet', nama: 'Warna & Bentuk' },
  { id: 'bunyi-telefon', nama: 'Teka Bunyi' },
  { id: 'haiwan-tablet', nama: 'Dunia Haiwan' },
  { id: 'soleh-telefon', nama: 'Si Cilik Soleh' },
];
// kedudukan skrin dalam bingkai 1080x1920 (skrin dirakam: telefon 864x1536, tablet 1152x1536)
const DEV = {
  telefon: { sw: 666, sh: 1184, bez: 26, rad: 78 },
  tablet: { sw: 870, sh: 1160, bez: 36, rad: 58 },
};
const TOP = 300; // bahagian atas bingkai peranti (luar)

const sh = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
rmSync(TMP, { recursive: true, force: true }); mkdirSync(TMP, { recursive: true });

const FONT = `@font-face{font-family:B;src:url(data:font/woff2;base64,${readFileSync(join(ROOT, 'fonts/baloo2-latin.woff2')).toString('base64')})}`;
const ICON = `data:image/png;base64,${readFileSync(join(ROOT, 'icons/icon-512.png')).toString('base64')}`;
const CSS = `${FONT}*{margin:0;box-sizing:border-box}html,body{width:1080px;height:1920px;background:transparent;font-family:B,"Noto Color Emoji",sans-serif;overflow:hidden}
.bg{position:absolute;inset:0;background:radial-gradient(circle at 20% 15%,#fff 0,#fff0 40%),linear-gradient(170deg,#ffe3f0 0%,#f3e6ff 45%,#dff3ff 100%)}
.bg i{position:absolute;border-radius:50%;opacity:.55}
.dev{position:absolute;left:50%;transform:translateX(-50%);background:transparent;border-style:solid;border-color:#1d1b2b;box-shadow:0 40px 80px rgba(70,40,120,.30),0 0 0 4px #3a3750,inset 0 0 0 3px #000}
.dev .cam{position:absolute;left:50%;transform:translateX(-50%);background:#0b0a12;border-radius:999px}
.dev .btn{position:absolute;background:#2b2840;border-radius:6px}
.hd{position:absolute;left:0;right:0;top:70px;display:flex;flex-direction:column;align-items:center;gap:14px}
.hd h1{font-size:78px;line-height:1;color:#2b2350;font-weight:800;letter-spacing:.5px}
.hd .tag{font-size:42px;font-weight:800;color:#fff;padding:10px 34px;border-radius:999px;box-shadow:0 8px 20px rgba(0,0,0,.15)}
.tag.betul{background:#20b26b}.tag.salah{background:#ff8a3d}
.sub{position:absolute;left:50px;right:50px;top:1595px;display:flex;justify-content:center}
.sub b{font-size:54px;line-height:1.15;font-weight:800;text-align:center;padding:20px 40px;border-radius:38px;box-shadow:0 10px 26px rgba(43,35,80,.25);border:5px solid #fff}
.sub .arahan{background:#2b2350;color:#fff}.sub .galakan{background:#ff8a3d;color:#fff}.sub .pujian{background:#ff3d8b;color:#fff}
.ft{position:absolute;left:0;right:0;bottom:46px;text-align:center;font-size:36px;font-weight:800;color:#6b5f8f;letter-spacing:1px}
.end{position:absolute;inset:0;background:linear-gradient(180deg,#fff4fa,#ffe1ef 55%,#ffd0e6);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:32px;text-align:center;color:#2b2350;padding:0 80px}
.end img{width:300px;height:300px;border-radius:70px;box-shadow:0 20px 50px rgba(255,95,162,.35)}
.end h1{font-size:120px;line-height:1;letter-spacing:4px;color:#ff3d8b}
.end p{font-size:58px;line-height:1.2;font-weight:800}
.end small{font-size:44px;font-weight:600;color:#6b5f8f}
.end .url{margin-top:18px;background:#ff3d8b;color:#fff;font-size:64px;font-weight:800;padding:24px 56px;border-radius:999px}`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
async function png(html, path) {
  await page.setContent(`<style>${CSS}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, omitBackground: true });
}

// latar (gelembung lembut)
const dots = [[90, 520, 120, '#ffc2dc'], [980, 760, 160, '#cfe8ff'], [120, 1380, 140, '#e3d4ff'], [960, 1500, 110, '#ffd9b8'], [880, 250, 90, '#d6f5e3']]
  .map(([x, y, r, c]) => `<i style="left:${x - r / 2}px;top:${y - r / 2}px;width:${r}px;height:${r}px;background:${c}"></i>`).join('');
await png(`<div class="bg">${dots}</div><div class="ft">BIJAKU · ${LINK}</div>`, join(TMP, 'bg.png'));
// bingkai peranti (lubang skrin lutsinar)
for (const [k, d] of Object.entries(DEV)) {
  const w = d.sw + d.bez * 2, h = d.sh + d.bez * 2;
  // kamera dalam bingkai supaya tidak menutup bar atas aplikasi
  const cam = `<div class="cam" style="top:${-d.bez / 2 - 7}px;width:14px;height:14px;box-shadow:0 0 0 3px #26233a"></div>`;
  const btns = k === 'telefon' ? `<div class="btn" style="right:-10px;top:260px;width:8px;height:120px"></div><div class="btn" style="left:-10px;top:220px;width:8px;height:80px"></div><div class="btn" style="left:-10px;top:320px;width:8px;height:80px"></div>` : `<div class="btn" style="right:120px;top:-10px;width:100px;height:8px"></div>`;
  await png(`<div class="dev" style="top:${TOP}px;width:${w}px;height:${h}px;border-width:${d.bez}px;border-radius:${d.rad}px">${cam}${btns}</div>`, join(TMP, `dev-${k}.png`));
}

// ---- babak ----
const scenes = [];
for (const [i, b] of BABAK.entries()) {
  const meta = JSON.parse(readFileSync(join(SRC, `${b.id}.json`), 'utf8'));
  const d = DEV[meta.dev];
  const x = Math.round((1080 - d.sw) / 2), y = TOP + d.bez;
  const tag = meta.skrip === 'salah' ? '<span class="tag salah">Tersalah? Dipujuk, bukan dimarahi</span>' : '<span class="tag betul">Jawab betul, terus dipuji!</span>';
  const head = join(TMP, `h${i}.png`);
  await png(`<div class="hd"><h1>${esc(b.nama)}</h1>${tag}</div>`, head);
  const subs = [];
  for (const [k, s] of meta.said.entries()) {
    const f = join(TMP, `s${i}-${k}.png`);
    const icon = s.mood === 'pujian' ? '💕 ' : s.mood === 'galakan' ? '🤗 ' : '';
    await png(`<div class="sub"><b class="${s.mood}">${icon}${esc(s.text)}</b></div>`, f);
    subs.push({ f, a: Math.max(0, s.t), z: Math.min(meta.dur, s.end + 0.15) });
  }
  const out = join(TMP, `scene${i}.mp4`);
  const inputs = ['-i', join(TMP, 'bg.png'), '-i', join(SRC, `${b.id}.mp4`), '-i', join(TMP, `dev-${meta.dev}.png`), '-i', head, ...subs.flatMap((s) => ['-i', s.f])];
  let fc = `[0:v]loop=-1:1:0,trim=duration=${meta.dur},setpts=PTS-STARTPTS[bg];[1:v]scale=${d.sw}:${d.sh}:flags=lanczos,setsar=1[sc];[bg][sc]overlay=${x}:${y}[v0];[v0][2:v]overlay=0:0[v1];[v1][3:v]overlay=0:0[v2]`;
  let last = 'v2';
  subs.forEach((s, k) => { fc += `;[${last}][${4 + k}:v]overlay=0:0:enable='between(t,${s.a.toFixed(2)},${s.z.toFixed(2)})'[w${k}]`; last = `w${k}`; });
  fc += `;[${last}]fps=30,format=yuv420p[vo];[1:a]aresample=48000,apad,atrim=0:${meta.dur}[ao]`;
  sh('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', fc, '-map', '[vo]', '-map', '[ao]', '-t', String(meta.dur),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', out]);
  scenes.push({ out, dur: meta.dur });
  console.log(`babak ${i + 1}: ${b.nama} (${meta.dev}) ${meta.dur}s`);
}
// kad penutup
const endPng = join(TMP, 'end.png');
await png(`<div class="end"><img src="${ICON}"><h1>BIJAKU</h1><p>Anak belajar, dipuji<br>&amp; dipujuk dengan lembut</p><small>15 permainan Bahasa Melayu<br>untuk kanak-kanak 3–6 tahun</small><div class="url">${LINK}</div></div>`, endPng);
await browser.close();
const endMp4 = join(TMP, 'end.mp4');
sh('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-t', String(END), '-i', endPng, '-f', 'lavfi', '-t', String(END), '-i', 'anullsrc=r=48000:cl=stereo',
  '-vf', 'fps=30,format=yuv420p', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-c:a', 'aac', '-b:a', '192k', endMp4]);
scenes.push({ out: endMp4, dur: END });

// ---- sambung dengan peralihan lembut ----
const ins = scenes.flatMap((s) => ['-i', s.out]);
let fc = '', vl = '0:v', al = '0:a', off = 0;
for (let k = 1; k < scenes.length; k++) {
  off += scenes[k - 1].dur - XF;
  fc += `[${vl}][${k}:v]xfade=transition=fade:duration=${XF}:offset=${off.toFixed(3)}[v${k}];[${al}][${k}:a]acrossfade=d=${XF}[a${k}];`;
  vl = `v${k}`; al = `a${k}`;
}
const total = off + scenes.at(-1).dur;
const joined = join(TMP, 'joined.mp4');
sh('ffmpeg', ['-y', '-loglevel', 'error', ...ins, '-filter_complex', fc.replace(/;$/, ''), '-map', `[${vl}]`, '-map', `[${al}]`,
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', joined]);

// ---- muzik latar asli: perlahan di bawah suara, naik pada kad penutup ----
const music = join(TMP, 'music.wav');
sh('python3', [join(ROOT, 'iklan/alat/music.py'), music, String(Math.ceil(total) + 1)]);
const endAt = (total - END).toFixed(3);
sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', joined, '-i', music, '-filter_complex',
  `[0:a]loudnorm=I=-15:TP=-1.5,aresample=48000[voc];` +
  `[1:a]atrim=0:${total.toFixed(3)},aresample=48000,volume='if(lt(t,${endAt}),0.11,0.11+0.27*min(1,(t-${endAt})/0.6))':eval=frame,afade=t=in:d=0.5,afade=t=out:st=${(total - 1.3).toFixed(3)}:d=1.3[mus];` +
  `[voc][mus]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.89[a]`,
  '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', OUT]);
rmSync(TMP, { recursive: true, force: true });
console.log(`Siap: ${OUT} (${total.toFixed(1)} s)`);
