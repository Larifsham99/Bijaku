// =====================================================================
//  BIJAKU API: jualan automatik (Cloudflare Worker + D1)
//
//  Awam:
//    POST /api/beli                 {nama, emel, telefon} -> cipta bil ToyyibPay -> {url}
//    POST /api/toyyibpay/callback   panggilan ToyyibPay (TIDAK dipercayai: disahkan semula)
//    GET  /api/pesanan/:id          status pesanan + kod (selepas bayaran disahkan)
//    POST /api/aktif                {kod, peranti} -> token lesen bertandatangan (had peranti)
//    POST /api/semak                {kod, peranti} -> {sah} (semakan berkala aplikasi)
//    GET  /api/harga                harga semasa + {bebas} (laman jualan memaparkan harga dari sini)
//    POST /api/bebas                {peranti} -> token lesen percuma (HANYA dalam mod bebas)
//  Admin (Authorization: Bearer ADMIN_TOKEN, atau Bearer <token sesi> dari log-masuk):
//    GET  /admin                    papan pemuka (boleh dipasang di skrin utama fon/PC)
//    POST /api/admin/log-masuk      (ADMIN_TOKEN sahaja) -> {sesi}: token peranti, sah SESI_HARI hari sejak guna terakhir
//    GET  /api/admin/ringkasan | /api/admin/cari?q=&f= | /api/admin/templat | /api/admin/sesi
//    POST /api/admin/kod | batal | pulih | reset-peranti | hantar-semula | semak-bayaran
//    POST /api/admin/templat | catatan | hubungan | log-keluar | tamat-sesi
//  Cron (setiap 15 minit): sahkan pesanan yang callbacknya terlepas.
//
//  MOD BEBAS (suis automatik, "dead man's switch"):
//    Setiap permintaan admin yang sah merekod masa log masuk terakhir. Jika tiada
//    log masuk admin selama HARI_BEBAS hari (lalai 365), BIJAKU menjadi PERCUMA:
//    jualan ditutup dan /api/bebas memberi token lesen penuh kepada sesiapa.
//    Token bebas kekal sah selama-lamanya (tidak ditarik balik bila admin kembali).
//    Log masuk admin sekali sudah menetapkan semula kiraan.
//
//  Bayaran hanya dianggap berjaya bila getBillTransactions ToyyibPay (dengan
//  Secret Key) melaporkan billpaymentStatus = 1 dan jumlahnya cukup.
// =====================================================================
import ADMIN_HTML from './admin.html';
import { IKON_PNG_B64 } from './ikon.js';

const ABJAD = '23456789ABCDEFGHJKMNPQRSTVWXYZ'; // tanpa 0/O, 1/I/L, U
const HARI = 86400000;

// ---------- utiliti ----------
function rawak(n, abjad) {
  const out = [], buf = new Uint8Array(n * 2);
  crypto.getRandomValues(buf);
  for (const b of buf) { if (b < 256 - (256 % abjad.length)) out.push(abjad[b % abjad.length]); if (out.length === n) break; }
  return out.length === n ? out.join('') : rawak(n, abjad);
}
const idPesanan = () => rawak(22, 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789');
const janaKod = () => rawak(16, ABJAD);
export const normKod = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const cantik = (k) => (k || '').match(/.{1,4}/g)?.join('-') || '';
const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sen = (rm) => Math.round(parseFloat(rm) * 100);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sembunyiEmel = (e) => String(e).replace(/^(.)(.*)(@.*)$/, (_, a, b, c) => a + '***' + c);
const maxPeranti = (env) => parseInt(env.MAX_PERANTI || '10', 10);
const KOD_BEBAS = 'BEBAS'; // kod dalam token lesen percuma (mod bebas)

// ---------- mod bebas ----------
// Jadual kecil dicipta sendiri (tiada migrasi diperlukan pada pangkalan data sedia ada).
async function tetapan(env) {
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS tetapan (kunci TEXT PRIMARY KEY, nilai TEXT NOT NULL)').run();
  return {
    baca: async (k) => (await env.DB.prepare('SELECT nilai FROM tetapan WHERE kunci = ?').bind(k).first())?.nilai ?? null,
    tulis: (k, v) => env.DB.prepare('INSERT INTO tetapan (kunci, nilai) VALUES (?, ?) ON CONFLICT(kunci) DO UPDATE SET nilai = excluded.nilai').bind(k, String(v)).run(),
  };
}
const hariBebas = (env) => Math.max(1, parseInt(env.HARI_BEBAS || '365', 10));
// { bebas, adminTerakhir, bakiHari }. Kali pertama (tiada rekod): dikira bermula sekarang.
async function statusBebas(env) {
  const t = await tetapan(env);
  let a = +(await t.baca('admin_terakhir')) || 0;
  if (!a) { a = Date.now(); await t.tulis('admin_terakhir', a); }
  const tamat = a + hariBebas(env) * HARI;
  return { bebas: Date.now() >= tamat, adminTerakhir: a, bakiHari: Math.max(0, Math.ceil((tamat - Date.now()) / HARI)) };
}
// Tetapan harga: diubah dari /admin (tetapan.harga, JSON); jika tiada, guna vars wrangler.toml.
//   harga_sen  = harga jualan (perintis jika naik_sen & kuota diisi)
//   asal_sen   = harga asal/biasa yang dipapar bercoret (0 = tiada coretan). Mesti harga sebenar.
//   naik_sen   = harga selepas kuota perintis habis (0 = tiada kenaikan); kuota = bilangan pembeli perintis
async function tetapanHarga(env) {
  const asal = { harga_sen: parseInt(env.HARGA_SEN, 10), asal_sen: parseInt(env.HARGA_ASAL_SEN || '0', 10) || 0, naik_sen: parseInt(env.HARGA_NAIK_SEN || '0', 10) || 0, kuota: parseInt(env.PERINTIS_KUOTA || '0', 10) || 0 };
  let t = null;
  try { t = JSON.parse((await (await tetapan(env)).baca('harga')) || 'null'); } catch { t = null; }
  return t && t.harga_sen > 0 ? { ...asal, ...t, sumber: 'admin' } : { ...asal, sumber: 'lalai' };
}
// Harga perintis: harga_sen untuk `kuota` pembeli pertama, kemudian naik automatik ke naik_sen.
// Kiraan = pesanan dibayar di bawah harga naik (harga sebelum baucar; pesanan lama: jumlah = harga perintis).
async function hargaSemasa(env) {
  const t = await tetapanHarga(env);
  const asas = t.harga_sen, naik = t.naik_sen, kuota = t.kuota;
  const coret = (h) => (t.asal_sen > h ? t.asal_sen : h);
  if (!(naik > asas) || !(kuota > 0)) return { harga_sen: asas, asal_sen: coret(asas), perintis: null };
  await jadualBaucar(env);
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM pesanan WHERE status = 'dibayar' AND (CASE WHEN harga_asas_sen IS NULL THEN jumlah_sen = ?1 ELSE harga_asas_sen < ?2 END)").bind(asas, naik).first();
  const terjual = +(r && r.n) || 0;
  if (terjual >= kuota) return { harga_sen: naik, asal_sen: coret(naik), perintis: null };
  return { harga_sen: asas, asal_sen: coret(asas), perintis: { kuota, terjual, baki: kuota - terjual, naik_sen: naik } };
}

// ---------- baucar / kod promo ----------
// Jadual & lajur dicipta sendiri (tiada migrasi manual).
let jadualBaucarSedia = false;
async function jadualBaucar(env) {
  if (jadualBaucarSedia) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS baucar (kod TEXT PRIMARY KEY, nama TEXT NOT NULL, jenis TEXT NOT NULL, nilai INTEGER NOT NULL, mula INTEGER, tamat INTEGER, had INTEGER, aktif INTEGER NOT NULL DEFAULT 1, dicipta INTEGER NOT NULL)').run();
  const { results } = await env.DB.prepare('PRAGMA table_info(pesanan)').all();
  const ada = new Set(results.map((c) => c.name));
  for (const [n, t] of [['baucar', 'TEXT'], ['harga_asas_sen', 'INTEGER']]) if (!ada.has(n)) await env.DB.prepare(`ALTER TABLE pesanan ADD COLUMN ${n} ${t}`).run();
  jadualBaucarSedia = true;
}
export const normBaucar = (k) => String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
const HARGA_MIN_SEN = 100; // ToyyibPay: bil minimum RM1
// -> { ok, b, harga_sen, diskaun_sen } | { ralat }
async function semakBaucar(env, kod, harga) {
  await jadualBaucar(env);
  const b = kod ? await env.DB.prepare('SELECT * FROM baucar WHERE kod = ?').bind(kod).first() : null;
  const kini = Date.now();
  if (!b || !b.aktif) return { ralat: 'Kod promo tidak sah.' };
  if (b.mula && kini < b.mula) return { ralat: 'Kod promo ini belum bermula.' };
  if (b.tamat && kini > b.tamat) return { ralat: 'Kod promo ini sudah tamat.' };
  if (b.had) {
    const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM pesanan WHERE status = 'dibayar' AND baucar = ?").bind(kod).first();
    if ((+r.n || 0) >= b.had) return { ralat: 'Kod promo ini sudah habis digunakan.' };
  }
  const diskaun = b.jenis === 'peratus' ? Math.round((harga * b.nilai) / 100) : b.nilai;
  const akhir = Math.max(HARGA_MIN_SEN, harga - diskaun);
  return { ok: true, b, harga_sen: akhir, diskaun_sen: harga - akhir };
}
async function baucarAwam(req, env) {
  const kod = normBaucar(new URL(req.url).searchParams.get('kod'));
  const h = await hargaSemasa(env);
  const s = await semakBaucar(env, kod, h.harga_sen);
  if (!s.ok) return json({ ok: false, ralat: s.ralat }, 404);
  return json({ ok: true, kod, nama: s.b.nama, asal_sen: h.harga_sen, harga_sen: s.harga_sen, diskaun_sen: s.diskaun_sen, tamat: s.b.tamat || null });
}

async function catatAdmin(env) { await (await tetapan(env)).tulis('admin_terakhir', Date.now()); }

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
}
function cors(req, env) {
  const o = req.headers.get('origin');
  const ok = (env.ASAL_DIBENARKAN || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!o || !ok.includes(o)) return {};
  return { 'access-control-allow-origin': o, 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' };
}
async function bacaJson(req) { try { return await req.json(); } catch { return {}; } }

// ---------- pengesahan input ----------
function telefonSah(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (d.startsWith('60')) d = '0' + d.slice(2);
  return /^01\d{8,9}$/.test(d) ? d : null;
}
const emelSah = (e) => { const s = String(e || '').trim().toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 100 ? s : null; };
const namaSah = (n) => { const s = String(n || '').replace(/\s+/g, ' ').trim(); return s.length >= 2 && s.length <= 60 ? s : null; };

// ---------- ToyyibPay ----------
async function toyyib(env, laluan, data) {
  const body = new URLSearchParams(data);
  const r = await fetch(`${env.TOYYIBPAY_URL}/index.php/api/${laluan}`, { method: 'POST', body });
  const t = await r.text();
  try { return JSON.parse(t); } catch { return t; }
}

// Sahkan pesanan dengan ToyyibPay. Selamat dipanggil berulang kali (idempoten).
async function sahkan(env, ctx, p, { paksa = false } = {}) {
  if (!p || p.status === 'dibayar' || !p.billcode) return p;
  const kini = Date.now();
  if (!paksa && p.semak_terakhir && kini - p.semak_terakhir < 4000) return p; // had kadar semakan
  await env.DB.prepare('UPDATE pesanan SET semak_terakhir = ? WHERE id = ?').bind(kini, p.id).run();
  let tx;
  try { tx = await toyyib(env, 'getBillTransactions', { billCode: p.billcode }); } catch { return p; }
  if (!Array.isArray(tx)) return p;
  const lulus = tx.find((t) => String(t.billpaymentStatus) === '1' && sen(t.billpaymentAmount) >= p.jumlah_sen);
  if (!lulus) return p;
  const kod = janaKod();
  const [up] = await env.DB.batch([
    env.DB.prepare("UPDATE pesanan SET status = 'dibayar', kod = ?, rujukan = ?, dibayar = ? WHERE id = ? AND status != 'dibayar'")
      .bind(kod, String(lulus.billpaymentInvoiceNo || lulus.billpaymentRefNo || ''), kini, p.id),
    env.DB.prepare("INSERT INTO kod (kod, pesanan_id, sumber, nama, emel, telefon, dicipta) SELECT ?, id, 'toyyibpay', nama, emel, telefon, ? FROM pesanan WHERE id = ? AND kod = ?")
      .bind(kod, kini, p.id, kod),
  ]);
  const baru = await env.DB.prepare('SELECT * FROM pesanan WHERE id = ?').bind(p.id).first();
  if (up.meta.changes === 1) ctx.waitUntil(hantarEmel(env, baru));
  return baru;
}

// ---------- emel (Resend; pilihan) ----------
async function hantarEmel(env, p) {
  if (!env.RESEND_API_KEY || !p?.emel || !p.kod) return false;
  const k = cantik(p.kod), laman = env.LAMAN;
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#2a2350">
  <h2 style="color:#7a4ee0">Terima kasih, ${esc(p.nama)}! 🎉</h2>
  <p>Pembelian BIJAKU anda berjaya. Ini kod akses peribadi anda:</p>
  <p style="font:bold 24px monospace;background:#f3f0fa;border:2px dashed #8d5cff;border-radius:12px;padding:12px;text-align:center;letter-spacing:1px">${k}</p>
  <p><a href="${laman}/?kod=${k}" style="display:inline-block;background:#1fa45f;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">▶ Buka BIJAKU</a></p>
  <p>Cara pasang: <a href="${laman}/mula/">${laman.replace(/^https?:\/\//, '')}/mula/</a>. Kod boleh digunakan pada ${maxPeranti(env)} peranti keluarga anda.</p>
  ${p.id ? `<p style="font-size:14px">Simpan emel ini. Anda juga boleh melihat kod semula di <a href="${laman}/mula/?pesanan=${p.id}">halaman pesanan anda</a>.</p>` : ''}
  <p style="color:#5e5880;font-size:13px">Kod ini untuk keluarga anda sahaja. Mohon jangan kongsi. Perlukan bantuan? Balas emel ini atau WhatsApp <a href="https://wa.me/${env.WHATSAPP}">${env.WHATSAPP}</a>.</p>
  <p style="color:#9a94b5;font-size:12px">Mawar Ikhlas Digital (202603311342 (003911938-A)) · BIJAKU</p></div>`;
  const text = [`Terima kasih, ${p.nama}!`, '', 'Pembelian BIJAKU anda berjaya. Kod akses peribadi anda:', '', `    ${k}`, '',
    `Buka BIJAKU: ${laman}/?kod=${k}`, `Cara pasang: ${laman}/mula/`, p.id ? `Lihat kod semula: ${laman}/mula/?pesanan=${p.id}` : '', '',
    `Kod boleh digunakan pada ${maxPeranti(env)} peranti keluarga anda. Mohon jangan kongsi.`,
    `Perlukan bantuan? Balas emel ini atau WhatsApp ${env.WHATSAPP}.`, '', 'Mawar Ikhlas Digital (202603311342 (003911938-A))'].filter((x, i, a) => x || a[i - 1]).join('\n');
  try {
    const r = await fetch(`${env.RESEND_URL || 'https://api.resend.com'}/emails`, {
      method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.EMEL_DARI, to: [p.emel], ...(env.EMEL_BALAS ? { reply_to: env.EMEL_BALAS } : {}), subject: `Kod akses BIJAKU anda: ${k}`, html, text }),
    });
    if (r.ok && p.id) await env.DB.prepare('UPDATE pesanan SET emel_dihantar = emel_dihantar + 1 WHERE id = ?').bind(p.id).run();
    return r.ok;
  } catch { return false; }
}

// ---------- token lesen (Ed25519) ----------
let kunciCache;
async function kunciPeribadi(env) {
  if (!kunciCache) kunciCache = await crypto.subtle.importKey('jwk', JSON.parse(env.KUNCI_PERIBADI), { name: 'Ed25519' }, false, ['sign']);
  return kunciCache;
}
async function tandaToken(env, kod, peranti) {
  const isi = b64u(new TextEncoder().encode(JSON.stringify({ v: 1, k: kod, d: peranti, t: Math.floor(Date.now() / 1000) })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, await kunciPeribadi(env), new TextEncoder().encode(isi)));
  return `${isi}.${b64u(sig)}`;
}

// ---------- pengendali awam ----------
async function beli(req, env) {
  if ((await statusBebas(env)).bebas) return json({ ok: false, bebas: true, ralat: 'BIJAKU kini percuma. Tiada bayaran diperlukan.' }, 410);
  const b = await bacaJson(req);
  const nama = namaSah(b.nama), emel = emelSah(b.emel), telefon = telefonSah(b.telefon);
  if (!nama) return json({ ok: false, ralat: 'Sila isi nama penuh.' }, 400);
  if (!emel) return json({ ok: false, ralat: 'Alamat emel tidak sah.' }, 400);
  if (!telefon) return json({ ok: false, ralat: 'Nombor telefon tidak sah (cth. 012-345 6789).' }, 400);
  const id = idPesanan(), asas = (await hargaSemasa(env)).harga_sen, kini = Date.now();
  await jadualBaucar(env);
  const kodPromo = normBaucar(b.baucar);
  let harga = asas, promo = null;
  if (kodPromo) {
    const s = await semakBaucar(env, kodPromo, asas);
    if (!s.ok) return json({ ok: false, ralat: s.ralat, baucar: false }, 400);
    harga = s.harga_sen; promo = s.b;
  }
  await env.DB.prepare('INSERT INTO pesanan (id, nama, emel, telefon, jumlah_sen, harga_asas_sen, baucar, dicipta) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, nama, emel, telefon, harga, asas, promo ? kodPromo : null, kini).run();
  let r;
  try {
    r = await toyyib(env, 'createBill', {
      userSecretKey: env.TOYYIBPAY_SECRET, categoryCode: env.TOYYIBPAY_KATEGORI,
      billName: 'BIJAKU', billDescription: ('Aplikasi BIJAKU - akses penuh (sekali bayar)' + (promo ? ` - promo ${kodPromo}` : '')).slice(0, 100),
      billPriceSetting: '1', billPayorInfo: '1', billAmount: String(harga),
      billReturnUrl: `${env.LAMAN}/mula/?pesanan=${id}`,
      billCallbackUrl: `${new URL(req.url).origin}/api/toyyibpay/callback`,
      billExternalReferenceNo: id, billTo: nama, billEmail: emel, billPhone: telefon,
      billSplitPayment: '0', billSplitPaymentArgs: '', billPaymentChannel: '2',
      billContentEmail: `Terima kasih! Lihat kod akses BIJAKU anda (boleh dibuka semula bila-bila masa): ${env.LAMAN}/mula/?pesanan=${id}`,
      billChargeToCustomer: env.CAJ_PEMBELI || '', billExpiryDays: '3',
    });
  } catch { r = null; }
  const billcode = Array.isArray(r) && r[0]?.BillCode;
  if (!billcode) return json({ ok: false, ralat: 'Sistem pembayaran sibuk. Sila cuba sebentar lagi.' }, 502);
  await env.DB.prepare('UPDATE pesanan SET billcode = ? WHERE id = ?').bind(billcode, id).run();
  return json({ ok: true, pesanan: id, url: `${env.TOYYIBPAY_URL}/${billcode}` });
}

async function callback(req, env, ctx) {
  let f; try { f = await req.formData(); } catch { return new Response('OK'); }
  const id = String(f.get('order_id') || ''), billcode = String(f.get('billcode') || '');
  const p = await env.DB.prepare('SELECT * FROM pesanan WHERE id = ? AND billcode = ?').bind(id, billcode).first();
  if (p) await sahkan(env, ctx, p, { paksa: true }); // status dalam callback diabaikan: sahkan terus dengan ToyyibPay
  return new Response('OK');
}

async function pesanan(id, env, ctx) {
  let p = await env.DB.prepare('SELECT * FROM pesanan WHERE id = ?').bind(id).first();
  if (!p) return json({ ok: false, ralat: 'Pesanan tidak dijumpai.' }, 404);
  if (p.status === 'menunggu' && Date.now() - p.dicipta < 3 * HARI) p = await sahkan(env, ctx, p);
  const asas = { ok: true, status: p.status, nama: p.nama, emel: sembunyiEmel(p.emel), jumlah: (p.jumlah_sen / 100).toFixed(2), had: maxPeranti(env), whatsapp: env.WHATSAPP };
  return json(p.status === 'dibayar' ? { ...asas, kod: cantik(p.kod) } : asas);
}

async function aktif(req, env) {
  const b = await bacaJson(req);
  const kod = normKod(b.kod), peranti = String(b.peranti || '');
  if (kod.length !== 16 || !/^[A-Za-z0-9_-]{16,64}$/.test(peranti)) return json({ ok: false, sebab: 'tidak-sah' }, 400);
  const k = await env.DB.prepare('SELECT * FROM kod WHERE kod = ?').bind(kod).first();
  if (!k) return json({ ok: false, sebab: 'tidak-sah' }, 404);
  if (k.batal) return json({ ok: false, sebab: 'batal' }, 403);
  const had = k.had_peranti || maxPeranti(env), kini = Date.now();
  const ada = await env.DB.prepare('SELECT 1 FROM peranti WHERE kod = ? AND peranti = ?').bind(kod, peranti).first();
  if (ada) await env.DB.prepare('UPDATE peranti SET terakhir = ? WHERE kod = ? AND peranti = ?').bind(kini, kod, peranti).run();
  else {
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM peranti WHERE kod = ?').bind(kod).first();
    if (n >= had) return json({ ok: false, sebab: 'penuh', had, whatsapp: env.WHATSAPP }, 409);
    await env.DB.prepare('INSERT INTO peranti (kod, peranti, ua, dicipta, terakhir) VALUES (?, ?, ?, ?, ?)').bind(kod, peranti, String(b.ua || '').slice(0, 120), kini, kini).run();
  }
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM peranti WHERE kod = ?').bind(kod).first();
  return json({ ok: true, token: await tandaToken(env, kod, peranti), guna: n, had });
}

async function semak(req, env) {
  const b = await bacaJson(req);
  const kod = normKod(b.kod);
  if (kod === KOD_BEBAS) return json({ ok: true, sah: true }); // lesen percuma kekal sah
  const k = kod.length === 16 ? await env.DB.prepare('SELECT batal FROM kod WHERE kod = ?').bind(kod).first() : null;
  if (k && !k.batal) await env.DB.prepare('UPDATE peranti SET terakhir = ? WHERE kod = ? AND peranti = ?').bind(Date.now(), kod, String(b.peranti || '')).run();
  return json({ ok: true, sah: !!k && !k.batal });
}

// Mod bebas: sesiapa boleh mendapat token lesen penuh (ditandatangani, untuk peranti ini).
async function bebas(req, env) {
  const b = await bacaJson(req);
  const peranti = String(b.peranti || '');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(peranti)) return json({ ok: false, sebab: 'tidak-sah' }, 400);
  if (!(await statusBebas(env)).bebas) return json({ ok: false, sebab: 'bukan-bebas' }, 403);
  return json({ ok: true, token: await tandaToken(env, KOD_BEBAS, peranti) });
}

// ---------- admin ----------
const bearer = (req) => (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
function tokenUtamaSah(t, env) {
  const s = env.ADMIN_TOKEN || '';
  if (s.length < 16 || t.length !== s.length) return false;
  let d = 0; for (let i = 0; i < s.length; i++) d |= s.charCodeAt(i) ^ t.charCodeAt(i);
  return d === 0;
}
// Sesi peranti admin: token rawak disimpan dalam pelayar (bukan ADMIN_TOKEN); pelayan simpan cincangannya sahaja.
const PREFIKS_SESI = 'sesi_';
const sesiHari = (env) => Math.max(1, parseInt(env.SESI_HARI || '180', 10));
async function cincang(t) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
  return [...h].map((x) => x.toString(16).padStart(2, '0')).join('');
}
let jadualAdminSedia = false;
async function jadualAdmin(env) {
  if (jadualAdminSedia) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS sesi_admin (hash TEXT PRIMARY KEY, nama TEXT, ua TEXT, dicipta INTEGER NOT NULL, terakhir INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS hubungan (rujukan TEXT NOT NULL, templat TEXT NOT NULL, masa INTEGER NOT NULL)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS hubungan_rujukan ON hubungan(rujukan, masa)'),
  ]);
  jadualAdminSedia = true;
}
// -> null (ditolak) | { utama: true } | { hash } (sesi peranti)
async function adminSah(req, env) {
  const t = bearer(req);
  if (tokenUtamaSah(t, env)) return { utama: true };
  if (!t.startsWith(PREFIKS_SESI) || t.length < 30 || t.length > 80 || (env.ADMIN_TOKEN || '').length < 16) return null;
  await jadualAdmin(env);
  const hash = await cincang(t), kini = Date.now();
  const s = await env.DB.prepare('SELECT terakhir FROM sesi_admin WHERE hash = ?').bind(hash).first();
  if (!s) return null;
  if (kini - s.terakhir > sesiHari(env) * HARI) { await env.DB.prepare('DELETE FROM sesi_admin WHERE hash = ?').bind(hash).run(); return null; }
  if (kini - s.terakhir > 3600000) await env.DB.prepare('UPDATE sesi_admin SET terakhir = ? WHERE hash = ?').bind(kini, hash).run();
  return { hash };
}
const namaPeranti = (ua) => {
  const u = String(ua || '');
  const os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac OS X|Macintosh/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'Peranti';
  const br = /Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : '';
  return br ? `${os} · ${br}` : os;
};
// permulaan hari & bulan dalam waktu Malaysia (UTC+8)
function sempadan() {
  const myt = new Date(Date.now() + 8 * 3600000);
  const hari = Date.UTC(myt.getUTCFullYear(), myt.getUTCMonth(), myt.getUTCDate()) - 8 * 3600000;
  const bulan = Date.UTC(myt.getUTCFullYear(), myt.getUTCMonth(), 1) - 8 * 3600000;
  return { hari, bulan };
}
async function admin(laluan, req, env, ctx, sesi) {
  const DB = env.DB, b = req.method === 'POST' ? await bacaJson(req) : {};
  const kod = normKod(b.kod);
  const satu = async (sql, ...v) => DB.prepare(sql).bind(...v).first();
  await jadualAdmin(env); await jadualBaucar(env);
  switch (laluan) {
    case 'log-masuk': {
      if (!sesi.utama) return json({ ok: false, ralat: 'Perlu token admin.' }, 401);
      const t = PREFIKS_SESI + rawak(40, 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'), kini = Date.now();
      const ua = req.headers.get('user-agent') || '';
      await DB.prepare('INSERT INTO sesi_admin (hash, nama, ua, dicipta, terakhir) VALUES (?, ?, ?, ?, ?)')
        .bind(await cincang(t), String(b.nama || '').slice(0, 40) || namaPeranti(ua), ua.slice(0, 200), kini, kini).run();
      await DB.prepare('DELETE FROM sesi_admin WHERE terakhir < ?').bind(kini - sesiHari(env) * HARI).run();
      return json({ ok: true, sesi: t, hari: sesiHari(env) });
    }
    case 'sesi': {
      const { results } = await DB.prepare('SELECT hash, nama, dicipta, terakhir FROM sesi_admin ORDER BY terakhir DESC').all();
      return json({ ok: true, hari: sesiHari(env), sesi: results.map((s) => ({ id: s.hash.slice(0, 12), nama: s.nama, dicipta: s.dicipta, terakhir: s.terakhir, ini: s.hash === sesi.hash })) });
    }
    case 'log-keluar': {
      if (sesi.hash) await DB.prepare('DELETE FROM sesi_admin WHERE hash = ?').bind(sesi.hash).run();
      return json({ ok: true });
    }
    case 'tamat-sesi': { // {id} = satu peranti; {lain: true} = semua kecuali peranti ini
      const r = b.lain
        ? await DB.prepare('DELETE FROM sesi_admin WHERE hash != ?').bind(sesi.hash || '').run()
        : await DB.prepare('DELETE FROM sesi_admin WHERE substr(hash, 1, 12) = ? AND hash != ?').bind(String(b.id || '').slice(0, 12), sesi.hash || '').run();
      return json({ ok: true, dipadam: r.meta.changes });
    }
    case 'templat': { // templat mesej WhatsApp dikongsi antara semua peranti admin
      const t = await tetapan(env);
      if (req.method === 'POST') {
        if (b.reset) { await DB.prepare("DELETE FROM tetapan WHERE kunci = 'templat_wa'").run(); return json({ ok: true, templat: null }); }
        if (!Array.isArray(b.templat) || b.templat.length > 30) return json({ ok: false, ralat: 'Senarai templat tidak sah.' }, 400);
        const bersih = b.templat.map((x, i) => ({
          id: String(x.id || 't' + i).replace(/[^\w-]/g, '').slice(0, 30) || 't' + i,
          tajuk: String(x.tajuk || '').trim().slice(0, 40) || 'Templat ' + (i + 1),
          teks: String(x.teks || '').slice(0, 2000),
          perlu: ['kod', 'menunggu'].includes(x.perlu) ? x.perlu : '',
        })).filter((x) => x.teks.trim());
        await t.tulis('templat_wa', JSON.stringify(bersih));
        return json({ ok: true, templat: bersih });
      }
      const s = await t.baca('templat_wa');
      return json({ ok: true, templat: s ? JSON.parse(s) : null });
    }
    case 'hubungan': { // rekod mesej WhatsApp dihantar (untuk "terakhir dihubungi")
      const ruj = String(b.rujukan || '').replace(/[^\w-]/g, '').slice(0, 30);
      if (!ruj) return json({ ok: false, ralat: 'Tiada rujukan.' }, 400);
      await DB.prepare('INSERT INTO hubungan (rujukan, templat, masa) VALUES (?, ?, ?)').bind(normKod(ruj).length === 16 ? normKod(ruj) : ruj, String(b.templat || '').slice(0, 40), Date.now()).run();
      return json({ ok: true });
    }
    case 'harga': {
      const t = await tetapan(env);
      if (req.method === 'POST') {
        if (b.reset) { await DB.prepare("DELETE FROM tetapan WHERE kunci = 'harga'").run(); }
        else {
          const sen = (v) => { const n = Math.round(parseFloat(v) * 100); return n > 0 ? n : 0; };
          const h = { harga_sen: sen(b.harga), asal_sen: sen(b.asal), naik_sen: sen(b.naik), kuota: Math.max(0, parseInt(b.kuota, 10) || 0) };
          if (h.harga_sen < 100) return json({ ok: false, ralat: 'Harga jualan sekurang-kurangnya RM1.' }, 400);
          if (h.asal_sen && h.asal_sen <= h.harga_sen) return json({ ok: false, ralat: 'Harga asal mesti lebih tinggi daripada harga jualan (atau kosongkan).' }, 400);
          if (h.naik_sen && h.naik_sen <= h.harga_sen) return json({ ok: false, ralat: 'Harga selepas perintis mesti lebih tinggi daripada harga jualan (atau kosongkan).' }, 400);
          if (h.naik_sen && !h.kuota) return json({ ok: false, ralat: 'Isi bilangan pembeli perintis.' }, 400);
          if (h.kuota > 100000) return json({ ok: false, ralat: 'Kuota terlalu besar.' }, 400);
          await t.tulis('harga', JSON.stringify({ ...h, dikemas: Date.now() }));
        }
      }
      return json({ ok: true, tetapan: await tetapanHarga(env), semasa: await hargaSemasa(env) });
    }
    case 'baucar': {
      if (req.method === 'POST') {
        const kb = normBaucar(b.kod), nama = String(b.nama || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        const jenis = b.jenis === 'rm' ? 'rm' : 'peratus', nilai = parseInt(b.nilai, 10);
        const masa = (v) => (v ? parseInt(v, 10) || null : null), mula = masa(b.mula), tamat = masa(b.tamat), hadB = parseInt(b.had, 10) > 0 ? parseInt(b.had, 10) : null;
        if (kb.length < 3) return json({ ok: false, ralat: 'Kod promo perlu sekurang-kurangnya 3 huruf/nombor.' }, 400);
        if (!nama) return json({ ok: false, ralat: 'Isi nama baucar (cth. Baucar Awal Ramadhan).' }, 400);
        if (jenis === 'peratus' ? !(nilai >= 1 && nilai <= 90) : !(nilai >= 100)) return json({ ok: false, ralat: jenis === 'peratus' ? 'Diskaun peratus mesti 1 hingga 90.' : 'Diskaun sekurang-kurangnya RM1.' }, 400);
        if (mula && tamat && tamat <= mula) return json({ ok: false, ralat: 'Tarikh tamat mesti selepas tarikh mula.' }, 400);
        if (b.baru && await satu('SELECT 1 AS x FROM baucar WHERE kod = ?', kb)) return json({ ok: false, ralat: `Kod ${kb} sudah wujud.` }, 409);
        await DB.prepare('INSERT INTO baucar (kod, nama, jenis, nilai, mula, tamat, had, aktif, dicipta) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?) ON CONFLICT(kod) DO UPDATE SET nama = excluded.nama, jenis = excluded.jenis, nilai = excluded.nilai, mula = excluded.mula, tamat = excluded.tamat, had = excluded.had')
          .bind(kb, nama, jenis, nilai, mula, tamat, hadB, Date.now()).run();
        return json({ ok: true, kod: kb });
      }
      const { results } = await DB.prepare(`SELECT v.*, COUNT(p.id) AS guna, COALESCE(SUM(p.jumlah_sen), 0) AS jualan_sen, COALESCE(SUM(p.harga_asas_sen - p.jumlah_sen), 0) AS diskaun_sen
        FROM baucar v LEFT JOIN pesanan p ON p.baucar = v.kod AND p.status = 'dibayar' GROUP BY v.kod ORDER BY v.dicipta DESC`).all();
      return json({ ok: true, harga_sen: (await hargaSemasa(env)).harga_sen, baucar: results });
    }
    case 'baucar-suis': {
      const r = await DB.prepare('UPDATE baucar SET aktif = ? WHERE kod = ?').bind(b.aktif ? 1 : 0, normBaucar(b.kod)).run();
      return json({ ok: r.meta.changes === 1 });
    }
    case 'baucar-padam': {
      const kb = normBaucar(b.kod);
      if (await satu("SELECT 1 AS x FROM pesanan WHERE baucar = ? AND status = 'dibayar'", kb)) return json({ ok: false, ralat: 'Baucar ini sudah digunakan. Matikan sahaja supaya rekod jualan kekal.' }, 409);
      const r = await DB.prepare('DELETE FROM baucar WHERE kod = ?').bind(kb).run();
      return json({ ok: r.meta.changes === 1 });
    }
    case 'catatan': {
      const r = await DB.prepare('UPDATE kod SET catatan = ? WHERE kod = ?').bind(String(b.catatan || '').slice(0, 200), kod).run();
      return json({ ok: r.meta.changes === 1 });
    }
    case 'ringkasan': {
      const { hari, bulan } = sempadan();
      const q = (dari) => satu("SELECT COUNT(*) AS n, COALESCE(SUM(jumlah_sen),0) AS s FROM pesanan WHERE status = 'dibayar' AND dibayar >= ?", dari);
      const [h, bl, j, m, ak, mn] = await Promise.all([q(hari), q(bulan), q(0),
        satu("SELECT COUNT(*) AS n FROM pesanan WHERE status = 'menunggu' AND billcode IS NOT NULL AND dicipta > ?", Date.now() - 2 * HARI),
        satu('SELECT COUNT(*) AS n FROM kod WHERE batal = 0'), satu("SELECT COUNT(*) AS n FROM kod WHERE sumber = 'manual'")]);
      // 7 hari terakhir (waktu Malaysia), hari ini = indeks 6
      const mula7 = hari - 6 * HARI;
      const r7 = await DB.prepare("SELECT CAST((dibayar - ?1) / 86400000 AS INTEGER) AS d, COUNT(*) AS n, COALESCE(SUM(jumlah_sen),0) AS s FROM pesanan WHERE status = 'dibayar' AND dibayar >= ?1 GROUP BY d").bind(mula7).all();
      const minggu = Array.from({ length: 7 }, (_, i) => ({ t: mula7 + i * HARI, n: 0, s: 0 }));
      for (const x of r7.results || []) if (minggu[x.d]) Object.assign(minggu[x.d], { n: x.n, s: x.s });
      const sb = await statusBebas(env);
      return json({ ok: true, hari: h, bulan: bl, jumlah: j, minggu, caj_sen: parseInt(env.CAJ_TOYYIBPAY_SEN ?? '100', 10) || 0, menunggu: m.n, kodAktif: ak.n, manual: mn.n, had: maxPeranti(env), bebas: sb.bebas, bakiHariBebas: sb.bakiHari, hariBebas: hariBebas(env),
        laman: env.LAMAN, toyyibpay: env.TOYYIBPAY_URL, harga_sen: (await hargaSemasa(env)).harga_sen, whatsapp: env.WHATSAPP, emel: !!env.RESEND_API_KEY });
    }
    case 'cari': {
      const q = (new URL(req.url).searchParams.get('q') || '').trim();
      const qk = normKod(q), like = `%${q.toLowerCase()}%`, likeKod = qk.length >= 4 ? `%${qk}%` : '__tiada__';
      const tel = q.replace(/\D/g, ''), likeTel = tel.length >= 4 ? `%${tel.replace(/^60/, '0')}%` : '__tiada__';
      const f = new URL(req.url).searchParams.get('f') || '';
      const tapis = { dibayar: "x.status = 'dibayar' AND x.sumber = 'toyyibpay' AND COALESCE(x.batal, 0) = 0", menunggu: "x.status = 'menunggu'", gagal: "x.status NOT IN ('dibayar', 'menunggu')", manual: "x.sumber = 'manual' AND COALESCE(x.batal, 0) = 0", batal: 'x.batal = 1', 'belum-dihubungi': "x.kod IS NOT NULL AND COALESCE(x.batal, 0) = 0 AND NOT EXISTS (SELECT 1 FROM hubungan h WHERE h.rujukan IN (x.kod, x.id))" }[f];
      const syarat = [q ? '(lower(x.nama) LIKE ?1 OR lower(x.emel) LIKE ?1 OR x.kod LIKE ?2 OR x.telefon LIKE ?3 OR x.billcode = ?4 OR x.id = ?4)' : '', tapis || ''].filter(Boolean);
      const sql = `SELECT x.*, (SELECT COUNT(*) FROM peranti p WHERE p.kod = x.kod) AS peranti_n,
          (SELECT h.templat FROM hubungan h WHERE h.rujukan IN (x.kod, x.id) ORDER BY h.masa DESC LIMIT 1) AS wa_templat,
          (SELECT MAX(h.masa) FROM hubungan h WHERE h.rujukan IN (x.kod, x.id)) AS wa_masa,
          (SELECT COUNT(*) FROM hubungan h WHERE h.rujukan IN (x.kod, x.id)) AS wa_n FROM (
          SELECT p.id, p.nama, p.emel, p.telefon, p.kod, p.billcode, p.status, p.dicipta, p.rujukan, p.jumlah_sen, p.baucar, p.emel_dihantar, 'toyyibpay' AS sumber, k.batal, k.sebab_batal, k.catatan, k.had_peranti
            FROM pesanan p LEFT JOIN kod k ON k.kod = p.kod
          UNION ALL
          SELECT NULL, k.nama, k.emel, k.telefon, k.kod, NULL, 'dibayar', k.dicipta, NULL, 0, NULL, 0, 'manual', k.batal, k.sebab_batal, k.catatan, k.had_peranti
            FROM kod k WHERE k.sumber = 'manual'
        ) x ${syarat.length ? 'WHERE ' + syarat.join(' AND ') : ''} ORDER BY x.dicipta DESC LIMIT ${Math.min(500, Math.max(20, parseInt(new URL(req.url).searchParams.get('had'), 10) || 100))}`;
      const st = DB.prepare(sql);
      const { results } = await (q ? st.bind(like, likeKod, likeTel, q) : st).all();
      return json({ ok: true, had: maxPeranti(env), baris: results.map((r) => ({ ...r, kod: r.kod ? cantik(r.kod) : null })) });
    }
    case 'kod': {
      const nama = namaSah(b.nama);
      if (!nama) return json({ ok: false, ralat: 'Isi nama pembeli.' }, 400);
      const k = janaKod();
      await DB.prepare("INSERT INTO kod (kod, sumber, nama, emel, telefon, catatan, had_peranti, dicipta) VALUES (?, 'manual', ?, ?, ?, ?, ?, ?)")
        .bind(k, nama, emelSah(b.emel) || '', telefonSah(b.telefon) || String(b.telefon || '').slice(0, 20), String(b.catatan || '').slice(0, 200), parseInt(b.had, 10) || null, Date.now()).run();
      if (b.hantar && emelSah(b.emel)) ctx.waitUntil(hantarEmel(env, { nama, emel: emelSah(b.emel), kod: k }));
      return json({ ok: true, kod: cantik(k) });
    }
    case 'batal': case 'pulih': {
      const r = await DB.prepare('UPDATE kod SET batal = ?, sebab_batal = ? WHERE kod = ?').bind(laluan === 'batal' ? 1 : 0, laluan === 'batal' ? String(b.sebab || '').slice(0, 200) : null, kod).run();
      return json({ ok: r.meta.changes === 1 });
    }
    case 'reset-peranti': {
      const r = await DB.prepare('DELETE FROM peranti WHERE kod = ?').bind(kod).run();
      return json({ ok: true, dipadam: r.meta.changes });
    }
    case 'hantar-semula': {
      const p = await satu("SELECT * FROM pesanan WHERE kod = ? AND status = 'dibayar'", kod);
      const k = p || await satu('SELECT nama, emel, kod FROM kod WHERE kod = ?', kod);
      if (!k?.emel) return json({ ok: false, ralat: 'Tiada emel untuk kod ini.' }, 400);
      if (!env.RESEND_API_KEY) return json({ ok: false, ralat: 'Emel belum disediakan (RESEND_API_KEY).' }, 400);
      return json({ ok: await hantarEmel(env, k) });
    }
    case 'semak-bayaran': {
      const p = await satu('SELECT * FROM pesanan WHERE id = ?', String(b.pesanan || ''));
      if (!p) return json({ ok: false, ralat: 'Pesanan tidak dijumpai.' }, 404);
      const n = await sahkan(env, ctx, p, { paksa: true });
      return json({ ok: true, status: n.status, kod: n.kod ? cantik(n.kod) : null });
    }
  }
  return json({ ok: false, ralat: 'Tidak dijumpai' }, 404);
}

const MANIFEST = {
  name: 'BIJAKU Admin', short_name: 'BIJAKU Admin', start_url: '/admin', scope: '/admin', display: 'standalone',
  background_color: '#f6f3fc', theme_color: '#2a2350',
  icons: [{ src: '/admin/ikon.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
};

// ---------- penghala ----------
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), p = url.pathname;
    const c = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c });
    const tambah = (r) => { for (const [k, v] of Object.entries(c)) r.headers.set(k, v); return r; };
    try {
      if (p === '/admin' || p === '/admin/') return new Response(ADMIN_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY', 'cache-control': 'no-store', 'content-security-policy': "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'" } });
      if (p === '/admin/app.webmanifest') return new Response(JSON.stringify(MANIFEST), { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'public, max-age=86400' } });
      if (p === '/admin/ikon.png') return new Response(Uint8Array.from(atob(IKON_PNG_B64), (c) => c.charCodeAt(0)), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=604800' } });
      if (p.startsWith('/api/admin/')) {
        const sesi = await adminSah(req, env);
        if (!sesi) return json({ ok: false, ralat: 'Sesi tamat atau token admin salah. Sila log masuk semula.' }, 401);
        await catatAdmin(env); // suis mod bebas: admin masih aktif
        return await admin(p.slice('/api/admin/'.length), req, env, ctx, sesi);
      }
      if (p === '/api/beli' && req.method === 'POST') return tambah(await beli(req, env));
      if (p === '/api/toyyibpay/callback' && req.method === 'POST') return await callback(req, env, ctx);
      if (p.startsWith('/api/pesanan/') && req.method === 'GET') return tambah(await pesanan(p.slice('/api/pesanan/'.length), env, ctx));
      if (p === '/api/harga' && req.method === 'GET') { const h = await hargaSemasa(env); return tambah(json({ ok: true, harga_sen: h.harga_sen, asal_sen: h.asal_sen, perintis: h.perintis, bebas: (await statusBebas(env)).bebas }, 200, { 'cache-control': 'public, max-age=60' })); }
      if (p === '/api/baucar' && req.method === 'GET') return tambah(await baucarAwam(req, env));
      if (p === '/api/bebas' && req.method === 'POST') return tambah(await bebas(req, env));
      if (p === '/api/aktif' && req.method === 'POST') return tambah(await aktif(req, env));
      if (p === '/api/semak' && req.method === 'POST') return tambah(await semak(req, env));
      if (p === '/') return new Response('BIJAKU API');
      return json({ ok: false, ralat: 'Tidak dijumpai' }, 404);
    } catch (e) {
      console.error(e);
      return tambah(json({ ok: false, ralat: 'Ralat pelayan. Sila cuba lagi.' }, 500));
    }
  },
  // callback terlepas / pembeli menutup tab sebelum kembali: sahkan pesanan yang masih menunggu
  async scheduled(_ev, env, ctx) {
    await statusBebas(env); // mulakan kiraan mod bebas jika belum ada rekod
    const { results } = await env.DB.prepare("SELECT * FROM pesanan WHERE status = 'menunggu' AND billcode IS NOT NULL AND dicipta > ? ORDER BY dicipta DESC LIMIT 40")
      .bind(Date.now() - 2 * HARI).all();
    for (const p of results) await sahkan(env, ctx, p, { paksa: true });
  },
};
