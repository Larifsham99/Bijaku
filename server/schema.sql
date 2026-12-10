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
  semak_terakhir INTEGER            -- had kadar semakan ToyyibPay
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
