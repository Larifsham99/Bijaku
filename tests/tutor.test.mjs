// Ujian tutorial senyap (sekali untuk profil baharu) dan kursor comel PC.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const srv = spawn('python3', ['-m', 'http.server', '8819'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const b = await chromium.launch();
let fails = 0; const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) fails++; };
const daftar = async (pg) => {
  await pg.goto('http://localhost:8819/index.html');
  await pg.fill('input[aria-label="Nama pemain"]', 'Ali');
  await pg.click('text=Seterusnya'); await pg.click('text=Seterusnya'); await pg.click('text=Jom Mula!');
};
try {
  // --- telefon: tutorial muncul sekali, tanpa suara ---
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript(() => { globalThis.__tutorPaksa = true; globalThis.__dcCapture = []; });
  await daftar(pg);
  await pg.waitForSelector('.tt-layer', { timeout: 6000 });
  ok(true, 'tutorial muncul selepas profil baharu');
  ok((await pg.textContent('.tt-say')).includes('Ali'), 'langkah pertama menyapa nama anak');
  const said0 = await pg.evaluate(() => globalThis.__dcCapture.length);
  await pg.click('.tt-ok'); await pg.waitForTimeout(700);
  ok(await pg.locator('.tt-hole.on').count() === 1, 'langkah 2 menyorot bahagian skrin');
  // tekan bahagian bercahaya (butang Mula) = langkah seterusnya, tanpa membuka permainan
  const box = await pg.locator('.bj-hero').boundingBox();
  await pg.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await pg.waitForTimeout(700);
  ok((await pg.textContent('.tt-say')).includes('Pilih permainan'), 'tekan sasaran bercahaya pergi ke langkah seterusnya');
  ok(/^#\/?$/.test(await pg.evaluate(() => location.hash)), 'tekan sasaran tidak membuka permainan');
  for (let k = 0; k < 4; k++) { await pg.click('.tt-ok'); await pg.waitForTimeout(500); }
  ok((await pg.textContent('.tt-ok')).includes('Jom main'), 'langkah akhir: Jom main!');
  await pg.click('.tt-ok'); await pg.waitForTimeout(300);
  ok(await pg.locator('.tt-layer').count() === 0, 'tutorial ditutup');
  const said1 = await pg.evaluate(() => globalThis.__dcCapture.length);
  ok(said1 === said0, `tutorial tanpa audio (${said1 - said0} ayat baharu)`);
  ok(await pg.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /dunia|bijaku|dc/i.test(k) && localStorage.getItem(k).includes('"tutor":1'))) || 'null') !== null), 'profil ditanda sudah melihat tutorial');
  await pg.reload(); await pg.waitForTimeout(2500);
  ok(await pg.locator('.tt-layer').count() === 0, 'tutorial tidak muncul lagi selepas buka semula');
  ok(await pg.evaluate(() => !document.documentElement.classList.contains('kc')), 'telefon: kursor comel tidak aktif');
  ok(!errs.length, 'tiada ralat JavaScript ' + errs.join(' | '));
  await ctx.close();

  // --- PC: langkau + kursor comel ---
  const c2 = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const q = await c2.newPage();
  const e2 = []; q.on('pageerror', (e) => e2.push(e.message));
  await q.addInitScript(() => { globalThis.__tutorPaksa = true; });
  await daftar(q);
  await q.waitForSelector('.tt-layer', { timeout: 6000 });
  await q.click('.tt-skip'); await q.waitForTimeout(200);
  ok(await q.locator('.tt-layer').count() === 0, 'Langkau menutup tutorial');
  ok(await q.evaluate(() => document.documentElement.classList.contains('kc')), 'PC: kursor comel aktif');
  ok((await q.evaluate(() => getComputedStyle(document.body).cursor)).includes('data:image/svg'), 'PC: badan guna anak panah comel');
  const qb = await q.locator('.bj-quick >> nth=0').boundingBox();
  await q.mouse.move(qb.x + qb.width / 2, qb.y + qb.height / 2); await q.waitForTimeout(100);
  const cur = await q.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [qb.x + qb.width / 2, qb.y + qb.height / 2]);
  ok(cur.includes('data:image/svg') && cur.includes('ellipse'), 'PC: butang guna tapak kucing');
  await q.mouse.down(); await q.waitForTimeout(50);
  ok(await q.locator('.kc-spark').count() > 0, 'PC: percikan bintang bila klik');
  await q.mouse.up();
  ok(!e2.length, 'tiada ralat JavaScript (PC) ' + e2.join(' | '));
  await c2.close();
} catch (e) { console.error(e); fails++; }
await b.close(); srv.kill();
console.log(fails ? `\n${fails} gagal` : '\nSemua lulus');
process.exit(fails ? 1 : 0);
