// Meta Pixel BIJAKU (ID 1143380974966917): untuk mengukur & mengoptimumkan iklan Facebook/Instagram.
// Dimuatkan pada laman jualan dan halaman Tahniah/pasang (/mula/) SAHAJA, bukan dalam aplikasi anak.
// Tiada data peribadi (nama, emel, telefon) dihantar ke Meta; Purchase hanya membawa nilai RM & no. pesanan.
(function () {
  if (window.fbq) return;
  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0;
    t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
  }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', '1143380974966917');
  fbq('track', 'PageView');
  // laman jualan (bukan /mula/): pelawat melihat tawaran BIJAKU, dengan nilai = harga semasa dari pelayan
  // (ikut tetapan /admin & kenaikan harga automatik; tiada harga ditetapkan dalam kod ini).
  // window.__bijakuNilai turut digunakan oleh InitiateCheckout di laman jualan.
  if (!location.pathname.includes('/jualan/')) return;
  let dihantar = false;
  const hantar = (nilai) => {
    if (dihantar) return; dihantar = true;
    const d = { content_name: 'BIJAKU', content_type: 'product', currency: 'MYR' };
    if (nilai > 0) { d.value = nilai; window.__bijakuNilai = nilai; }
    fbq('track', 'ViewContent', d);
  };
  setTimeout(() => hantar(0), 4000); // pelayan lambat/gagal: hantar tanpa nilai
  const konfig = new URL('konfig.js', document.currentScript ? document.currentScript.src : location.origin + '/js/');
  import(konfig.href)
    .then(({ API_URL }) => API_URL && fetch(API_URL + '/api/harga').then((r) => r.json()))
    .then((h) => hantar(h && h.ok && !h.bebas ? h.harga_sen / 100 : 0))
    .catch(() => hantar(0));
})();
