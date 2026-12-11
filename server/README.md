# Pelayan jualan automatik BIJAKU

Cloudflare Worker + pangkalan data D1 (pelan percuma). Fungsinya: cipta bil ToyyibPay, sahkan bayaran terus dengan ToyyibPay, jana kod peribadi, papar kod di halaman Tahniah (`/mula/?pesanan=…`), hantar emel, hadkan 10 peranti setiap kod, dan sediakan papan pemuka admin.

```
Pembeli isi borang (laman jualan)
  → POST /api/beli → Worker cipta bil ToyyibPay (createBill) → pembeli bayar di ToyyibPay
  → ToyyibPay panggil /api/toyyibpay/callback, dan bawa pembeli ke bijaku.online/mula/?pesanan=ID
  → Worker sahkan dengan getBillTransactions (Secret Key) → jana kod → simpan → emel
  → /mula papar "Tahniah! Kod anda" → "Buka BIJAKU" → /api/aktif → token lesen (Ed25519)
  → aplikasi sahkan token di peranti (luar talian), semak semula setiap 3 hari bila dalam talian
```

## Keselamatan (ringkas)

- **Callback dan URL Tahniah tidak dipercayai.** Bayaran hanya diterima bila `getBillTransactions` (dengan Secret Key) melaporkan `billpaymentStatus = 1` dan jumlahnya cukup.
- **ID pesanan** ialah rentetan rawak 22 aksara. Satu pesanan sentiasa mendapat kod yang sama.
- **Token lesen ditandatangani** dengan kunci peribadi yang hanya ada di Worker. Aplikasi hanya ada kunci awam. Token terikat pada ID peranti.
- **Had peranti:** `MAX_PERANTI` (10). Admin boleh reset slot atau batalkan kod.
- **CORS:** hanya `ASAL_DIBENARKAN` (bijaku.online). **Admin** perlu `ADMIN_TOKEN`.
- **Had yang diketahui:**
  - Tiada had kadar pada `/api/beli`. Jika ada spam, hidupkan Cloudflare Rate Limiting atau WAF.
  - Orang yang mahir masih boleh mengubah suai JavaScript aplikasi di peranti sendiri. Itu batas mana-mana aplikasi web.

## Deploy kali pertama (sekitar 30–45 minit)

Perlu: Node.js 18+, akaun Cloudflare (percuma), akaun ToyyibPay, dan akaun Resend (pilihan, untuk emel).

### 1. ToyyibPay
1. Log masuk ToyyibPay, buka **Category**, dan cipta kategori (contohnya "BIJAKU"). Salin **Category Code**.
2. Dalam **Settings / Profile**, salin **User Secret Key**.
3. Untuk ujian dahulu, daftar akaun sandbox di `https://dev.toyyibpay.com` (akaun berasingan), dan ambil Secret Key serta Category Code sandbox.

### 2. Cloudflare Worker dan D1
```bash
cd server
npm install
npx wrangler login
npx wrangler d1 create bijaku
```
Salin `database_id` yang dipaparkan ke dalam `wrangler.toml`, kemudian:
```bash
npm run db:init
node jana-kunci.mjs
```
`jana-kunci.mjs` memaparkan:
- **KUNCI_AWAM**: tampal dalam `js/konfig.js` (`KUNCI_AWAM = ['…']`).
- **KUNCI_PERIBADI**: simpan di tempat selamat, kemudian masukkan sebagai rahsia (langkah seterusnya).

```bash
npx wrangler secret put KUNCI_PERIBADI      # tampal JSON satu baris dari jana-kunci
npx wrangler secret put TOYYIBPAY_SECRET    # User Secret Key
npx wrangler secret put TOYYIBPAY_KATEGORI  # Category Code
npx wrangler secret put ADMIN_TOKEN         # kata laluan admin panjang, cth. hasil: openssl rand -hex 24
npm run deploy
```
Selepas deploy, Cloudflare memaparkan alamat seperti `https://bijaku-api.bijaku-api.workers.dev`. Tampal alamat itu dalam `js/konfig.js` (`API_URL`).

### 3. Emel (pilihan tetapi disyorkan): Resend
1. Daftar di resend.com dan tambah domain `bijaku.online`. Masukkan rekod DNS yang diberi ke Namecheap (Advanced DNS).
2. Cipta API key, kemudian jalankan `npx wrangler secret put RESEND_API_KEY`.
3. Tanpa langkah ini, kod tetap terpapar di halaman Tahniah. Hanya salinan emel yang tidak dihantar.

### 4. Uji dengan sandbox dahulu
1. Dalam `wrangler.toml`, tetapkan `TOYYIBPAY_URL = "https://dev.toyyibpay.com"`, dan guna Secret Key serta Category Code sandbox. Kemudian jalankan `npm run deploy`.
2. Dalam aplikasi: `node tools/build-sw.mjs`, commit, dan push ke `main`.
3. Beli di `bijaku.online/jualan/` dengan bank ujian FPX sandbox. Pastikan halaman Tahniah memaparkan kod dan butang "Buka BIJAKU" membuka versi penuh.
4. Semak `https://bijaku-api.NAMA.workers.dev/admin` (log masuk dengan ADMIN_TOKEN).
5. Bila semua berjalan, tukar kepada nilai sebenar: `TOYYIBPAY_URL = "https://toyyibpay.com"`, Secret Key serta Category Code sebenar (`wrangler secret put` semula), dan `npm run deploy`.

### 5. Selepas live
- Dalam ToyyibPay, nyahaktifkan pautan bil tetap lama (`Bijaku-Edu-Kidz-Promo`) supaya tiada pembelian di luar sistem.
- **Pembeli awal** (kod promosi lama) diterima sehingga 15/01/2027. Jana **kod manual** untuk mereka di `/admin` dan hantar melalui WhatsApp sebelum tarikh itu.

## Kerja harian

| Situasi | Tindakan di /admin |
|---|---|
| "Saya dah bayar tapi tiada kod" | Cari emel/telefon. Jika status "Belum bayar", tekan **⋯ → Semak bayaran**. Cron juga menyemak setiap 15 minit. |
| "Saya hilang kod" | Cari, tekan **💬 WhatsApp** → templat *Hantar semula kod*, atau **⋯ → Hantar semula emel**. |
| Tukar telefon / 10 peranti penuh | **⋯ → Reset peranti** (kemudian ditawarkan mesej WhatsApp *Slot peranti direset*). |
| Kod dikongsi dalam grup / refund | **⋯ → Batalkan kod**. Peranti kembali ke versi percubaan bila dalam talian (dalam 3 hari). |
| Jualan tunai / WhatsApp / hadiah | **+ Kod manual** → **Hantar melalui WhatsApp** |
| Minta feedback / testimoni | Tapisan **Belum dihubungi** atau cari pembeli → **💬 WhatsApp** → *Minta feedback* / *Minta testimoni* |
| Pembeli tak habis bayar | Tapisan **Belum bayar** → **💬 WhatsApp** → *Bayaran belum selesai* (pautan bil ToyyibPay disertakan) |

### Papan pemuka di fon & PC
- **Log masuk sekali sahaja setiap peranti.** ADMIN_TOKEN ditukar kepada *token sesi peranti* (hanya cincangannya disimpan di pelayan, jadual `sesi_admin`). Sesi kekal selagi digunakan sekurang-kurangnya sekali dalam `SESI_HARI` hari (lalai 180). Tukar ADMIN_TOKEN tidak menamatkan sesi: guna **⚙ → Peranti log masuk → Log keluar semua peranti lain** (contohnya jika fon hilang).
- **Pasang seperti aplikasi:** Android Chrome menu ⋮ → *Tambah ke skrin utama*; iPhone Safari Kongsi → *Tambah ke Skrin Utama*; PC Chrome/Edge ikon pasang di bar alamat.
- **Templat WhatsApp** boleh diubah di **⚙ → Templat WhatsApp** dan disimpan di pelayan (sama di semua peranti). Kata kunci: `{nama} {kod} {pautan} {mula} {pesanan} {bayar} {had} {harga}`. Setiap kali **Buka WhatsApp** ditekan, ia direkodkan (jadual `hubungan`) dan dipaparkan sebagai "terakhir dihubungi".
- Lain-lain: tapisan status, catatan pembeli (⋯ → Catatan), eksport CSV, muat semula automatik setiap 2 minit dan notis bila ada jualan baharu.

## Kesinambungan: mod percuma automatik

Supaya pembeli tidak kehilangan akses jika BIJAKU tidak lagi diurus:

- **Lapis 1 (pelayan):** setiap log masuk ke `/admin` merekod masa (jadual `tetapan`, dicipta sendiri). Jika tiada log masuk selama `HARI_BEBAS` hari (lalai 365), `/api/harga` melaporkan `bebas: true`, `/api/beli` ditutup (410), dan `/api/bebas` memberi token lesen percuma bertandatangan (kod `BEBAS`) kepada mana-mana peranti. Aplikasi memintanya sendiri (sekali sehari, versi percubaan sahaja). Token percuma kekal sah walaupun admin kembali.
- **Lapis 2 (aplikasi, `js/akses.js`):** jika pelayan langsung tidak menjawab selama 365 hari, pada sekurang-kurangnya 30 hari berlainan ketika internet berfungsi, aplikasi membuka semua level sendiri. Bila pelayan menjawab semula dan bukan mod bebas, kunci dipulihkan.
- **Untuk mengelak mod percuma:** buka `/admin` sekurang-kurangnya sekali setahun (membuka papan pemuka dengan sesi yang masih aktif juga dikira). Papan pemuka menunjukkan baki hari.

## Pembangunan dan ujian
```bash
cd server && npm install && cd ..
node tests/jualan-auto.test.mjs   # Worker tempatan + ToyyibPay palsu + pelayar
```
Tukar harga: `HARGA_SEN` dalam `wrangler.toml` (dan teks harga di laman jualan). Had peranti: `MAX_PERANTI`.
