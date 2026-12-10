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
//  Admin (Authorization: Bearer ADMIN_TOKEN):
//    GET  /admin                    papan pemuka
//    GET  /api/admin/ringkasan | /api/admin/cari?q=
//    POST /api/admin/kod | batal | pulih | reset-peranti | hantar-semula | semak-bayaran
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
  const id = idPesanan(), harga = parseInt(env.HARGA_SEN, 10), kini = Date.now();
  await env.DB.prepare('INSERT INTO pesanan (id, nama, emel, telefon, jumlah_sen, dicipta) VALUES (?, ?, ?, ?, ?, ?)').bind(id, nama, emel, telefon, harga, kini).run();
  let r;
  try {
    r = await toyyib(env, 'createBill', {
      userSecretKey: env.TOYYIBPAY_SECRET, categoryCode: env.TOYYIBPAY_KATEGORI,
      billName: 'BIJAKU', billDescription: 'Aplikasi BIJAKU - akses penuh (sekali bayar)',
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
function adminSah(req, env) {
  const t = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const s = env.ADMIN_TOKEN || '';
  if (s.length < 16 || t.length !== s.length) return false;
  let d = 0; for (let i = 0; i < s.length; i++) d |= s.charCodeAt(i) ^ t.charCodeAt(i);
  return d === 0;
}
// permulaan hari & bulan dalam waktu Malaysia (UTC+8)
function sempadan() {
  const myt = new Date(Date.now() + 8 * 3600000);
  const hari = Date.UTC(myt.getUTCFullYear(), myt.getUTCMonth(), myt.getUTCDate()) - 8 * 3600000;
  const bulan = Date.UTC(myt.getUTCFullYear(), myt.getUTCMonth(), 1) - 8 * 3600000;
  return { hari, bulan };
}
async function admin(laluan, req, env, ctx) {
  const DB = env.DB, b = req.method === 'POST' ? await bacaJson(req) : {};
  const kod = normKod(b.kod);
  const satu = async (sql, ...v) => DB.prepare(sql).bind(...v).first();
  switch (laluan) {
    case 'ringkasan': {
      const { hari, bulan } = sempadan();
      const q = (dari) => satu("SELECT COUNT(*) AS n, COALESCE(SUM(jumlah_sen),0) AS s FROM pesanan WHERE status = 'dibayar' AND dibayar >= ?", dari);
      const [h, bl, j, m, ak, mn] = await Promise.all([q(hari), q(bulan), q(0),
        satu("SELECT COUNT(*) AS n FROM pesanan WHERE status = 'menunggu' AND billcode IS NOT NULL AND dicipta > ?", Date.now() - 2 * HARI),
        satu('SELECT COUNT(*) AS n FROM kod WHERE batal = 0'), satu("SELECT COUNT(*) AS n FROM kod WHERE sumber = 'manual'")]);
      const sb = await statusBebas(env);
      return json({ ok: true, hari: h, bulan: bl, jumlah: j, menunggu: m.n, kodAktif: ak.n, manual: mn.n, had: maxPeranti(env), bebas: sb.bebas, bakiHariBebas: sb.bakiHari, hariBebas: hariBebas(env) });
    }
    case 'cari': {
      const q = (new URL(req.url).searchParams.get('q') || '').trim();
      const qk = normKod(q), like = `%${q.toLowerCase()}%`, likeKod = qk.length >= 4 ? `%${qk}%` : '__tiada__';
      const tel = q.replace(/\D/g, ''), likeTel = tel.length >= 4 ? `%${tel.replace(/^60/, '0')}%` : '__tiada__';
      const syarat = q ? 'WHERE lower(x.nama) LIKE ?1 OR lower(x.emel) LIKE ?1 OR x.kod LIKE ?2 OR x.telefon LIKE ?3 OR x.billcode = ?4 OR x.id = ?4' : '';
      const sql = `SELECT x.*, (SELECT COUNT(*) FROM peranti p WHERE p.kod = x.kod) AS peranti_n FROM (
          SELECT p.id, p.nama, p.emel, p.telefon, p.kod, p.billcode, p.status, p.dicipta, p.rujukan, p.jumlah_sen, p.emel_dihantar, 'toyyibpay' AS sumber, k.batal, k.sebab_batal, k.catatan, k.had_peranti
            FROM pesanan p LEFT JOIN kod k ON k.kod = p.kod
          UNION ALL
          SELECT NULL, k.nama, k.emel, k.telefon, k.kod, NULL, 'dibayar', k.dicipta, NULL, 0, 0, 'manual', k.batal, k.sebab_batal, k.catatan, k.had_peranti
            FROM kod k WHERE k.sumber = 'manual'
        ) x ${syarat} ORDER BY x.dicipta DESC LIMIT 60`;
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

// ---------- penghala ----------
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), p = url.pathname;
    const c = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c });
    const tambah = (r) => { for (const [k, v] of Object.entries(c)) r.headers.set(k, v); return r; };
    try {
      if (p === '/admin' || p === '/admin/') return new Response(ADMIN_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY', 'cache-control': 'no-store', 'content-security-policy': "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'" } });
      if (p.startsWith('/api/admin/')) {
        if (!adminSah(req, env)) return json({ ok: false, ralat: 'Token admin salah.' }, 401);
        await catatAdmin(env); // suis mod bebas: admin masih aktif
        return await admin(p.slice('/api/admin/'.length), req, env, ctx);
      }
      if (p === '/api/beli' && req.method === 'POST') return tambah(await beli(req, env));
      if (p === '/api/toyyibpay/callback' && req.method === 'POST') return await callback(req, env, ctx);
      if (p.startsWith('/api/pesanan/') && req.method === 'GET') return tambah(await pesanan(p.slice('/api/pesanan/'.length), env, ctx));
      if (p === '/api/harga' && req.method === 'GET') return tambah(json({ ok: true, harga_sen: parseInt(env.HARGA_SEN, 10), asal_sen: parseInt(env.HARGA_ASAL_SEN || env.HARGA_SEN, 10), bebas: (await statusBebas(env)).bebas }, 200, { 'cache-control': 'public, max-age=60' }));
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
