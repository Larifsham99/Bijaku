# Iklan BIJAKU

- `bijaku-iklan-01.mp4`: video 1 (9:16, 1080×1920, ~50 s), "Eh, aplikasi ni panggil anak aku Kakak?"
- `bijaku-iklan-01-v2.mp4`: video 1 disunting (~40 s). Dipotong 2 bahagian: "Setiap arahan bersuara… boleh main sendiri" (asal 18.95–24.85 s) dan "adab, doa harian dan cara berwuduk" (asal 32.70–36.95 s). Guna versi ini untuk iklan.
- `studio/iklan/ad1.html`: halaman penyusun (aplikasi sebenar dalam bingkai telefon, kapsyen, kad penutup)
- `alat/music.py`: muzik latar ceria asli (tiada hak cipta)
- `alat/mix.py`: garis masa audio (narator + suara aplikasi + bunyi + muzik dengan ducking) -> `garis-masa.json`
- `alat/rec.mjs`: rakam halaman penyusun ikut garis masa (Playwright), kemudian ffmpeg gabung video + audio
- `bijaku-hook1-pujuk.mp4`: Hook #1 (9:16, 1080×1920, 32 s), "Dengar apa app ni cakap bila anak saya salah…". Tiada narator; suara app (klip pujian 07, 01, 11, 14) + teks skrin + muzik asli dengan ducking. Muka depan: `bijaku-hook1-pujuk-muka-depan.png`. Caption: `bijaku-hook1-pujuk-caption.md`. Semakan zon selamat Meta Reels + TikTok (teks dalam x 65–940, y 270–1250): `semakan-zon/` (bukan sebahagian video). Jana semula: `python3 iklan/alat/hook1.py` (perlu ffmpeg, Pillow, numpy, fonttools, brotli).
- `bijaku-hook1-pujuk-1x1.mp4` (1080×1080) dan `bijaku-hook1-pujuk-16x9.mp4` (1920×1080): kandungan & audio sama dengan versi 9:16; teks di kiri, telefon di kanan. Muka depan `bijaku-hook1-pujuk-1x1-muka-depan.png`, `bijaku-hook1-pujuk-16x9-muka-depan.png`. Zon teks: 1:1 x 60–1020, y 60–1020; 16:9 x 96–1824, y 54–1026 (semakan dalam `semakan-zon/`). Jana: `python3 iklan/alat/hook1.py 1x1` / `16x9`.
