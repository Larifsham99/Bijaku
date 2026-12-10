// Ujian demo halaman jualan: 3 stesen demo (Wuduk ditangguh) (mod SOLO) -> skrin sambutan -> permainan -> pelekat.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const srv = spawn('python3', ['-m', 'http.server', '8816'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const b = await chromium.launch();
let fails = 0; const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) fails++; };
try {
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto('http://localhost:8816/jualan/index.html');
  const ids = await pg.$$eval('.play[data-game]', (els) => els.map((e) => e.dataset.game));
  // Jom Berwuduk ditangguh (js/tangguh.js): stesen demonya disembunyikan
ok(ids.join() === 'abc,bunyi,makmal', `3 stesen demo (${ids.join(', ')})`);
ok(!(await pg.locator('#demo-wuduk').isVisible()), 'demo Jom Berwuduk (ditangguh) tidak dipaparkan');
  ok(await pg.locator('.play iframe').count() === 0, 'tiada aplikasi dimuatkan sebelum poster ditekan');

  for (const [id, sel] of [['abc', '#main'], ['makmal', '#demo-makmal']]) {
    await pg.locator(`${sel} .poster`).scrollIntoViewIfNeeded();
    await pg.locator(`${sel} .poster`).click({ force: true });
    const fr = pg.frameLocator(`${sel} iframe`);
    await fr.locator('.ds-go').waitFor({ timeout: 10000 });
    ok((await fr.locator('.ds-bubble').innerText()).length > 20, `${id}: skrin sambutan dengan arahan maskot`);
    await fr.locator('.ds-go').click({ force: true });
    await pg.waitForTimeout(1500);
    const url = await fr.locator('body').evaluate(() => location.hash);
    ok(/^#\/(main|g)\//.test(url), `${id}: "Jom Main!" membuka level 1 (${url})`);
    ok(await pg.locator('.play iframe').count() === 1, `${id}: hanya satu demo berjalan`);
    const frame = pg.frames().find((f) => f.url().includes(`solo=${id}`));
    // ABC: isyarat terus; Makmal: tamatkan level melalui laluan permainan sebenar (finish() dalam shell)
    if (id === 'makmal') await frame.evaluate(() => globalThis.__gmPlay.ctx.done());
    else await frame.evaluate((g) => import('./js/demo.js').then((m) => m.demoDone(g, 3)), id);
    await pg.waitForTimeout(id === 'makmal' ? 1200 : 0);
    await pg.waitForTimeout(400);
    ok(await pg.locator(`${sel} .stk.got`).count() === 1, `${id}: pelekat dikumpul selepas level selesai`);
  }
  ok((await pg.locator('#trk').innerText()) === '2/3', 'penjejak pelekat 2/3');
  // mesej palsu daripada tetingkap lain tidak memberi pelekat
  await pg.evaluate(() => window.postMessage({ bijakuDemo: 'done', game: 'bunyi', solo: 'bunyi' }, '*'));
  await pg.waitForTimeout(300);
  ok(await pg.locator('#demo-bunyi .stk.got').count() === 0, 'mesej bukan daripada bingkai demo diabaikan');
  // demo yang ditatal keluar dihentikan
  await pg.locator('#harga').scrollIntoViewIfNeeded();
  await pg.waitForTimeout(500);
  ok(await pg.locator('.play iframe').count() === 0, 'demo dihentikan apabila ditatal keluar');
  // pelekat kekal selepas muat semula
  await pg.reload();
  ok((await pg.locator('#trk').innerText()) === '2/3', 'pelekat kekal selepas muat semula');
  // aliran bayar: tetingkap 'sebelum bayar' -> ToyyibPay; pembeli kembali nampak sepanduk ke /mula
  ok(!(await pg.locator('#paidBar').isVisible()), 'tiada sepanduk "Sudah bayar?" sebelum membeli');
  await pg.evaluate(() => { window.__BIJAKU_PAY_TEST = location.origin + '/jualan/index.html?bayar-ujian'; });
  await pg.locator('.hero .btn-big[data-buy]').click();
  ok(await pg.locator('#payModal').isVisible(), 'butang beli membuka langkah "selepas bayar" dahulu');
  ok(/kod akses/i.test(await pg.locator('#payModal').innerText()) && !(await pg.locator('#payModal').innerText()).includes('github.io'), 'tetingkap menerangkan emel + kod akses (tanpa pautan aplikasi)');
  await pg.locator('#payGo').click();
  await pg.waitForLoadState();
  ok(pg.url().includes('bayar-ujian'), '"Teruskan bayar" membuka halaman pembayaran');
  ok(await pg.locator('#paidBar').isVisible(), 'pembeli kembali nampak sepanduk "Sudah bayar?"');
  // halaman /mula
  const m = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  m.on('pageerror', (e) => errs.push('mula: ' + e.message));
  await m.goto('http://localhost:8816/mula/');
  ok(await m.locator('a[href="../index.html"]:not(#tBuka)').count() === 1, '/mula: butang "Buka BIJAKU"');
  ok(await m.locator('[role=tab][aria-selected=true]').count() === 1, '/mula: langkah pemasangan ikut peranti');
  ok(!errs.length, 'tiada ralat JavaScript ' + errs.join(' | '));
} finally {
  await b.close(); srv.kill();
}
console.log(fails ? `\n✗ ${fails} kegagalan` : '\n✓ Ujian demo jualan lulus');
process.exit(fails ? 1 : 0);
