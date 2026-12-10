// Ujian pertindihan audio: bunyi haiwan/kenderaan masuk baris gilir suara
// (tidak dimainkan serentak dengan suara), dihentikan oleh ucapan baharu,
// dan tekan berulang tidak menindankan bunyi yang sama.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const man = JSON.parse(readFileSync('audio/ms-MY/manifest.json', 'utf8'));
const srv = spawn('python3', ['-m', 'http.server', '8813'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const b = await chromium.launch();
const pg = await (await b.newContext()).newPage();
let fails = 0; const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) fails++; };
const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
await pg.addInitScript(() => {
  // setiap media "dimainkan" 600 ms; rekod bila mula/tamat & berapa yang serentak
  window.__live = 0; window.__maxLive = 0; window.__ev = [];
  HTMLMediaElement.prototype.play = function () {
    const a = this; let on = true;
    window.__live++; window.__maxLive = Math.max(window.__maxLive, window.__live);
    window.__ev.push('mula:' + (a.src.includes('sfx') || a.__sfx ? 'bunyi' : 'suara')); (window.__src ||= []).push(a.src);
    const end = () => { if (!on) return; on = false; window.__live--; };
    a.pause = () => { end(); window.__ev.push('henti'); a.onpause && a.onpause(); };
    setTimeout(() => { if (on) { end(); a.onended && a.onended(); } }, 600);
    return Promise.resolve();
  };
});
await pg.goto('http://localhost:8813/index.html');
await pg.fill('input[aria-label="Nama pemain"]', 'Ali');
await pg.click('text=Seterusnya'); await pg.click('text=Seterusnya');
await pg.waitForTimeout(1500);
await pg.evaluate(() => { window.__live = 0; window.__maxLive = 0; window.__ev = []; window.__src = []; window.__ducks = []; window.__blobs = {}; const cu = URL.createObjectURL; URL.createObjectURL = (b) => { const u = cu(b); window.__blobs[u] = window.__lastFetch; return u; }; const f0 = window.fetch; window.fetch = (u, o) => { window.__lastFetch = String(u); return f0(u, o); }; addEventListener('bj-duck', (e) => window.__ducks.push(e.detail)); });
await pg.click('text=Jom Mula!');
await pg.waitForSelector('.mode-card');
await pg.waitForTimeout(4000);
{
  const ev = await pg.evaluate(() => window.__ev);
  ok(ev.filter((e) => e === 'mula:suara').length >= 2 && !ev.includes('henti'), `profil baharu: "Selamat datang" kemudian salam, tidak dipotong (${ev.join(',')})`);
  ok(await pg.evaluate(() => window.__maxLive) === 1, 'profil baharu: tiada dua suara serentak');
  const welcomeFiles = Object.entries(man.clips).filter(([k]) => k.startsWith('selamat datang ke bijaku')).map(([, f]) => f);
  const played = await pg.evaluate(() => window.__src.map((u) => window.__blobs[u] || u));
  ok(played.some((u) => welcomeFiles.some((f) => u.includes(f))), 'profil baharu: "Selamat datang ke Bijaku" benar-benar dimainkan');
  const d = await pg.evaluate(() => window.__ducks);
  ok(d[0] === true && d.includes(false), 'isyarat bj-duck dihantar semasa suara (muzik / enjin Racing direndahkan)');
}
const sentence = Object.keys(man.clips)[0];
const reset = () => pg.evaluate(() => { window.__dc.stopSpeak?.(); window.__live = 0; window.__maxLive = 0; window.__ev = []; });
const hasApi = await pg.evaluate(() => typeof window.__dc?.playSound === 'function' && typeof window.__dc?.speak === 'function');
ok(hasApi, 'API ujian __dc.speak & __dc.playSound tersedia');

// 1) bunyi dicetuskan semasa suara masih bercakap -> menunggu giliran
await reset();
await pg.evaluate(async (t) => { const s = window.__dc.speak(`${t} ${t}`); const p = window.__dc.playSound('kucing'); await Promise.all([s, p]); }, sentence);
ok(await pg.evaluate(() => window.__maxLive) === 1, 'bunyi haiwan menunggu suara selesai (tiada dua audio serentak)');

// 2) ucapan baharu menghentikan bunyi yang sedang dimainkan
await reset();
await pg.evaluate(async (t) => { window.__dc.playSound('anjing'); await new Promise((r) => setTimeout(r, 250)); await window.__dc.speak(t); }, sentence);
ok(await pg.evaluate(() => window.__maxLive) === 1, 'ucapan baharu menghentikan bunyi haiwan (tiada pertindihan)');

// 3) tekan bunyi sama berulang kali -> sekali sahaja
await reset();
await pg.evaluate(async () => { const ps = [1, 2, 3, 4].map(() => window.__dc.playSound('lembu')); await Promise.all(ps); });
const n3 = await pg.evaluate(() => window.__ev.filter((e) => e.startsWith('mula')).length);
ok(n3 === 1, `tekan berulang tidak menindan bunyi sama (dimainkan ${n3} kali)`);

// 4) dua bunyi berbeza -> berturutan, bukan serentak
await reset();
await pg.evaluate(async () => { await Promise.all([window.__dc.playSound('kucing'), window.__dc.playSound('itik')]); });
ok(await pg.evaluate(() => window.__maxLive) === 1, 'dua bunyi berbeza dimainkan berturutan');

// 5) ucapan selepas lagu sambutan dibatalkan jika anak sudah beralih (ada ucapan lain)
await reset();
await pg.evaluate(async (t) => { const p = window.__dc.speakAfter(300, t); window.__dc.stopSpeak(); await p; }, sentence);
ok(await pg.evaluate(() => window.__ev.length) === 0, 'speakAfter dibatalkan oleh stopSpeak sebelum masanya');
await reset();
await pg.evaluate(async (t) => { await window.__dc.speakAfter(200, t); }, sentence);
ok(await pg.evaluate(() => window.__ev.length) === 1, 'speakAfter bercakap selepas tempoh lagu');

ok(errs.length === 0, 'tiada ralat JavaScript ' + errs.join(' | '));
await b.close(); srv.kill();
console.log(fails ? `\n✗ ${fails} kegagalan` : '\n✓ Ujian pertindihan audio lulus');
process.exit(fails ? 1 : 0);
