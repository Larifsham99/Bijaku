// Service worker: sokongan luar talian (cache-first) untuk semua kandungan aplikasi
const VERSION = 'dunia-cilik-5b9ae0d807';
// Cache audio berasingan: TIDAK dipadam ketika versi aplikasi bertukar (deploy), supaya VO luar talian kekal.
const AUDIO = 'dc-audio-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/akhlak.css',
  './css/app.css',
  './css/bijaku.css',
  './css/compat.css',
  './css/games.css',
  './css/kursor.css',
  './css/racing.css',
  './css/tekasilang.css',
  './css/ui2.css',
  './css/ui3.css',
  './css/ui4.css',
  './js/akhlak/data.js',
  './js/akhlak/main.js',
  './js/akhlak/scene.js',
  './js/akhlak/store.js',
  './js/akhlak/ui.js',
  './js/akses.js',
  './js/audio.js',
  './js/brand.js',
  './js/camera.js',
  './js/cheer.js',
  './js/coach.js',
  './js/compat-rules.js',
  './js/compat.js',
  './js/data/art.js',
  './js/data/content.js',
  './js/data/modeart.js',
  './js/demo.js',
  './js/engines/art.js',
  './js/engines/choice.js',
  './js/engines/common.js',
  './js/engines/dnd.js',
  './js/engines/find.js',
  './js/engines/index.js',
  './js/engines/maze.js',
  './js/engines/memory.js',
  './js/engines/puzzle.js',
  './js/fit.js',
  './js/games/bina.js',
  './js/games/blocksfx.js',
  './js/games/guling.js',
  './js/games/imbang.js',
  './js/games/kedai.js',
  './js/games/lompat.js',
  './js/games/main.js',
  './js/games/makmal.js',
  './js/games/pemburu.js',
  './js/games/registry.js',
  './js/games/robot.js',
  './js/games/shell.js',
  './js/games/store.js',
  './js/games/tilt.js',
  './js/games/tiltgame.js',
  './js/games/tiltlevels.js',
  './js/games/tiltrender.js',
  './js/games/tiltui.js',
  './js/games/tiltworld.js',
  './js/games/wuduk.js',
  './js/icons.js',
  './js/kod-hash.js',
  './js/konfig.js',
  './js/kursor.js',
  './js/main.js',
  './js/malay-text.js',
  './js/modes/helpers.js',
  './js/modes/index.js',
  './js/modes/modesA.js',
  './js/modes/modesB.js',
  './js/nav.js',
  './js/notice.js',
  './js/pause.js',
  './js/piksel.js',
  './js/racing/cars.js',
  './js/racing/data.js',
  './js/racing/education.js',
  './js/racing/engine.js',
  './js/racing/levels.js',
  './js/racing/main.js',
  './js/racing/render.js',
  './js/racing/sound.js',
  './js/racing/sprites.js',
  './js/racing/store.js',
  './js/racing/ui.js',
  './js/recommend.js',
  './js/rewards.js',
  './js/rng.js',
  './js/screens/catalog.js',
  './js/screens/daily.js',
  './js/screens/demosplash.js',
  './js/screens/free.js',
  './js/screens/home.js',
  './js/screens/modemap.js',
  './js/screens/parent.js',
  './js/screens/path.js',
  './js/screens/play.js',
  './js/screens/shared.js',
  './js/screens/shop.js',
  './js/screens/timeout.js',
  './js/screens/trophy.js',
  './js/screens/world.js',
  './js/selfie.js',
  './js/store.js',
  './js/talk.js',
  './js/tangguh.js',
  './js/tekasilang/art.js',
  './js/tekasilang/data.js',
  './js/tekasilang/levels.js',
  './js/tekasilang/main.js',
  './js/tekasilang/sound.js',
  './js/tekasilang/store.js',
  './js/tekasilang/ui.js',
  './js/theme.js',
  './js/tutor.js',
  './js/ui.js',
  './js/vendor/nacl.min.js',
  './js/vendor/self-shim.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg',
  './fonts/baloo2-latin.woff2',
  './visual-assets/akhlak/kebun.svg',
  './visual-assets/games/bina.svg',
  './visual-assets/games/guling.svg',
  './visual-assets/games/imbang.svg',
  './visual-assets/games/kedai.svg',
  './visual-assets/games/lompat.svg',
  './visual-assets/games/makmal.svg',
  './visual-assets/games/pemburu.svg',
  './visual-assets/games/robot.svg',
  './visual-assets/games/wuduk.svg',
  './visual-assets/icons/bunyi.svg',
  './visual-assets/icons/lukis.svg',
  './visual-assets/icons/mewarna.svg',
  './visual-assets/icons/puzzle.svg',
  './visual-assets/icons/susun.svg',
  './visual-assets/icons/teroka.svg',
  './visual-assets/mascots/bobo.svg',
  './visual-assets/mascots/coco.svg',
  './visual-assets/mascots/dino.svg',
  './visual-assets/mascots/lala.svg',
  './visual-assets/mascots/mimi.svg',
  './visual-assets/racing/kereta.png',
  './visual-assets/tekasilang/papan.svg',
];
self.addEventListener('install', (e) => {
  // cache: 'reload' memastikan fail diambil terus dari pelayan, bukan salinan lama dalam cache HTTP pelayar
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== AUDIO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // Halaman jualan & demo sentiasa diambil terus dari rangkaian (tidak di-cache)
  if (url.pathname.includes('/jualan/') || url.pathname.includes('/studio/') || url.searchParams.has('demo')) return;
  // Manifest pakej suara: rangkaian dahulu (supaya pakej baharu dikesan), cache sebagai sandaran luar talian
  if (url.pathname.endsWith('/audio/ms-MY/manifest.json') || url.pathname.endsWith('/audio/ms-MY/rev.json') || url.pathname.endsWith('/audio/sfx/index.json')) {
    e.respondWith(fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(AUDIO).then((c) => c.put(url.pathname, copy)); } return res; })
      .catch(() => caches.match(url.pathname, { cacheName: AUDIO }).then((hit) => hit || caches.match(req))));
    return;
  }
  // Klip VO (?v=hash): cache audio kekal; versi baharu menggantikan versi lama bagi fail yang sama
  if ((url.pathname.includes('/audio/ms-MY/') || url.pathname.includes('/audio/sfx/')) && url.pathname.endsWith('.mp3')) {
    e.respondWith(caches.open(AUDIO).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.status === 200) {
        const copy = res.clone();
        c.keys().then((ks) => Promise.all(ks.filter((k) => new URL(k.url).pathname === url.pathname && k.url !== req.url).map((k) => c.delete(k)))).then(() => c.put(req, copy));
      }
      return res;
    }).catch(() => c.match(req, { ignoreSearch: true }).then((old) => old || new Response(null, { status: 204 })))))); // luar talian & belum dimuat turun: kosong (aplikasi senyap)
    return;
  }
  // Katalog hanya untuk alat pembangunan
  if (url.pathname.endsWith('/audio/ms-MY/catalog.json')) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
