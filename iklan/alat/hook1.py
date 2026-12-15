# Iklan Hook #1 "Dengar apa app ni cakap bila anak saya salah…" (~32 s) dalam 3 format: 9:16, 1:1, 16:9
# Suara app ialah bintangnya: tiada narator. Bahan: iklan/pujian/*.mp4, iklan/main/*.mp4, muzik asli alat/music.py.
# Guna:  python3 iklan/alat/hook1.py [9x16|1x1|16x9]  (lalai 9x16)
#        -> iklan/bijaku-hook1-pujuk[-1x1|-16x9].mp4 + muka depan + semakan zon (iklan/semakan-zon/)
# Perlu: ffmpeg, Pillow, numpy, fonttools+brotli (untuk tukar fonts/baloo2-latin.woff2 -> ttf)
import os, sys, json, subprocess, tempfile, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
IK = os.path.join(ROOT, 'iklan')
TMP = tempfile.mkdtemp(prefix='hook1-')
FPS = 30
FMT = sys.argv[1] if len(sys.argv) > 1 else '9x16'
# SAFE = x0, y0, x1, y1: semua teks mesti dalam kotak ini.
#  9:16 = gabungan zon Meta Reels + TikTok; 1:1 & 16:9 = margin ~5-6% (suapan/in-stream).
# SIDE = teks di kiri, telefon di kanan (1:1 & 16:9).
CFG = {
    '9x16': dict(W=1080, H=1920, SAFE=(65, 270, 940, 1250), FS=1.0, MAXW=780, CX=502, SIDE=False,
                 SCR=(600, 944), SM=(520, 800), PH_CX=540, suffix=''),
    '1x1':  dict(W=1080, H=1080, SAFE=(60, 60, 1020, 1020), FS=0.9, MAXW=470, CX=310, SIDE=True,
                 SCR=(420, 662), PH_CX=790, suffix='-1x1'),
    '16x9': dict(W=1920, H=1080, SAFE=(96, 54, 1824, 1026), FS=1.4, MAXW=940, CX=650, SIDE=True,
                 SCR=(560, 882), PH_CX=1490, suffix='-16x9'),
}[FMT]
W, H, SAFE, FS, SIDE, SUF = CFG['W'], CFG['H'], CFG['SAFE'], CFG['FS'], CFG['SIDE'], CFG['suffix']
def z(n): return int(round(n * FS))
NAVY, CORAL, PURPLE, GREEN, WHITE = (43, 34, 87), (240, 82, 96), (123, 77, 224), (34, 166, 98), (255, 255, 255)

def P(*a): return os.path.join(IK, *a)
def pujian(n): return P('pujian', [f for f in sorted(os.listdir(P('pujian'))) if f.startswith(n + '-')][0])

# ---------- fon ----------
def make_fonts():
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    out = {}
    for w in (600, 800):
        f = TTFont(os.path.join(ROOT, 'fonts', 'baloo2-latin.woff2')); f.flavor = None
        f = instancer.instantiateVariableFont(f, {'wght': w}); p = os.path.join(TMP, f'baloo{w}.ttf'); f.save(p); out[w] = p
    return out
FONTS = make_fonts()
_fc = {}
def font(size, w=800):
    k = (size, w)
    if k not in _fc: _fc[k] = ImageFont.truetype(FONTS[w], size)
    return _fc[k]

# ---------- latar ----------
def make_bg():
    y = np.linspace(0, 1, H)[:, None]
    top, bot = np.array([253, 236, 244]), np.array([233, 228, 255])
    g = (top * (1 - y) + bot * y)[:, None, :].repeat(W, 1)
    img = Image.fromarray(g.astype(np.uint8)).convert('RGBA')
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    for cx, cy, r, c in [(90, 180, 150, (255, 200, 220, 90)), (1000, 420, 120, (200, 190, 255, 90)), (60, 1350, 130, (190, 230, 255, 90)),
                         (1010, 1500, 170, (255, 214, 180, 80)), (920, 120, 70, (255, 230, 150, 90)), (180, 1800, 110, (210, 200, 255, 80))]:
        cx, cy = cx / 1080 * W, cy / 1920 * H
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=c)
    ov = ov.filter(ImageFilter.GaussianBlur(30))
    return Image.alpha_composite(img, ov).convert('RGB')
BG = make_bg()

# ---------- telefon ----------
BEZ = 18
_phone = {}
def phone_parts(sw, sh):
    k = (sw, sh)
    if k in _phone: return _phone[k]
    pw, ph, R = sw + 2 * BEZ, sh + 2 * BEZ, 64
    sh_img = Image.new('RGBA', (pw + 120, ph + 120), (0, 0, 0, 0))
    ImageDraw.Draw(sh_img).rounded_rectangle((60, 75, 60 + pw, 75 + ph), R, fill=(60, 30, 90, 90))
    sh_img = sh_img.filter(ImageFilter.GaussianBlur(24))
    body = Image.new('RGBA', (pw, ph), (0, 0, 0, 0))
    ImageDraw.Draw(body).rounded_rectangle((0, 0, pw - 1, ph - 1), R, fill=(30, 27, 52, 255))
    mask = Image.new('L', (sw, sh), 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, sw - 1, sh - 1), R - BEZ, fill=255)
    _phone[k] = (sh_img, body, mask); return _phone[k]

def put_phone(canvas, screen, cx, top):
    sw, sh = screen.size; shadow, body, mask = phone_parts(sw, sh)
    x0 = cx - sw // 2 - BEZ
    canvas.alpha_composite(shadow, (x0 - 60, top - 60)); canvas.alpha_composite(body, (x0, top))
    canvas.paste(screen, (x0 + BEZ, top + BEZ), mask)
    return x0 + BEZ, top + BEZ  # asal skrin

# ---------- sumber video ----------
class Src:
    """Baca bingkai klip secara berjujukan (skala ke lebar sw, potong tinggi sh). Bingkai akhir dikekalkan."""
    def __init__(self, path, ss, sw, sh, freeze=None):
        iw, ih = map(int, subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip().split(','))
        self.scale = sw / iw; fh = round(ih * self.scale / 2) * 2
        self.sw, self.sh, self.fh = sw, sh, fh
        vf = f'fps={FPS},scale={sw}:{fh}:flags=lanczos,crop={sw}:{min(sh, fh)}:0:0'
        self.p = subprocess.Popen(['ffmpeg', '-v', 'quiet', '-ss', str(ss), '-i', path, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
        self.n = sw * min(sh, fh) * 3; self.last = None; self.i = 0; self.freeze = freeze
    def next(self):
        if self.freeze is None or self.i < self.freeze:
            b = self.p.stdout.read(self.n)
            if len(b) == self.n:
                self.last = Image.frombuffer('RGB', (self.sw, self.n // 3 // self.sw), b)
        self.i += 1
        return self.last

HAND = Image.open(P('alat', 'jari.png')).convert('RGBA')  # hujung jari ~ (43, 14) dalam 120x120
HAND_TIP = (43, 14)

# ---------- teks ----------
TEXT_BOXES = []  # (t, x0, y0, x1, y1, label) untuk semakan
def wrap(text, f, maxw):
    words, lines, cur = text.split(' '), [], ''
    for w_ in words:
        t = (cur + ' ' + w_).strip()
        if f.getlength(t) <= maxw or not cur: cur = t
        else: lines.append(cur); cur = w_
    lines.append(cur); return lines

def text_img(lines, size, color, w=800, lh=1.12, stroke=0, stroke_color=WHITE, colors=None, align='center'):
    """lines: senarai baris; setiap baris boleh jadi senarai (teks, warna)."""
    f = font(size, w); pad = 10 + stroke
    segs = [l if isinstance(l, list) else [(l, color)] for l in lines]
    widths = [sum(f.getlength(s) for s, _ in l) for l in segs]
    asc, desc = f.getmetrics(); lhp = int(size * lh)
    img = Image.new('RGBA', (int(max(widths)) + 2 * pad, lhp * (len(segs) - 1) + asc + desc + 2 * pad), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for i, (l, wd) in enumerate(zip(segs, widths)):
        x = pad + ((img.width - 2 * pad - wd) / 2 if align == 'center' else 0); y = pad + i * lhp
        for s, c in l:
            d.text((x, y), s, font=f, fill=c, stroke_width=stroke, stroke_fill=stroke_color); x += f.getlength(s)
    return img.crop(img.getbbox())

def pill(text, size, fg, bg, padx=40, pady=18, w=800, icon=None):
    t = text_img([text], size, fg, w)
    iw = 0
    if icon is not None: iw = icon.width + 18
    img = Image.new('RGBA', (t.width + 2 * padx + iw, t.height + 2 * pady), (0, 0, 0, 0))
    ImageDraw.Draw(img).rounded_rectangle((0, 0, img.width - 1, img.height - 1), img.height // 2, fill=bg)
    if icon is not None: img.alpha_composite(icon, (padx, (img.height - icon.height) // 2))
    img.alpha_composite(t, (padx + iw, pady)); return img

def ease(x): x = max(0.0, min(1.0, x)); return 1 - (1 - x) ** 3
def back(x):
    x = max(0.0, min(1.0, x)); c1 = 1.70158; c3 = c1 + 1
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2

def place(canvas, img, cx, y, t, label, k=1.0, alpha=1.0):
    """Lukis img berpusat pada cx, atas pada y; k = skala animasi. Rekod kotak (saiz penuh) untuk semakan."""
    if alpha <= 0.01 or k <= 0.01: return
    TEXT_BOXES.append((t, cx - img.width // 2, y, cx - img.width // 2 + img.width, y + img.height, label))
    im = img
    if abs(k - 1) > 0.005:
        im = img.resize((max(1, int(img.width * k)), max(1, int(img.height * k))), Image.LANCZOS)
    if alpha < 1:
        a = im.getchannel('A').point(lambda v: int(v * alpha)); im = im.copy(); im.putalpha(a)
    canvas.alpha_composite(im, (int(cx - im.width / 2), int(y + (img.height - im.height) / 2)))

def pop(t, t0, dur=0.35): return back((t - t0) / dur) if t >= t0 else 0.0
def fade(t, t0, t1, fi=0.2, fo=0.2):
    if t < t0 or t > t1: return 0.0
    return min(1.0, (t - t0) / fi if fi else 1, (t1 - t) / fo if fo else 1)

def speaker_icon(sz=46, color=PURPLE):
    im = Image.new('RGBA', (sz, sz), (0, 0, 0, 0)); d = ImageDraw.Draw(im); s = sz / 46
    d.polygon([(4 * s, 16 * s), (13 * s, 16 * s), (24 * s, 6 * s), (24 * s, 40 * s), (13 * s, 30 * s), (4 * s, 30 * s)], fill=color)
    for r in (9, 16):
        d.arc((24 * s - r * s, 23 * s - r * s, 24 * s + r * s, 23 * s + r * s), -50, 50, fill=color, width=int(4 * s))
    return im

# ---------- aset teks siap ----------
CX = CFG['CX']      # pusat lajur teks
MAXW = CFG['MAXW']  # lebar maksimum teks
def fit(img, maxw=None):
    maxw = maxw or MAXW
    if img.width <= maxw: return img
    return img.resize((maxw, int(img.height * maxw / img.width)), Image.LANCZOS)
if FMT == '1x1':
    HOOK = text_img([[('Dengar apa app', NAVY)], [('ni cakap bila', NAVY)], [('anak saya ', NAVY), ('salah…', CORAL)]], z(70), NAVY)
else:
    HOOK = text_img([[('Dengar apa app ni cakap', NAVY)], [('bila anak saya ', NAVY), ('salah…', CORAL)]], z(70), NAVY)
HOOK = fit(HOOK)
def quote_block(label, quote, qcolor=PURPLE, qsize=64):
    qsize = z(qsize)
    lab = fit(pill(label, z(38), WHITE, PURPLE, padx=z(28), pady=z(10), icon=speaker_icon(z(40), WHITE)))
    q = fit(text_img(wrap(quote, font(qsize), MAXW - 20), qsize, qcolor, lh=1.08))
    img = Image.new('RGBA', (max(lab.width, q.width), lab.height + 14 + q.height), (0, 0, 0, 0))
    img.alpha_composite(lab, ((img.width - lab.width) // 2, 0)); img.alpha_composite(q, ((img.width - q.width) // 2, lab.height + 14))
    return img
Q07 = quote_block('Suara app bila anak salah', '“Tidak mengapa, cuba lagi. Insya-Allah boleh!”', CORAL, 60)
Q01 = quote_block('Anak cuba lagi… bila betul', '“Alhamdulillah, betul!”', GREEN, 72)
Q11 = quote_block('Suara app', '“Tak apa, sayang. Kita cuba lagi, ya?”', PURPLE, 54)
BUKAN = fit(text_img(['Bukan marah.'], z(116), NAVY))
DIPUJUK = fit(text_img(['Dipujuk.'], z(150), CORAL))
ITEMS = ['Huruf', 'Nombor', 'Logik', 'Doa & adab']
def items_img(active):
    rows = [[0], [1], [2], [3]] if FMT == '1x1' else [[0, 1], [2, 3]]; lines = []
    for r in rows:
        l = []
        for j, i in enumerate(r):
            if j: l.append(('  •  ', (170, 160, 200)))
            l.append((ITEMS[i], CORAL if i == active else NAVY))
        lines.append(l)
    return fit(text_img(lines, z(84), NAVY, lh=1.05))
ITEM_IMGS = [items_img(i) for i in range(4)]
BADGES = [fit(pill(txt, z(66), WHITE, c, padx=z(52), pady=z(16))) for txt, c in [('0 iklan', CORAL), ('Main tanpa internet', PURPLE), ('10 peranti', GREEN)]]

def download_icon(sz=50, color=WHITE):
    im = Image.new('RGBA', (sz, sz), (0, 0, 0, 0)); d = ImageDraw.Draw(im); s = sz / 50
    d.rounded_rectangle((21 * s, 3 * s, 29 * s, 27 * s), 3 * s, fill=color)
    d.polygon([(10 * s, 22 * s), (40 * s, 22 * s), (25 * s, 37 * s)], fill=color)
    d.rounded_rectangle((5 * s, 40 * s, 45 * s, 47 * s), 3 * s, fill=color)
    return im

def end_card():
    cw, ch = 840, 900
    card = Image.new('RGBA', (cw, ch), (0, 0, 0, 0)); d = ImageDraw.Draw(card)
    d.rounded_rectangle((0, 0, cw - 1, ch - 1), 60, fill=(255, 255, 255, 245))
    icon = Image.open(os.path.join(ROOT, 'icons', 'icon-192.png')).convert('RGBA').resize((150, 150), Image.LANCZOS)
    m = Image.new('L', icon.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 149, 149), 36, fill=255); icon.putalpha(Image.composite(icon.getchannel('A'), m, m))
    y = 44; card.alpha_composite(icon, ((cw - 150) // 2, y)); y += 150 + 6
    for img, gap in [(text_img(['BIJAKU'], 84, PURPLE), 0), (text_img(['Belajar Bahasa Melayu sambil bermain'], 38, NAVY, w=600), 4),
                     (text_img(['RM39.90'], 150, CORAL), 20), (text_img(['sekali bayar'], 54, NAVY), 0)]:
        y += gap; card.alpha_composite(img, ((cw - img.width) // 2, y)); y += img.height + 6
    y += 22
    p1 = pill('Download demo PERCUMA', 54, WHITE, GREEN, padx=44, pady=16, icon=download_icon(50)); card.alpha_composite(p1, ((cw - p1.width) // 2, y)); y += p1.height + 18
    p2 = pill('bijaku.online/jualan', 56, WHITE, PURPLE, padx=44, pady=14); card.alpha_composite(p2, ((cw - p2.width) // 2, y)); y += p2.height + 40
    return card.crop((0, 0, cw, y))
CARD = end_card()
_k = min(1.0, (SAFE[2] - SAFE[0] - 20) / CARD.width, (SAFE[3] - SAFE[1] - 20) / CARD.height)
if _k < 1: CARD = CARD.resize((int(CARD.width * _k), int(CARD.height * _k)), Image.LANCZOS)

# ---------- garis masa ----------
SCR_W, SCR_H = CFG['SCR']          # skrin telefon besar (apl 1080x1920 dipotong atas ~1700 px)
SM_W, SM_H = CFG.get('SM', CFG['SCR'])  # skrin telefon kecil (9:16 sahaja)
PH_CX = CFG['PH_CX']
PH_SIDE_TOP = (H - SCR_H - 2 * BEZ) // 2  # 1:1 & 16:9: telefon di tengah menegak
FK = SCR_W / 600                   # skala jari
SEG = [  # (mula, tamat, nama)
    (0.0, 5.4, 'salah'), (5.4, 9.6, 'betul'), (9.6, 15.0, 'pujuk'), (15.0, 21.0, 'montaj'), (21.0, 26.2, 'lencana'), (26.2, 32.0, 'penutup')]
TOTAL = 32.0
MONTAJ = [(P('main', 'abc-telefon.mp4'), 3.6), (pujian('04'), 0.3), (pujian('05'), 0.3), (P('main', 'soleh-telefon.mp4'), 5.3)]

def finger_at(canvas, x, y, press):
    """x,y = kedudukan hujung jari pada kanvas; press 0..1 = animasi tekan + riak."""
    s = (1 - 0.12 * press) * FK
    h = HAND.resize((int(120 * s), int(120 * s)), Image.LANCZOS)
    if press > 0:
        r = int(20 + 50 * press); a = int(220 * (1 - press))
        rip = Image.new('RGBA', (2 * r + 10, 2 * r + 10), (0, 0, 0, 0))
        ImageDraw.Draw(rip).ellipse((5, 5, 5 + 2 * r, 5 + 2 * r), outline=(255, 255, 255, a), width=8)
        canvas.alpha_composite(rip, (int(x - r - 5), int(y - r - 5)))
    canvas.alpha_composite(h, (int(x - HAND_TIP[0] * s), int(y - HAND_TIP[1] * s + 4 * press)))

def finger_path(t, keys):
    """keys: senarai (t, x, y, tekan?) -> kedudukan + tekan pada masa t (None jika tiada jari)."""
    if t < keys[0][0] or t > keys[-1][0]: return None
    for (t0, x0, y0, _), (t1, x1, y1, p1) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            k = ease((t - t0) / max(1e-6, t1 - t0)); return x0 + (x1 - x0) * k, y0 + (y1 - y0) * k
    return keys[-1][1], keys[-1][2]

def press_amt(t, presses):
    for tp in presses:
        if tp <= t < tp + 0.45: return (t - tp) / 0.45
    return 0.0

def render():
    srcs = {}
    def src(key, *a, **kw):
        if key not in srcs: srcs[key] = Src(*a, **kw)
        return srcs[key]
    nfr = int(TOTAL * FPS)
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', os.path.join(TMP, 'video.mp4')], stdin=subprocess.PIPE)
    PH_TOP = PH_SIDE_TOP if SIDE else 600  # atas telefon besar
    CY = H // 2
    def ytop(*imgs, gap=0):  # SIDE: atas blok berpusat menegak
        return CY - (sum(i.height for i in imgs) + gap * (len(imgs) - 1)) // 2
    for fi in range(nfr):
        t = fi / FPS
        cv = BG.copy().convert('RGBA')
        if t < 5.4:  # 1. jawapan salah + suara 07
            s = src('07', pujian('07'), 0.45, SCR_W, SCR_H)
            ox, oy = put_phone(cv, s.next(), PH_CX, PH_TOP); sc = s.scale
            bay = (ox + 925 * sc, oy + 1125 * sc)
            fp = finger_path(t, [(0.0, bay[0] + 160, bay[1] + 260, 0), (0.22, *bay, 0), (1.12, *bay, 0), (1.6, *bay, 0), (1.9, bay[0] + 200, bay[1] + 320, 0)])
            if fp: finger_at(cv, *fp, press_amt(t, [0.27, 1.17]))
            if t < 2.7: place(cv, HOOK, CX, ytop(HOOK) if SIDE else 300, t, 'hook', 1.0, fade(t, 0, 2.7, 0, 0.2))
            else: place(cv, Q07, CX, ytop(Q07) if SIDE else 300, t, 'q07', pop(t, 2.7), 1.0)
        elif t < 9.6:  # 2. cuba lagi -> betul, reben Hebat! + suara 01
            s = src('16', pujian('16'), 0.1, SCR_W, SCR_H)
            ox, oy = put_phone(cv, s.next(), PH_CX, PH_TOP); sc = s.scale
            rm1, bay = (ox + 540 * sc, oy + 1500 * sc), (ox + 925 * sc, oy + 1125 * sc)
            fp = finger_path(t, [(5.4, rm1[0] + 150, rm1[1] + 250, 0), (5.55, *rm1, 0), (5.75, *rm1, 0), (5.92, *bay, 0), (6.25, *bay, 0), (6.6, bay[0] + 200, bay[1] + 320, 0)])
            if fp: finger_at(cv, *fp, press_amt(t, [5.6, 5.95]))
            place(cv, Q01, CX, ytop(Q01) if SIDE else 330, t, 'q01', pop(t, 5.45))
        elif t < 15.0:  # 3. Bukan marah. Dipujuk. + suara 11
            s = src('11', pujian('11'), 0.3, SM_W, SM_H)
            if SIDE:
                put_phone(cv, s.next(), PH_CX, PH_TOP)
                y0 = ytop(BUKAN, DIPUJUK, Q11, gap=z(30)); y1 = y0 + BUKAN.height + z(30); y2 = y1 + DIPUJUK.height + z(30)
            else:
                put_phone(cv, s.next(), 540, 880); y0, y1, y2 = 300, 440, 650
            place(cv, BUKAN, CX, y0, t, 'bukan', pop(t, 9.7))
            place(cv, DIPUJUK, CX, y1, t, 'dipujuk', pop(t, 10.3, 0.45))
            if t >= 10.9: place(cv, Q11, CX, y2, t, 'q11', pop(t, 10.9))
        elif t < 21.0:  # 4. montaj
            i = min(3, int((t - 15.0) / 1.5)); path, ss = MONTAJ[i]
            s = src(f'm{i}', path, ss, SCR_W, SCR_H)
            put_phone(cv, s.next(), PH_CX, PH_TOP)
            place(cv, ITEM_IMGS[i], CX, ytop(ITEM_IMGS[i]) if SIDE else 320, t, 'items', pop(t, 15.0, 0.3) if i == 0 else 1.0)
        elif t < 26.2:  # 5. lencana + suara 14
            s = src('14', pujian('14'), 0.9, SM_W, SM_H)
            put_phone(cv, s.next(), PH_CX, PH_TOP if SIDE else 760)
            y = ytop(*BADGES, gap=z(26)) if SIDE else 300
            for j, b in enumerate(BADGES):
                place(cv, b, CX, y, t, f'badge{j}', pop(t, 21.1 + 0.55 * j)); y += b.height + z(26 if SIDE else 22)
        else:  # 6. penutup
            if SIDE: place(cv, CARD, W // 2, (H - CARD.height) // 2, t, 'card', pop(t, 26.25, 0.45))
            else: place(cv, CARD, CX, 320, t, 'card', pop(t, 26.25, 0.45))
        cv = cv.convert('RGB')
        if fi in KEYFRAMES: cv.save(os.path.join(TMP, f'kf_{fi}.png'))
        enc.stdin.write(cv.tobytes())
    enc.stdin.close(); enc.wait()

KEYT = [0.0, 2.0, 4.0, 7.0, 12.0, 18.0, 24.0, 30.0]
KEYFRAMES = {int(round(t * FPS)): t for t in KEYT}

# ---------- audio ----------
SR = 44100
def load(p, ss=0.0, dur=None):
    cmd = ['ffmpeg', '-v', 'quiet', '-ss', str(ss), '-i', p] + (['-t', str(dur)] if dur else []) + ['-ac', '1', '-ar', str(SR), '-f', 's16le', '-']
    return np.frombuffer(subprocess.run(cmd, capture_output=True).stdout, np.int16).astype(np.float32) / 32768

def audio():
    L = int(SR * TOTAL); voice = np.zeros(L)
    def at(t, x, g=1.0):
        i = int(t * SR); j = min(L, i + len(x)); voice[i:j] += x[:j - i] * g
    at(0.0, load(pujian('07'), 0.45, 5.4))           # bunyi salah x2 + "Tidak mengapa, cuba lagi. Insya-Allah boleh!"
    at(5.4, load(pujian('01'), 0.1, 4.2))            # "Alhamdulillah, betul!" (+ bunyi sambutan)
    at(9.6, load(pujian('11'), 0.3, 5.3))            # "Tak apa, sayang. Kita cuba lagi, ya?"
    at(21.0, load(pujian('14'), 0.9, 5.2))           # "Alhamdulillah! Wah, semua betul! Terbaik!"
    mp = os.path.join(TMP, 'music.wav')
    subprocess.run([sys.executable, P('alat', 'music.py'), mp, str(TOTAL + 1)], check=True, capture_output=True)
    w = wave.open(mp); m = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2).astype(np.float32) / 32768
    m = m[:L]; m = np.pad(m, ((0, L - len(m)), (0, 0)))
    env = np.convolve(np.abs(voice), np.ones(int(SR * 0.05)) / int(SR * 0.05), 'same')
    duck = np.where(env > 0.008, 0.16, 0.55); k = int(SR * 0.35); duck = np.convolve(duck, np.ones(k) / k, 'same')
    t = np.arange(L) / SR
    duck = duck * np.where((t > 9.6) & (t < 15.0), 0.7, 1.0)  # bahagian "Bukan marah. Dipujuk." muzik lebih perlahan
    fo = np.ones(L); fl = int(SR * 1.8); fo[-fl:] = np.linspace(1, 0, fl)
    mix = voice[:, None] * 1.0 + m * (duck * fo)[:, None]
    mix /= max(1.0, np.abs(mix).max() / 0.95)
    p = os.path.join(TMP, 'audio.wav'); w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes()); w.close(); return p

# ---------- semakan zon selamat ----------
def zone_overlay(img):
    im = img.convert('RGBA'); ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    x0, y0, x1, y1 = SAFE
    for r in [(0, 0, W, y0), (0, y1, W, H), (0, y0, x0, y1), (x1, y0, W, y1)]: d.rectangle(r, fill=(255, 0, 0, 70))
    d.rectangle((x0, y0, x1, y1), outline=(220, 0, 0, 255), width=4)
    return Image.alpha_composite(im, ov)

def check_and_sheet(outdir):
    os.makedirs(outdir, exist_ok=True)
    bad = [b for b in TEXT_BOXES if b[1] < SAFE[0] or b[2] < SAFE[1] or b[3] > SAFE[2] or b[4] > SAFE[3]]
    tiles = []
    for fi, t in sorted(KEYFRAMES.items()):
        im = zone_overlay(Image.open(os.path.join(TMP, f'kf_{fi}.png')))
        d = ImageDraw.Draw(im)
        for b in TEXT_BOXES:
            if abs(b[0] - t) < 1e-6: d.rectangle(b[1:5], outline=(0, 160, 0, 255), width=3)
        d.rounded_rectangle((20, H - 90, 300, H - 20), 20, fill=(0, 0, 0, 200)); d.text((40, H - 84), f'{t:.0f} s', font=font(52), fill=WHITE)
        tw = 360 if H > W else 480; th = int(tw * H / W)
        tiles.append(im.convert('RGB').resize((tw, th), Image.LANCZOS))
    tw, th = tiles[0].size
    sheet = Image.new('RGB', ((tw + 10) * 4 + 10, (th + 10) * 2 + 10), WHITE)
    for i, tl in enumerate(tiles): sheet.paste(tl, (10 + (i % 4) * (tw + 10), 10 + (i // 4) * (th + 10)))
    sheet.save(os.path.join(outdir, f'hook1-pujuk{SUF}-zon-selamat.png'))
    return bad

def thumbnail(path):
    cv = BG.copy().convert('RGBA')
    s = Src(pujian('16'), 1.6, SCR_W, SCR_H); fr = s.next(); s.p.kill()
    TEXT_BOXES.clear()
    sub = fit(pill('Bukan marah. Dipujuk.', z(54), WHITE, CORAL, padx=z(36), pady=z(12)))
    if SIDE:
        put_phone(cv, fr, PH_CX, PH_SIDE_TOP)
        y = H // 2 - (HOOK.height + z(26) + sub.height) // 2
    else:
        put_phone(cv, fr, 540, 600); y = 300
    place(cv, HOOK, CX, y, -1, 'hook')
    place(cv, sub, CX, y + HOOK.height + z(26), -1, 'sub')
    cv = cv.convert('RGB'); cv.save(path)
    zone_overlay(cv).convert('RGB').save(os.path.join(IK, 'semakan-zon', f'hook1-pujuk{SUF}-muka-depan-zon.png'))
    return [b for b in TEXT_BOXES if b[1] < SAFE[0] or b[2] < SAFE[1] or b[3] > SAFE[2] or b[4] > SAFE[3]]

if __name__ == '__main__':
    out = P(f'bijaku-hook1-pujuk{SUF}.mp4')
    render(); a = audio()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(TMP, 'video.mp4'), '-i', a, '-map', '0:v', '-map', '1:a',
                    '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
                    '-movflags', '+faststart', '-shortest', out], check=True)
    bad = check_and_sheet(P('semakan-zon'))
    bad2 = thumbnail(P(f'bijaku-hook1-pujuk{SUF}-muka-depan.png'))
    print('siap:', out)
    print('teks luar zon selamat:', len(bad) + len(bad2))
    for b in (bad + bad2)[:10]: print('  ', b)
