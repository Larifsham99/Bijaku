// Masukkan bunyi sebenar (ElevenLabs Sound Effects dsb.): node tools/masuk-sfx.mjs <folder>
// Fail dinamakan ikut id bunyi (cth. kucing.mp3). Setiap fail: buang senyap hujung, kenyaringan seragam,
// fade pendek, mono 44.1 kHz -> audio/sfx/<id>.mp3; audio/sfx/index.json dikemas kini { id: hash }.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { SOUNDS } from '../js/data/content.js';
const src = process.argv[2];
if (!src) { console.log('guna: node tools/masuk-sfx.mjs <folder>'); process.exit(1); }
const ids = new Set(SOUNDS.map((s) => s.id));
mkdirSync('audio/sfx', { recursive: true });
const idx = JSON.parse(readFileSync('audio/sfx/index.json', 'utf8'));
const MAX = 3.5; // saat
for (const f of readdirSync(src).filter((x) => /\.(mp3|wav|m4a|ogg)$/i.test(x))) {
  const id = f.replace(/\.[^.]+$/, '').toLowerCase();
  if (!ids.has(id)) { console.log(`✗ ${f}: tiada bunyi dengan id "${id}"`); continue; }
  const out = `audio/sfx/${id}.mp3`;
  const af = `silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,atrim=0:${MAX},loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:d=0.02,areverse,afade=t=in:d=0.12,areverse`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${src}/${f}`, '-af', af, '-ac', '1', '-ar', '44100', '-b:a', '96k', out]);
  idx[id] = createHash('sha1').update(readFileSync(out)).digest('hex').slice(0, 8);
  console.log(`✓ ${id}`);
}
writeFileSync('audio/sfx/index.json', JSON.stringify(idx, null, 1) + '\n');
console.log(`${Object.keys(idx).length}/${ids.size} bunyi sebenar; selebihnya kekal sintesis`);
