# Iklan BIJAKU

- `bijaku-iklan-01.mp4`: video 1 (9:16, 1080×1920, ~50 s), "Eh, aplikasi ni panggil anak aku Kakak?"
- `bijaku-iklan-01-v2.mp4`: video 1 disunting (~40 s). Dipotong 2 bahagian: "Setiap arahan bersuara… boleh main sendiri" (asal 18.95–24.85 s) dan "adab, doa harian dan cara berwuduk" (asal 32.70–36.95 s). Guna versi ini untuk iklan.
- `studio/iklan/ad1.html`: halaman penyusun (aplikasi sebenar dalam bingkai telefon, kapsyen, kad penutup)
- `alat/music.py`: muzik latar ceria asli (tiada hak cipta)
- `alat/mix.py`: garis masa audio (narator + suara aplikasi + bunyi + muzik dengan ducking) -> `garis-masa.json`
- `alat/rec.mjs`: rakam halaman penyusun ikut garis masa (Playwright), kemudian ffmpeg gabung video + audio
