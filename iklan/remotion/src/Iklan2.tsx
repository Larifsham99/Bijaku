// =====================================================================
//  IKLAN BIJAKU #2 — "Apa yang otak anak perlukan sebelum umur 6?"
//  Bahagian 1: kad ilmiah (sumber dipaparkan). Bahagian 2: aplikasi sebenar
//  (klip permainan simulasi dalam mockup telefon, tablet & laptop), harga & CTA.
// =====================================================================
import React from 'react';
import {
  AbsoluteFill, Audio, Freeze, Img, OffthreadVideo, Sequence, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';
import { SEGS, SCENES, TOTAL, FPS, sec, at } from './timeline';

const FONT = 'Baloo, "Baloo 2", system-ui, sans-serif';
const INK = '#2b2350';
const fontFace = `@font-face{font-family:Baloo;src:url(${staticFile('fonts/baloo2-latin.woff2')}) format('woff2');font-weight:400 800}`;

// ---------- utiliti animasi ----------
const usePop = (delay = 0, damping = 12) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  return spring({ frame: f - sec(delay), fps, config: { damping, mass: 0.6 } });
};
const Pop: React.FC<{ delay?: number; children: React.ReactNode; style?: React.CSSProperties; from?: number }> = ({ delay = 0, children, style, from = 0.4 }) => {
  const k = usePop(delay);
  return <div style={{ transform: `scale(${from + (1 - from) * k})`, opacity: Math.min(1, k * 1.4), ...style }}>{children}</div>;
};
const Rise: React.FC<{ delay?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ delay = 0, children, style }) => {
  const k = usePop(delay, 16);
  return <div style={{ transform: `translateY(${(1 - k) * 80}px)`, opacity: k, ...style }}>{children}</div>;
};

// ---------- latar ----------
const Bg: React.FC<{ tone: 'ilmu' | 'apl' }> = ({ tone }) => {
  const f = useCurrentFrame();
  const grad = tone === 'ilmu'
    ? 'radial-gradient(circle at 25% 12%, #3d6bff55 0, transparent 45%), radial-gradient(circle at 80% 85%, #2ec27e44 0, transparent 45%), linear-gradient(165deg, #142456, #1b1446 60%, #241052)'
    : 'radial-gradient(circle at 20% 15%, #7b4dff 0, transparent 45%), radial-gradient(circle at 85% 80%, #ff7a59 0, transparent 45%), linear-gradient(160deg, #3a1f8f, #1d1546 60%, #2a1460)';
  const dots = Array.from({ length: 26 }, (_, i) => {
    const x = (i * 397) % 1080, y0 = (i * 733) % 1920, sp = 0.4 + (i % 5) * 0.15;
    const y = (y0 - f * sp + 1920 * 3) % 1920; const r = 3 + (i % 4) * 2;
    return <div key={i} style={{ position: 'absolute', left: x, top: y, width: r, height: r, borderRadius: '50%', background: '#fff', opacity: 0.12 + (i % 3) * 0.08 }} />;
  });
  return <AbsoluteFill style={{ background: grad }}>{dots}</AbsoluteFill>;
};

// ---------- sari kata ----------
const Subs: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  for (const s of SEGS) for (const p of s.sub) {
    const a = s.start + p.a - 0.05, b = s.start + p.b + 0.25;
    if (t >= a && t < b) {
      const k = Math.min(1, (t - a) / 0.15);
      return (
        <div style={{ position: 'absolute', left: 60, right: 60, bottom: 150, textAlign: 'center' }}>
          <span style={{ display: 'inline-block', fontFamily: FONT, fontWeight: 800, fontSize: 56, lineHeight: 1.15, color: '#fff', background: 'rgba(20,14,50,.72)', padding: '10px 26px', borderRadius: 24, transform: `scale(${0.92 + 0.08 * k})`, opacity: k, boxShadow: '0 10px 30px #0006' }}>{p.t}</span>
        </div>
      );
    }
  }
  return null;
};

// ---------- kad & teks ilmiah ----------
const Title: React.FC<{ children: React.ReactNode; delay?: number; size?: number; color?: string }> = ({ children, delay = 0, size = 78, color = '#fff' }) => (
  <Rise delay={delay} style={{ fontFamily: FONT, fontWeight: 800, fontSize: size, color, textAlign: 'center', lineHeight: 1.08, textShadow: '0 6px 0 #0004' }}>{children}</Rise>
);
const Hl: React.FC<{ children: React.ReactNode; bg?: string }> = ({ children, bg = '#ffd23f' }) => (
  <span style={{ background: bg, color: INK, padding: '0 18px', borderRadius: 18, display: 'inline-block', transform: 'rotate(-2deg)' }}>{children}</span>
);
const Source: React.FC<{ children: React.ReactNode; delay?: number }> = ({ children, delay = 0.6 }) => (
  <Rise delay={delay} style={{ position: 'absolute', left: 0, right: 0, bottom: 290, textAlign: 'center' }}>
    <span style={{ fontFamily: FONT, fontSize: 32, fontWeight: 700, color: '#d8d2ff', background: '#ffffff14', border: '2px solid #ffffff2a', padding: '6px 22px', borderRadius: 999 }}>📚 Sumber: {children}</span>
  </Rise>
);
const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; delay?: number }> = ({ children, style, delay = 0 }) => (
  <Pop delay={delay} style={{ background: '#fff', borderRadius: 40, padding: '30px 36px', boxShadow: '0 20px 50px #0007', fontFamily: FONT, color: INK, ...style }}>{children}</Pop>
);

// Babak 1: otak — sejuta sambungan sesaat
const SceneOtak: React.FC = () => {
  const f = useCurrentFrame();
  const n = Math.round(interpolate(f, [sec(2.6), sec(6.2)], [0, 1000000], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) }));
  const glow = 0.6 + 0.4 * Math.sin(f / 6);
  const lines = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2, r1 = 190, r2 = 330 + (i % 3) * 40;
    const prog = ((f / FPS) * 1.4 + i * 0.13) % 1;
    return <line key={i} x1={540 + Math.cos(a) * r1} y1={760 + Math.sin(a) * r1} x2={540 + Math.cos(a) * r2} y2={760 + Math.sin(a) * r2}
      stroke="#9fd0ff" strokeWidth={5} strokeLinecap="round" strokeDasharray="30 400" strokeDashoffset={-prog * 300} opacity={0.8} />;
  });
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 210, left: 60, right: 60 }}><Title>Tahukah anda? 🤔</Title></div>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>{lines}</svg>
      <Pop delay={0.3} style={{ position: 'absolute', left: 340, top: 560, width: 400, height: 400, display: 'grid', placeItems: 'center', fontSize: 250, borderRadius: '50%', background: `radial-gradient(circle, rgba(255,140,200,${0.35 * glow}) 0, transparent 70%)` }}>🧠</Pop>
      <div style={{ position: 'absolute', top: 1080, left: 0, right: 0, textAlign: 'center' }}>
        <Pop delay={2.4}>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 132, color: '#ffd23f', textShadow: '0 8px 0 #0005' }}>{n.toLocaleString('en-US')}+</div>
          <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 50, color: '#fff' }}>sambungan otak baharu <Hl>setiap saat</Hl></div>
        </Pop>
      </div>
      <Source>Harvard Center on the Developing Child</Source>
    </AbsoluteFill>
  );
};

// Babak 2: belajar melalui bermain
const SceneMain: React.FC = () => {
  const items = [['✋', 'Menyentuh', 'menyentuh'], ['🧩', 'Mencuba', 'mencuba'], ['🔁', 'Mengulang', 'mengulang']];
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 230, left: 60, right: 60 }}><Title>Anak belajar paling baik melalui <Hl>BERMAIN</Hl></Title></div>
      <div style={{ position: 'absolute', top: 640, left: 110, right: 110, display: 'flex', flexDirection: 'column', gap: 40 }}>
        {items.map(([e, n, w], i) => (
          <Card key={n} delay={at(1, w, 1) - 0.1} style={{ display: 'flex', alignItems: 'center', gap: 30, padding: '26px 40px' }}>
            <span style={{ fontSize: 110, lineHeight: 1 }}>{e}</span>
            <span style={{ fontSize: 76, fontWeight: 800 }}>{n}</span>
            <span style={{ marginLeft: 'auto', width: 78, height: 78, borderRadius: '50%', background: ['#ff7eb3', '#3d8bff', '#2ec27e'][i], color: '#fff', display: 'grid', placeItems: 'center', fontSize: 46, fontWeight: 800 }}>{i + 1}</span>
          </Card>
        ))}
      </div>
      <Source>American Academy of Pediatrics, 2018</Source>
    </AbsoluteFill>
  );
};

// Babak 3: pujian pada usaha
const ScenePuji: React.FC = () => (
  <AbsoluteFill>
    <div style={{ position: 'absolute', top: 230, left: 60, right: 60 }}><Title>Puji <Hl>USAHA</Hl> anak 💛</Title></div>
    <div style={{ position: 'absolute', top: 560, left: 90, right: 90 }}>
      <Card delay={0.5} style={{ fontSize: 64, fontWeight: 800, textAlign: 'center', borderRadius: 50, position: 'relative' }}>
        “Wah, kamu cuba bersungguh-sungguh!” 💪
        <div style={{ position: 'absolute', bottom: -40, left: 180, width: 0, height: 0, borderLeft: '40px solid transparent', borderRight: '40px solid transparent', borderTop: '44px solid #fff' }} />
      </Card>
    </div>
    <Pop delay={at(2, 'berani', 2) - 0.3} style={{ position: 'absolute', top: 980, left: 0, right: 0, textAlign: 'center' }}>
      <div style={{ fontSize: 120 }}>⬇️</div>
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 72, color: '#fff' }}>Anak lebih <Hl bg="#7cf0b0">berani mencuba</Hl> 🚀</div>
    </Pop>
    <Source>Mueller &amp; Dweck, 1998</Source>
  </AbsoluteFill>
);

// Babak 4: masa skrin — kualiti
const SceneSkrin: React.FC = () => {
  const f = useCurrentFrame();
  const tWho = at(4, 'WHO', 3), tKual = at(4, 'kualiti', 3);
  const q = f < sec(tWho - 0.2);
  const hand = (f / FPS) * 120;
  return (
    <AbsoluteFill>
      {q ? (
        <Pop delay={0} style={{ position: 'absolute', top: 700, left: 0, right: 0, textAlign: 'center' }}>
          <div style={{ fontSize: 200 }}>📱</div>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 110, color: '#fff' }}>Masa skrin?</div>
        </Pop>
      ) : (
        <>
          <div style={{ position: 'absolute', top: 260, left: 0, right: 0 }}><Title delay={tWho}>Saranan WHO</Title></div>
          <Pop delay={tWho + 0.2} style={{ position: 'absolute', top: 470, left: 290, width: 500, height: 500 }}>
            <div style={{ width: 500, height: 500, borderRadius: '50%', background: '#fff', boxShadow: '0 20px 50px #0007, inset 0 0 0 22px #ffd23f', position: 'relative' }}>
              <div style={{ position: 'absolute', left: 245, top: 90, width: 10, height: 170, background: INK, borderRadius: 6, transformOrigin: '5px 160px', transform: `rotate(${hand}deg)` }} />
              <div style={{ position: 'absolute', left: 240, top: 150, width: 20, height: 110, background: '#ff5d5d', borderRadius: 6, transformOrigin: '10px 100px', transform: `rotate(${hand / 12}deg)` }} />
              <div style={{ position: 'absolute', left: 230, top: 230, width: 40, height: 40, borderRadius: '50%', background: INK }} />
            </div>
          </Pop>
          <Pop delay={tWho + 0.8} style={{ position: 'absolute', top: 1010, left: 0, right: 0, textAlign: 'center', fontFamily: FONT, color: '#fff' }}>
            <div style={{ fontWeight: 800, fontSize: 96 }}>≤ <Hl>1 jam</Hl> sehari</div>
            <div style={{ fontWeight: 700, fontSize: 52, opacity: 0.95 }}>untuk anak 3–4 tahun</div>
          </Pop>
          <Pop delay={tKual - 0.4} style={{ position: 'absolute', top: 1260, left: 0, right: 0, textAlign: 'center' }}>
            <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 78, color: INK, background: '#7cf0b0', padding: '10px 40px', borderRadius: 30, display: 'inline-block', transform: 'rotate(-2deg)', boxShadow: '0 12px 0 #0004' }}>Yang penting: KUALITI ✨</span>
          </Pop>
          <Source delay={tWho + 0.5}>Pertubuhan Kesihatan Sedunia (WHO), 2019</Source>
        </>
      )}
    </AbsoluteFill>
  );
};

// ---------- mockup peranti ----------
const Clip: React.FC<{ src: string; delay?: number; freezeAt?: number }> = ({ src, delay = 0, freezeAt }) => {
  const f = useCurrentFrame();
  const v = <OffthreadVideo src={staticFile(`klip/${src}.mp4`)} muted style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} />;
  if (freezeAt !== undefined) return <Freeze frame={sec(freezeAt)}>{v}</Freeze>;
  if (f < sec(delay)) return <Freeze frame={0}>{v}</Freeze>;
  return <Sequence from={sec(delay)} layout="none">{v}</Sequence>;
};
const Phone: React.FC<{ w: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ w, children, style }) => (
  <div style={{ position: 'absolute', width: w, height: w * (1168 / 540) + w * 0.06, borderRadius: w * 0.13, background: '#111', padding: w * 0.03, boxShadow: '0 30px 80px rgba(0,0,0,.55), 0 0 0 5px #ffffff22', ...style }}>
    <div style={{ width: '100%', height: '100%', borderRadius: w * 0.1, overflow: 'hidden', background: '#fff', position: 'relative' }}>{children}
      <div style={{ position: 'absolute', top: w * 0.025, left: '50%', transform: 'translateX(-50%)', width: w * 0.28, height: w * 0.07, borderRadius: 99, background: '#111' }} />
    </div>
  </div>
);
const Tablet: React.FC<{ w: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ w, children, style }) => (
  <div style={{ position: 'absolute', width: w, height: w * (820 / 1180) + w * 0.06, borderRadius: w * 0.05, background: '#1b1b22', padding: w * 0.03, boxShadow: '0 30px 80px rgba(0,0,0,.55), 0 0 0 5px #ffffff22', ...style }}>
    <div style={{ width: '100%', height: '100%', borderRadius: w * 0.02, overflow: 'hidden', background: '#fff' }}>{children}</div>
  </div>
);
const Laptop: React.FC<{ w: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ w, children, style }) => {
  const sh = w * (900 / 1440);
  return (
    <div style={{ position: 'absolute', width: w * 1.16, ...style }}>
      <div style={{ margin: '0 auto', width: w + w * 0.05, height: sh + w * 0.05, background: '#1b1b22', borderRadius: `${w * 0.03}px ${w * 0.03}px 6px 6px`, padding: w * 0.025, boxShadow: '0 20px 60px rgba(0,0,0,.5)' }}>
        <div style={{ width: '100%', height: '100%', overflow: 'hidden', background: '#fff', borderRadius: 4 }}>{children}</div>
      </div>
      <div style={{ height: w * 0.045, background: 'linear-gradient(#d9d9e3,#a9a9b8)', borderRadius: `0 0 ${w * 0.05}px ${w * 0.05}px`, boxShadow: '0 18px 40px rgba(0,0,0,.45)' }}>
        <div style={{ width: w * 0.16, height: w * 0.015, margin: '0 auto', background: '#8f8fa0', borderRadius: '0 0 12px 12px' }} />
      </div>
    </div>
  );
};
const Enter: React.FC<{ delay?: number; children: React.ReactNode; dx?: number; dy?: number }> = ({ delay = 0, children, dx = 0, dy = 260 }) => {
  const k = usePop(delay, 15);
  return <AbsoluteFill style={{ transform: `translate(${(1 - k) * dx}px, ${(1 - k) * dy}px)`, opacity: Math.min(1, k * 1.5) }}>{children}</AbsoluteFill>;
};
const Tag: React.FC<{ children: React.ReactNode; delay?: number; top?: number }> = ({ children, delay = 0, top = 200 }) => (
  <Pop delay={delay} style={{ position: 'absolute', top, left: 0, right: 0, textAlign: 'center' }}>
    <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 60, color: INK, background: '#fff', padding: '12px 38px', borderRadius: 999, boxShadow: '0 12px 30px #0006', display: 'inline-block' }}>{children}</span>
  </Pop>
);

const LETTERS: [string, string, number][] = [['B', '#ff5d5d', -6], ['I', '#ffb020', 4], ['J', '#2ec27e', -3], ['A', '#3d8bff', 5], ['K', '#9b5cff', -4], ['U', '#ff5fa2', 6]];
const Logo: React.FC<{ delay?: number; size?: number }> = ({ delay = 0, size = 130 }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  return (
    <div style={{ display: 'flex', gap: size * 0.1, justifyContent: 'center' }}>
      {LETTERS.map(([ch, c, r], i) => {
        const k = spring({ frame: f - sec(delay + i * 0.07), fps, config: { damping: 10 } });
        return <i key={i} style={{ fontStyle: 'normal', width: size, height: size * 1.15, borderRadius: size * 0.23, display: 'grid', placeItems: 'center', fontFamily: FONT, fontSize: size * 0.85, fontWeight: 800, color: '#fff', background: c, boxShadow: `inset 0 -${size * 0.09}px 0 #0003, 0 ${size * 0.1}px 0 #0004`, transform: `translateY(${(1 - k) * -400}px) rotate(${r}deg)`, opacity: Math.min(1, k * 2) }}>{ch}</i>;
      })}
    </div>
  );
};

// Babak 5: "Sebab itu kami bina Bijaku"
const SceneLogo: React.FC = () => (
  <AbsoluteFill>
    <div style={{ position: 'absolute', top: 170, left: 0, right: 0 }}><Logo delay={0.2} /></div>
    <Pop delay={0.8} style={{ position: 'absolute', top: 360, left: 0, right: 0, textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 46, color: '#fff' }}>🌹 oleh Mawar Ikhlas Digital</Pop>
    <Enter delay={0.4}><Phone w={520} style={{ left: 280, top: 470 }}><Clip src="utama" /></Phone></Enter>
  </AbsoluteFill>
);
// Babak 6: Makmal (telefon) — sentuh & cuba sendiri
const SceneMakmal: React.FC = () => (
  <AbsoluteFill>
    <Tag delay={0.1}>🧪 Makmal Cilik</Tag>
    <Enter delay={0}><Phone w={560} style={{ left: 260, top: 330 }}><Clip src="makmal" delay={3.4} /></Phone></Enter>
    <Pop delay={at(6, 'arahan', 5)} style={{ position: 'absolute', left: 40, top: 1180 }}>
      <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 44, background: '#ffd23f', color: INK, padding: '10px 24px', borderRadius: 999, display: 'inline-block', transform: 'rotate(-4deg)', boxShadow: '0 10px 0 #0004' }}>🔊 Arahan bersuara BM</span>
    </Pop>
  </AbsoluteFill>
);
// Babak 7: ABC (tablet) — salah? tiada hukuman
const SceneABC: React.FC = () => (
  <AbsoluteFill>
    <Tag delay={0.1}>🔤 ABC Ceria</Tag>
    <Enter delay={0} dx={-500} dy={0}><Tablet w={1000} style={{ left: 40, top: 420 }}><Clip src="abc" /></Tablet></Enter>
    <Pop delay={at(7, 'Tiada', 6)} style={{ position: 'absolute', top: 1220, left: 0, right: 0, textAlign: 'center' }}>
      <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 62, background: '#7cf0b0', color: INK, padding: '10px 34px', borderRadius: 26, display: 'inline-block', boxShadow: '0 12px 0 #0004' }}>🤗 Tiada hukuman</span>
    </Pop>
  </AbsoluteFill>
);
// Babak 8: Ruang Ibu Bapa (laptop) + Laluan Bijak (telefon)
const SceneIbuBapa: React.FC = () => {
  const tL = at(8, 'Laluan', 7);
  return (
    <AbsoluteFill>
      <Tag delay={0.1}>⏰ Had masa harian</Tag>
      <Enter delay={0} dy={300}><Laptop w={880} style={{ left: 30, top: 470 }}><Clip src="ibubapa" /></Laptop></Enter>
      <Enter delay={tL - 0.2} dx={600} dy={0}><Phone w={330} style={{ left: 700, top: 760 }}><Clip src="laluan" delay={tL} /></Phone></Enter>
      <Pop delay={tL} style={{ position: 'absolute', left: 50, top: 1220 }}>
        <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 50, background: '#ffd23f', color: INK, padding: '10px 26px', borderRadius: 999, display: 'inline-block', transform: 'rotate(-3deg)', boxShadow: '0 10px 0 #0004' }}>🧭 Laluan Bijak: 10–15 minit</span>
      </Pop>
    </AbsoluteFill>
  );
};
// Babak 9: penutup — 3 peranti, harga, domain, CTA
const SceneAkhir: React.FC = () => {
  const f = useCurrentFrame();
  const tHarga = at(9, 'kini', 8), tCta = at(9, 'Tekan', 8);
  const pulse = 1 + 0.05 * Math.sin(f / 4);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 110, left: 0, right: 0 }}><Logo delay={0} size={110} /></div>
      <Pop delay={0.4} style={{ position: 'absolute', top: 265, left: 0, right: 0, textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 42, color: '#ffd23f' }}>Aplikasi belajar anak 3–6 tahun · Bahasa Melayu</Pop>
      <Enter delay={0.1} dy={200}><Laptop w={640} style={{ left: 170, top: 380 }}><Clip src="ibubapa" freezeAt={5.5} /></Laptop></Enter>
      <Enter delay={0.3} dx={-400} dy={0}><Tablet w={470} style={{ left: 30, top: 610 }}><Clip src="abc" freezeAt={5.6} /></Tablet></Enter>
      <Enter delay={0.5} dx={400} dy={0}><Phone w={240} style={{ left: 800, top: 520 }}><Clip src="makmal" freezeAt={4.6} /></Phone></Enter>
      <Pop delay={0.2} style={{ position: 'absolute', top: 1060, left: 170, right: 170 }}>
        <div style={{ background: '#fff', borderRadius: 40, padding: '24px 30px', textAlign: 'center', fontFamily: FONT, color: INK, boxShadow: '0 20px 50px #0008', border: '6px solid #ffd23f' }}>
          <div style={{ fontSize: 40, fontWeight: 700 }}>Harga biasa <s style={{ textDecorationColor: '#e03131', textDecorationThickness: 5 }}>RM29</s></div>
          <div style={{ fontSize: 120, fontWeight: 800, lineHeight: 1, transform: `scale(${f >= sec(tHarga) ? spring({ frame: f - sec(tHarga), fps: FPS, config: { damping: 8 } }) * 0.15 + 0.85 : 0.85})` }}>RM19</div>
          <div style={{ fontSize: 36, fontWeight: 700 }}>sekali bayar · promosi pelancaran</div>
        </div>
      </Pop>
      <Pop delay={tCta - 0.3} style={{ position: 'absolute', top: 1405, left: 0, right: 0, textAlign: 'center' }}>
        <div style={{ display: 'inline-block', fontFamily: FONT, fontWeight: 800, fontSize: 64, background: '#2ec27e', color: '#fff', padding: '18px 54px', borderRadius: 999, boxShadow: '0 12px 0 #158048', transform: `scale(${pulse})` }}>Tekan Learn More 👇</div>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 54, color: '#fff', marginTop: 22 }}>🌐 bijaku.online</div>
      </Pop>
    </AbsoluteFill>
  );
};

const SCENE_COMPS = [SceneOtak, SceneMain, ScenePuji, SceneSkrin, SceneLogo, SceneMakmal, SceneABC, SceneIbuBapa, SceneAkhir];

// ---------- audio ----------
const SPEECH = SEGS.map((s) => [s.start, s.end]);
const musicVol = (frame: number) => {
  const t = frame / FPS;
  const talking = SPEECH.some(([a, b]) => t > a - 0.25 && t < b + 0.25);
  const fadeOut = interpolate(t, [TOTAL - 2.5, TOTAL], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeIn = interpolate(t, [0, 0.6], [0, 1], { extrapolateRight: 'clamp' });
  return (talking ? 0.09 : 0.26) * fadeOut * fadeIn;
};
const POPS: [number, number][] = [[5, 3.4 + 1.55], [5, 3.4 + 3.2], [6, 2.45], [6, 5.4], [7, 1.65]]; // [babak, saat dalam babak]

export const Iklan2: React.FC = () => (
  <AbsoluteFill style={{ background: '#1d1546' }}>
    <style>{fontFace}</style>
    {SCENES.map((sc, k) => {
      const C = SCENE_COMPS[k];
      return (
        <Sequence key={k} from={sec(sc.start)} durationInFrames={sec(sc.end) - sec(sc.start)}>
          <Bg tone={k < 4 ? 'ilmu' : 'apl'} />
          <C />
        </Sequence>
      );
    })}
    <Subs />
    <Audio src={staticFile('music.wav')} volume={musicVol} />
    {SEGS.map((s, i) => (
      <Sequence key={'vo' + i} from={sec(s.start)}><Audio src={staticFile(s.f)} volume={1} /></Sequence>
    ))}
    <Sequence from={sec(SEGS[6].end + 0.15)}><Audio src={staticFile('app/hebat.mp3')} volume={0.85} /></Sequence>
    {POPS.map(([k, t], i) => <Sequence key={'p' + i} from={sec(SCENES[k].start + t)}><Audio src={staticFile('app/pop.wav')} volume={0.5} /></Sequence>)}
  </AbsoluteFill>
);
