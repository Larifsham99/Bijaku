// Ujian pendaftaran pertama: soalan suara disebut SEKALI bagi setiap langkah.
// Bila anak memilih umur / panggilan / kawan bermain, tiada suara diulang — kesan bunyi sahaja.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const srv = spawn('python3', ['-m', 'http.server', '8818'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const b = await chromium.launch();
let fails = 0; const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) fails++; };
try {
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript(() => { globalThis.__dcCapture = []; });
  await pg.goto('http://localhost:8818/index.html');
  await pg.fill('input[aria-label="Nama pemain"]', 'Ali');
  await pg.click('text=Seterusnya');
  await pg.waitForTimeout(300);
  const said = () => pg.evaluate(() => globalThis.__dcCapture.map((x) => x.text));
  const umur = (await said()).filter((t) => /umur/i.test(t)).length;
  ok(umur === 1, `soalan umur disebut sekali semasa masuk langkah (${umur})`);
  const n0 = (await said()).length;
  for (const t of ['5 tahun', '3 tahun', '6 tahun', '6 tahun']) { await pg.click(`text=${t}`); await pg.waitForTimeout(150); }
  ok(await pg.locator('.btn.big.green', { hasText: '6 tahun' }).count() === 1, 'pilihan umur terakhir ditanda');
  await pg.click('.call-pick button >> nth=1'); await pg.waitForTimeout(150);
  await pg.click('.call-pick button >> nth=2'); await pg.waitForTimeout(150);
  const after = await said();
  ok(after.length === n0, `tiada suara selepas memilih umur/panggilan (${JSON.stringify(after.slice(n0))})`);
  await pg.click('text=Seterusnya'); await pg.waitForTimeout(300);
  const n1 = (await said()).length;
  await pg.click('.grid-coll .coll-item >> nth=1'); await pg.waitForTimeout(150);
  await pg.click('.grid-coll .coll-item >> nth=2'); await pg.waitForTimeout(150);
  const after2 = await said();
  ok(after2.length === n1, `tiada suara selepas memilih kawan bermain (${JSON.stringify(after2.slice(n1))})`);
  ok(after2.filter((t) => /Pilih kawan bermain/.test(t)).length === 1, 'arahan kawan bermain disebut sekali');
  ok(!errs.length, 'tiada ralat JavaScript ' + errs.join(' | '));

  // --- "Siapa nama kamu?" mesti berbunyi setiap kali, walaupun rangkaian perlahan / autoplay disekat ---
  const plays = async (ctx, { slowManifest = 0, blockUntilTap = false } = {}) => {
    const q = await ctx.newPage();
    if (slowManifest) await q.route('**/audio/ms-MY/manifest.json', async (r) => { await new Promise((res) => setTimeout(res, slowManifest)); await r.continue(); });
    await q.addInitScript((block) => {
      globalThis.__plays = [];
      let tapped = !block;
      addEventListener('pointerup', () => { tapped = true; }, true);
      HTMLMediaElement.prototype.play = function () {
        if (!tapped) return Promise.reject(new DOMException('blocked', 'NotAllowedError'));
        globalThis.__plays.push(this.src);
        setTimeout(() => this.dispatchEvent(new Event('ended')), 50);
        return Promise.resolve();
      };
    }, blockUntilTap);
    await q.goto('http://localhost:8818/index.html');
    return q;
  };
  const q1 = await plays(await b.newContext(), { slowManifest: 1500 });
  await q1.waitForTimeout(2500);
  ok((await q1.evaluate(() => globalThis.__plays.length)) >= 1, 'manifest suara lambat (1.5 s): "Siapa nama kamu?" tetap dimainkan');
  const q2 = await plays(await b.newContext(), { blockUntilTap: true });
  await q2.waitForTimeout(800);
  ok((await q2.evaluate(() => globalThis.__plays.length)) === 0, 'autoplay disekat sebelum sentuhan (simulasi)');
  await q2.click('input[aria-label="Nama pemain"]');
  await q2.waitForTimeout(600);
  ok((await q2.evaluate(() => globalThis.__plays.length)) >= 1, 'autoplay disekat: "Siapa nama kamu?" dimainkan semula pada sentuhan pertama');
} finally { await b.close(); srv.kill(); }
console.log(fails ? `\n✗ ${fails} kegagalan` : '\n✓ Ujian pendaftaran lulus');
process.exit(fails ? 1 : 0);
