// Ujian demo halaman jualan: 3 stesen demo, level 1 sahaja (mod SOLO) -> skrin sambutan -> permainan -> pelekat.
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
  await pg.goto('http://localhost:8816/jualan/sehari.html');
  const ids = await pg.$$eval('.play[data-game]', (els) => els.map((e) => e.dataset.game));
  // 3 stesen demo dalam garis masa "Sehari Bersama Adik" (Jom Berwuduk ditangguh: js/tangguh.js)
  ok(ids.join() === 'abc,haiwan,bunyi', `3 stesen demo (${ids.join(', ')})`);
  ok(await pg.locator('.play iframe').count() === 0, 'tiada aplikasi dimuatkan sebelum poster ditekan');

  const main = async (id, sel) => {
    await pg.locator(`${sel} .poster`).scrollIntoViewIfNeeded();
    await pg.locator(`${sel} .poster`).click({ force: true });
    const fr = pg.frameLocator(`${sel} iframe`);
    await fr.locator('.ds-go').waitFor({ timeout: 10000 });
    ok((await fr.locator('.ds-bubble').innerText()).length > 20, `${id}: skrin sambutan dengan arahan maskot`);
    await fr.locator('.ds-go').click({ force: true });
    await pg.waitForTimeout(1500);
    const url = await fr.locator('body').evaluate(() => location.hash);
    ok(/^#\/(main|g)\/[a-z]+\/1$/.test(url), `${id}: "Jom Main!" membuka level 1 (${url})`);
    ok(await pg.locator('.play iframe').count() === 1, `${id}: hanya satu demo berjalan`);
    const lvl2 = await fr.locator('body').evaluate(() => import('./js/demo.js').then((m) => m.demoLocked(2) && !m.demoLocked(1)));
    ok(lvl2, `${id}: demo terhad kepada level 1 sahaja`);
    const frame = pg.frames().find((f) => f.url().includes(`solo=${id}`));
    await frame.evaluate((g) => import('./js/demo.js').then((m) => m.demoDone(g, 3)), id);
    await pg.waitForTimeout(400);
    ok(await pg.locator(`${sel} .stk.got`).count() === 1, `${id}: pelekat dikumpul selepas level selesai`);
  };
  await main('abc', '#main');
  // demo SOLO terkunci: selepas level 1, navigasi ke aplikasi penuh dibawa ke skrin penutup
  {
    const fa = pg.frames().find((f) => f.url().includes('solo=abc'));
    await fa.evaluate(() => { location.hash = '/'; });
    await pg.waitForTimeout(700);
    ok((await fa.evaluate(() => location.hash)) === '#/demo-tamat/abc', 'demo terkunci: Rumah/Peta dibawa ke skrin penutup demo');
    ok(await fa.locator('.ds-end .ds-go').count() === 1, 'skrin penutup demo dengan butang "Main lagi"');
  }
  ok((await pg.locator('#trk').innerText()) === '1/3', 'penjejak pelekat 1/3');
  // mesej palsu daripada tetingkap lain tidak memberi pelekat
  await pg.evaluate(() => window.postMessage({ bijakuDemo: 'done', game: 'bunyi', solo: 'bunyi' }, '*'));
  await pg.waitForTimeout(300);
  ok(await pg.locator('#demo-bunyi .stk.got').count() === 0, 'mesej bukan daripada bingkai demo diabaikan');
  await main('haiwan', '#demo-haiwan');
  ok((await pg.locator('#trk').innerText()) === '2/3', 'penjejak pelekat 2/3');
  ok(await pg.locator('#demo-haiwan .after.show').count() === 1, 'haiwan: butang beli muncul selepas demo siap');
  await main('bunyi', '#demo-bunyi');
  ok((await pg.locator('#trk').innerText()) === '3/3', 'penjejak pelekat 3/3');
  // demo yang ditatal keluar dihentikan
  await pg.locator('#harga').scrollIntoViewIfNeeded();
  await pg.waitForTimeout(500);
  ok(await pg.locator('.play iframe').count() === 0, 'demo dihentikan apabila ditatal keluar');
  // pelekat kekal selepas muat semula
  await pg.reload();
  ok((await pg.locator('#trk').innerText()) === '3/3', 'pelekat kekal selepas muat semula');
  // aliran bayar: tetingkap 'sebelum bayar' -> ToyyibPay; pembeli kembali nampak sepanduk ke /mula
  ok(!(await pg.locator('#paidBar').isVisible()), 'tiada sepanduk "Sudah bayar?" sebelum membeli');
  await pg.evaluate(() => { window.__BIJAKU_PAY_TEST = location.origin + '/jualan/sehari.html?bayar-ujian'; });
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
