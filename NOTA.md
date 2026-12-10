# NOTA PROJEK BIJAKU

**BIJAKU oleh Mawar Ikhlas Digital** ialah aplikasi PWA pembelajaran Bahasa Melayu untuk kanak-kanak 3–6 tahun.

- Repo: `Larifsham99/Bijaku` (dahulu `Kid-Kuiz`)
- Cawangan kerja: `claude/dunia-cilik-educational-app-lizim0`
- **Domain: `https://bijaku.online`** (dibeli di Namecheap pada 2 Disember 2026; pastikan auto-renew hidup). Aplikasi: `bijaku.online`, laman jualan: `bijaku.online/jualan/`, halaman pasang: `bijaku.online/mula/`.
  - Dihoskan di GitHub Pages (custom domain ditetapkan dalam Settings, Pages). DNS di Namecheap: 4 rekod A `@` ke 185.199.108-111.153, dan CNAME `www` ke `larifsham99.github.io`.
  - Pautan lama `larifsham99.github.io/Bijaku/` dialihkan secara automatik oleh GitHub.
- Harga jualan: **RM29 harga biasa, RM19 promosi pelancaran** (harga coret di laman jualan), bayar sekali.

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
- **4 stesen demo** diselang-seli sepanjang laman, iaitu aplikasi sebenar dalam bingkai telefon tanpa install: ABC Ceria, Teka Bunyi, Makmal Cilik dan Jom Berwuduk.
  - Poster (`jualan/img/demo-*.jpg`) dipaparkan dahulu. Aplikasi hanya dimuatkan bila poster ditekan.
  - Hanya satu demo berjalan pada satu masa, dan demo berhenti sendiri bila ditatal keluar.
  - Mod SOLO (`index.html?demo&solo=abc#/demo/abc`, dalam `js/demo.js` dan `js/screens/demosplash.js`) membuka skrin sambutan comel: maskot, arahan bersuara dan butang "Jom Main!".
  - Bila level selesai, aplikasi menghantar `postMessage` kepada laman jualan, dan pelawat mendapat pelekat (penjejak "🏅 n/4" di penjuru atas). Kumpul 4/4 untuk jadi "Juara Demo".
  - Suara sambutan demo: 14 klip dirakam dan disemak (1 Disember 2026).
  - Ujian: `npm run test:demo`.
- Laman diringkaskan daripada kira-kira 22,000 px kepada 15,600 px di telefon. Galeri mockup dan bahagian tema dibuang, manakala ciri, keselamatan dan senarai permainan (kini grid 2 baris yang boleh dileret) dipadatkan.

- **Selepas bayar (ToyyibPay tiada Return URL):**
  - Butang beli membuka tetingkap "Apa berlaku selepas bayar?" (semak emel untuk pautan dan kod akses). Tetingkap ini sengaja **tidak** memaparkan pautan aplikasi.
  - Pautan bayaran ToyyibPay: `https://toyyibpay.com/Bijaku-Edu-Kidz-Promo` (`PAYMENT_URL` dalam `jualan/index.html`).
  - Pembeli yang kembali ke laman jualan nampak sepanduk "Sudah bayar?" selama 14 hari.
  - Halaman `mula/` ialah halaman "Terima kasih, jom pasang". Ia memaparkan langkah Android atau iPhone ikut peranti, butang pasang terus (Chrome), amaran untuk pelayar dalam aplikasi (FB/Gmail), dan kod QR untuk komputer.
  - Nombor WhatsApp bantuan boleh diisi dalam `WHATSAPP` di `mula/index.html`.

### Kod akses peribadi (`js/akses.js`, `js/kod-senarai.js`, `tools/jana-kod.mjs`)
- Tanpa kod, aplikasi berjalan sebagai **versi percubaan**: level 1 sahaja bagi setiap permainan (`DEMO_MAX = 1` dalam `js/demo.js`), dengan sepanduk "🔒 Versi percubaan · 🔑 Masukkan kod".
- **Setiap pembeli ada kod unik 16 aksara** (`XXXX-XXXX-XXXX-XXXX`, kira-kira 78 bit). Repo hanya menyimpan cincang berlapis (SHA-256 × 1000, `js/kod-hash.js`) dalam `js/kod-senarai.js`. Kod sebenar ada dalam `kod-rahsia/*.csv`, yang **tidak di-commit** (`.gitignore`). Simpan CSV itu di Google Drive peribadi.
- `localStorage` menyimpan kod itu sendiri, dan kod disemak semula setiap kali aplikasi dibuka. Menampal cincang dari kod sumber tidak membuka apa-apa (diuji dalam `npm run test:akses`).
- **Aliran jualan (manual):** pembeli bayar di ToyyibPay → pemilik semak bayaran di papan pemuka ToyyibPay → ambil kod seterusnya dari CSV → hantar lajur `mesej_whatsapp` melalui WhatsApp atau emel → isi nama, telefon dan tarikh dalam CSV.
  - ToyyibPay hanya boleh menghantar teks emel yang sama kepada semua pembeli, jadi **jangan letak kod dalam "Extra Email Content"**. Tulis sahaja: "Kod akses peribadi anda akan dihantar melalui WhatsApp atau emel selepas bayaran disahkan."
- **Jana kod tambahan:** `node tools/jana-kod.mjs --bilangan 200`, kemudian `node tools/build-sw.mjs`, commit dan push.
- **Kod dikongsi atau bocor:** `node tools/jana-kod.mjs --batal KOD --sebab "dikongsi di FB"`, kemudian build-sw, commit dan push. Pembeli itu kembali ke versi percubaan selepas aplikasinya dikemas kini (ketika dalam talian). Hantar kod baharu kepada pembeli sebenar jika perlu.
- Semak kod: `node tools/jana-kod.mjs --semak KOD`.
- **Kod promosi lama** (satu kod untuk semua, Dis 2026) diterima sehingga `TARIKH_TAMAT_LAMA = '2027-01-15'`. Pengguna kod lama nampak peringatan "Kod promosi lama sah hingga …". Hantar kod peribadi kepada semua pembeli awal sebelum tarikh itu.
- Had: ini masih kunci di peranti. Tiada had bilangan peranti, dan orang yang mahir masih boleh mengubah suai JS. Had peranti dan kod automatik memerlukan pelayan (contohnya Cloudflare Worker dengan callback ToyyibPay).
- **localhost** dianggap sudah dibuka untuk pembangunan dan ujian. Tambah `?kunci` untuk menguji versi percubaan. Ujian menyuntik senarai kod palsu, jadi tiada kod sebenar dalam repo.
- iPhone/iPad: aplikasi di skrin utama ada storan berasingan daripada Safari, jadi kod perlu dimasukkan dalam aplikasi yang sudah dipasang.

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
   - Studio iklan (`studio/iklan.html`) sudah dikemas kini kepada RM29 coret RM19. Teks skrin dan kapsyen guna coretan Unicode "R̶M̶2̶9̶ RM19" supaya kekal bercoret bila ditampal ke TikTok, IG atau FB. Skrip suara menyebut "sembilan belas ringgit, dari dua puluh sembilan", dan tempohnya masih muat dalam video.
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
