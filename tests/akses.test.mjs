// Ujian kod akses peribadi:
//  • tanpa kod = versi percubaan; kod salah ditolak
//  • menampal cincang dari kod sumber ke localStorage TIDAK membuka versi penuh
//  • kod peribadi sah membuka versi penuh (tetingkap & pautan ?kod=); kod dibatalkan ditolak
//  • kod promosi lama diterima sehingga tarikh tamat sahaja
// Kod ujian tidak sah di laman sebenar: senarai cincang ujian disuntik melalui page.route.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const { normKod } = await import('../js/akses.js');
const { cincangKod, sha256, sha256Hex } = await import('../js/kod-hash.js');
const { createHash } = await import('node:crypto');

const SAH = 'TEST-2345-ABCD-WXYZ', BATAL = 'TEST-9999-ZZZZ-YYYY';
const SENARAI = `export const KOD = ['${cincangKod(normKod(SAH))}', '${cincangKod(normKod(BATAL))}'];\nexport const BATAL = ['${cincangKod(normKod(BATAL))}'];\n`;
const KOD_LAMA = 'dc23400b0f8d21dd9152a2a973bdd9854c8c01ea2de58dc6e1971adccff603c4';

const srv = spawn('python3', ['-m', 'http.server', '8817'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const b = await chromium.launch();
let fails = 0; const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) fails++; };
const errs = [];
async function halaman(opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/js/kod-senarai.js', (r) => r.fulfill({ contentType: 'text/javascript', body: SENARAI }));
  const pg = await ctx.newPage();
  if (opts.masa) await pg.clock.install({ time: new Date(opts.masa) });
  pg.on('pageerror', (e) => errs.push(e.message));
  return pg;
}
async function daftar(pg) {
  await pg.fill('input[aria-label="Nama pemain"]', 'Ali');
  await pg.click('text=Seterusnya'); await pg.click('text=Seterusnya'); await pg.click('text=Jom Mula!');
  await pg.waitForSelector('.mode-card');
}
const percubaan = async (pg) => (await pg.locator('.bj-trial').count()) === 1;
const U = 'http://localhost:8817/index.html?kunci';

try {
  // pelaksanaan SHA-256 sendiri mesti sama dengan Node
  ok(['', 'abc', 'x'.repeat(55), 'y'.repeat(64), 'z'.repeat(300)].every((s) => sha256Hex(s) === createHash('sha256').update(s).digest('hex')), 'SHA-256 segerak sama dengan Node crypto');
  ok(sha256(new Uint8Array(0)).length === 32 && cincangKod('ABCD').length === 20, 'cincang kod 20 aksara hex');
  ok(normKod('ab cd-12x') === 'ABCD12X', 'kod dinormalkan (huruf besar, tanpa jarak/sengkang)');

  // 1. tanpa kod
  let pg = await halaman();
  await pg.goto(U);
  ok(await percubaan(pg), 'tanpa kod: sepanduk versi percubaan di skrin pendaftaran');
  await daftar(pg);
  ok(await percubaan(pg), 'tanpa kod: sepanduk versi percubaan di skrin utama');
  await pg.evaluate(() => { location.hash = '#/main/abc/5'; });
  await pg.waitForTimeout(1200);
  ok(await pg.locator('text=Saya ada kod akses').count() === 1, 'level 5 disekat dengan pilihan "Saya ada kod akses"');
  await pg.click('text=Saya ada kod akses');
  await pg.fill('input[aria-label="Kod akses"]', 'SALAH-0000-0000-0000');
  await pg.click('.modal-back >> text=Buka');
  await pg.waitForTimeout(500);
  ok(await pg.locator('text=Kod tidak sah').count() === 1, 'kod salah ditolak');
  await pg.fill('input[aria-label="Kod akses"]', BATAL);
  await pg.click('.modal-back >> text=Buka');
  await pg.waitForTimeout(500);
  ok(await pg.locator('text=Kod tidak sah').count() === 1, 'kod yang dibatalkan ditolak');

  // 2. lubang lama: tampal cincang dari kod sumber -> mesti kekal percubaan
  await pg.evaluate((t) => localStorage.setItem('bijaku-akses', t), cincangKod(normKod(SAH)));
  await pg.evaluate(() => { location.hash = '#/'; }); await pg.reload(); await pg.waitForSelector('.mode-card');
  ok(await percubaan(pg), 'tampal cincang ke localStorage: TIDAK membuka versi penuh');
  await pg.evaluate((t) => localStorage.setItem('bijaku-akses', t), normKod(BATAL));
  await pg.reload(); await pg.waitForSelector('.mode-card');
  ok(await percubaan(pg), 'kod dibatalkan yang sudah tersimpan: kembali ke versi percubaan');

  // 3. kod sah melalui tetingkap
  await pg.click('.bj-trial >> text=Masukkan kod');
  await pg.fill('input[aria-label="Kod akses"]', SAH.toLowerCase().replace(/-/g, ' '));
  await pg.click('.modal-back >> text=Buka');
  await pg.waitForSelector('.mode-card'); await pg.waitForTimeout(1500);
  ok(!(await percubaan(pg)), 'kod peribadi sah: versi penuh');
  ok(await pg.evaluate(() => localStorage.getItem('bijaku-akses')) === normKod(SAH), 'localStorage menyimpan kod (bukan cincang)');
  await pg.evaluate(() => { location.hash = '#/main/abc/5'; });
  await pg.waitForTimeout(1200);
  ok(await pg.locator('text=Saya ada kod akses').count() === 0, 'kod sah: level tidak lagi disekat oleh kunci');

  // 4. pautan ?kod=
  pg = await halaman();
  await pg.goto(U + '&kod=SALAH-0000');
  await pg.waitForTimeout(1500);
  ok(!pg.url().includes('kod=') && !(await pg.evaluate(() => localStorage.getItem('bijaku-akses'))), 'pautan ?kod= salah: tidak dibuka, kod dibuang dari URL');
  await pg.goto(U + '&kod=' + SAH);
  await pg.waitForTimeout(1500);
  ok(!pg.url().includes('kod=') && await pg.evaluate(() => localStorage.getItem('bijaku-akses')) === normKod(SAH), 'pautan ?kod= sah: dibuka, kod dibuang dari URL');

  // 5. kod promosi lama: sah sebelum tarikh tamat, tamat selepasnya
  pg = await halaman({ masa: '2026-12-20T10:00:00+08:00' });
  await pg.goto(U); await pg.evaluate((t) => localStorage.setItem('bijaku-akses', t), KOD_LAMA);
  await pg.reload(); await daftar(pg);
  ok(!(await percubaan(pg)) && await pg.locator('.bj-lama').count() === 1, 'kod lama sebelum tarikh tamat: versi penuh + peringatan kod peribadi');
  pg = await halaman({ masa: '2027-01-16T10:00:00+08:00' });
  await pg.goto(U); await pg.evaluate((t) => localStorage.setItem('bijaku-akses', t), KOD_LAMA);
  await pg.reload(); await daftar(pg);
  ok(await percubaan(pg), 'kod lama selepas tarikh tamat: versi percubaan');
  await pg.click('.bj-trial >> text=Masukkan kod');
  ok(await pg.locator('text=telah tamat').count() === 1, 'kod lama tamat: tetingkap kod menerangkan sebabnya');

  ok(!errs.length, 'tiada ralat JavaScript ' + errs.join(' | '));
} finally { await b.close(); srv.kill(); }
console.log(fails ? `\n✗ ${fails} kegagalan` : '\n✓ Ujian kod akses lulus');
process.exit(fails ? 1 : 0);
