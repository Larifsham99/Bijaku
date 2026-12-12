-- Pangkalan data BIJAKU (Cloudflare D1). Jalankan sekali: npm run db:init
CREATE TABLE IF NOT EXISTS pesanan (
  id TEXT PRIMARY KEY,               -- rawak 22 aksara (juga rahsia dalam pautan /mula)
  nama TEXT NOT NULL,
  emel TEXT NOT NULL,
  telefon TEXT NOT NULL,
  jumlah_sen INTEGER NOT NULL,
  billcode TEXT,
  status TEXT NOT NULL DEFAULT 'menunggu',   -- menunggu | dibayar | gagal
  kod TEXT,
  rujukan TEXT,                      -- no. invois / refno ToyyibPay
  dicipta INTEGER NOT NULL,
  dibayar INTEGER,
  emel_dihantar INTEGER NOT NULL DEFAULT 0,
  semak_terakhir INTEGER,           -- had kadar semakan ToyyibPay
  baucar TEXT,                      -- kod promo yang digunakan (jika ada)
  harga_asas_sen INTEGER            -- harga sebelum diskaun baucar (untuk kiraan kuota perintis)
);
CREATE INDEX IF NOT EXISTS pesanan_emel ON pesanan(emel);
CREATE INDEX IF NOT EXISTS pesanan_telefon ON pesanan(telefon);
CREATE INDEX IF NOT EXISTS pesanan_billcode ON pesanan(billcode);
CREATE INDEX IF NOT EXISTS pesanan_status ON pesanan(status, dicipta);

CREATE TABLE IF NOT EXISTS kod (
  kod TEXT PRIMARY KEY,              -- 16 aksara tanpa sengkang
  pesanan_id TEXT,
  sumber TEXT NOT NULL,              -- toyyibpay | manual
  nama TEXT, emel TEXT, telefon TEXT, catatan TEXT,
  had_peranti INTEGER,               -- NULL = guna MAX_PERANTI
  batal INTEGER NOT NULL DEFAULT 0,
  sebab_batal TEXT,
  dicipta INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS peranti (
  kod TEXT NOT NULL,
  peranti TEXT NOT NULL,
  ua TEXT,
  dicipta INTEGER NOT NULL,
  terakhir INTEGER NOT NULL,
  PRIMARY KEY (kod, peranti)
);

-- Jadual di bawah juga dicipta sendiri oleh Worker jika belum ada.
CREATE TABLE IF NOT EXISTS tetapan (kunci TEXT PRIMARY KEY, nilai TEXT NOT NULL);
-- sesi peranti admin (cincangan SHA-256 token; token sebenar hanya dalam pelayar admin)
CREATE TABLE IF NOT EXISTS sesi_admin (hash TEXT PRIMARY KEY, nama TEXT, ua TEXT, dicipta INTEGER NOT NULL, terakhir INTEGER NOT NULL);
-- rekod mesej WhatsApp yang dihantar dari /admin (rujukan = kod atau id pesanan)
CREATE TABLE IF NOT EXISTS hubungan (rujukan TEXT NOT NULL, templat TEXT NOT NULL, masa INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS hubungan_rujukan ON hubungan(rujukan, masa);
-- baucar / kod promo (jenis: peratus | rm; nilai = peratus atau sen; mula/tamat/had pilihan)
CREATE TABLE IF NOT EXISTS baucar (kod TEXT PRIMARY KEY, nama TEXT NOT NULL, jenis TEXT NOT NULL, nilai INTEGER NOT NULL, mula INTEGER, tamat INTEGER, had INTEGER, aktif INTEGER NOT NULL DEFAULT 1, dicipta INTEGER NOT NULL);
