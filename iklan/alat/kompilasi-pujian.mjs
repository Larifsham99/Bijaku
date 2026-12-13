// =====================================================================
//  KOMPILASI PUJIAN 30 SAAT — sambung klip iklan/pujian/*.mp4 menjadi satu video iklan
//  (9:16, 1080x1920): sari kata, label cerita di atas, kad penutup + muzik latar asli.
//    node iklan/alat/kompilasi-pujian.mjs
//  Hasil: iklan/bijaku-pujian-30s.mp4
//  Perlu: klip iklan/pujian/ (node iklan/alat/rakam-pujian.mjs semua), ffmpeg, python3 + numpy.
// =====================================================================
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const CLIPS = join(ROOT, 'iklan/pujian');
const TMP = join(ROOT, 'iklan/.kompilasi-tmp');
const OUT = join(ROOT, 'iklan/bijaku-pujian-30s.mp4');
const TOTAL = 30;
const LINK = 'bijaku.online/jualan';

// Jalan cerita: betul -> dipuji, salah -> dipujuk, betul lagi -> dipuji, level selesai -> syukur
// from: saat mula dalam klip (sebelum reben/bunyi pertama); label: tajuk di atas (null = kekal label sebelumnya)
const SEG = [
  { no: '01', sub: 'Alhamdulillah, betul!', from: 0.45, label: 'Dengar sendiri cara BIJAKU memuji anak anda' },
  { no: '04', sub: 'Bagus, sayang!', from: 0.45 },
  { no: '05', sub: 'Pandainya, sayang!', from: 0.45 },
  { no: '03', sub: 'Kamu semakin bijak!', from: 0.45 },
  { no: '07', sub: 'Tidak mengapa, cuba lagi.\nInsya-Allah boleh!', from: 0.45, label: 'Bila tersalah? Dipujuk, bukan dimarahi' },
  { no: '11', sub: 'Tak apa, sayang.\nKita cuba lagi, ya?', from: 1.45 },
  { no: '06', sub: 'Hebatnya kamu!', from: 0.45, label: 'Cuba lagi... dan berjaya!' },
  { no: '28', sub: 'Wah, pandainya!', from: 0.45 },
  { no: '14', sub: 'Alhamdulillah!\nWah, semua betul! Terbaik!', from: 0.9, label: 'Habis level, disambut dengan syukur' },
];

const sh = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const fileOf = (no) => readdirSync(CLIPS).find((f) => f.startsWith(`${no}-`) && f.endsWith('.mp4'));
// hujung suara = permulaan senyap terakhir
function voiceEnd(path) {
  const log = execFileSync('sh', ['-c', 'ffmpeg -i "$0" -af silencedetect=n=-40dB:d=0.3 -f null - 2>&1', path], { encoding: 'utf8' });
  return [...log.matchAll(/silence_start: ([0-9.]+)/g)].map((m) => +m[1]).at(-1);
}

rmSync(TMP, { recursive: true, force: true }); mkdirSync(TMP, { recursive: true });

// ---- 1. tempoh setiap segmen ----
let t = 0;
for (const s of SEG) {
  s.file = join(CLIPS, fileOf(s.no));
  s.to = voiceEnd(s.file) + 0.3;
  s.dur = +(s.to - s.from).toFixed(3);
  s.start = t; t += s.dur;
}
const endDur = +(TOTAL - t).toFixed(3);
console.log(SEG.map((s) => `${s.no} ${s.dur}s`).join(', '), `| kad penutup ${endDur}s`);
if (endDur < 2) throw new Error('Segmen terlalu panjang untuk 30 saat');

// ---- 2. lapisan teks (PNG lutsinar) dengan fon jenama ----
const FONT = `@font-face{font-family:B;src:url(data:font/woff2;base64,${readFileSync(join(ROOT, 'fonts/baloo2-latin.woff2')).toString('base64')})}`;
const ICON = `data:image/png;base64,${readFileSync(join(ROOT, 'icons/icon-512.png')).toString('base64')}`;
const CSS = `${FONT}*{margin:0;box-sizing:border-box}html,body{width:1080px;height:1920px;background:transparent;font-family:B,sans-serif}
.sub{position:absolute;left:60px;right:60px;top:1560px;display:flex;justify-content:center}
.sub b{background:rgba(43,35,80,.88);color:#fff;font-size:62px;line-height:1.15;font-weight:800;text-align:center;padding:22px 44px;border-radius:40px;white-space:pre-line;box-shadow:0 10px 30px rgba(0,0,0,.25)}
.lab{position:absolute;left:30px;right:30px;top:215px;display:flex;justify-content:center}
.lab b{width:100%;min-height:215px;display:flex;align-items:center;justify-content:center;background:#ff5fa2;color:#fff;font-size:60px;line-height:1.12;font-weight:800;text-align:center;padding:20px 40px;border-radius:40px;box-shadow:0 10px 30px rgba(255,95,162,.4);border:5px solid #fff}
.end{position:absolute;inset:0;background:linear-gradient(180deg,#fff4fa,#ffe1ef 55%,#ffd0e6);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;text-align:center;color:#2b2350;padding:0 80px}
.end img{width:300px;height:300px;border-radius:70px;box-shadow:0 20px 50px rgba(255,95,162,.35)}
.end h1{font-size:120px;line-height:1;letter-spacing:4px;color:#ff3d8b}
.end p{font-size:60px;line-height:1.2;font-weight:800}
.end small{font-size:44px;font-weight:600;color:#6b5f8f}
.end .url{margin-top:20px;background:#ff3d8b;color:#fff;font-size:64px;font-weight:800;padding:24px 56px;border-radius:999px}`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
async function png(html, path) {
  await page.setContent(`<style>${CSS}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, omitBackground: true });
}
let label = '';
for (const s of SEG) {
  if (s.label) label = s.label;
  s.png = join(TMP, `t${s.no}.png`);
  await png(`<div class="lab"><b>${esc(label)}</b></div><div class="sub"><b>${esc(s.sub)}</b></div>`, s.png);
}
const endPng = join(TMP, 'end.png');
await png(`<div class="end"><img src="${ICON}"><h1>BIJAKU</h1><p>Suara lembut yang memuji<br>&amp; memujuk anak anda</p><small>Aplikasi belajar Bahasa Melayu<br>untuk kanak-kanak 3–6 tahun</small><div class="url">${LINK}</div></div>`, endPng);
await browser.close();

// ---- 3. segmen video (potong + lapisan teks) ----
const V = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', '30', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2'];
const parts = [];
for (const s of SEG) {
  const out = join(TMP, `s${s.no}.mp4`);
  sh('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(s.from), '-t', String(s.dur), '-i', s.file, '-i', s.png,
    '-filter_complex', `[0:v][1:v]overlay=0:0,setsar=1[v];[0:a]aresample=48000,afade=t=in:d=0.03,afade=t=out:st=${(s.dur - 0.05).toFixed(3)}:d=0.05[a]`,
    '-map', '[v]', '-map', '[a]', ...V, out]);
  parts.push(out);
}
const endMp4 = join(TMP, 'end.mp4');
sh('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-t', String(endDur), '-i', endPng, '-f', 'lavfi', '-t', String(endDur), '-i', 'anullsrc=r=48000:cl=stereo',
  '-filter_complex', `[0:v]format=yuv420p,fade=t=in:d=0.35,setsar=1[v]`, '-map', '[v]', '-map', '1:a', ...V, endMp4]);
parts.push(endMp4);
writeFileSync(join(TMP, 'list.txt'), parts.map((p) => `file '${p}'`).join('\n'));
const joined = join(TMP, 'joined.mp4');
sh('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(TMP, 'list.txt'), '-c', 'copy', joined]);

// ---- 4. muzik latar asli: perlahan di bawah suara, naik pada kad penutup ----
const music = join(TMP, 'music.wav');
sh('python3', [join(ROOT, 'iklan/alat/music.py'), music, String(TOTAL + 1)]);
const endAt = (TOTAL - endDur).toFixed(3);
sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', joined, '-i', music, '-filter_complex',
  `[0:a]loudnorm=I=-15:TP=-1.5,aresample=48000[voc];` +
  `[1:a]atrim=0:${TOTAL},aresample=48000,volume='if(lt(t,${endAt}),0.10,0.10+0.28*min(1,(t-${endAt})/0.6))':eval=frame,afade=t=in:d=0.4,afade=t=out:st=${TOTAL - 1.2}:d=1.2[mus];` +
  `[voc][mus]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.89[a]`,
  '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(TOTAL), '-movflags', '+faststart', OUT]);
rmSync(TMP, { recursive: true, force: true });
console.log(`Siap: ${OUT}`);
