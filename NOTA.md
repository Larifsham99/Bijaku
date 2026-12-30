# NOTA PROJEK BIJAKU

**BIJAKU oleh Mawar Ikhlas Digital** ialah aplikasi PWA pembelajaran Bahasa Melayu untuk kanak-kanak 3–6 tahun.

- Repo: `Larifsham99/Bijaku` (dahulu `Kid-Kuiz`)
- Cawangan kerja: `claude/dunia-cilik-educational-app-lizim0`
- **Domain: `https://bijaku.online`** (dibeli di Namecheap pada 2 Disember 2026; pastikan auto-renew hidup). Aplikasi: `bijaku.online`, laman jualan: `bijaku.online/jualan/`, halaman pasang: `bijaku.online/mula/`.
  - Dihoskan di GitHub Pages (custom domain ditetapkan dalam Settings, Pages). DNS di Namecheap: 4 rekod A `@` ke 185.199.108-111.153, dan CNAME `www` ke `larifsham99.github.io`.
  - Pautan lama `larifsham99.github.io/Bijaku/` dialihkan secara automatik oleh GitHub.
- Harga jualan: **RM49 harga biasa (dicoret), RM29 promosi pelancaran**, bayar sekali.
  - **Satu sumber harga:** `HARGA_SEN` (dicaj) & `HARGA_ASAL_SEN` (coretan) dalam `server/wrangler.toml`, kemudian `npm run deploy` dalam `server/`. Laman jualan membaca `/api/harga` dan mengemas kini semua paparan harga sendiri (teks dalam HTML hanya sandaran). Jika harga asal = harga jualan, coretan & "Promosi Pelancaran" disembunyikan. Meta description (SEO) & skrip iklan perlu dikemas kini dengan tangan.

---

## ✅ Sudah siap

### Aplikasi
- 15 permainan asal: ABC Ceria, Dunia Nombor, Warna & Bentuk, Teka Bunyi, Puzzle Pintar, Ingatan Hebat, Seni & Mewarna, Cari Bayang, Maze, Kehidupan Harian, Bijak Mengelaskan, Si Cilik Soleh, Dunia Haiwan, Asah Minda dan Misi Pengembaraan. Setiap satu ada 50 level.
- Modul tambahan: Cilik Racing, Teka Silang Cilik, Taman Akhlak (30 kisah dan Kebun Amal), Laluan Bijak (matlamat harian), Jom Berwuduk, Robot, Bina, Lompat, Pemburu Warna (guna kamera) dan permainan senget.
- Panggilan anak (Abang, Kakak, Adik, Manja, Intan Payung, Baby), profil berasingan, ganjaran, trofi dan kostum.
- Ruang ibu bapa: had masa bermain, kunci permainan, kemajuan anak, dan pengesahan Amal Hari Ini.
- Boleh dimainkan luar talian (Service Worker).
- Penjenamaan penuh "BIJAKU oleh Mawar Ikhlas Digital" dalam aplikasi, manifest, laman jualan dan studio iklan (`js/brand.js`).
- Skrin utama hanya memainkan salam. Arahan "Tekan butang Mula untuk memulakan Laluan Bijak!" sudah dibuang.
- **Cache audio kekal selepas deploy** (`dc-audio-v1`). Setiap klip ada versi dalam `audio/ms-MY/rev.json`, jadi klip yang dirakam semula dimuat turun semula.

### Suara (VO)
- **3,942 klip suara ElevenLabs** (suara "Aisyah"). Dalam mod lalai, aplikasi hanya memainkan rakaman, jadi ayat yang belum dirakam akan senyap.
- Baris gilir suara: tiada lagi suara bertindih. Salam di skrin utama tidak lagi dipotong oleh arahan lain.
- Tempo: jeda 60 ms antara ayat, dan klip seterusnya dimuat awal.
- Semakan penuh semua klip dengan Whisper sudah dibuat. Klip yang salah sebut, salah nombor, bercampur dengan ayat lain atau terpotong sudah dibaiki atau dirakam semula.
- **Kamus sebutan pusat** (`audio/sebutan.json`): ejaan yang dipaparkan di skrin berasingan daripada ejaan untuk TTS. Semua perkataan dalam kamus sudah disahkan melalui ujian sebutan.

### Bunyi sebenar (menggantikan bunyi sintesis)
- 29 daripada 35 bunyi kini rakaman ElevenLabs: 15 haiwan, 10 kenderaan dan 4 alam (`audio/sfx/`).

### Bahasa
- Pembetulan arahan B-01 hingga B-19 sudah dibuat, dan keputusan bahasa dicatat dalam `docs/KONSEP.md`.

### Laman jualan (`jualan/index.html`)
- **Reka bentuk "Sehari Bersama Adik" (Konsep C, 10 Disember 2026):** langit berubah dari pagi ke malam ikut skrol (matahari jadi bulan, bintang muncul), garis masa sehari (7 pagi doa, 10 pagi ABC, 2 petang puzzle + had masa, 4:30 petang Teka Bunyi, 8:30 malam Ruang Ibu Bapa), mockup telefon + tablet di hero, kotak hadiah yang terbuka mendedahkan kad harga, bar CTA melekat (disembunyikan di bahagian harga, CTA akhir dan semasa demo dimainkan). Fon Fredoka + Nunito, warna beli merah jambu.
- **2 stesen demo** dalam garis masa, iaitu aplikasi sebenar dalam bingkai telefon tanpa install: **ABC Ceria** (`#main`) dan **Teka Bunyi** (`#demo-bunyi`). Demo terhad kepada **level 1 sahaja** (`DEMO_MAX` dalam `js/demo.js`).
  - Poster (`jualan/img/demo-*.jpg`) dipaparkan dahulu. Aplikasi hanya dimuatkan bila poster ditekan.
  - Hanya satu demo berjalan pada satu masa, dan demo berhenti sendiri bila ditatal keluar.
  - Mod SOLO (`index.html?demo&solo=abc#/demo/abc`, dalam `js/demo.js` dan `js/screens/demosplash.js`) membuka skrin sambutan comel: maskot, arahan bersuara dan butang "Jom Main!". Makmal Cilik masih disokong oleh mod SOLO tetapi tiada lagi stesennya di laman.
  - Bila level selesai, aplikasi menghantar `postMessage` kepada laman jualan, dan pelawat mendapat pelekat (penjejak "🏅 n/2" di penjuru atas). Kumpul 2/2 untuk jadi "Juara Demo".
  - Suara sambutan demo: 14 klip dirakam dan disemak (1 Disember 2026).
  - Ujian: `npm run test:demo`.
- **Testimoni:** bahagian `#testimoni` (gaya chat WhatsApp) **disembunyikan** sehingga testimoni sebenar diberi. Pratonton dengan `jualan/?pratonton`. Untuk memaparkan: ganti `MESEJ` dalam skrip dengan mesej pelanggan sebenar (dengan izin) dan buang atribut `hidden`. Jangan terbitkan testimoni rekaan.

- **Selepas bayar (ToyyibPay tiada Return URL):**
  - Butang beli membuka tetingkap "Apa berlaku selepas bayar?" (semak emel untuk pautan dan kod akses). Tetingkap ini sengaja **tidak** memaparkan pautan aplikasi.
  - Pautan bayaran tetap lama sudah dibuang (30 Dis 2026, akaun ToyyibPay ditukar): bayaran hanya melalui borang + bil automatik pelayan. `PAYMENT_URL` dikosongkan.
  - Pembeli yang kembali ke laman jualan nampak sepanduk "Sudah bayar?" selama 14 hari.
  - Halaman `mula/` ialah halaman "Terima kasih, jom pasang". Ia memaparkan langkah Android atau iPhone ikut peranti, butang pasang terus (Chrome), amaran untuk pelayar dalam aplikasi (FB/Gmail), dan kod QR untuk komputer.
  - Nombor WhatsApp bantuan boleh diisi dalam `WHATSAPP` di `mula/index.html`.

### Jualan automatik & kod akses (`server/`, `js/akses.js`, `js/konfig.js`)
- **Panduan deploy & kerja harian: `server/README.md`.** Status: kod siap & diuji (`node tests/jualan-auto.test.mjs`), **belum deploy**. Selagi `API_URL` dalam `js/konfig.js` kosong, laman jualan guna pautan ToyyibPay tetap lama.
- Aliran: borang di laman jualan → Worker cipta bil ToyyibPay → bayar → `/mula/?pesanan=ID` (halaman Tahniah) papar kod **selepas** Worker sahkan bayaran dengan `getBillTransactions` → "Buka BIJAKU" → token lesen Ed25519 (had **10 peranti** setiap kod) → main luar talian.
- Callback & URL Tahniah TIDAK dipercayai; jumlah bayaran disemak. Cron 15 minit menyelamatkan callback yang terlepas.
- Aplikasi menyimpan token bertandatangan (`bijaku-lesen`) terikat pada ID peranti (`bijaku-peranti`). Menampal apa-apa ke localStorage tidak membuka versi penuh. Semakan semula setiap 3 hari bila dalam talian; kod dibatalkan → versi percubaan.
- Admin: `https://<worker>/admin` (ADMIN_TOKEN): statistik, cari, salin/hantar semula kod, reset peranti, batal/pulih, kod manual, semak bayaran.
- Tanpa token sah: **versi percubaan** (level 1 sahaja, `DEMO_MAX = 1` dalam `js/demo.js`).
- **Kod promosi lama** (satu kod untuk semua, Dis 2026) diterima sehingga `TARIKH_TAMAT_LAMA = '2027-01-15'` (`js/akses.js`), dengan peringatan dalam aplikasi. Beri pembeli awal kod manual dari /admin.
- **localhost** dianggap sudah dibuka untuk pembangunan & ujian. Tambah `?kunci` untuk menguji kunci sebenar. Ujian: `npm run test:akses`, `npm run test:jualan`.
- iPhone/iPad: aplikasi di skrin utama ada storan berasingan daripada Safari (dikira peranti berasingan), jadi kod perlu dimasukkan dalam aplikasi yang sudah dipasang.

### Pengiklanan
- **Iklan #1 siap**: `iklan/bijaku-iklan-01.mp4` (9:16, 1080×1920, kira-kira 50 saat).
  - Tema: "Eh, aplikasi ni panggil anak aku Kakak?"
  - Mengandungi rakaman aplikasi sebenar, narator, suara aplikasi dan muzik ceria asli.
  - CTA: Learn More.

---

## ⏳ Belum siap

1. ~~Ayat VO yang senyap~~: **siap**. Semua 56 ayat sudah dirakam. "Mula dengan Tho." dirakam semula dengan ejaan "Toh" dalam skrip supaya bunyi "t" betul (ElevenLabs menyebut "Tho" seperti "thaw").
2. **6 bunyi sekeliling masih sintesis**: jam, loceng, telefon, dram, tepuk tangan dan wisel. Bunyi aplikasi (betul, salah, tekan) dan muzik latar juga masih sintesis.
3. **119 klip lama yang hujungnya sedikit rapat.** Semuanya masih jelas, jadi rakam semula jika ada aduan sahaja.
4. **Iklan #2 hingga #20.** Gunakan struktur iklan #1. Senarai tema ada dalam cadangan siri iklan, contohnya "Tak pandai membaca pun boleh main", Taman Akhlak, Wuduk, Teka Bunyi, "Tiada iklan" dan "Luar talian".
5. **Pautan Learn More**: sahkan URL laman jualan selepas repo ditukar nama.
   - **Pautan pembayaran**: tampal pautan ToyyibPay dalam `PAYMENT_URL` (bahagian `<script>` di hujung `jualan/index.html`). Semua butang beli (`data-buy`) akan menggunakannya secara automatik.
   - Studio iklan (`studio/iklan.html`) sudah dikemas kini kepada RM49 coret RM29 (10 Dis 2026). Teks skrin dan kapsyen guna coretan Unicode "R̶M̶4̶9̶ RM29" supaya kekal bercoret bila ditampal ke TikTok, IG atau FB. Skrip suara menyebut "sembilan belas ringgit, dari empat puluh sembilan", dan tempohnya masih muat dalam video.
6. Item audit lain yang belum dimulakan:
   - Mod dwibahasa
   - Domain sendiri
   - Dasar privasi
7. Item dari audit bahasa yang ditangguhkan: ejaan "Pakcik" (baku: "Pak cik") memerlukan rakaman semula.

---

## 📁 Fail penting

| Fail / folder | Kegunaan |
|---|---|
| `index.html`, `js/main.js` | Titik mula aplikasi dan penghala (hash router) |
| `js/audio.js` | Main suara: `speak()`, baris gilir, pakej VO, bunyi sebenar dengan sandaran sintesis |
| `js/malay-text.js` | Penormalan teks, kunci klip (`clipKey`), nama huruf |
| `js/modes/`, `js/engines/` | 15 permainan asal (penjana soalan dan enjin) |
| `js/games/`, `js/racing/`, `js/tekasilang/`, `js/akhlak/` | Modul tambahan |
| `js/data/content.js`, `js/akhlak/data.js` | Kandungan teks permainan dan kisah |
| `sw.js`, `tools/build-sw.mjs` | Service Worker dan penjana senarai aset serta `rev.json` |
| `audio/ms-MY/manifest.json` | Peta ayat → klip MP3 (ID = sha1(kunci)[:10]) |
| `audio/ms-MY/catalog.json` | Katalog semua ayat (`node tools/voice-catalog.mjs`) |
| `audio/sebutan.json`, `tools/sebutan.mjs` | Kamus sebutan VO |
| `audio/sfx/` | Bunyi sebenar dan `index.json` |
| `tools/skrip-elevenlabs.mjs` | Jana skrip VO baki → `rakaman/baki/`, `studio/skrip.html` (pilihan `--bajet N`) |
| `tools/padan-transkrip.py` | Potong MP3 ElevenLabs ikut transkrip Whisper, jeda dan pulau bunyi (`--tulis`) |
| `tools/semak-senyap.mjs` | Rayau aplikasi dan senaraikan ayat tanpa rakaman → `rakaman/senyap.txt` |
| `tools/masuk-sfx.mjs` | Masukkan bunyi sebenar (potong senyap, seragamkan kenyaringan) |
| `tools/ujian-sebutan.mjs` | Kelompok ujian sebutan |
| `studio/` | Halaman kerja: skrip VO, ujian sebutan, prompt bunyi, penyusun iklan (`studio/iklan/ad1.html`) |
| `iklan/` | Video iklan dan alat penghasilan (`alat/music.py`, `mix.py`, `rec.mjs`) |
| `docs/KONSEP.md` | Konsep dan keputusan bahasa dan sebutan |
| `tests/*.test.mjs`, `npm test` | 15 suite ujian (Playwright) |
| `.github/workflows/pages.yml` | Deploy ke GitHub Pages |

---

## 🔁 Aliran kerja VO (yang terbukti berkesan)

> Semakan Whisper perlukan `pip install faster-whisper`. Hos Hugging Face (`huggingface.co`, `us.aws.cdn.hf.co`) sudah dibenarkan dalam persekitaran "Bijaku". Jalankan dengan `HF_HUB_DISABLE_XET=1`, dan nyahkod audio dengan ffmpeg kepada numpy, kerana versi `av` yang terpasang tidak serasi.

1. `node tools/skrip-elevenlabs.mjs` → salin skrip dari `studio/skrip.html`. Skrip ada `[long pause]` antara ayat.
2. Jana di ElevenLabs v3, dan namakan fail ikut nombor bahagian (`01.mp3` …).
3. Potong klip ikut pulau bunyi (jeda), di mana bilangan pulau mesti sama dengan bilangan ayat. Kalau tidak sama, guna `tools/padan-transkrip.py`.
4. Semak setiap klip:
   - Kandungan dan nombor, dengan Whisper
   - Awal dan hujung tidak terpotong
   - Tiada sisa ayat jiran
5. `node tools/build-sw.mjs`, jalankan ujian, kemudian commit dan push.
6. `node tools/semak-senyap.mjs` untuk mengesahkan tiada ayat yang senyap.
