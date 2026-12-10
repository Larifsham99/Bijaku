// =====================================================================
//  KOD AKSES PERIBADI + TOKEN LESEN
//  • Setiap pembeli mendapat kod unik 16 aksara secara automatik selepas
//    bayaran ToyyibPay disahkan oleh pelayan (server/).
//  • Kod diaktifkan SEKALI dalam talian: pelayan menyemak kod & had peranti,
//    kemudian memberi token lesen yang ditandatangani (Ed25519).
//  • Aplikasi mengesahkan tandatangan token di peranti (luar talian), jadi
//    menampal apa-apa ke localStorage tanpa token sah tidak membuka apa-apa.
//  • Bila dalam talian, kod disemak semula sekali-sekala: kod yang dibatalkan
//    (dikongsi/refund) kembali ke versi percubaan.
//  Tanpa token sah, aplikasi berjalan sebagai versi percubaan (level 1 sahaja).
// =====================================================================
import './vendor/self-shim.js';
import './vendor/nacl.min.js';
import { API_URL, KUNCI_AWAM } from './konfig.js';
import { sha256Hex } from './kod-hash.js';

const KEY_TOKEN = 'bijaku-lesen', KEY_PERANTI = 'bijaku-peranti', KEY_SEMAK = 'bijaku-lesen-semak', KEY_LAMA = 'bijaku-akses';
const nacl = globalThis.nacl;

// ---- Kod promosi lama (satu kod untuk semua, Dis 2026) ----
// Diterima sementara supaya pembeli awal tidak terkunci, sehingga TARIKH_TAMAT_LAMA.
const KOD_LAMA = 'dc23400b0f8d21dd9152a2a973bdd9854c8c01ea2de58dc6e1971adccff603c4';
export const TARIKH_TAMAT_LAMA = '2027-01-15';
const lamaMasihSah = () => new Date() < new Date(TARIKH_TAMAT_LAMA + 'T00:00:00+08:00');

export const normKod = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const cantikKod = (k) => (normKod(k).match(/.{1,4}/g) || []).join('-');

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const del = (k) => { try { localStorage.removeItem(k); } catch { /* */ } };

function b64uKeBait(s) {
  const b = atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
function rawakId() {
  const b = new Uint8Array(18); crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function idPeranti() {
  let d = get(KEY_PERANTI);
  if (!d || !/^[A-Za-z0-9_-]{16,64}$/.test(d)) { d = rawakId(); set(KEY_PERANTI, d); }
  return d;
}

// Sahkan token: tandatangan sah (salah satu KUNCI_AWAM) DAN untuk peranti ini.
export function bacaToken(tok) {
  try {
    const [isi, sig] = String(tok || '').split('.');
    if (!isi || !sig || !nacl) return null;
    const msg = new TextEncoder().encode(isi), s = b64uKeBait(sig);
    if (!KUNCI_AWAM.some((k) => nacl.sign.detached.verify(msg, s, b64uKeBait(k)))) return null;
    const p = JSON.parse(new TextDecoder().decode(b64uKeBait(isi)));
    return p && p.v === 1 && p.d === get(KEY_PERANTI) && typeof p.k === 'string' ? p : null;
  } catch { return null; }
}

const LOC = typeof location !== 'undefined' ? location : null;
// pembangunan & ujian automatik (localhost) dianggap sudah dibuka; tambah ?kunci untuk menguji versi percubaan
const DEV = !!LOC && /^(localhost|127\.0\.0\.1)$/.test(LOC.hostname) && !new URLSearchParams(LOC.search).has('kunci');

const TOKEN = bacaToken(get(KEY_TOKEN));
const LAMA = get(KEY_LAMA) === KOD_LAMA;
export const KOD_SEMASA = TOKEN ? cantikKod(TOKEN.k) : null;
export const UNLOCKED = DEV || !!TOKEN || (LAMA && lamaMasihSah());
// pembeli awal yang masih guna kod promosi lama (untuk peringatan dalam aplikasi)
export const GUNA_KOD_LAMA = !DEV && !TOKEN && LAMA;
export const TARIKH_LAMA_PAPAR = TARIKH_TAMAT_LAMA.split('-').reverse().join('/');
export const KOD_LAMA_TAMAT = GUNA_KOD_LAMA && !lamaMasihSah();

// Aktifkan kod. Pulangkan { ok, sebab?, guna?, had? }
//   sebab: 'format' | 'tidak-sah' | 'batal' | 'penuh' | 'luar-talian' | 'belum-sedia'
export async function tryKod(code) {
  const n = normKod(code);
  if (n.length >= 4 && n.length !== 16 && lamaMasihSah() && sha256Hex('bijaku:' + n) === KOD_LAMA) {
    return set(KEY_LAMA, KOD_LAMA) ? { ok: true } : { ok: false, sebab: 'tidak-sah' };
  }
  if (n.length !== 16) return { ok: false, sebab: 'format' };
  if (!API_URL || !KUNCI_AWAM.length) return { ok: false, sebab: 'belum-sedia' };
  let j;
  try {
    const r = await fetch(API_URL + '/api/aktif', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kod: n, peranti: idPeranti(), ua: navigator.userAgent }) });
    j = await r.json();
  } catch { return { ok: false, sebab: 'luar-talian' }; }
  if (!j.ok) return { ok: false, sebab: j.sebab || 'tidak-sah', had: j.had, whatsapp: j.whatsapp };
  if (!bacaToken(j.token)) return { ok: false, sebab: 'tidak-sah' };
  if (!set(KEY_TOKEN, j.token)) return { ok: false, sebab: 'tidak-sah' };
  set(KEY_SEMAK, String(Date.now()));
  return { ok: true, guna: j.guna, had: j.had };
}

// Semakan berkala (setiap 3 hari bila dalam talian): kod dibatalkan -> buang token.
// Ralat rangkaian TIDAK membuang token (aplikasi mesti berfungsi luar talian).
export async function semakBerkala() {
  if (!TOKEN || !API_URL || DEV) return;
  const lepas = +get(KEY_SEMAK) || 0;
  if (Date.now() - lepas < 3 * 86400000 || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  try {
    const r = await fetch(API_URL + '/api/semak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kod: TOKEN.k, peranti: idPeranti() }) });
    if (!r.ok) return;
    const j = await r.json();
    set(KEY_SEMAK, String(Date.now()));
    if (j.ok && j.sah === false) { del(KEY_TOKEN); set('bijaku-lesen-batal', '1'); }
  } catch { /* luar talian */ }
}
