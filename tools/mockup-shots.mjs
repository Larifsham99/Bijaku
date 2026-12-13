// Jana 30 gambar skrin BIJAKU untuk mockup (telefon + tablet), resolusi 2x.
//   node tools/mockup-shots.mjs
// Hasil: mockup/skrin/NN-nama.png
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 8772;
const OUT = 'mockup/skrin';
mkdirSync(OUT, { recursive: true });
const srv = spawn('python3', ['-m', 'http.server', String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const b = await chromium.launch();
let n = 0;
const file = (name) => `${OUT}/${String(++n).padStart(2, '0')}-${name}.png`;

async function newPage(viewport) {
  const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: viewport.width < 600 });
  // senyapkan suara supaya tiada gangguan dan animasi cepat stabil
  await ctx.addInitScript(() => { try { speechSynthesis.speak = () => {}; } catch { /* */ } });
  return ctx.newPage();
}

async function onboard(pg) {
  await pg.goto(`http://localhost:${PORT}/index.html`);
  await pg.fill('input[aria-label="Nama pemain"]', 'Aisyah');
  await pg.click('text=Seterusnya'); await pg.click('text=5 tahun'); await pg.click('text=Seterusnya');
  await pg.click('text=Coco si Arnab'); await pg.click('text=Jom Mula!');
  await pg.waitForSelector('.mode-card');
  // kemajuan contoh supaya paparan kelihatan sedang digunakan
  await pg.evaluate(() => {
    const p = window.__dc.getState().profiles[0];
    const prog = { abc: 14, nombor: 11, warna: 9, bunyi: 6, puzzle: 8, ingatan: 10, seni: 5, bayang: 4, maze: 7, harian: 6, kelas: 3, soleh: 5, haiwan: 9, minda: 4, misi: 2 };
    for (const [m, k] of Object.entries(prog)) { p.modes[m] = { done: {}, plays: k, time: k * 70 }; for (let i = 1; i <= k; i++) p.modes[m].done[i] = 4; }
    p.stars = 412; p.totalStarsEarned = 412; p.coins = 286;
    p.trophies = ['abc-10', 'nombor-10', 'ingatan-10']; p.stickers = ['🦄', '🌈', '🍭', '🚀', '🦕', '🐳', '🌻', '🍩', '🎠', '🦜', '🍉', '🧸', '🐞', '🌟', '🎨', '🦩', '🐬', '🍀', '🪁'];
    p.wear = { hat: 'crown', acc: 'anone' }; p.owned.costumes.push('crown');
    p.badges = ['first', 'lv10', 'lv50', 'star100', 'streak3', 'daily1', 'free'];
    p.streak = { last: '', count: 4 };
    const skills = { 'abc.kenal': [14, 13], 'abc.cari': [12, 11], 'abc.awal': [9, 7], 'abc.besarkecil': [8, 5], 'nombor.kira': [15, 14], 'nombor.kenal': [9, 8], 'nombor.tambah': [5, 3], 'warna.kenal': [10, 10], 'bentuk.kenal': [9, 8], 'ingat.pasangan': [10, 8], 'haiwan.nama': [8, 8], 'haiwan.habitat': [6, 4], 'soleh.adab': [6, 6], 'soleh.hijaiyah': [5, 3], 'bunyi.haiwan': [7, 6], 'harian.rutin': [5, 4], 'maze.laluan': [7, 7], 'puzzle.susun': [8, 8], 'kelas.buahsayur': [3, 2], 'minda.corak': [4, 2] };
    for (const [id, [r, f]] of Object.entries(skills)) p.skills[id] = { rounds: r, firstTry: f, attempts: r + (r - f) * 2, time: r * 9, last: Date.now(), recent: Array.from({ length: Math.min(r, 10) }, (_, i) => (i < Math.round(f / r * Math.min(r, 10)) ? 1 : 0)) };
    const d = new Date();
    for (let i = 0; i < 7; i++) { const x = new Date(d); x.setDate(d.getDate() - i); const k = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; p.activity[k] = { time: [1260, 900, 1500, 600, 1080, 1320, 840][i], levels: [5, 3, 6, 2, 4, 5, 3][i], rounds: [22, 14, 27, 9, 18, 23, 13][i] }; }
    window.__dc.go('/');
  });
}

async function clean(pg) {
  await pg.evaluate(() => document.querySelectorAll('.toast, .confetti, .bj-update').forEach((e) => e.remove()));
}

async function shot(pg, hash, name, { wait = 1200, scroll = 0, theme } = {}) {
  await pg.evaluate(([h, t]) => {
    if (t) window.__dc.getState().profiles[0].theme = t;
    if (location.hash !== '#' + h) location.hash = h; else window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, [hash, theme]);
  await pg.waitForTimeout(wait);
  await clean(pg);
  if (scroll) { await pg.evaluate((y) => window.scrollTo(0, y), scroll); await pg.waitForTimeout(250); }
  const f = file(name);
  await pg.screenshot({ path: f });
  console.log('✓', f);
}

async function parentGate(pg) {
  await pg.evaluate(() => window.__dc.go('/'));
  await pg.waitForTimeout(700);
  await pg.click('.tile-btn:has-text("Ruang Ibu Bapa")');
  const q = await pg.locator('text=Taip jawapan bagi').innerText();
  const W = { dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, lapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11, 'dua belas': 12 };
  const mm = q.match(/bagi: (.+) darab (.+)$/);
  await pg.fill('input[aria-label="jawapan"]', String(W[mm[1].trim()] * W[mm[2].trim()]));
  await pg.click('text=Sahkan');
  await pg.waitForTimeout(1000);
}

// ---------- TELEFON (390 x 844) ----------
const phone = await newPage({ width: 390, height: 844 });
// 01 skrin pendaftaran (sebelum profil wujud)
await phone.goto(`http://localhost:${PORT}/index.html`);
await phone.waitForTimeout(1500); await clean(phone);
await phone.screenshot({ path: file('daftar-anak') }); console.log('✓ daftar');
await onboard(phone);
await shot(phone, '/', 'utama');
await shot(phone, '/', 'utama-senarai-mod', { scroll: 640 });
await shot(phone, '/dunia', 'peta-dunia', { wait: 1600 });
await shot(phone, '/laluan', 'laluan-bijak', { wait: 1600 });
await shot(phone, '/mod/abc', 'pilih-level');
const games = [
  ['abc', 2, 'abc-ceria'], ['nombor', 1, 'dunia-nombor'], ['warna', 3, 'warna-bentuk'], ['bunyi', 1, 'teka-bunyi'],
  ['puzzle', 7, 'puzzle'], ['ingatan', 1, 'ingatan'], ['seni', 1, 'mewarna'], ['bayang', 2, 'cari-bayang'],
  ['maze', 8, 'maze'], ['harian', 2, 'kehidupan-harian'], ['soleh', 5, 'si-cilik-soleh'], ['haiwan', 3, 'dunia-haiwan'],
  ['minda', 2, 'asah-minda'], ['misi', 1, 'misi-pengembaraan'],
];
for (const [m, lv, name] of games) await shot(phone, `/main/${m}/${lv}`, name, { wait: m === 'ingatan' ? 2600 : 1400 });
await shot(phone, '/harian', 'cabaran-harian');
await shot(phone, '/bebas', 'main-bebas');
await shot(phone, '/kedai/tema', 'kedai-tema');
await shot(phone, '/trofi', 'trofi-pelekat');
await shot(phone, '/mod/abc', 'tema-songket', { theme: 'songket' });
await phone.evaluate(() => { window.__dc.getState().profiles[0].theme = 'kampung'; });
await parentGate(phone);
await clean(phone); await phone.screenshot({ path: file('ibubapa-ringkasan') }); console.log('✓ ibubapa');
await shot(phone, '/ibubapa/kemahiran', 'ibubapa-kemahiran');

// ---------- TABLET (1180 x 820) ----------
const tab = await newPage({ width: 1180, height: 820 });
await onboard(tab);
await shot(tab, '/', 'tablet-utama');
await shot(tab, '/main/abc/2', 'tablet-abc');
await parentGate(tab);
await clean(tab); await tab.screenshot({ path: file('tablet-ibubapa') }); console.log('✓ tablet ibubapa');

await b.close(); srv.kill();
console.log(`Siap: ${n} gambar dalam ${OUT}/`);
