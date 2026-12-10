// Ujian kod akses: tanpa kod = versi percubaan (level awal sahaja); kod salah ditolak; token sah membuka versi penuh.
// Kod sebenar tidak disimpan dalam repo (hanya cincangnya dalam js/akses.js).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const { KOD_SAH, normKod, kodHash } = await import('../js/akses.js');
// Kod ujian: kod sebenar tidak ada dalam repo, jadi ujian menyuntik cincang kod ujian ke dalam akses.js yang dihidangkan.
const KOD_UJIAN = 'UJIA-N123';
const suntik = (ctx) => ctx.route('**/js/akses.js', async (route) => {
  const res = await route.fetch();
  const body = (await res.text()).replace('export const KOD_SAH = [', `export const KOD_SAH = ['${kodHash(KOD_UJIAN)}',`);
  await route.fulfill({ response: res, body });
});
const srv = spawn('python3', ['-m', 'http.server', '8817'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const b = await chromium.launch();
let fails = 0; const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) fails++; };
try {
  ok(normKod('ab cd-12x') === 'ABCD12X', 'kod dinormalkan (huruf besar, tanpa jarak/sengkang)');
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await suntik(ctx);
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto('http://localhost:8817/index.html?kunci');
  ok(await pg.locator('.bj-trial').count() === 1, 'tanpa kod: sepanduk versi percubaan di skrin pendaftaran');
  await pg.fill('input[aria-label="Nama pemain"]', 'Ali');
  await pg.click('text=Seterusnya'); await pg.click('text=Seterusnya'); await pg.click('text=Jom Mula!');
  await pg.waitForSelector('.mode-card');
  ok(await pg.locator('.bj-trial').count() === 1, 'tanpa kod: sepanduk versi percubaan di skrin utama');
  await pg.evaluate(() => { location.hash = '#/main/abc/5'; });
  await pg.waitForTimeout(1200);
  ok(await pg.locator('text=Saya ada kod akses').count() === 1, 'level 5 disekat dengan pilihan "Saya ada kod akses"');
  await pg.click('text=Saya ada kod akses');
  await pg.fill('input[aria-label="Kod akses"]', 'SALAH-0000');
  await pg.click('.modal-back >> text=Buka');
  await pg.waitForTimeout(500);
  ok(await pg.locator('text=Kod tidak sah').count() === 1, 'kod salah ditolak');
  // pintasan lama: cincang awam disalin ke localStorage -> MESTI kekal versi percubaan (dan dibuang)
  await pg.evaluate((t) => localStorage.setItem('bijaku-akses', t), KOD_SAH[KOD_SAH.length - 1]);
  await pg.evaluate(() => { location.hash = '#/'; });
  await pg.reload();
  await pg.waitForSelector('.mode-card');
  ok(await pg.locator('.bj-trial').count() === 1, 'cincang awam disalin ke localStorage: TIDAK membuka versi penuh');
  ok(await pg.evaluate(() => localStorage.getItem('bijaku-akses')) === null, 'cincang format lama dibuang dari storan');
  // kod sah dimasukkan dalam aplikasi -> versi penuh
  await pg.evaluate(() => { location.hash = '#/main/abc/5'; });
  await pg.waitForTimeout(1200);
  await pg.click('text=Saya ada kod akses');
  await pg.fill('input[aria-label="Kod akses"]', KOD_UJIAN.toLowerCase());
  await pg.click('.modal-back >> text=Buka');
  await pg.waitForTimeout(1500);
  ok(await pg.evaluate(() => localStorage.getItem('bijaku-akses')) === normKod(KOD_UJIAN), 'kod sah: kod (bukan cincang) disimpan');
  await pg.evaluate(() => { location.hash = '#/'; });
  await pg.reload();
  await pg.waitForSelector('.mode-card');
  ok(await pg.locator('.bj-trial').count() === 0, 'kod sah: versi penuh (tiada sepanduk percubaan)');
  await pg.evaluate(() => { location.hash = '#/main/abc/5'; });
  await pg.waitForTimeout(1200);
  ok(await pg.locator('text=Saya ada kod akses').count() === 0, 'kod sah: level tidak lagi disekat oleh kunci');
  // ?kod= salah tidak membuka & dibuang dari URL
  const q = await (await b.newContext()).newPage();
  await q.goto('http://localhost:8817/index.html?kunci&kod=SALAH-0000');
  await q.waitForTimeout(1500);
  ok(!q.url().includes('kod=') && !(await q.evaluate(() => localStorage.getItem('bijaku-akses'))), 'pautan ?kod= salah: tidak dibuka, kod dibuang dari URL');
  // ?kod= sah membuka versi penuh
  const c2 = await b.newContext(); await suntik(c2);
  const q2 = await c2.newPage();
  await q2.goto(`http://localhost:8817/index.html?kunci&kod=${KOD_UJIAN}`);
  await q2.waitForTimeout(1500);
  ok(!q2.url().includes('kod=') && (await q2.evaluate(() => localStorage.getItem('bijaku-akses'))) === normKod(KOD_UJIAN), 'pautan ?kod= sah: kod disimpan, dibuang dari URL');
  ok(!errs.length, 'tiada ralat JavaScript ' + errs.join(' | '));
} finally { await b.close(); srv.kill(); }
console.log(fails ? `\n✗ ${fails} kegagalan` : '\n✓ Ujian kod akses lulus');
process.exit(fails ? 1 : 0);
