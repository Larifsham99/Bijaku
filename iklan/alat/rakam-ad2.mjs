// =====================================================================
//  Rakam klip "permainan simulasi" untuk iklan #2 (aplikasi sebenar, ketikan automatik
//  dengan penunjuk jari & riak). Hasil: iklan/remotion/public/klip/*.webm
//    node iklan/alat/rakam-ad2.mjs      (dari akar repo; pelayan http dimulakan sendiri)
// =====================================================================
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = 'iklan/remotion/public/klip';
const PORT = 8794;
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const srv = spawn('python3', ['-m', 'http.server', String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const b = await chromium.launch();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// penunjuk jari + riak ketikan (dilihat dalam video)
const FINGER = () => {
  addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = `#__f{position:fixed;z-index:99999;left:0;top:0;width:0;height:0;pointer-events:none;transition:transform .45s cubic-bezier(.3,.8,.3,1);opacity:0}
#__f b{position:absolute;left:-6px;top:-4px;font-size:54px;filter:drop-shadow(0 4px 6px #0006);font-family:"Noto Color Emoji",sans-serif}
.__r{position:fixed;z-index:99998;width:70px;height:70px;margin:-35px 0 0 -35px;border-radius:50%;border:6px solid #fff;box-shadow:0 0 0 3px #7b4dff88;pointer-events:none;animation:__r .55s ease-out forwards}
@keyframes __r{from{transform:scale(.3);opacity:1}to{transform:scale(1.5);opacity:0}}`;
    document.head.appendChild(st);
    const f = document.createElement('div'); f.id = '__f'; f.innerHTML = '<b>👆</b>'; document.body.appendChild(f);
    addEventListener('mousemove', (e) => { f.style.opacity = 1; f.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, true);
    addEventListener('mousedown', (e) => { const r = document.createElement('div'); r.className = '__r'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 700); }, true);
  });
};

async function clip(name, { width, height, dpr = 1 }, run) {
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: false,
    recordVideo: { dir: OUT + '/tmp', size: { width: width * dpr, height: height * dpr } } });
  await ctx.addInitScript(FINGER);
  const p = await ctx.newPage();
  const t0 = Date.now();
  await p.goto(`http://localhost:${PORT}/index.html`);
  // daftar profil (tidak dirakam ke dalam klip akhir: dipotong dengan 'mula')
  await p.fill('input[aria-label="Nama pemain"]', 'Aisyah');
  await p.click('text=Seterusnya'); await p.click('[data-call="kakak"]'); await p.click('text=Seterusnya'); await p.click('text=Jom Mula!');
  await p.waitForSelector('.mode-card');
  const tap = async (loc, wait = 450) => {
    const bx = await loc.boundingBox();
    const x = bx.x + bx.width / 2, y = bx.y + bx.height / 2;
    await p.mouse.move(x, y, { steps: 18 }); await sleep(wait);
    await p.mouse.down(); await sleep(90); await p.mouse.up();
  };
  const go = (r) => p.evaluate((r) => { location.hash = '#' + r; }, r);
  let mula = 0;
  const mark = () => { mula = (Date.now() - t0) / 1000; };
  await run({ p, tap, go, mark, sleep });
  const v = p.video(); await ctx.close();
  renameSync(await v.path(), `${OUT}/${name}-mentah.webm`);
  console.log(name, 'mula =', mula.toFixed(2));
  return { name, mula };
}

const meta = [];
// 1) Makmal Cilik: kuning + biru = hijau (telefon)
meta.push(await clip('makmal', { width: 540, height: 1168 }, async ({ p, tap, go, mark, sleep }) => {
  await go('/g/makmal/1'); await p.waitForSelector('[aria-label="Cat kuning"]'); await sleep(600); mark();
  await sleep(900); await tap(p.locator('[aria-label="Cat kuning"]'));
  await sleep(900); await tap(p.locator('[aria-label="Cat biru"]'));
  await sleep(3500);
}));
// 2) ABC Ceria: salah dahulu (pujukan), kemudian betul (tablet)
meta.push(await clip('abc', { width: 1180, height: 820 }, async ({ p, tap, go, mark, sleep }) => {
  await go('/main/abc/1'); await p.waitForSelector('.stage button'); await sleep(800); mark();
  const pick = async (right) => {
    // huruf sasaran = teks satu huruf yang paling besar di pentas (bukan butang pilihan)
    const big = await p.evaluate(() => [...document.querySelectorAll('.stage *')].filter((e) => !e.closest('button') && e.children.length === 0 && e.textContent.trim().length === 1)
      .sort((a, b) => parseFloat(getComputedStyle(b).fontSize) - parseFloat(getComputedStyle(a).fontSize))[0]?.textContent.trim());
    const btns = p.locator('.stage button.choice');
    const n = await btns.count();
    for (let i = 0; i < n; i++) { const t = (await btns.nth(i).innerText()).trim(); if (t.length === 1 && (t === big) === right) return btns.nth(i); }
    return btns.first();
  };
  await sleep(1800); await tap(await pick(false));
  await sleep(2200); await tap(await pick(true));
  await sleep(2600); await tap(await pick(true));
  await sleep(2500);
}));
// 3) Ruang Ibu Bapa: had masa bermain (laptop)
meta.push(await clip('ibubapa', { width: 1440, height: 900 }, async ({ p, tap, go, mark, sleep }) => {
  await go('/ibubapa/tetapan'); await p.waitForSelector('input[aria-label="jawapan"]');
  const W = ['', '', '', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'lapan', 'sembilan', 'sepuluh', 'sebelas', 'dua belas'];
  const q = await p.locator('text=/Taip jawapan bagi/').innerText();
  const [, a, c] = q.match(/bagi: (.+) darab (.+)$/);
  await p.fill('input[aria-label="jawapan"]', String(W.indexOf(a.trim()) * W.indexOf(c.trim())));
  await p.click('text=Sahkan'); await sleep(1000);
  const sel = p.locator('h3:has-text("Had masa bermain") ~ * select, h3:has-text("Had masa bermain") + * select').first();
  const target = (await sel.count()) ? sel : p.locator('select').first();
  await target.scrollIntoViewIfNeeded(); await sleep(500); mark();
  await sleep(1000); await tap(target);
  await sleep(500); await target.selectOption({ label: '15 minit' });
  await sleep(3500);
}));
// 4) Laluan Bijak (telefon)
meta.push(await clip('laluan', { width: 540, height: 1168 }, async ({ p, tap, go, mark, sleep }) => {
  await go('/laluan'); await sleep(1500); mark();
  await sleep(4500);
}));
// 5) Skrin utama (telefon) untuk "Sebab itu kami bina Bijaku"
meta.push(await clip('utama', { width: 540, height: 1168 }, async ({ p, go, mark, sleep }) => {
  await go('/'); await sleep(1200); mark();
  await sleep(1500); await p.mouse.wheel(0, 500); await sleep(2500);
}));
writeFileSync(`${OUT}/meta.json`, JSON.stringify(meta, null, 1));
rmSync(OUT + '/tmp', { recursive: true, force: true });
await b.close(); srv.kill();
