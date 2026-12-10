// Ujian kunci versi percubaan (tanpa pelayan):
//  • tanpa token = versi percubaan; kod format salah ditolak
//  • menampal nilai sembarangan ke localStorage TIDAK membuka versi penuh
//  • API_URL belum diisi: kod 16 aksara memberi mesej "belum dibuka"
//  • kod promosi lama diterima sehingga tarikh tamat sahaja
// Aliran penuh (bayar -> kod -> token) diuji dalam tests/jualan-auto.test.mjs.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
const { chromium } = createRequire(import.meta.url)('playwright');
const { sha256, sha256Hex } = await import('../js/kod-hash.js');
const KOD_LAMA = 'dc23400b0f8d21dd9152a2a973bdd9854c8c01ea2de58dc6e1971adccff603c4';

const srv = spawn('python3', ['-m', 'http.server', '8817'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const b = await chromium.launch();
let fails = 0; const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) fails++; };
const errs = [];
async function halaman(opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/js/konfig.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "export const API_URL='';export const KUNCI_AWAM=['11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo'];export const PAYMENT_URL_LAMA='';" }));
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
async function cubaKod(pg, kod) {
  await pg.fill('input[aria-label="Kod akses"]', kod);
  await pg.click('.modal-back >> text=Buka');
  await pg.waitForTimeout(400);
}

try {
  ok(['', 'abc', 'x'.repeat(55), 'y'.repeat(64), 'z'.repeat(300)].every((s) => sha256Hex(s) === createHash('sha256').update(s).digest('hex')) && sha256(new Uint8Array(0)).length === 32, 'SHA-256 segerak sama dengan Node crypto');

  let pg = await halaman();
  await pg.goto(U);
  ok(await percubaan(pg), 'tanpa kod: sepanduk versi percubaan di skrin pendaftaran');
  await daftar(pg);
  ok(await percubaan(pg), 'tanpa kod: sepanduk versi percubaan di skrin utama');
  await pg.evaluate(() => { location.hash = '#/main/abc/5'; });
  await pg.waitForTimeout(1200);
  ok(await pg.locator('text=Saya ada kod akses').count() === 1, 'level 5 disekat dengan pilihan "Saya ada kod akses"');
  await pg.click('text=Saya ada kod akses');
  await cubaKod(pg, 'SALAH-0000');
  ok(await pg.locator('text=Kod akses ada 16 aksara').count() === 1, 'kod format salah ditolak');
  await cubaKod(pg, 'ABCD-EFGH-JKMN-PQRS');
  ok(await pg.locator('text=Pengaktifan kod belum dibuka').count() === 1, 'API_URL kosong: mesej "belum dibuka"');

  // tampal nilai sembarangan ke localStorage
  await pg.evaluate(() => { localStorage.setItem('bijaku-lesen', 'eyJ2IjoxfQ.AAAA'); localStorage.setItem('bijaku-akses', 'ABCDEFGHJKMNPQRS'); });
  await pg.evaluate(() => { location.hash = '#/'; }); await pg.reload(); await pg.waitForSelector('.mode-card');
  ok(await percubaan(pg), 'token/kod palsu dalam localStorage: TIDAK membuka versi penuh');

  // ?kod= salah: dibuang dari URL & tetingkap menerangkan
  pg = await halaman();
  await pg.goto(U + '&kod=SALAH-0000');
  await pg.waitForTimeout(1500);
  ok(!pg.url().includes('kod=') && !(await pg.evaluate(() => localStorage.getItem('bijaku-lesen'))), 'pautan ?kod= salah: tidak dibuka, kod dibuang dari URL');
  ok(await pg.locator('text=Kod akses ada 16 aksara').count() === 1, 'pautan ?kod= salah: tetingkap kod menerangkan sebabnya');

  // kod promosi lama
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
