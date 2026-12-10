// Jana pasangan kunci Ed25519 untuk token lesen BIJAKU (sekali sahaja).
//   node jana-kunci.mjs
// • KUNCI_AWAM  -> tampal dalam js/konfig.js (boleh didedahkan)
// • KUNCI_PERIBADI -> `npx wrangler secret put KUNCI_PERIBADI` (RAHSIA; jangan commit)
import { generateKeyPairSync } from 'node:crypto';
const { privateKey } = generateKeyPairSync('ed25519');
const jwk = privateKey.export({ format: 'jwk' });
console.log('KUNCI_AWAM (js/konfig.js):\n  ' + jwk.x + '\n');
console.log('KUNCI_PERIBADI (wrangler secret put KUNCI_PERIBADI, tampal satu baris ini):\n  ' + JSON.stringify(jwk) + '\n');
console.log('⚠ Simpan KUNCI_PERIBADI di tempat selamat. Jika hilang, jana pasangan baharu dan kemas kini kedua-duanya\n  (token lama kekal sah hanya jika KUNCI_AWAM lama disimpan dalam senarai KUNCI_AWAM).');
