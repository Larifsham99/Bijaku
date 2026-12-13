# Iklan BIJAKU

- `bijaku-iklan-01.mp4`: video 1 (9:16, 1080×1920, ~50 s), "Eh, aplikasi ni panggil anak aku Kakak?"
- `studio/iklan/ad1.html`: halaman penyusun (aplikasi sebenar dalam bingkai telefon, kapsyen, kad penutup)
- `alat/music.py`: muzik latar ceria asli (tiada hak cipta)
- `alat/mix.py`: garis masa audio (narator + suara aplikasi + bunyi + muzik dengan ducking) -> `garis-masa.json`
- `alat/rec.mjs`: rakam halaman penyusun ikut garis masa (Playwright), kemudian ffmpeg gabung video + audio
- `pujian/`: koleksi rakaman skrin suara pujian & kata semangat (34 klip MP4 9:16: 01-15 permulaan, 16-34 baki; dengan suara asal aplikasi, senarai dalam `pujian/SENARAI.md`)
- `alat/rakam-pujian.mjs`: jana koleksi itu (`node iklan/alat/rakam-pujian.mjs`; `semua` untuk kesemua 34 ayat)
- `bijaku-pujian-30s.mp4`: kompilasi 30 s suara pujian (betul -> dipuji, salah -> dipujuk, level selesai -> Alhamdulillah, kad penutup bijaku.online/jualan); jana semula `node iklan/alat/kompilasi-pujian.mjs`
- `bijaku-anak-bermain.mp4`: kompilasi ~58 s "anak bermain" (5 permainan, mockup telefon & tablet, jari kanak-kanak menekan; betul -> dipuji, salah -> dipujuk), muzik latar asli
- `main/`: rakaman babak mentah (skrin + audio sebenar + masa sari kata .json); `alat/rakam-main.mjs` merakam, `alat/kompilasi-main.mjs` menggabung
