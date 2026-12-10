#!/usr/bin/env node
// =====================================================================
//  PENGURUS KOD AKSES PERIBADI BIJAKU
//
//  Jana kod baharu (cincang ditambah ke js/kod-senarai.js, kod sebenar ke
//  kod-rahsia/kod-<kumpulan>.csv yang TIDAK di-commit):
//    node tools/jana-kod.mjs --bilangan 200
//
//  Batalkan kod yang dikongsi/bocor (berkuat kuasa selepas deploy & aplikasi
//  pembeli itu dikemas kini ketika dalam talian):
//    node tools/jana-kod.mjs --batal ABCD-EFGH-JKMN-PQRS
//
//  Semak status satu kod:
//    node tools/jana-kod.mjs --semak ABCD-EFGH-JKMN-PQRS
//
//  Selepas --bilangan atau --batal: jalankan `node tools/build-sw.mjs`,
//  commit js/kod-senarai.js & sw.js, kemudian push (deploy automatik).
// =====================================================================
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { cincangKod } from '../js/kod-hash.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SENARAI = join(ROOT, 'js/kod-senarai.js');
const RAHSIA = join(ROOT, 'kod-rahsia');
const DOMAIN = 'https://bijaku.online';
// tanpa 0/O, 1/I/L dan U supaya mudah dibaca & ditaip ibu bapa
const ABJAD = '23456789ABCDEFGHJKMNPQRSTVWXYZ';

const norm = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const cantik = (n) => n.match(/.{4}/g).join('-');
const args = process.argv.slice(2);
const arg = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };

function baca() {
  const t = readFileSync(SENARAI, 'utf8');
  const bah = (nama) => {
    const m = t.match(new RegExp(`export const ${nama} = \\[([\\s\\S]*?)\\n\\];`));
    if (!m) throw new Error(`Tidak jumpa ${nama} dalam ${SENARAI}`);
    return m;
  };
  const hs = (m) => [...m[1].matchAll(/'([0-9a-f]{20})'/g)].map((x) => x[1]);
  return { t, kod: hs(bah('KOD')), batal: hs(bah('BATAL')) };
}
function sisip(t, nama, baris) {
  return t.replace(new RegExp(`(export const ${nama} = \\[[\\s\\S]*?)\\n\\];`), (_, a) => `${a}\n${baris}\n];`);
}
const tarikh = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kuala_Lumpur' });

const csvSel = (v) => /[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
const mesej = (k) => `Assalamualaikum, terima kasih kerana membeli BIJAKU! 🎉\n\nKod akses peribadi anda: ${k}\n\nCara buka:\n1. Buka ${DOMAIN}/mula/ dan pasang BIJAKU.\n2. Buka aplikasi, tekan 🔑 Masukkan kod, taip kod di atas.\n\nAtau tekan pautan ini terus (Android): ${DOMAIN}/?kod=${k}\n\nKod ini untuk keluarga anda sahaja. Mohon jangan kongsi, ya. Terima kasih!`;

if (arg('--bilangan')) {
  const n = parseInt(arg('--bilangan'), 10);
  if (!(n > 0 && n <= 5000)) { console.error('Bilangan mesti 1–5000'); process.exit(1); }
  const { t, kod } = baca();
  const ada = new Set(kod);
  const kumpulan = `${tarikh().replace(/-/g, '')}-no${kod.length + 1}`;
  const baru = [];
  while (baru.length < n) {
    let s = ''; for (let i = 0; i < 16; i++) s += ABJAD[randomInt(ABJAD.length)];
    const h = cincangKod(s);
    if (ada.has(h)) continue;
    ada.add(h); baru.push({ s, h });
  }
  const baris = [`  // kumpulan ${kumpulan} (${tarikh()}, ${n} kod)`, ...baru.map((b) => `  '${b.h}',`)].join('\n');
  writeFileSync(SENARAI, sisip(t, 'KOD', baris));
  mkdirSync(RAHSIA, { recursive: true });
  const fail = join(RAHSIA, `kod-${kumpulan}.csv`);
  if (existsSync(fail)) { console.error('Fail sudah wujud: ' + fail); process.exit(1); }
  const rows = [['no', 'kod', 'pautan_terus', 'nama_pembeli', 'emel_atau_telefon', 'tarikh_dihantar', 'catatan', 'mesej_whatsapp']];
  baru.forEach((b, i) => { const k = cantik(b.s); rows.push([i + 1, k, `${DOMAIN}/?kod=${k}`, '', '', '', '', mesej(k)]); });
  writeFileSync(fail, '﻿' + rows.map((r) => r.map(csvSel).join(',')).join('\r\n') + '\r\n');
  console.log(`✓ ${n} kod baharu (kumpulan ${kumpulan})`);
  console.log(`  Cincang ditambah ke js/kod-senarai.js (jumlah ${kod.length + n} kod)`);
  console.log(`  KOD SEBENAR: ${fail}`);
  console.log('  ⚠ Simpan fail CSV itu di tempat selamat (Google Drive peribadi). Ia TIDAK di-commit.');
  console.log('  Seterusnya: node tools/build-sw.mjs, kemudian commit & push.');
} else if (arg('--batal')) {
  const n = norm(arg('--batal'));
  if (n.length !== 16) { console.error('Kod mesti 16 aksara'); process.exit(1); }
  const h = cincangKod(n);
  const { t, kod, batal } = baca();
  if (!kod.includes(h)) { console.error('Kod ini tiada dalam senarai.'); process.exit(1); }
  if (batal.includes(h)) { console.log('Kod ini sudah dibatalkan.'); process.exit(0); }
  writeFileSync(SENARAI, sisip(t, 'BATAL', `  '${h}', // ${tarikh()} ${arg('--sebab') || ''}`.trimEnd()));
  console.log(`✓ Dibatalkan: ${cantik(n)}. Seterusnya: node tools/build-sw.mjs, commit & push.`);
} else if (arg('--semak')) {
  const n = norm(arg('--semak'));
  const h = n.length === 16 ? cincangKod(n) : '';
  const { kod, batal } = baca();
  console.log(batal.includes(h) ? '✗ DIBATALKAN' : kod.includes(h) ? '✓ Sah' : '✗ Tiada dalam senarai');
} else {
  console.log('Guna: --bilangan N | --batal KOD [--sebab "..."] | --semak KOD');
}
