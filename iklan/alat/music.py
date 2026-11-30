# Muzik latar ceria asli (tiada hak cipta): ukulele Karplus-Strong + glockenspiel + bass + perkusi ringan
import numpy as np, wave, sys
SR = 44100; BPM = 112; beat = 60 / BPM; DUR = float(sys.argv[2]) if len(sys.argv) > 2 else 44
N = int(SR * DUR); L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)
def midi(n): return 440 * 2 ** ((n - 69) / 12)
def add(sig, t, pan=0.0, gain=1.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if i >= N: return
    s = sig[:j - i] * gain; L[i:j] += s * (1 - pan) ; R[i:j] += s * (1 + pan)
def pluck(f, dur=0.9, damp=0.996):
    n = int(SR * dur); p = max(2, int(SR / f)); buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for k in range(n):
        out[k] = buf[k % p]; buf[k % p] = damp * 0.5 * (buf[k % p] + buf[(k + 1) % p])
    return out * np.linspace(1, 0.6, n)
def glock(f, dur=0.7):
    t = np.arange(int(SR * dur)) / SR
    return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) + 0.15 * np.sin(2 * np.pi * f * 5.4 * t)) * np.exp(-t * 6)
def bass(f, dur):
    t = np.arange(int(SR * dur)) / SR
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 3) * np.minimum(1, t * 200)
def kick():
    t = np.arange(int(SR * 0.25)) / SR; f = 120 * np.exp(-t * 25) + 45
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)
def noise(dur, decay, hp=True):
    x = rng.normal(0, 1, int(SR * dur))
    if hp: x = np.diff(np.concatenate([[0], x]))
    return x * np.exp(-np.arange(len(x)) / SR * decay)
CH = [(60, [60, 64, 67, 72]), (55, [55, 59, 62, 67]), (57, [57, 60, 64, 69]), (53, [53, 57, 60, 65])]  # C G Am F
MEL = [[76, None, 79, 76, 74, None, 72, 74], [74, None, 71, 74, 79, None, 77, 76], [72, None, 76, 77, 79, 81, 79, 76], [77, None, 76, 74, 72, None, 74, None]]
cache = {}
t = 0.0; bar = 0
intro = 2 * 4 * beat  # 2 bar tanpa melodi
while t < DUR:
    root, notes = CH[bar % 4]
    for b8 in range(8):  # strum ukulele corak D-DU-UDU
        tt = t + b8 * beat / 2
        if b8 in (0, 2, 3, 5, 6, 7):
            for s, n in enumerate(notes):
                key = (n, 'p')
                if key not in cache: cache[key] = pluck(midi(n))
                add(cache[key], tt + s * 0.012, pan=-0.25, gain=0.10 if b8 % 2 else 0.14)
    for b4 in range(4):
        tt = t + b4 * beat
        add(bass(midi(root - 24), beat * 0.95), tt, gain=0.35)
        if b4 in (0, 2): add(kick(), tt, gain=0.45)
        if b4 in (1, 3): add(noise(0.18, 22), tt, gain=0.10, pan=0.1)
        for h in (0, 0.5): add(noise(0.05, 80), tt + h * beat, gain=0.035, pan=0.35)
    if t >= intro - 1e-6 and t < DUR - 4 * beat:
        for k, n in enumerate(MEL[bar % 4]):
            if n: add(glock(midi(n)), t + k * beat / 2, pan=0.3, gain=0.16)
    t += 4 * beat; bar += 1
mx = max(np.abs(L).max(), np.abs(R).max()); L /= mx; R /= mx
fade = int(SR * 2.5); env = np.ones(N); env[-fade:] = np.linspace(1, 0, fade); env[:int(SR*0.3)] = np.linspace(0, 1, int(SR*0.3))
st = (np.stack([L * env, R * env], 1) * 0.8 * 32767).astype(np.int16)
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes()); w.close()
print('muzik', DUR, 's')
