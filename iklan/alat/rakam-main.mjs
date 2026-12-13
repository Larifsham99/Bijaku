// =====================================================================
//  RAKAM "ANAK BERMAIN" — aplikasi sebenar dimainkan dengan jari kanak-kanak (lapisan tangan),
//  soalan disebut, jari menekan jawapan: betul -> dipuji, salah -> dipujuk.
//    node iklan/alat/rakam-main.mjs                 (semua babak dalam BABAK)
//    node iklan/alat/rakam-main.mjs abc-telefon     (satu babak)
//  Hasil: iklan/main/<babak>.mp4 (skrin sahaja + audio sebenar) dan <babak>.json (masa ayat untuk sari kata)
//  Digabung oleh iklan/alat/kompilasi-main.mjs ke dalam mockup telefon/tablet.
// =====================================================================
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const OUT = join(ROOT, 'iklan/main');
const TMP = join(OUT, '.tmp');
const PORT = 8836;

// peranti: saiz CSS seperti peranti sebenar; z = deviceScaleFactor (bingkai screencast dalam piksel peranti)
const DEV = {
  telefon: { css: [432, 768], z: 2 },
  tablet: { css: [768, 1024], z: 1.5 },
};
// babak: mod permainan, peranti, skrip ('betul' = terus betul; 'salah' = salah, salah (dipujuk), betul)
export const BABAK = [
  { id: 'abc-telefon', mode: 'abc', dev: 'telefon', skrip: 'betul' },
  { id: 'warna-tablet', mode: 'warna', dev: 'tablet', skrip: 'salah' },
  { id: 'bunyi-telefon', mode: 'bunyi', dev: 'telefon', skrip: 'betul' },
  { id: 'haiwan-tablet', mode: 'haiwan', dev: 'tablet', skrip: 'salah' },
  { id: 'soleh-telefon', mode: 'soleh', dev: 'telefon', skrip: 'betul' },
];

const INIT = () => {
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
  window.__playing = 0; window.__played = 0; window.__lastEnd = 0; window.__said = [];
  const OA = window.Audio;
  window.Audio = function (src) {
    const a = new OA(src);
    const c = get();
    try { c.createMediaElementSource(a).connect(c.destination); } catch { /* */ }
    let rec = null;
    a.addEventListener('play', () => { window.__playing++; window.__played++; rec = { s: Date.now(), e: 0 }; (window.__plays ||= []).push(rec); });
    const end = () => { window.__playing = Math.max(0, window.__playing - 1); window.__lastEnd = Date.now(); if (rec && !rec.e) rec.e = Date.now(); };
    a.addEventListener('ended', end); a.addEventListener('pause', end);
    return a;
  };
  globalThis.__dcCapture = { push: (x) => window.__said.push({ text: x.text, mood: x.mood, at: Date.now() }) };
  // ---- jari kanak-kanak ----
  const HAND = '<svg viewBox="0 0 48 48" width="100%" height="100%"><path d="M19 6c2 0 3.5 1.6 3.5 3.6V22l1.2-.2c.6-1.6 2-2.6 3.6-2.6 1.4 0 2.6.7 3.2 1.8.7-.4 1.4-.6 2.2-.6 1.6 0 3 .9 3.6 2.3.5-.2 1-.3 1.6-.3 2.2 0 4 1.8 4 4v7.6C42 42 36.4 46 30 46h-3.2c-4 0-7.6-1.9-9.9-5.1L9.3 30.2c-1-1.5-.7-3.5.8-4.6 1.4-1 3.3-.8 4.5.4l.9 1V9.6C15.5 7.6 17 6 19 6z" fill="#ffd9bf" stroke="#8a5a44" stroke-width="2.2" stroke-linejoin="round"/><path d="M16.5 9.5c.6-1.4 3.6-1.6 4.4 0" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".7"/></svg>';
  window.__finger = {
    el: null,
    mk() {
      if (this.el) return this.el;
      const st = document.createElement('style');
      st.textContent = `#jari{position:fixed;left:0;top:0;width:86px;height:86px;z-index:2147483647;pointer-events:none;transition:transform .55s cubic-bezier(.4,.1,.3,1),opacity .3s;filter:drop-shadow(0 6px 8px rgba(0,0,0,.28));opacity:0}
#jari i{position:absolute;left:28px;top:-2px;width:34px;height:34px;margin:-17px;border-radius:50%;border:5px solid rgba(255,255,255,.95);opacity:0}
#jari.tekan .h{transform:scale(.86) translateY(4px)} #jari .h{transition:transform .12s;transform-origin:40% 10%}
#jari.tekan i{animation:riak .5s ease-out} @keyframes riak{0%{opacity:.9;transform:scale(.4)}100%{opacity:0;transform:scale(2.2)}}`;
      document.head.appendChild(st);
      const d = document.createElement('div'); d.id = 'jari';
      d.innerHTML = `<i></i><div class="h" style="width:100%;height:100%">${HAND}</div>`;
      document.body.appendChild(d); this.el = d; return d;
    },
    // x,y: koordinat CSS (dalam dokumen yang dizum), hujung jari pada (x,y)
    at(x, y, show = true) { const d = this.mk(); d.style.opacity = show ? 1 : 0; d.style.transform = `translate(${x - 28}px, ${y - 2}px)`; },
    press() { const d = this.mk(); d.classList.remove('tekan'); void d.offsetWidth; d.classList.add('tekan'); setTimeout(() => d.classList.remove('tekan'), 260); },
  };
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const arg = process.argv[2];
const todo = arg ? BABAK.filter((b) => b.id === arg) : BABAK;
mkdirSync(TMP, { recursive: true });
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { stdio: 'ignore', cwd: ROOT });
await sleep(900);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const base = `http://localhost:${PORT}/index.html`;

for (const b of todo) {
  const d = DEV[b.dev];
  process.stdout.write(`${b.id} ... `);
  const vdir = join(TMP, b.id); rmSync(vdir, { recursive: true, force: true });
  mkdirSync(vdir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: d.css[0], height: d.css[1] }, deviceScaleFactor: d.z, hasTouch: true });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  // tangkap bingkai (piksel peranti) dengan masa sebenar
  const frames = [];
  const cdp = await ctx.newCDPSession(page);
  // tangkap skrin berterusan dalam piksel peranti (~20-30 fps), masa = Date.now()
  let capOn = true, capLoop = null;
  const startCap = () => (capLoop = (async () => {
    const clip = { x: 0, y: 0, width: d.css[0], height: d.css[1], scale: d.z };
    while (capOn) {
      const t = Date.now();
      try { const r = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true, clip }); frames.push({ t: (t + Date.now()) / 2, data: r.data }); } catch { await sleep(20); }
    }
  })());
  await page.goto(base);
  await page.fill('input[aria-label="Nama pemain"]', 'Aisyah');
  await page.click('text=Seterusnya');
  await page.evaluate(() => document.querySelector('[data-call="kakak"]')?.click());
  await page.click('text=Seterusnya'); await page.click('text=Jom Mula!');
  await page.waitForSelector('.mode-card', { timeout: 15000 });
  await sleep(1500);
  await page.evaluate(async () => { (await import('/js/audio.js')).stopSpeak(); });
  // mula rakam audio, kemudian buka permainan
  const tRec = await page.evaluate(() => {
    window.__chunks = [];
    const mr = new MediaRecorder(window.__recDest.stream, { mimeType: 'audio/webm;codecs=opus' });
    mr.ondataavailable = (e) => e.data.size && window.__chunks.push(e.data);
    mr.start(100); window.__mr = mr; window.__said.length = 0; window.__plays = []; window.__played = 0; window.__playing = 0; window.__lastEnd = 0;
    return Date.now();
  });
  startCap();
  await page.evaluate((m) => { location.hash = `/main/${m}/1`; }, b.mode);
  await page.waitForSelector('.stage .choices .choice', { timeout: 15000 });
  const tGame = Date.now();
  const quiet = (ms = 700, timeout = 15000) => page.waitForFunction((q) => window.__played > 0 && window.__playing === 0 && Date.now() - window.__lastEnd > q, ms, { timeout, polling: 100 }).catch(() => {});
  await quiet(500);
  // jari masuk dari bawah
  const W2 = d.css[0], H2 = d.css[1];
  await page.evaluate(([x, y]) => window.__finger.at(x, y, true), [W2 * 0.62, H2 + 60]);
  await sleep(120);
  const tap = async (i) => {
    const box = await page.locator('.stage .choices .choice').nth(i).boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height * 0.55;
    await page.evaluate(([x, y]) => window.__finger.at(x, y, true), [cx, cy]);
    await sleep(700);
    await page.evaluate(() => window.__finger.press());
    await sleep(90);
    await page.mouse.click(cx, cy);
  };
  const info = await page.evaluate(() => {
    const s = window.__dc.session(); const r = s.rounds[s.index];
    const ans = new Set(r.multi ? r.answers : [r.answer]);
    return { say: r.say, n: r.options.length, right: r.options.map((o, i) => (ans.has(o.id) ? i : -1)).filter((i) => i >= 0), wrong: r.options.map((o, i) => (ans.has(o.id) ? -1 : i)).filter((i) => i >= 0) };
  });
  if (b.skrip === 'salah') {
    await tap(info.wrong[0]); await sleep(1500);
    const tW = Date.now();
    await tap(info.wrong[1] ?? info.wrong[0]);
    // anak mendengar pujukan hingga habis, baru cuba lagi
    const gAt = await page.waitForFunction((t) => window.__said.find((x) => x.mood === 'galakan' && x.at >= t)?.at, tW, { timeout: 8000, polling: 50 }).then((h) => h.jsonValue()).catch(() => Date.now());
    await page.waitForFunction((t) => window.__playing === 0 && window.__lastEnd > t + 500 && Date.now() - window.__lastEnd > 450, gAt, { timeout: 12000, polling: 30 }).catch(() => {});
  }
  const tTap = Date.now();
  for (const i of info.right) { await tap(i); await sleep(250); }
  // tunggu suara pujian bermula, kemudian tamat (pusingan seterusnya bermula sejurus selepas itu)
  const pAt = await page.waitForFunction((t) => window.__said.find((x) => x.mood === 'pujian' && x.at >= t)?.at, tTap, { timeout: 8000, polling: 50 }).then((h) => h.jsonValue()).catch(() => Date.now());
  // hentikan sesi supaya pusingan seterusnya tidak bermula (suara pujian tetap dimainkan hingga habis)
  await page.evaluate(() => { const ses = window.__dc.session(); const st = ses.stop; ses.stop = () => {}; st.call(ses); });
  await page.waitForFunction((t) => window.__playing === 0 && window.__lastEnd > t + 300 && Date.now() - window.__lastEnd > 500, pAt, { timeout: 12000, polling: 30 }).catch(() => {});
  const tStop = await page.evaluate(() => window.__lastEnd);
  const res = await page.evaluate(() => new Promise((ok) => {
    window.__mr.onstop = async () => { const buf = await new Blob(window.__chunks).arrayBuffer(); let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); ok({ b64: btoa(s), said: window.__said, plays: window.__plays || [] }); };
    window.__mr.stop();
  }));
  // kumpulkan ayat ikut panggilan speak (masa sama), mula = klip pertama dimainkan selepasnya
  const groups = [];
  for (const x of res.said) { const g = groups.at(-1); if (g && g.at === x.at) g.text += ` ${x.text}`; else groups.push({ ...x }); }
  // setiap klip dimainkan milik panggilan speak terakhir sebelum ia bermula
  const plays = res.plays.slice().sort((p, q) => p.s - q.s);
  for (const pl of plays) {
    const g = groups.filter((x) => x.at <= pl.s + 30).at(-1); if (!g) continue;
    if (!g.s) g.s = pl.s; g.e = Math.max(g.e || 0, pl.e || pl.s + 1200);
  }
  groups.forEach((g) => { if (!g.s) g.drop = true; });
  const tEnd = tStop + 700;
  groups.forEach((g, k) => { const nx = groups.slice(k + 1).find((x) => !x.drop); g.e = Math.min(nx ? nx.s : tEnd, tEnd); });
  capOn = false; await capLoop;
  await ctx.close();
  // bina video daripada bingkai (tempoh ikut masa sebenar), mula = tRec
  const fl = frames.filter((f) => f.t <= tEnd + 50).sort((p, q) => p.t - q.t);
  const lines = ['ffconcat version 1.0'];
  fl.forEach((f, i) => {
    const fn = join(vdir, `f${String(i).padStart(5, '0')}.jpg`);
    writeFileSync(fn, Buffer.from(f.data, 'base64'));
    const next = i + 1 < fl.length ? fl[i + 1].t : tEnd + 200;
    lines.push(`file '${fn}'`, `duration ${Math.max(0.001, (next - f.t) / 1000).toFixed(4)}`);
  });
  lines.push(`file '${join(vdir, `f${String(fl.length - 1).padStart(5, '0')}.jpg`)}'`);
  writeFileSync(join(vdir, 'list.txt'), lines.join('\n'));
  const raw = join(vdir, 'raw.mp4');
  const vStart = (fl[0].t - tRec) / 1000; // bingkai pertama relatif kepada mula audio
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(vdir, 'list.txt'), '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', raw]);
  const aud = join(TMP, `${b.id}.webm`);
  writeFileSync(aud, Buffer.from(res.b64, 'base64'));
  // mula klip ~0.35 s selepas permainan dibuka (skrin utama tidak dimasukkan)
  const cutA = (tGame - tRec) / 1000 + 0.15;
  const dur = (tEnd - tRec) / 1000 - cutA;
  const outMp4 = join(OUT, `${b.id}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', (cutA - vStart).toFixed(3), '-i', raw, '-ss', cutA.toFixed(3), '-i', aud, '-t', dur.toFixed(3),
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '30',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart', outMp4]);
  const sec = (ms) => +((ms - tRec) / 1000 - cutA).toFixed(2);
  const said = groups.filter((g) => !g.drop && g.s < tEnd).map((g) => ({ text: g.text, mood: g.mood, t: sec(g.s), end: sec(Math.min(g.e, tEnd)) }));
  writeFileSync(join(OUT, `${b.id}.json`), JSON.stringify({ ...b, dur: +dur.toFixed(3), soalan: info.say, said }, null, 1));
  console.log(`ok ${dur.toFixed(1)}s ${said.map((s) => `[${s.t}-${s.end}] ${s.text}`).join(' ')}`);
}
await browser.close(); server.kill();
rmSync(TMP, { recursive: true, force: true });
