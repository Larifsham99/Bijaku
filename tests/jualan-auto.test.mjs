// Ujian jualan automatik hujung ke hujung:
//   Worker (wrangler dev, D1 tempatan) + ToyyibPay PALSU + laman jualan, /mula & aplikasi (Playwright).
// Perlu: cd server && npm install
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRV = join(ROOT, 'server');
const req = createRequire(join(SRV, 'package.json'));
const nacl = req('tweetnacl');
const { chromium } = createRequire(import.meta.url)('playwright');

const P_TOYYIB = 8830, P_API = 8787, P_WEB = 8817;
const API = `http://localhost:${P_API}`, WEB = `http://localhost:${P_WEB}`, TP = `http://localhost:${P_TOYYIB}`;
const ADMIN = 'admin-ujian-0123456789abcdef';
const { privateKey } = generateKeyPairSync('ed25519');
const JWK = privateKey.export({ format: 'jwk' });
const AWAM = JWK.x;

const rmT = (sen) => 'RM' + (sen % 100 ? (sen / 100).toFixed(2) : String(sen / 100));
let fails = 0; const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) fails++; };
const env = { ...process.env, NO_PROXY: 'localhost,127.0.0.1', no_proxy: 'localhost,127.0.0.1' };
for (const k of ['HTTPS_PROXY', 'HTTP_PROXY', 'https_proxy', 'http_proxy']) delete env[k];

// ---------------- ToyyibPay palsu ----------------
const bil = new Map(); let n = 0; const createLog = [], emelLog = [];
const borang = async (r) => { let b = ''; for await (const c of r) b += c; return Object.fromEntries(new URLSearchParams(b)); };
const tp = createServer(async (rq, rs) => {
  const u = new URL(rq.url, TP);
  if (u.pathname === '/index.php/api/createBill') {
    const f = await borang(rq); createLog.push(f);
    if (f.userSecretKey !== 'rahsia-uji') { rs.end('[KEY-DID-NOT-EXIST]'); return; }
    const code = 'bc' + (++n);
    bil.set(code, { ...f, paid: false, amount: (f.billAmount / 100).toFixed(2) });
    rs.end(JSON.stringify([{ BillCode: code }])); return;
  }
  if (u.pathname === '/index.php/api/getBillTransactions') {
    const f = await borang(rq); const b = bil.get(f.billCode);
    rs.end(JSON.stringify(b?.paid ? [{ billpaymentStatus: '1', billpaymentAmount: b.amount, billpaymentInvoiceNo: 'TP' + f.billCode, billExternalReferenceNo: b.billExternalReferenceNo }] : [])); return;
  }
  const m = u.pathname.match(/^\/(bc\d+)$/);
  if (m && rq.method === 'GET') {
    rs.setHeader('content-type', 'text/html');
    rs.end(`<h1>ToyyibPay (UJIAN)</h1><form method="post" action="/bayar/${m[1]}"><button id="bayar">Bayar</button></form><form method="post" action="/gagal/${m[1]}"><button id="gagal">Gagal</button></form>`); return;
  }
  const p = u.pathname.match(/^\/(bayar|gagal)\/(bc\d+)$/);
  if (p) {
    const b = bil.get(p[2]); const st = p[1] === 'bayar' ? '1' : '3';
    if (st === '1') b.paid = true;
    await fetch(b.billCallbackUrl, { method: 'POST', body: new URLSearchParams({ refno: 'R1', status: st, billcode: p[2], order_id: b.billExternalReferenceNo, amount: b.amount }) }).catch(() => {});
    rs.writeHead(302, { location: `${b.billReturnUrl}&status_id=${st}&billcode=${p[2]}&order_id=${b.billExternalReferenceNo}` }); rs.end(); return;
  }
  if (u.pathname === '/resend/emails' && rq.method === 'POST') { // Resend palsu
    let b = ''; for await (const c of rq) b += c;
    emelLog.push({ auth: rq.headers.authorization, ...JSON.parse(b) });
    rs.setHeader('content-type', 'application/json'); rs.end('{"id":"e1"}'); return;
  }
  rs.statusCode = 404; rs.end('?');
});
await new Promise((r) => tp.listen(P_TOYYIB, r));

// ---------------- Worker tempatan ----------------
const tmp = mkdtempSync(join(tmpdir(), 'bijaku-'));
const envFile = join(tmp, '.env');
writeFileSync(envFile, [
  `TOYYIBPAY_URL=${TP}`, 'TOYYIBPAY_SECRET=rahsia-uji', 'TOYYIBPAY_KATEGORI=kat-uji',
  `KUNCI_PERIBADI='${JSON.stringify(JWK)}'`, `ADMIN_TOKEN=${ADMIN}`,
  `LAMAN=${WEB}`, `ASAL_DIBENARKAN=${WEB}`, 'MAX_PERANTI=10', 'HARGA_SEN=3990', 'HARGA_NAIK_SEN=4900', 'PERINTIS_KUOTA=3',
  'RESEND_API_KEY=re_ujian', `RESEND_URL=${TP}/resend`, 'EMEL_DARI=BIJAKU <kod@bijaku.online>', 'EMEL_BALAS=balas@contoh.my',
].join('\n'));
const wr = (args) => execFileSync('npx', ['wrangler', ...args], { cwd: SRV, env, stdio: 'pipe' });
wr(['d1', 'execute', 'bijaku', '--local', '--persist-to', tmp, '--file', 'schema.sql']);
const worker = spawn('npx', ['wrangler', 'dev', '--local', '--port', String(P_API), '--ip', '127.0.0.1', '--persist-to', tmp, '--env-file', envFile, '--test-scheduled', '--show-interactive-dev-session=false'], { cwd: SRV, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let log = ''; worker.stdout.on('data', (d) => { log += d; }); worker.stderr.on('data', (d) => { log += d; });
const web = spawn('python3', ['-m', 'http.server', String(P_WEB)], { cwd: ROOT, stdio: 'ignore' });
for (let i = 0; i < 120; i++) { try { if ((await fetch(API + '/')).ok) break; } catch { /* */ } await new Promise((r) => setTimeout(r, 500)); }

const post = async (p, body, h = {}) => { const r = await fetch(API + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
const get = async (p, h = {}) => { const r = await fetch(API + p, { headers: h }); return { s: r.status, j: await r.json() }; };
const adm = { authorization: 'Bearer ' + ADMIN };
const b64 = (s) => Uint8Array.from(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
const sahToken = (t) => { const [i, s] = t.split('.'); return nacl.sign.detached.verify(new TextEncoder().encode(i), b64(s), b64(AWAM)); };
const peranti = (i) => `peranti-ujian-${String(i).padStart(4, '0')}`;
const bayar = async (code) => { const r = await fetch(`${TP}/bayar/${code}`, { method: 'POST', redirect: 'manual' }); return r.headers.get('location'); };

let browser;
try {
  // ---------- API ----------
  ok((await post('/api/beli', { nama: 'Ali', emel: 'bukan-emel', telefon: '0123456789' })).s === 400, 'beli: emel tidak sah ditolak');
  ok((await post('/api/beli', { nama: 'Ali', emel: 'ali@contoh.my', telefon: '123' })).s === 400, 'beli: telefon tidak sah ditolak');
  const b1 = await post('/api/beli', { nama: 'Siti Aminah', emel: 'Siti@Contoh.my', telefon: '+60 12-345 6789' });
  ok(b1.j.ok && b1.j.url === `${TP}/bc1`, 'beli: bil ToyyibPay dicipta, pautan bayaran dipulangkan');
  const c = createLog[0];
  ok(c.billAmount === '3990' && c.billReturnUrl === `${WEB}/mula/?pesanan=${b1.j.pesanan}` && c.billCallbackUrl.endsWith('/api/toyyibpay/callback') && c.billExternalReferenceNo === b1.j.pesanan && c.billPhone === '0123456789' && c.billEmail === 'siti@contoh.my', 'createBill: jumlah, return URL, callback, rujukan & telefon dinormalkan');
  const id = b1.j.pesanan;
  let p = await get('/api/pesanan/' + id);
  ok(p.j.status === 'menunggu' && !p.j.kod, 'sebelum bayar: status menunggu, tiada kod');
  // callback palsu (status=1) tanpa bayaran sebenar
  await fetch(API + '/api/toyyibpay/callback', { method: 'POST', body: new URLSearchParams({ status: '1', billcode: 'bc1', order_id: id }) });
  await new Promise((r) => setTimeout(r, 4100));
  p = await get('/api/pesanan/' + id);
  ok(p.j.status === 'menunggu' && !p.j.kod, 'callback PALSU "berjaya" diabaikan (disahkan dengan ToyyibPay)');
  ok((await get('/api/pesanan/bukanidsebenar123')).s === 404, 'ID pesanan tidak wujud: 404');
  await bayar('bc1');
  p = await get('/api/pesanan/' + id);
  const KOD = p.j.kod;
  ok(p.j.status === 'dibayar' && /^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/.test(KOD) && p.j.emel === 's***@contoh.my', 'selepas bayar: kod 16 aksara, emel disembunyikan sebahagian');
  await fetch(API + '/api/toyyibpay/callback', { method: 'POST', body: new URLSearchParams({ status: '1', billcode: 'bc1', order_id: id }) });
  ok((await get('/api/pesanan/' + id)).j.kod === KOD, 'callback berulang: kod sama (idempoten)');
  await new Promise((r) => setTimeout(r, 500));
  const em = emelLog.filter((e) => e.to?.[0] === 'siti@contoh.my');
  ok(em.length === 1 && em[0].auth === 'Bearer re_ujian' && em[0].reply_to === 'balas@contoh.my' && em[0].subject.includes(KOD) && em[0].html.includes(KOD) && em[0].text.includes(KOD) && em[0].text.includes(`/mula/?pesanan=${id}`), 'emel kod dihantar SEKALI selepas bayaran (HTML + teks, balas ke emel perniagaan, pautan lihat semula)');

  // had peranti
  let r1;
  for (let i = 1; i <= 10; i++) r1 = await post('/api/aktif', { kod: KOD, peranti: peranti(i) });
  ok(r1.j.ok && r1.j.guna === 10 && r1.j.had === 10 && sahToken(r1.j.token), '10 peranti diaktifkan, token bertandatangan sah');
  const r11 = await post('/api/aktif', { kod: KOD, peranti: peranti(11) });
  ok(r11.s === 409 && r11.j.sebab === 'penuh' && r11.j.had === 10, 'peranti ke-11 ditolak (had 10)');
  ok((await post('/api/aktif', { kod: KOD.toLowerCase(), peranti: peranti(3) })).j.ok, 'peranti sedia ada boleh aktifkan semula');
  const tok = r1.j.token; const [isi, sig] = tok.split('.');
  const palsu = Buffer.from(JSON.stringify({ v: 1, k: KOD.replace(/-/g, ''), d: 'lain-lain-lain-lain', t: 1 })).toString('base64url');
  ok(!sahToken(`${palsu}.${sig}`) && sahToken(`${isi}.${sig}`), 'token diubah suai: tandatangan tidak sah');
  ok((await post('/api/aktif', { kod: 'AAAA-BBBB-CCCC-DDDD', peranti: peranti(1) })).j.sebab === 'tidak-sah', 'kod rekaan ditolak');

  // admin
  ok((await get('/api/admin/ringkasan')).s === 401 && (await get('/api/admin/ringkasan', { authorization: 'Bearer salah-salah-salah-salah-1' })).s === 401, 'admin: tanpa token / token salah = 401');
  const rk = await get('/api/admin/ringkasan', adm);
  ok(rk.j.jumlah.n === 1 && rk.j.jumlah.s === 3990 && rk.j.hari.n === 1, 'admin: ringkasan jualan (1 jualan, RM39.90)');
  const c1 = await get('/api/admin/cari?q=siti', adm), c2 = await get('/api/admin/cari?q=012-345 6789', adm);
  ok(c1.j.baris[0]?.kod === KOD && c2.j.baris[0]?.peranti_n === 10, 'admin: cari ikut nama & telefon, kiraan peranti');
  ok((await post('/api/semak', { kod: KOD, peranti: peranti(1) })).j.sah === true, 'semak berkala: kod sah');
  await post('/api/admin/batal', { kod: KOD, sebab: 'dikongsi di FB' }, adm);
  ok((await post('/api/semak', { kod: KOD, peranti: peranti(1) })).j.sah === false && (await post('/api/aktif', { kod: KOD, peranti: peranti(1) })).j.sebab === 'batal', 'admin batal: semak = tidak sah, aktif ditolak');
  await post('/api/admin/pulih', { kod: KOD }, adm);
  await post('/api/admin/reset-peranti', { kod: KOD }, adm);
  ok((await post('/api/aktif', { kod: KOD, peranti: peranti(50) })).j.guna === 1, 'admin pulih + reset peranti: slot dikira semula');
  const mk = await post('/api/admin/kod', { nama: 'Pembeli Tunai', telefon: '0111111111', catatan: 'tunai' }, adm);
  ok(mk.j.ok && (await post('/api/aktif', { kod: mk.j.kod, peranti: peranti(1) })).j.ok, 'admin: kod manual dijana & boleh diaktifkan');
  const c3 = await get('/api/admin/cari?q=Pembeli', adm);
  ok(c3.j.baris[0]?.sumber === 'manual' && c3.j.baris[0]?.catatan === 'tunai', 'admin: kod manual muncul dalam carian');
  ok((await fetch(API + '/admin')).headers.get('content-type').startsWith('text/html'), 'admin: papan pemuka dihidangkan di /admin');

  // callback terlepas -> cron
  const b2 = await post('/api/beli', { nama: 'Abu', emel: 'abu@contoh.my', telefon: '0198765432' });
  bil.get('bc2').paid = true; // dibayar tetapi tiada callback & pembeli menutup tab
  await fetch(API + '/__scheduled');
  await new Promise((r) => setTimeout(r, 800));
  const adm2 = await get('/api/admin/cari?q=abu', adm);
  ok(adm2.j.baris[0]?.status === 'dibayar' && adm2.j.baris[0]?.kod, 'cron: pesanan dibayar tanpa callback disahkan automatik');
  // jumlah kurang
  const b3 = await post('/api/beli', { nama: 'Kurang', emel: 'k@contoh.my', telefon: '0133333333' });
  Object.assign(bil.get('bc3'), { paid: true, amount: '1.00' });
  await post('/api/admin/semak-bayaran', { pesanan: b3.j.pesanan }, adm);
  ok((await get('/api/pesanan/' + b3.j.pesanan)).j.status === 'menunggu', 'bayaran kurang daripada harga: tidak dianggap dibayar');
  void b2;

  // CORS
  const pre = await fetch(API + '/api/aktif', { method: 'OPTIONS', headers: { origin: WEB, 'access-control-request-method': 'POST' } });
  const pre2 = await fetch(API + '/api/aktif', { method: 'OPTIONS', headers: { origin: 'https://jahat.example', 'access-control-request-method': 'POST' } });
  ok(pre.headers.get('access-control-allow-origin') === WEB && !pre2.headers.get('access-control-allow-origin'), 'CORS: hanya laman BIJAKU dibenarkan');

  // ---------- Pelayar: aliran pembeli sebenar ----------
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/js/konfig.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const API_URL='${API}';export const KUNCI_AWAM=['${AWAM}'];export const PAYMENT_URL_LAMA='';` }));
  const errs = []; ctx.on('weberror', (e) => errs.push(e.error().message));
  const pg = await ctx.newPage(); globalThis.__pg = pg;
  pg.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errs.push('konsol: ' + m.text()); });
  await pg.goto(`${WEB}/jualan/`);
  await pg.waitForFunction(() => document.querySelector('.price-amt [data-h="angka"]')?.textContent === '39.90');
  // laman "Main Terus": permainan dahulu; Langkau terus ke tawaran
  await pg.click('#skip');
  const h = await (await fetch(API + '/api/harga')).json();
  ok(h.harga_sen === 3990 && h.asal_sen === 3990 && h.perintis?.kuota === 3 && h.perintis.terjual === 2 && h.perintis.baki === 1 && h.perintis.naik_sen === 4900, '/api/harga: RM39.90 perintis (2/3 terjual, baki 1, naik ke RM49), tiada harga coret');
  await pg.waitForFunction(() => document.querySelector('[data-p="baki"]')?.textContent === '1');
  const teks = await pg.evaluate(() => ({ coret: [...document.querySelectorAll('[data-h="asal"]')].filter((e) => e.offsetParent).length, promo: !!document.querySelector('.promo-tag[data-h-diskaun]').offsetParent, perintis: !!document.querySelector('.promo-tag[data-perintis]').offsetParent, nota: document.querySelector('.price-was[data-perintis]').textContent, bayar: document.querySelector('#buyGo').textContent }));
  ok(teks.coret === 0 && !teks.promo && teks.perintis && teks.nota.includes('3 pembeli pertama') && teks.nota.includes('RM49') && teks.nota.includes('Tinggal 1 tempat') && teks.bayar.includes('RM39.90'), 'laman jualan: harga perintis dari pelayan (tiada coretan, kuota & baki sebenar, butang bayar RM39.90)');
  // harga ditukar di pelayan -> laman ikut; tiada diskaun -> coretan disembunyikan
  await pg.evaluate(() => paparHarga({ harga_sen: 4900, asal_sen: 4900 }));
  const t2 = await pg.evaluate(() => ({ angka: document.querySelector('.price-amt [data-h="angka"]').textContent, coret: [...document.querySelectorAll('[data-h="asal"]')].filter((e) => e.offsetParent).length, promo: [...document.querySelectorAll('.promo-tag, [data-perintis]')].some((e) => e.offsetParent), perlevel: document.querySelector('[data-h="perlevel"]').textContent }));
  ok(t2.angka === '49' && t2.coret === 0 && !t2.promo && t2.perlevel === '2 sen', 'harga RM49 tanpa diskaun: coretan, tag promosi & nota perintis disembunyikan, 2 sen setiap level');
  await pg.evaluate(() => paparHarga({ harga_sen: 3990, asal_sen: 3990, perintis: { kuota: 3, terjual: 2, baki: 1, naik_sen: 4900 } }));
  await pg.locator('[data-buy]:visible').first().click();
  ok(await pg.locator('#buyModal').isVisible(), 'laman jualan: butang beli membuka borang');
  await pg.fill('#bNama', 'Nur Hana'); await pg.fill('#bEmel', 'hana@contoh.my'); await pg.fill('#bTel', '0177777777');
  await pg.click('#buyGo');
  await pg.waitForURL(/localhost:8830\/bc\d+/);
  ok(true, 'borang dihantar: dibawa ke halaman bayaran ToyyibPay');
  await pg.click('#bayar');
  await pg.waitForURL(/\/mula\/\?pesanan=/);
  await pg.waitForSelector('#tDibayar:not([hidden])', { timeout: 15000 });
  const kodUI = (await pg.textContent('#tKod')).trim();
  const hn = await (await fetch(API + '/api/harga')).json();
  ok(hn.harga_sen === 4900 && hn.perintis === null, 'kuota perintis habis (3 dibayar): harga naik automatik ke RM49');
  const bn = await post('/api/beli', { nama: 'Selepas Perintis', emel: 'sp@contoh.my', telefon: '0122222222' });
  ok(bn.j.ok && createLog.at(-1).billAmount === '4900', 'pesanan selepas kuota: bil ToyyibPay RM49');
  ok(/^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/.test(kodUI) && (await pg.textContent('header h1')).includes('Tahniah, Nur Hana'), 'halaman Tahniah: kod terpapar selepas bayaran disahkan');
  await pg.screenshot({ path: join(ROOT, 'tests/out-tahniah.png') });
  // Buka BIJAKU (mod ujian ?kunci supaya kunci sebenar digunakan di localhost)
  const href = await pg.getAttribute('#tBuka', 'href');
  await pg.goto(`${WEB}/index.html?kunci&${href.split('?')[1]}`);
  await pg.waitForTimeout(2500);
  ok(!!(await pg.evaluate(() => localStorage.getItem('bijaku-lesen'))), 'butang Buka BIJAKU: kod diaktifkan, token disimpan');
  await pg.goto(`${WEB}/index.html?kunci`);
  await pg.fill('input[aria-label="Nama pemain"]', 'Hana');
  await pg.click('text=Seterusnya'); await pg.click('text=Seterusnya'); await pg.click('text=Jom Mula!');
  await pg.waitForSelector('.mode-card');
  ok(await pg.locator('.bj-trial').count() === 0, 'aplikasi: versi penuh (token sah, disemak luar talian)');
  // tampal token orang lain / ubah suai
  await pg.evaluate(() => { const t = localStorage.getItem('bijaku-lesen'); localStorage.setItem('bijaku-lesen', t.slice(0, -3) + (t.endsWith('A') ? 'BBB' : 'AAA')); });
  await pg.reload(); await pg.waitForSelector('.mode-card');
  ok(await pg.locator('.bj-trial').count() === 1, 'token diubah suai: kembali ke versi percubaan');
  await pg.evaluate((t) => localStorage.setItem('bijaku-lesen', t), tok); // token sah tetapi peranti lain
  await pg.reload(); await pg.waitForSelector('.mode-card');
  ok(await pg.locator('.bj-trial').count() === 1, 'token dari peranti lain (disalin): ditolak');
  // kod penuh melalui tetingkap
  const penuh = await post('/api/admin/kod', { nama: 'Ujian Penuh' }, adm);
  for (let i = 1; i <= 10; i++) await post('/api/aktif', { kod: penuh.j.kod, peranti: peranti(100 + i) });
  await pg.click('.bj-trial >> text=Masukkan kod');
  await pg.fill('input[aria-label="Kod akses"]', penuh.j.kod);
  await pg.click('.modal-back >> text=Buka');
  await pg.waitForSelector('text=sudah digunakan pada 10 peranti');
  ok(true, 'kod penuh: mesej "sudah digunakan pada 10 peranti"');
  await pg.fill('input[aria-label="Kod akses"]', kodUI);
  await pg.click('.modal-back >> text=Buka');
  await pg.waitForSelector('text=Peranti 1 daripada 10');
  ok(true, 'kod sah dalam tetingkap (peranti sama dikira sekali): "Peranti 1 daripada 10"');
  await pg.waitForTimeout(1600); await pg.waitForSelector('.mode-card');
  ok(await pg.locator('.bj-trial').count() === 0, 'selepas kod: versi penuh');
  // Tahniah: bayaran gagal
  const b4 = await post('/api/beli', { nama: 'Gagal', emel: 'g@contoh.my', telefon: '0144444444' });
  await pg.goto(b4.j.url); await pg.click('#gagal');
  await pg.waitForSelector('#tBelum:not([hidden])', { timeout: 15000 });
  ok((await pg.textContent('#tBelumT')).includes('tidak berjaya'), 'bayaran gagal: halaman menerangkan & tiada kod');
  // ---------- MOD BEBAS (Lapis 1: admin tidak log masuk HARI_BEBAS hari) ----------
  const hb = await (await fetch(API + '/api/harga')).json();
  ok(hb.bebas === false && (await post('/api/bebas', { peranti: peranti(900) })).s === 403, 'mod bebas: tidak aktif secara lalai, /api/bebas ditolak');
  ok((await get('/api/admin/ringkasan', adm)).j.bakiHariBebas === 365, 'admin: kiraan mod percuma 365 hari dipaparkan');
  wr(['d1', 'execute', 'bijaku', '--local', '--persist-to', tmp, '--command', "UPDATE tetapan SET nilai = '1000' WHERE kunci = 'admin_terakhir'"]);
  ok((await (await fetch(API + '/api/harga')).json()).bebas === true, 'tiada log masuk admin > 365 hari: /api/harga melaporkan mod bebas');
  const bb = await post('/api/beli', { nama: 'Lewat', emel: 'l@contoh.my', telefon: '0155555555' });
  ok(bb.s === 410 && bb.j.bebas, 'mod bebas: jualan ditutup (tiada bil dicipta)');
  const tb = await post('/api/bebas', { peranti: peranti(900) });
  const isiB = JSON.parse(Buffer.from(tb.j.token.split('.')[0], 'base64url').toString());
  ok(tb.j.ok && sahToken(tb.j.token) && isiB.k === 'BEBAS' && isiB.d === peranti(900), 'mod bebas: token percuma bertandatangan untuk peranti ini');
  ok((await post('/api/semak', { kod: 'BEBAS', peranti: peranti(900) })).j.sah === true, 'token percuma kekal sah dalam semakan berkala');
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctxB.route('**/js/konfig.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const API_URL='${API}';export const KUNCI_AWAM=['${AWAM}'];export const PAYMENT_URL_LAMA='';` }));
  const pb = await ctxB.newPage(); globalThis.__pg = pb;
  pb.on('pageerror', (e) => errs.push(e.message));
  await pb.goto(`${WEB}/jualan/`);
  await pb.waitForFunction(() => document.querySelector('.price-amt [data-h="angka"]')?.textContent === '0');
  ok((await pb.locator('[data-h="baru"]').first().textContent()) === 'PERCUMA' && (await pb.getAttribute('[data-buy]', 'href')) === '../', 'laman jualan mod bebas: PERCUMA, butang terus ke aplikasi');
  await pb.goto(`${WEB}/index.html?kunci`);
  await pb.fill('input[aria-label="Nama pemain"]', 'Adam');
  await pb.click('text=Seterusnya'); await pb.click('text=Seterusnya'); await pb.click('text=Jom Mula!');
  await pb.waitForSelector('.mode-card');
  ok(await pb.locator('.bj-trial').count() === 1, 'mod bebas: aplikasi bermula sebagai versi percubaan');
  await pb.waitForFunction(() => !!localStorage.getItem('bijaku-lesen'), null, { timeout: 15000 });
  await pb.waitForTimeout(1500); await pb.waitForSelector('.mode-card');
  ok(await pb.locator('.bj-trial').count() === 0, 'mod bebas: aplikasi mendapat token percuma & versi penuh dibuka sendiri');
  await get('/api/admin/ringkasan', adm);
  ok((await (await fetch(API + '/api/harga')).json()).bebas === false, 'admin log masuk semula: mod bebas tamat, jualan dibuka semula');
  await pb.reload(); await pb.waitForSelector('.mode-card');
  ok(await pb.locator('.bj-trial').count() === 0, 'token percuma yang sudah diberi kekal sah selepas admin kembali');
  await ctxB.close();

  // ---------- PAPAN PEMUKA ADMIN: sesi peranti, templat & WhatsApp ----------
  const lm = await post('/api/admin/log-masuk', {}, adm);
  const sesiH = { authorization: 'Bearer ' + lm.j.sesi };
  ok(lm.j.ok && lm.j.sesi.startsWith('sesi_') && lm.j.sesi !== ADMIN && (await get('/api/admin/ringkasan', sesiH)).j.ok, 'admin: log masuk memberi token sesi peranti (bukan ADMIN_TOKEN) yang diterima');
  ok((await post('/api/admin/log-masuk', {}, sesiH)).s === 401 && (await get('/api/admin/ringkasan', { authorization: 'Bearer sesi_palsupalsupalsupalsupalsupalsu' })).s === 401, 'admin: sesi tidak boleh cipta sesi lain; sesi palsu ditolak');
  ok((await get('/api/admin/templat', sesiH)).j.templat === null, 'templat: lalai (tiada simpanan)');
  const tsimpan = await post('/api/admin/templat', { templat: [{ id: 'kod', tajuk: 'Kod', perlu: 'kod', teks: 'Hai {nama}: {kod}' }, { id: 'x<y>', tajuk: '', teks: 'Salam', perlu: 'jahat' }, { id: 'kosong', teks: '  ' }] }, sesiH);
  const tbaca = (await get('/api/admin/templat', adm)).j.templat;
  ok(tsimpan.j.ok && tbaca.length === 2 && tbaca[1].id === 'xy' && tbaca[1].perlu === '' && tbaca[1].tajuk === 'Templat 2', 'templat: disimpan di pelayan (dikongsi antara peranti) & dibersihkan');
  await post('/api/admin/templat', { reset: true }, sesiH);
  ok((await get('/api/admin/templat', sesiH)).j.templat === null, 'templat: set semula ke asal');
  const sebelumHub = (await get('/api/admin/cari?f=belum-dihubungi&q=siti', sesiH)).j.baris.length;
  await post('/api/admin/hubungan', { rujukan: KOD, templat: 'feedback' }, sesiH);
  const sh = (await get('/api/admin/cari?q=siti', sesiH)).j.baris[0];
  ok(sebelumHub === 1 && sh.wa_templat === 'feedback' && sh.wa_n === 1 && sh.wa_masa > 0 && (await get('/api/admin/cari?f=belum-dihubungi&q=siti', sesiH)).j.baris.length === 0, 'WhatsApp: rekod "terakhir dihubungi" & tapisan "belum dihubungi"');
  const pm = (await get('/api/admin/cari?f=menunggu', sesiH)).j.baris;
  ok(pm.length > 0 && pm.every((r) => r.status === 'menunggu'), 'tapisan: belum bayar');
  ok((await post('/api/admin/catatan', { kod: KOD, catatan: 'pelanggan setia' }, sesiH)).j.ok && (await get('/api/admin/cari?q=siti', sesiH)).j.baris[0].catatan === 'pelanggan setia', 'catatan pembeli disimpan');
  const mf = await fetch(API + '/admin/app.webmanifest'), ik = await fetch(API + '/admin/ikon.png');
  ok((await mf.json()).display === 'standalone' && ik.headers.get('content-type') === 'image/png' && (await ik.arrayBuffer()).byteLength > 1000, 'admin boleh dipasang (manifest + ikon)');

  // pelayar: fon (390px) — log masuk sekali, kekal selepas dibuka semula, WhatsApp dengan templat
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctxA.route('https://wa.me/**', (r) => r.fulfill({ contentType: 'text/html', body: 'wa' }));
  const pa = await ctxA.newPage(); globalThis.__pg = pa;
  pa.on('pageerror', (e) => errs.push('admin: ' + e.message));
  await pa.goto(API + '/admin');
  await pa.fill('#tok', ADMIN); await pa.click('#masuk');
  await pa.waitForSelector('.kad');
  ok(!(await pa.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))).includes(ADMIN), 'admin pelayar: ADMIN_TOKEN tidak disimpan dalam pelayar');
  await pa.close();
  const pa2 = await ctxA.newPage(); globalThis.__pg = pa2;
  pa2.on('pageerror', (e) => errs.push('admin: ' + e.message));
  await pa2.goto(API + '/admin');
  await pa2.waitForSelector('.kad');
  ok(await pa2.locator('#login').isHidden(), 'admin pelayar: buka semula tanpa log masuk lagi');
  await pa2.screenshot({ path: join(ROOT, 'tests/out-admin-fon-senarai.png'), fullPage: true });
  await pa2.fill('#q', 'siti'); await pa2.click('#cari');
  await pa2.waitForFunction(() => document.querySelectorAll('.kad').length === 1);
  await pa2.click('.kad >> text=WhatsApp');
  const href1 = await pa2.getAttribute('#waBuka', 'href');
  ok(href1.startsWith('https://wa.me/60123456789?text=') && decodeURIComponent(href1).includes(KOD) && decodeURIComponent(href1).includes('Siti Aminah'), 'WhatsApp: pautan wa.me ke nombor pembeli (60…) dengan kod & nama');
  await pa2.click('#waTpl >> text=Minta feedback');
  ok((await pa2.inputValue('#waTeks')).includes('paling anak suka') && decodeURIComponent(await pa2.getAttribute('#waBuka', 'href')).includes('paling anak suka'), 'WhatsApp: tukar templat (feedback) mengemas kini teks & pautan');
  await pa2.fill('#waTeks', 'Mesej ujian khas');
  ok(decodeURIComponent(await pa2.getAttribute('#waBuka', 'href')).endsWith('text=Mesej ujian khas'), 'WhatsApp: teks boleh disunting sebelum dihantar');
  const [tabWa] = await Promise.all([ctxA.waitForEvent('page'), pa2.click('#waBuka')]);
  await tabWa.close();
  await pa2.waitForFunction(() => /\(2×\)/.test(document.querySelector('.kad .hub')?.textContent || ''), null, { timeout: 8000 });
  ok(true, 'WhatsApp dibuka: kad menunjukkan "terakhir dihubungi" (2×)');
  await pa2.screenshot({ path: join(ROOT, 'tests/out-admin-fon.png') });
  await pa2.setViewportSize({ width: 1280, height: 800 });
  await pa2.click('#tapis >> text=Semua'); await pa2.waitForTimeout(500);
  await pa2.screenshot({ path: join(ROOT, 'tests/out-admin-pc.png') });
  await pa2.click('#tetapan'); await pa2.click('text=Peranti log masuk');
  await pa2.waitForSelector('#sSenarai .ses');
  ok((await pa2.locator('#sSenarai .ses').count()) >= 2 && (await pa2.locator('#sSenarai >> text=peranti ini').count()) === 1, 'tetapan: senarai peranti log masuk');
  pa2.on('dialog', (d) => d.accept());
  await pa2.click('#sLain'); await pa2.waitForTimeout(600);
  ok((await get('/api/admin/ringkasan', sesiH)).s === 401 && (await get('/api/admin/ringkasan', adm)).j.ok, 'log keluar peranti lain: sesi lain ditamatkan, ADMIN_TOKEN masih sah');
  await pa2.click('#keluar'); await pa2.waitForSelector('#login:not([hidden])');
  ok(!(await pa2.evaluate(() => localStorage.getItem('bijaku-admin-sesi'))), 'log keluar: sesi dibuang dari peranti');
  await ctxA.close();

  // ---------- BAUCAR / KOD PROMO ----------
  const hv = (await (await fetch(API + '/api/harga')).json()).harga_sen; // 4900 (kuota perintis ujian habis)
  const vb = await post('/api/admin/baucar', { baru: true, kod: 'ramadhan-26', nama: 'Baucar Awal Ramadhan', jenis: 'peratus', nilai: 10, had: 2, tamat: Date.now() + 7 * 864e5 }, adm);
  ok(vb.j.ok && vb.j.kod === 'RAMADHAN26', 'baucar: admin cipta kod (dinormalkan ke huruf besar)');
  ok((await post('/api/admin/baucar', { baru: true, kod: 'RAMADHAN26', nama: 'X', jenis: 'peratus', nilai: 5 }, adm)).s === 409, 'baucar: kod pendua ditolak');
  ok((await post('/api/admin/baucar', { baru: true, kod: 'SALAH', nama: 'X', jenis: 'peratus', nilai: 95 }, adm)).s === 400, 'baucar: peratus > 90 ditolak');
  const gv = await get('/api/baucar?kod=ramadhan26');
  ok(gv.j.ok && gv.j.nama === 'Baucar Awal Ramadhan' && gv.j.asal_sen === hv && gv.j.harga_sen === hv - Math.round(hv / 10), 'baucar awam: semak kod, harga selepas diskaun 10%');
  ok((await get('/api/baucar?kod=TIADAKOD')).j.ralat === 'Kod promo tidak sah.', 'baucar: kod rekaan ditolak');
  await post('/api/admin/baucar', { baru: true, kod: 'LAMA', nama: 'Promo Lama', jenis: 'rm', nilai: 500, mula: Date.now() - 9e8, tamat: Date.now() - 1000 }, adm);
  await post('/api/admin/baucar', { baru: true, kod: 'AWAL', nama: 'Belum Mula', jenis: 'rm', nilai: 500, mula: Date.now() + 9e8 }, adm);
  await post('/api/admin/baucar', { baru: true, kod: 'HADIAH', nama: 'Hampir Percuma', jenis: 'rm', nilai: 999900 }, adm);
  ok((await get('/api/baucar?kod=LAMA')).j.ralat.includes('tamat') && (await get('/api/baucar?kod=AWAL')).j.ralat.includes('belum'), 'baucar: tamat / belum bermula ditolak');
  ok((await get('/api/baucar?kod=HADIAH')).j.harga_sen === 100, 'baucar: harga tidak jatuh bawah RM1 (minimum ToyyibPay)');
  const bxv = await post('/api/beli', { nama: 'Salah Kod', emel: 'sk@contoh.my', telefon: '0133333333', baucar: 'LAMA' });
  ok(bxv.s === 400 && bxv.j.baucar === false, 'beli dengan baucar tamat: ditolak, tiada bil');
  const bv = await post('/api/beli', { nama: 'Puan Ramadhan', emel: 'pr@contoh.my', telefon: '0133333334', baucar: 'ramadhan 26' });
  ok(bv.j.ok && createLog.at(-1).billAmount === String(gv.j.harga_sen) && createLog.at(-1).billDescription.includes('RAMADHAN26'), 'beli dengan baucar: bil ToyyibPay pada harga diskaun');
  await bayar(bv.j.url.split('/').pop());
  ok((await get('/api/pesanan/' + bv.j.pesanan)).j.status === 'dibayar', 'pesanan baucar dibayar & kod dijana');
  const lv = (await get('/api/admin/baucar', adm)).j.baucar.find((x) => x.kod === 'RAMADHAN26');
  ok(lv.guna === 1 && lv.jualan_sen === gv.j.harga_sen && lv.diskaun_sen === hv - gv.j.harga_sen, 'admin: statistik baucar (1 pembeli, jualan & diskaun)');
  ok((await get('/api/admin/cari?q=pr@contoh', adm)).j.baris[0].baucar === 'RAMADHAN26', 'admin: pesanan menunjukkan baucar digunakan');
  ok((await post('/api/admin/baucar-padam', { kod: 'RAMADHAN26' }, adm)).s === 409 && (await post('/api/admin/baucar-padam', { kod: 'AWAL' }, adm)).j.ok, 'baucar: yang sudah digunakan tidak boleh dipadam; yang belum boleh');
  await post('/api/admin/baucar', { baru: true, kod: 'SEKALI', nama: 'Satu Sahaja', jenis: 'peratus', nilai: 20, had: 1 }, adm);
  const s1 = await post('/api/beli', { nama: 'Pertama', emel: 'p1@contoh.my', telefon: '0133333335', baucar: 'SEKALI' }); await bayar(s1.j.url.split('/').pop());
  await get('/api/pesanan/' + s1.j.pesanan);
  ok((await get('/api/baucar?kod=SEKALI')).j.ralat.includes('habis'), 'baucar: had pembeli dicapai -> habis');

  // pelayar: laman jualan dengan pautan promo & papan admin (pratonton 2x)
  const ctxV = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctxV.route('**/js/konfig.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const API_URL='${API}';export const KUNCI_AWAM=['${AWAM}'];export const PAYMENT_URL_LAMA='';` }));
  const pv = await ctxV.newPage(); globalThis.__pg = pv;
  pv.on('pageerror', (e) => errs.push('promo: ' + e.message));
  await pv.goto(`${WEB}/jualan/sehari.html?promo=RAMADHAN26`);
  await pv.evaluate(() => { document.getElementById('buyModal').hidden = false; });
  await pv.waitForFunction(() => document.getElementById('promoMsg').textContent.includes('jimat'));
  const tv = await pv.evaluate(() => ({ go: document.getElementById('buyGo').textContent, was: document.querySelector('.buy-was')?.textContent, m: document.getElementById('promoMsg').textContent }));
  ok(tv.go.includes(rmT(gv.j.harga_sen)) && tv.was === rmT(hv) && tv.m.includes('Baucar Awal Ramadhan'), 'laman jualan: ?promo= mengisi kod, harga diskaun & harga asal dipaparkan');
  await pv.locator('#buyForm').screenshot({ path: join(ROOT, 'tests/out-baucar-jualan.png') });
  await pv.fill('#bPromo', 'LAMA'); await pv.click('#bPromoGo');
  await pv.waitForFunction(() => document.getElementById('promoMsg').textContent.includes('tamat'));
  ok(!(await pv.textContent('#buyGo')).includes(rmT(gv.j.harga_sen)), 'laman jualan: kod tamat -> harga kembali asal, mesej ralat');
  await pv.locator('#buyForm').screenshot({ path: join(ROOT, 'tests/out-baucar-jualan-ralat.png') });
  for (const f of ['index.html', 'b.html']) {
    await pv.goto(`${WEB}/jualan/${f}?promo=RAMADHAN26`);
    await pv.evaluate(() => { document.getElementById('buyModal').hidden = false; });
    await pv.waitForFunction(() => document.getElementById('promoMsg').textContent.includes('jimat'));
    ok((await pv.textContent('#buyGo')).includes(rmT(gv.j.harga_sen)), `laman jualan ${f}: baucar berfungsi`);
  }
  await pv.goto(API + '/admin');
  await pv.fill('#tok', ADMIN); await pv.click('#masuk'); await pv.waitForSelector('.kad');
  await pv.click('#bukaBaucar'); await pv.waitForSelector('#vSenarai .vc');
  await pv.fill('#vKod', 'MERDEKA'); await pv.fill('#vNama', 'Promo Hari Merdeka'); await pv.selectOption('#vJenis', 'rm'); await pv.fill('#vNilai', '5'); await pv.fill('#vHad', '50');
  await pv.locator('#vSimpan').scrollIntoViewIfNeeded();
  await pv.screenshot({ path: join(ROOT, 'tests/out-baucar-admin-borang.png') });
  await pv.click('#vSimpan'); await pv.waitForSelector('#vSenarai .vc >> text=MERDEKA');
  ok((await get('/api/baucar?kod=MERDEKA')).j.harga_sen === hv - 500, 'admin pelayar: cipta baucar RM5 dari borang');
  await pv.evaluate(() => { const d = document.getElementById('vBorangD'); d.open = false; });
  await pv.screenshot({ path: join(ROOT, 'tests/out-baucar-admin.png') });
  await pv.click('#vSenarai .vc:has-text("MERDEKA") >> text=Matikan'); await pv.waitForSelector('#vSenarai .vc:has-text("MERDEKA") >> text=Dimatikan');
  ok((await get('/api/baucar?kod=MERDEKA')).s === 404, 'admin: matikan baucar -> kod tidak lagi diterima');
  await pv.setViewportSize({ width: 1280, height: 860 });
  await pv.click('#vSenarai .vc:has-text("MERDEKA") >> text=Hidupkan'); await pv.waitForSelector('#vSenarai .vc:has-text("MERDEKA") >> text=Aktif');
  await pv.screenshot({ path: join(ROOT, 'tests/out-baucar-admin-pc.png') });
  await ctxV.close();

  // ---------- HARGA DIUBAH DARI ADMIN ----------
  ok((await post('/api/admin/harga', { harga: 39.9, asal: 30 }, adm)).s === 400 && (await post('/api/admin/harga', { harga: 0.5 }, adm)).s === 400, 'harga: harga asal <= jualan / bawah RM1 ditolak');
  const hs = await post('/api/admin/harga', { harga: 39.9, asal: 49, naik: 49, kuota: 100 }, adm);
  const ha = await (await fetch(API + '/api/harga')).json();
  ok(hs.j.ok && hs.j.tetapan.sumber === 'admin' && ha.harga_sen === 3990 && ha.asal_sen === 4900 && ha.perintis.kuota === 100 && ha.perintis.terjual >= 3, 'harga: disimpan dari admin, /api/harga RM39.90 dengan harga asal RM49 & kuota baharu');
  const bh = await post('/api/beli', { nama: 'Harga Baru', emel: 'hb@contoh.my', telefon: '0133333336' });
  ok(bh.j.ok && createLog.at(-1).billAmount === '3990', 'harga: bil ToyyibPay ikut harga dari admin');
  const ctxH = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctxH.route('**/js/konfig.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const API_URL='${API}';export const KUNCI_AWAM=['${AWAM}'];export const PAYMENT_URL_LAMA='';` }));
  const ph = await ctxH.newPage(); globalThis.__pg = ph;
  ph.on('pageerror', (e) => errs.push('harga: ' + e.message));
  await ph.goto(`${WEB}/jualan/sehari.html`);
  await ph.waitForFunction(() => [...document.querySelectorAll('[data-h="asal"]')].some((e) => !e.hidden && e.textContent === 'RM49'));
  await ph.evaluate(() => { document.getElementById('buyModal').hidden = false; });
  await ph.locator('#buyForm').screenshot({ path: join(ROOT, 'tests/out-harga-jualan.png') });
  await ph.goto(`${WEB}/jualan/sehari.html?promo=RAMADHAN26`);
  await ph.evaluate(() => { document.getElementById('buyModal').hidden = false; });
  await ph.waitForFunction(() => document.getElementById('promoMsg').textContent.includes('jimat'));
  const hp = await ph.evaluate(() => ({ go: document.getElementById('buyGo').textContent, coret: [...document.querySelectorAll('.buy-price s')].filter((e) => !e.hidden).map((e) => e.textContent) }));
  ok(hp.go.includes('RM35.91') && hp.coret.join() === 'RM39.90', 'promo + harga asal: satu coretan sahaja (harga semasa), bayar RM35.91');
  await ph.goto(API + '/admin');
  await ph.fill('#tok', ADMIN); await ph.click('#masuk'); await ph.waitForSelector('.kad');
  await ph.click('#bukaBaucar'); await ph.waitForFunction(() => document.getElementById('hHarga').value === '39.90');
  ok((await ph.inputValue('#hAsal')) === '49' && (await ph.textContent('#hPra')).includes('~RM49~ RM39.90 untuk 100 pembeli pertama'), 'admin: borang harga dimuatkan dengan pratonton');
  await ph.fill('#hHarga', '35'); await ph.click('#hSimpan');
  await ph.waitForFunction(() => document.getElementById('vAsas').textContent === 'RM35');
  ok((await (await fetch(API + '/api/admin/harga', { headers: adm })).json()).semasa.harga_sen === 3500, 'admin pelayar: ubah harga ke RM35 & simpan');
  await ph.fill('#hHarga', '39.90'); await ph.click('#hSimpan'); await ph.waitForFunction(() => document.getElementById('vAsas').textContent === 'RM39.90');
  await ph.screenshot({ path: join(ROOT, 'tests/out-harga-admin.png') });
  await ctxH.close();
  const rs = await post('/api/admin/harga', { reset: true }, adm);
  ok(rs.j.tetapan.sumber === 'lalai' && (await (await fetch(API + '/api/harga')).json()).asal_sen === 4900, 'harga: set semula ke lalai (wrangler.toml)');

  ok(!errs.length, 'tiada ralat JavaScript ' + errs.join(' | '));
} catch (e) {
  fails++; console.error('✗ Ralat ujian:', e.message.split('\n')[0]); try { console.error('URL:', globalThis.__pg?.url()); await globalThis.__pg?.screenshot({ path: join(ROOT, 'tests/out-gagal.png') }); } catch { /* */ } if (process.env.LOG) console.error(log.slice(-3000));
} finally {
  await browser?.close(); try { process.kill(-worker.pid, 'SIGTERM'); } catch { worker.kill(); } web.kill(); tp.close();
  try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ }
}
console.log(fails ? `\n✗ ${fails} kegagalan` : '\n✓ Ujian jualan automatik lulus');
process.exit(fails ? 1 : 0);
