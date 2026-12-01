// =====================================================================
//  JANA SKRIP ELEVENLABS BAGI SEMUA AYAT YANG BELUM ADA SUARA
//  node tools/skrip-elevenlabs.mjs
//
//  Hasil: rakaman/baki/NN.txt (untuk di-paste ke ElevenLabs v3)
//         rakaman/baki/NN.kunci.txt (ayat sebenar bagi setiap baris)
//         studio/skrip.html (halaman dengan butang "Salin" bagi setiap bahagian)
//  Huruf tunggal ditulis ikut sebutan gaya lagu ABC (E -> "i") supaya
//  ElevenLabs menyebutnya dengan betul; fail .kunci.txt menyimpan ayat asal.
// =====================================================================
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { normalizeMalay, splitSentences, clipKey } from '../js/malay-text.js';
import { RC_WORLDS, CARS, PAINTS, STICKERS_RC, RIMS, MEDALS } from '../js/racing/data.js';
import { buildLevel } from '../js/racing/levels.js';
import { NUM_WORDS } from '../js/data/content.js';
globalThis.localStorage ||= { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = String(v); }, removeItem(k) { delete this.d[k]; } };

const VERSI = new Date().toISOString().slice(0, 16).replace('T', ' ');
// jeda panjang antara ayat: ElevenLabs tidak menyambung ayat, potongan klip tepat di tengah senyap
const JEDA = '\n\n[long pause]\n\n';
const MAX = 2500; // aksara setiap bahagian (paling stabil untuk Eleven v3; < had 3,000 sekali jana)
import { LETTER, sebutan } from './sebutan.mjs'; // kamus sebutan pusat: audio/sebutan.json
const TAG = { arahan: '[warmly]', pujian: '[cheerfully]', galakan: '[gently]', tenang: '[softly]' };
const base = (s) => clipKey(s).replace(/[.!?,]+$/, '');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- ayat yang sudah ada suara ----------
const man = JSON.parse(readFileSync('audio/ms-MY/manifest.json', 'utf8')).clips;
const have = new Set(Object.keys(man).map(base));

// ---------- kumpul ayat ----------
const items = new Map(); // base -> { text, mood, order }
let order = 0;
const add = (text, mood = 'arahan', pri = 5) => {
  for (const s of splitSentences(normalizeMalay(String(text), { letters: false }))) {
    const t = s.trim();
    if (!t || /Aisyah/.test(t)) continue;
    const k = base(t);
    if (!k || have.has(k) || items.has(k)) continue;
    items.set(k, { text: t, mood, pri, order: order++ });
  }
};
// 1) katalog permainan asal (ikut kekerapan)
const cat = JSON.parse(readFileSync('audio/ms-MY/catalog.json', 'utf8')).items;
for (const it of cat.slice().sort((a, b) => b.freq - a.freq)) add(it.text, it.mood, it.group === 'teras' ? 1 : it.group === 'awal' ? 2 : 3);

// 1b) Taman Akhlak terus dari data (teks terkini) + ayat senyap yang dijumpai oleh tools/semak-senyap.mjs
{
  const { STORIES } = await import('../js/akhlak/data.js');
  for (const st of STORIES) { st.lines.forEach((l) => add(l, 'arahan', 2)); add(st.q, 'arahan', 2); st.choices.forEach((c) => add(c.r, c.good ? 'pujian' : 'galakan', 2)); add(st.lesson, 'pujian', 2); }
  add('Kebaikan apa yang kamu buat hari ini?', 'arahan', 2);
  if (existsSync('rakaman/senyap.txt')) for (const l of readFileSync('rakaman/senyap.txt', 'utf8').split('\n')) if (l.trim()) add(l.split('\t')[0], 'arahan', 1);
}
// 2) Cilik Racing
const R = (t, m = 'arahan') => add(t, m, 2);
for (let wi = 0; wi < RC_WORLDS.length; wi++) {
  const w = RC_WORLDS[wi];
  R(`${w.n}. ${w.tag}.`); R(`Kamu juara ${w.n}!`, 'pujian'); R(`Level juara! ${w.n}. Sedia?`);
  if (wi > 0) R(`Selesaikan sepuluh level di ${RC_WORLDS[wi - 1].n} dahulu, ya.`);
  for (let n = 1; n <= 50; n++) {
    R(`${w.n}, level ${n}. Sedia?`);
    for (const t of buildLevel(wi, n).tasks) {
      R(t.say);
      if (t.kind === 'pit' && t.sub === 'eja') { R(`${t.say} Tekan huruf mengikut urutan.`); R(`${cap(t.word.toLowerCase())}! Hebat!`, 'pujian'); for (const ch of t.word) { R(ch, 'pujian'); R(`Cari huruf ${ch}.`, 'galakan'); } }
      if (t.opts) for (const o of t.opts) if (o.n) R(`Itu ${o.n}.`, 'galakan');
      if (t.kind === 'collect' && t.target?.n) R(`Itu bukan ${t.target.n}.`, 'galakan');
      if (t.kind === 'order') for (const s of t.seq) R(`${s.n}! Seterusnya?`, 'pujian');
    }
  }
}
[
  'Tekan anak panah, atau leret ke kiri dan ke kanan untuk menukar laluan.', 'Selesaikan level sebelum ini dahulu, ya.', 'Peta Dunia', 'Garaj', 'Koleksi', 'Cilik Racing!',
  'Menangi satu trofi juara dunia untuk membuka kereta ini.', 'Permainan ini sedang dikunci oleh ibu bapa.', 'Pandu sekarang',
].forEach((t) => R(t));
for (const c of CARS) { R(c.say, 'pujian'); R(`Tahniah! Kereta baharu, ${c.say}!`, 'pujian'); R(`Kamu dapat kereta baharu, ${c.say}!`, 'pujian'); if (c.need.stars) R(`Kumpul ${c.need.stars} bintang untuk membuka kereta ini.`); }
for (const p of PAINTS) { R(`Cat ${p.n.toLowerCase()}`, 'pujian'); if (p.need) R(`Kumpul ${p.need} bintang untuk cat ini.`); }
for (const s of STICKERS_RC) { R(`Pelekat ${s.n.toLowerCase()}`, 'pujian'); if (s.need) R(`Kumpul ${NUM_WORDS[s.need] || s.need} pingat untuk pelekat ini.`); }
for (const r of RIMS) { R(`Rim ${r.n.toLowerCase()}`, 'pujian'); R(`Buka ${NUM_WORDS[r.need] || r.need} dunia untuk rim ini.`); }
for (const m of MEDALS) R(`Kamu dapat ${m.n.toLowerCase()}!`, 'pujian');

// 3) modul baharu (permainan Fasa 2+, Teka Silang, Taman Akhlak) — tangkapan pelayar
//    node tools/tangkap-modul.mjs  ->  audio/ms-MY/modul-capture.json
if (existsSync('audio/ms-MY/modul-capture.json')) {
  for (const c of JSON.parse(readFileSync('audio/ms-MY/modul-capture.json', 'utf8'))) add(c.text, c.mood || 'arahan', 3);
}
// 4) panggilan mesra (Abang, Adik, Kakak, Baby, Manja, Intan Payung)
{
  const { PANGGILAN } = await import('../js/store.js').catch(() => ({ PANGGILAN: null }));
  const calls = (PANGGILAN || []).map((c) => c.s || c.n);
  const { MODES } = await import('../js/modes/index.js');
  for (const c of calls) {
    add(`Hai ${c}!`, 'pujian', 1); add(`Assalamualaikum, ${c}!`, 'arahan', 1);
    for (const w of ['Selamat pagi', 'Selamat tengah hari', 'Selamat petang', 'Selamat malam']) add(`${w}, ${c}!`, 'arahan', 2);
    add(`Selamat datang ke Bijaku, ${c}!`, 'pujian', 1); add(`Pandainya, ${c}!`, 'pujian', 1); add(`Terbaik, ${c}!`, 'pujian', 1);
    add(`Ini Laluan Bijak, ${c}!`, 'arahan', 2); add(`Jom rehatkan mata, ${c}!`, 'galakan', 2);
    for (const m of Object.values(MODES)) add(`Sijil pencapaian ${m.n} untuk ${c}.`, 'pujian', 4);
  }
}

// 5) sambutan demo halaman jualan (skrin "Jom Main!" bagi setiap permainan demo)
{
  const { DEMO_GAMES } = await import('../js/demo.js');
  for (const g of Object.values(DEMO_GAMES)) add(`${g.hi} ${g.say}`, 'pujian', 1);
}

// ---------- tukar ke ejaan sebutan ----------
const speakable = (t) => {
  let s = sebutan(t).teks.replace(/\s*\/\s*/g, ', atau ');
  s = s.replace(/(^|[^A-Za-z'’-])([A-Za-z])(?=$|[^A-Za-z'’-])/g, (m, pre, ch) => pre + (LETTER[ch.toUpperCase()] || ch));
  if (!/^[a-z]\b/.test(s)) s = cap(s); // huruf tunggal (cth. "h") kekal huruf kecil
  if (!/[.!?]$/.test(s)) s += '.';
  return s;
};

// ---------- susun & bahagikan ----------
const tahan = [...items.values()].filter((it) => sebutan(it.text).tahan.length);
const list = [...items.values()].filter((it) => !sebutan(it.text).tahan.length).sort((a, b) => a.pri - b.pri || a.mood.localeCompare(b.mood) || a.order - b.order);
// --bajet N: bahagian awal dihadkan kepada N aksara (kredit) keseluruhan; ayat paling penting dahulu
const ai = process.argv.indexOf('--bajet');
const BAJET = ai > 0 ? +process.argv[ai + 1] : 0;
const parts = [];
let cur = [], len = 0, used = 0, bajetParts = 0, inBajet = BAJET > 0;
for (const it of list) {
  const line = speakable(it.text);
  const cost = line.length + JEDA.length + (cur.length && cur[cur.length - 1].mood === it.mood ? 0 : TAG[it.mood].length + 1);
  if (inBajet && used + cost > BAJET) { if (cur.length) parts.push(cur); bajetParts = parts.length; cur = []; len = 0; inBajet = false; }
  if (len + cost > MAX && cur.length) { parts.push(cur); cur = []; len = 0; }
  cur.push({ ...it, line }); len += cost; if (inBajet) used += cost;
}
if (cur.length) parts.push(cur);
if (inBajet) bajetParts = parts.length;

const outDir = 'rakaman/baki';
if (existsSync(outDir)) rmSync(outDir, { recursive: true });
mkdirSync(outDir, { recursive: true });
let total = 0;
writeFileSync(`${outDir}/perlu-pengesahan.txt`, tahan.map((it) => `${it.text}\t[${sebutan(it.text).tahan.join(', ')}]`).join('\n') + '\n');
console.log(`${tahan.length} ayat ditahan (PERLU PENGESAHAN sebutan) -> ${outDir}/perlu-pengesahan.txt`);
const pages = parts.map((p, i) => {
  const id = String(i + 1).padStart(2, '0');
  let prev = null;
  const txt = p.map((it) => { const t = (it.mood !== prev ? TAG[it.mood] + ' ' : '') + it.line; prev = it.mood; return t; }).join(JEDA) + '\n';
  writeFileSync(`${outDir}/${id}.txt`, txt);
  writeFileSync(`${outDir}/${id}.kunci.txt`, p.map((it) => it.text).join('\n') + '\n');
  total += txt.length;
  return { id, n: p.length, chars: txt.length, txt };
});

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// ---------- jadual: | ID Audio | Teks paparan | Skrip VO | Nota sebutan | Status | ----------
const idAudio = (t) => createHash('sha1').update(clipKey(t)).digest('hex').slice(0, 10) + '.mp3';
const nota = (it) => {
  const n = [];
  for (const m of it.text.matchAll(/(^|[^A-Za-z'’-])([A-Za-z])(?=$|[^A-Za-z'’-])/g)) n.push(`huruf ${m[2].toUpperCase()} = "${LETTER[m[2].toUpperCase()]}"`);
  if (sebutan(it.text).teks !== it.text) n.push('ejaan sebutan dari kamus');
  return [...new Set(n)].join('; ');
};
const rowsOf = (p, id) => p.map((it) => ({ bah: id, id: idAudio(it.text), papar: it.text, vo: it.line, nota: nota(it), status: 'SEDIA' }));
const jadual = parts.flatMap((p, i) => rowsOf(p, String(i + 1).padStart(2, '0')));
const tahanRows = tahan.map((it) => ({ bah: '-', id: idAudio(it.text), papar: it.text, vo: '-', nota: `tunggu ujian sebutan: ${sebutan(it.text).tahan.join(', ')}`, status: 'PERLU PENGESAHAN' }));
writeFileSync(`${outDir}/jadual.tsv`, ['Bahagian\tID Audio\tTeks paparan\tSkrip VO\tNota sebutan\tStatus', ...[...jadual, ...tahanRows].map((r) => [r.bah, r.id, r.papar, r.vo, r.nota, r.status].join('\t'))].join('\n') + '\n');
const tbl = (rows) => `<table><tr><th>ID Audio</th><th>Teks paparan</th><th>Skrip VO</th><th>Nota sebutan</th><th>Status</th></tr>${rows.map((r) => `<tr><td>${r.id}</td><td>${esc(r.papar)}</td><td>${esc(r.vo)}</td><td>${esc(r.nota)}</td><td>${r.status}</td></tr>`).join('')}</table>`;

// ---------- halaman salin ----------
writeFileSync('studio/skrip.html', `<!doctype html>
<html lang="ms"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Skrip ElevenLabs · Dunia Cilik</title>
<style>
:root{--ink:#2b2350;--bg:#fff6e6}*{box-sizing:border-box}body{margin:0;font-family:"Baloo 2","Nunito",system-ui,sans-serif;background:var(--bg);color:var(--ink)}
header{padding:14px 16px;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.08);position:sticky;top:0;z-index:2}h1{margin:0;font-size:22px}p{margin:4px 0 0;color:#6b628c;font-size:14px}
main{max-width:900px;margin:0 auto;padding:12px 16px 60px;display:grid;gap:10px}
.part{background:#fff;border-radius:18px;padding:12px 14px;box-shadow:0 2px 0 rgba(43,35,80,.08);display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.part.done{opacity:.55}.part b{font-size:20px;min-width:110px}.part span{flex:1;color:#6b628c;font-size:14px}
button{font:inherit;font-weight:700;border:0;border-radius:14px;padding:9px 14px;cursor:pointer}.copy{background:#2f9e6a;color:#fff}.see{background:#ece6fa;color:var(--ink)}.tick{background:#fff;border:2px solid #d9d3ea}
table{width:100%;border-collapse:collapse;font-size:12px;margin-top:6px;display:none}.part.tbl table,.held table{display:table}td,th{border-bottom:1px solid #eee;padding:4px;text-align:left;vertical-align:top}th{background:#f8f6ff}.held{background:#fff;border-radius:18px;padding:12px 14px}.held h2{margin:0;font-size:18px;color:#b4572e}
pre{width:100%;white-space:pre-wrap;background:#f8f6ff;border-radius:12px;padding:10px;max-height:260px;overflow:auto;display:none;margin:6px 0 0;font-size:13px}.part.open pre{display:block}
</style></head><body>
<header><div style="display:inline-block;background:#2f9e6a;color:#fff;font-weight:800;padding:4px 12px;border-radius:99px;margin-bottom:6px">VERSI ${VERSI} · ${parts.length} bahagian · H = "${LETTER.H}"</div><h1>Skrip ElevenLabs: baki ${list.length} ayat</h1>${BAJET ? `<p style="background:#fff3c4;color:#5b4300;padding:6px 10px;border-radius:10px;font-weight:700">Bajet ${BAJET.toLocaleString('ms')} kredit = bahagian 01${bajetParts > 1 ? '–' + String(bajetParts).padStart(2, '0') : ''} (${pages.slice(0, bajetParts).reduce((s, p) => s + p.chars, 0).toLocaleString('ms')} aksara). Jana ini dahulu.</p>` : ''}<p>${parts.length} bahagian · ${total.toLocaleString('ms')} aksara (± kredit). Tekan "Salin", paste ke ElevenLabs v3, jana, muat turun MP3. Penting: namakan setiap fail MP3 ikut nombor bahagian (cth. 07.mp3) supaya klip dipadankan dengan betul. Tanda ✓ selepas siap.</p></header>
<main>${pages.map((p) => `<div class="part" data-id="${p.id}"><b>Bahagian ${p.id}</b><span>${p.n} ayat · ${p.chars} aksara</span><button class="copy" type="button">Salin</button><button class="see" type="button">Lihat</button><button class="tbtn see" type="button">Jadual</button><button class="tick" type="button">✓</button><pre>${esc(p.txt)}</pre>${tbl(rowsOf(parts[+p.id - 1], p.id))}</div>`).join('\n')}
<section class="held"><h2>Ditahan: ${tahan.length} ayat PERLU PENGESAHAN sebutan (jangan jana dahulu)</h2><p>Siapkan studio/ujian-sebutan.html dahulu. Selepas perkataan disahkan dalam kamus, jana semula skrip ini.</p>${tbl(tahanRows)}</section></main>
<script>
const done=new Set(JSON.parse(localStorage.getItem('dc-skrip-siap-${VERSI}')||'[]'));
document.querySelectorAll('.part').forEach((el)=>{const id=el.dataset.id;const txt=el.querySelector('pre').textContent;el.classList.toggle('done',done.has(id));
el.querySelector('.copy').onclick=async(e)=>{try{await navigator.clipboard.writeText(txt);e.target.textContent='Disalin ✓';}catch{el.classList.add('open');const r=document.createRange();r.selectNodeContents(el.querySelector('pre'));getSelection().removeAllRanges();getSelection().addRange(r);e.target.textContent='Pilih & salin';}setTimeout(()=>{e.target.textContent='Salin'},1600)};
el.querySelector('.see').onclick=()=>el.classList.toggle('open');
el.querySelector('.tbtn').onclick=()=>el.classList.toggle('tbl');
el.querySelector('.tick').onclick=()=>{done.has(id)?done.delete(id):done.add(id);el.classList.toggle('done',done.has(id));try{localStorage.setItem('dc-skrip-siap-${VERSI}',JSON.stringify([...done]))}catch{}};});
</script></body></html>
`);
console.log(`${list.length} ayat baki -> ${parts.length} bahagian, ${total} aksara (rakaman/baki/, studio/skrip.html)`);
