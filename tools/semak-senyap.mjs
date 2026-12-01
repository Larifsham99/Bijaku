// =====================================================================
//  SEMAK AYAT SENYAP: rayau aplikasi dalam pelayar, rekod setiap ayat yang disebut,
//  senaraikan ayat yang tiada rakaman VO (dalam mod "rakaman sahaja" ayat ini senyap).
//    node tools/semak-senyap.mjs   -> rakaman/senyap.txt
// =====================================================================
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
globalThis.localStorage ||= { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = String(v); }, removeItem(k) { delete this.d[k]; } };
const { normalizeMalay, splitSentences, clipKey } = await import('../js/malay-text.js');
const { MODE_LIST } = await import('../js/modes/index.js');
const { PANGGILAN } = await import('../js/store.js');
const man = JSON.parse(readFileSync('audio/ms-MY/manifest.json', 'utf8')).clips;
const has = (s) => { const k = clipKey(s); if (man[k]) return true; const b = k.replace(/[.!?,]+$/, ''); return ['.', '!', '?', ''].some((e) => man[b + e]); };
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 8815;
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, hasTouch: true });
const said = new Map(); let where = '';
await ctx.exposeFunction('__capSend', (x) => { for (const s of splitSentences(normalizeMalay(String(x.text), { letters: false }))) { const t = s.trim(); if (t && !said.has(t)) said.set(t, where); } });
await ctx.addInitScript(() => { globalThis.__dcTimeScale = 0.05; globalThis.__gmFast = true; globalThis.__dcCapture = { push: (x) => window.__capSend(x) }; });
const page = await ctx.newPage();
const go = async (p, ms = 900) => { where = p; await page.evaluate((p) => window.__dc.go(p), p).catch(() => {}); await page.waitForTimeout(ms); };
await page.goto(`http://localhost:${PORT}/index.html`);
await page.fill('input[aria-label="Nama pemain"]', 'Ujian');
await page.click('text=Seterusnya'); await page.click('[data-call="kakak"]'); await page.click('text=Seterusnya'); await page.click('text=Jom Mula!');
await page.waitForSelector('.mode-card');
for (const p of ['/', '/laluan', '/dunia', '/koleksi', '/trofi', '/kostum', '/cabaran', '/bebas', '/lumba', '/silang', '/akhlak', '/akhlak/amal', '/akhlak/kebun', '/profil']) await go(p);
// setiap mod: beberapa level dimainkan hingga tamat (pujian, menang, pengumuman)
for (const m of MODE_LIST) {
  await go(`/main/${m.id}`, 600);
  for (const L of [1, 2, 11, 21, 31, 41, 50]) {
    where = `/main/${m.id}/${L}`;
    await page.evaluate((p) => { location.hash = p; }, where);
    await page.waitForSelector('.stage, .play-head', { timeout: 5000 }).catch(() => {});
    for (let i = 0; i < 25 && !(await page.locator('text=Selesai!').count()); i++) {
      await page.waitForTimeout(80);
      await page.evaluate(async () => { const s = window.__dc.session(); if (s) await s.solveRound(); }).catch(() => {});
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(400);
  }
  process.stdout.write('.');
}
await browser.close(); server.kill();
const miss = [...said].filter(([t]) => !has(t));
writeFileSync('rakaman/senyap.txt', miss.map(([t, w]) => `${t}\t${w}`).join('\n') + '\n');
console.log(`\n${said.size} ayat disebut; ${miss.length} tiada rakaman -> rakaman/senyap.txt`);
