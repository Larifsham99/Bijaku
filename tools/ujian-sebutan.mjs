// Skrip UJIAN SEBUTAN (kelompok kecil): setiap calon ejaan sebutan dalam kamus PERLU PENGESAHAN
//   node tools/ujian-sebutan.mjs   -> rakaman/ujian-sebutan/01.txt + 01.kunci.txt, studio/ujian-sebutan.html
// Pengguna jana & dengar sendiri di ElevenLabs, kemudian isi teks_sebutan + status DISAHKAN dalam audio/sebutan.json.
import { writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { KAMUS } from './sebutan.mjs';
const dir = 'rakaman/ujian-sebutan';
if (existsSync(dir)) rmSync(dir, { recursive: true });
mkdirSync(dir, { recursive: true });
const huruf = Object.entries(KAMUS.huruf).filter(([, v]) => v.status !== 'DISAHKAN').flatMap(([L, v]) => (v.calon_sebutan || [v.teks_sebutan]).map((c, i) => ({ e: { ejaan: `huruf ${L}`, sebutan_sasaran: v.nota }, c: `Huruf ${c}`, i })));
const rows = [...huruf, ...KAMUS.perkataan.filter((e) => e.status !== 'DISAHKAN').flatMap((e) => e.calon_sebutan.map((c, i) => ({ e, c, i })))];
writeFileSync(`${dir}/01.txt`, '[warmly] ' + rows.map((r) => `${r.c.replace(/\.$/, '')}.`).join('\n\n\n') + '\n');
writeFileSync(`${dir}/01.kunci.txt`, rows.map((r) => `${r.e.ejaan} | calon ${r.i + 1}: ${r.c} | sasaran: ${r.e.sebutan_sasaran}`).join('\n') + '\n');
console.log(`${rows.length} calon sebutan bagi ${new Set(rows.map((r) => r.e.ejaan)).size} perkataan`);
execSync(`node tools/skrip-html.mjs ${dir} studio/ujian-sebutan.html "Ujian sebutan (belum dijana) — dengar & sahkan"`, { stdio: 'inherit' });
