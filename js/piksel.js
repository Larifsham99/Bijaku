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
  // laman jualan (bukan /mula/): pelawat melihat tawaran BIJAKU
  if (location.pathname.includes('/jualan/')) fbq('track', 'ViewContent', { content_name: 'BIJAKU', content_type: 'product', currency: 'MYR' });
})();
