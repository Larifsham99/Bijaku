# Iklan BIJAKU

- `bijaku-iklan-01.mp4`: video 1 (9:16, 1080×1920, ~50 s), "Eh, aplikasi ni panggil anak aku Kakak?"
- `studio/iklan/ad1.html`: halaman penyusun (aplikasi sebenar dalam bingkai telefon, kapsyen, kad penutup)
- `alat/music.py`: muzik latar ceria asli (tiada hak cipta)
- `alat/mix.py`: garis masa audio (narator + suara aplikasi + bunyi + muzik dengan ducking) -> `garis-masa.json`
- `alat/rec.mjs`: rakam halaman penyusun ikut garis masa (Playwright), kemudian ffmpeg gabung video + audio

## Iklan #2: "Apa yang otak anak perlukan sebelum umur 6?" (Remotion)

- `bijaku-iklan-02.mp4`: 9:16, 1080×1920, kira-kira 76 saat.
  - **Bahagian ilmiah**, dengan sumber di skrin: Harvard Center on the Developing Child, AAP 2018, Mueller & Dweck 1998, dan WHO 2019.
  - **Bahagian aplikasi**: mockup telefon, tablet dan laptop memainkan klip permainan simulasi, diikuti harga ~~RM29~~ RM19, `bijaku.online` dan CTA Learn More.
- `remotion/`: projek Remotion (`src/Iklan2.tsx`, `src/timeline.ts`, `src/vo.json` untuk segmen narator dan sari kata).
  - `npm install`, kemudian `npm run render` (menggunakan Chromium headless shell Playwright).
  - `npx remotion studio src/index.ts` untuk pratonton interaktif.
- `alat/rakam-ad2.mjs`: rakam klip permainan simulasi ke `remotion/public/klip/`.
  - Klip dirakam dalam aplikasi sebenar dengan ketikan automatik serta penunjuk jari dan riak.
  - Saiz rakaman: telefon 540×1168, tablet 1180×820, laptop 1440×900.
  - Selepas merakam, tukar klip kepada MP4 (lihat `src/klip.json`).
- `alat/music.py public/music.wav 80`: muzik latar asli.
- HyperFrames (`npx hyperframes`) turut dipasang dalam projek ini sebagai alternatif berasaskan HTML.
