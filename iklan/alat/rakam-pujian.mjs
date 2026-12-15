// =====================================================================
//  RAKAM KOLEKSI PUJIAN & KATA SEMANGAT (bahan iklan "suara keibuan")
//  Satu klip MP4 (9:16, 1080x1920, dengan audio sebenar aplikasi) bagi setiap ayat
//  PRAISE / ISLAMIC_PRAISE / ENCOURAGE / ISLAMIC_ENCOURAGE / TALK.done / TALK.doneAll.
//    node iklan/alat/rakam-pujian.mjs            (01-15: koleksi permulaan)
//    node iklan/alat/rakam-pujian.mjs baki       (16-34: baki ayat)
//    node iklan/alat/rakam-pujian.mjs semua      (01-34)
//    node iklan/alat/rakam-pujian.mjs 3 7        (nombor fail tertentu)
//  Hasil: iklan/pujian/NN-jenis-ayat.mp4 + iklan/pujian/SENARAI.md
//  Audio dirakam dari dalam pelayar (semua bunyi ke satu AudioContext -> MediaRecorder),
//  kemudian digabung dengan video Playwright guna ffmpeg.
// =====================================================================
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PRAISE, ENCOURAGE, ISLAMIC_PRAISE, ISLAMIC_ENCOURAGE } from '../../js/data/content.js';
import { TALK } from '../../js/talk.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const OUT = join(ROOT, 'iklan/pujian');
const TMP = join(OUT, '.tmp');
const PORT = 8833;
const W = 1080, H = 1920, Z = 2.5; // dipaparkan sebagai telefon 432x768 dizum 2.5x -> 1080x1920 tajam

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const LIST = [
  ...ISLAMIC_PRAISE.map((t) => ({ kind: 'good', jenis: 'pujian-islamik', t, game: 'kedai' })),
  ...PRAISE.map((t, i) => ({ kind: 'good', jenis: 'pujian', t, game: i % 2 ? 'makmal' : 'kedai' })),
  ...ISLAMIC_ENCOURAGE.map((t) => ({ kind: 'try', jenis: 'semangat-islamik', t, game: 'kedai' })),
  ...ENCOURAGE.map((t, i) => ({ kind: 'try', jenis: 'semangat', t, game: i % 2 ? 'makmal' : 'kedai' })),
  ...TALK.done.map((t, i) => ({ kind: 'done', jenis: 'level-selesai', t, game: i % 2 ? 'makmal' : 'kedai' })),
  ...TALK.doneAll.map((t, i) => ({ kind: 'done', jenis: 'level-sempurna', t, game: i % 2 ? 'kedai' : 'makmal' })),
];

// Susunan koleksi (nombor fail tetap): 15 permulaan (campuran) dahulu = 01-15, baki 19 ayat = 16-34.
const PERMULAAN = [1, 2, 10, 13, 14, 18, 21, 22, 24, 27, 28, 29, 31, 32, 34]; // indeks dalam LIST (bermula 1)
const ORDER = [...PERMULAAN, ...LIST.map((_, i) => i + 1).filter((k) => !PERMULAAN.includes(k))]
  .map((k, i) => { const x = LIST[k - 1]; const no = String(i + 1).padStart(2, '0'); return { ...x, no, file: `${no}-${x.jenis}-${slug(x.t)}.mp4` }; });
const arg = process.argv.slice(2);
const nos = arg[0] === 'semua' ? ORDER.map((_, i) => i + 1) : arg[0] === 'baki' ? ORDER.map((_, i) => i + 1).slice(15)
  : arg.length ? arg.map(Number).filter(Boolean) : ORDER.map((_, i) => i + 1).slice(0, 15);
const todo = nos.map((k) => ORDER[k - 1]).filter(Boolean);

// ---- dipasang sebelum aplikasi dimuat: semua bunyi melalui satu AudioContext yang dirakam ----
const INIT = (Z) => {
  document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.zoom = Z; });
  const Orig = window.AudioContext || window.webkitAudioContext;
  let one = null;
  const get = () => { if (!one) { one = new Orig(); window.__recDest = one.createMediaStreamDestination(); } return one; };
  function AC() { return get(); }
  AC.prototype = Orig.prototype;
  window.AudioContext = window.webkitAudioContext = AC;
  const conn = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dst, ...r) {
    const res = conn.call(this, dst, ...r);
    if (dst && dst === this.context.destination && window.__recDest) conn.call(this, window.__recDest);
    return res;
  };
  window.__playing = 0; window.__played = 0;
  const OA = window.Audio;
  window.Audio = function (src) {
    const a = new OA(src);
    const c = get();
    try { c.createMediaElementSource(a).connect(c.destination); } catch { /* */ }
    a.addEventListener('play', () => { window.__playing++; window.__played++; });
    const end = () => { window.__playing = Math.max(0, window.__playing - 1); window.__lastEnd = Date.now(); };
    a.addEventListener('ended', end); a.addEventListener('pause', end);
    return a;
  };
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(TMP, { recursive: true });
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { stdio: 'ignore', cwd: ROOT });
await sleep(900);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const base = `http://localhost:${PORT}/index.html`;

// profil contoh "Aisyah" (Kakak) dibuat dalam setiap konteks
async function onboard(pg) {
  await pg.goto(base);
  await pg.fill('input[aria-label="Nama pemain"]', 'Aisyah');
  await pg.click('text=Seterusnya');
  await pg.evaluate(() => document.querySelector('[data-call="kakak"]')?.click());
  await pg.click('text=Seterusnya'); await pg.click('text=Jom Mula!');
  await pg.waitForSelector('.mode-card', { timeout: 15000 });
}

const rows = [];
for (const it of todo) {
  process.stdout.write(`${it.no} ${it.t} ... `);
  const vdir = join(TMP, it.no); rmSync(vdir, { recursive: true, force: true });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, recordVideo: { dir: vdir, size: { width: 1080, height: 1920 } } });
  await ctx.addInitScript(INIT, Z);
  const tVid = Date.now();
  const page = await ctx.newPage();
  await onboard(page);
  await page.evaluate((g) => { location.hash = `#/g/${g}/1`; }, it.game);
  await page.waitForFunction((g) => window.__gmPlay?.id === g && document.querySelector('.gm-stage')?.children.length, it.game, { timeout: 15000 });
  await sleep(2500); // biar arahan awal mula, kemudian diam
  const spoken = [];
  await page.exposeFunction('__said', (x) => spoken.push(x));
  await page.evaluate(async ({ t, kind }) => {
    const A = await import('/js/audio.js'); A.stopSpeak();
    const C = await import('/js/data/content.js'); const T = (await import('/js/talk.js')).TALK;
    const set = (arr) => arr.splice(0, arr.length, t);
    if (kind === 'good') { set(C.PRAISE); set(C.ISLAMIC_PRAISE); }
    if (kind === 'try') { set(C.ENCOURAGE); set(C.ISLAMIC_ENCOURAGE); }
    if (kind === 'done') { set(T.done); set(T.doneAll); }
    globalThis.__dcCapture = { push: (x) => window.__said(x.text) };
    // tiada lagi arahan/ucapan lain selepas ini
    const g = window.__gmPlay; g.ctx.say = () => Promise.resolve();
    window.__played = 0; window.__playing = 0;
  }, it);
  await sleep(700);
  // mula rakam audio
  const tRec = await page.evaluate(() => {
    const c = new AudioContext(); if (c.state !== 'running') c.resume();
    window.__chunks = [];
    const mr = new MediaRecorder(window.__recDest.stream, { mimeType: 'audio/webm;codecs=opus' });
    mr.ondataavailable = (e) => e.data.size && window.__chunks.push(e.data);
    mr.start(100); window.__mr = mr;
    return Date.now();
  });
  await sleep(700);
  await page.evaluate(({ kind }) => {
    const c = window.__gmPlay.ctx;
    if (kind === 'good') c.good();
    if (kind === 'try') { c.miss(); setTimeout(() => c.miss(), 900); }
    if (kind === 'done') c.done();
  }, it);
  // tunggu suara selesai
  // suara berbilang ayat ada jeda pendek antara klip: tunggu sehingga senyap stabil 900 ms
  await page.waitForFunction(() => window.__played > 0 && window.__playing === 0 && Date.now() - (window.__lastEnd || 0) > 900, null, { timeout: 20000, polling: 100 }).catch(() => {});
  await sleep(500);
  const b64 = await page.evaluate(() => new Promise((res) => {
    window.__mr.onstop = async () => { const buf = await new Blob(window.__chunks).arrayBuffer(); let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); res(btoa(s)); };
    window.__mr.stop();
  }));
  const tEnd = Date.now();
  const vid = page.video();
  await ctx.close();
  const raw = await vid.path();
  const aud = join(TMP, `${it.no}.webm`);
  writeFileSync(aud, Buffer.from(b64, 'base64'));
  const off = ((tRec - tVid) / 1000).toFixed(3);
  const dur = ((tEnd - tRec) / 1000).toFixed(3);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', off, '-i', raw, '-i', aud, '-t', dur,
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30',
    '-c:a', 'aac', '-b:a', '160k', '-af', 'loudnorm=I=-16:TP=-1.5', '-movflags', '+faststart', join(OUT, it.file)]);
  const heard = spoken.join(' | ');
  rows.push({ ...it, heard, dur });
  console.log(`ok (${dur}s) [${heard}]`);
}
await browser.close(); server.kill();
rmSync(TMP, { recursive: true, force: true });

// SENARAI.md meliputi semua fail yang ada dalam folder (bukan hanya yang dirakam kali ini)
{
  const heardOf = (x) => (x.kind === 'done' ? `Alhamdulillah! ${x.t}` : x.t);
  const md = ['# Koleksi suara pujian & kata semangat BIJAKU', '',
    'Setiap klip: rakaman skrin sebenar aplikasi (9:16, 1080×1920) dengan suara asal "Aisyah". 01-15 koleksi permulaan, 16-34 baki ayat.',
    'Jana semula: `node iklan/alat/rakam-pujian.mjs` (01-15), `... baki` (16-34), `... semua`.', '',
    '| No | Jenis | Ayat yang didengar | Fail |', '|---|---|---|---|',
    ...ORDER.filter((x) => existsSync(join(OUT, x.file))).map((x) => `| ${x.no} | ${x.jenis} | ${heardOf(x)} | \`${x.file}\` |`)];
  writeFileSync(join(OUT, 'SENARAI.md'), md.join('\n') + '\n');
}
console.log(`Siap: ${rows.length} klip dalam iklan/pujian/`);
