import json,subprocess,numpy as np,wave,sys
S=sys.argv[1]; SR=44100; MODE=sys.argv[2]  # 'plan' atau 'mix'
def load(p,ss=None,to=None):
    cmd=['ffmpeg','-v','quiet']+(['-ss',str(ss)] if ss is not None else [])+(['-to',str(to)] if to is not None else [])+['-i',p,'-ac','1','-ar',str(SR),'-f','s16le','-']
    return np.frombuffer(subprocess.run(cmd,capture_output=True).stdout,np.int16).astype(np.float32)/32768
m=json.load(open('audio/ms-MY/manifest.json'))['clips']
def clip(k):
    for kk in (k,k.rstrip('.!?'),k.rstrip('.!?')+'.',k.rstrip('.!?')+'!'):
        if kk in m: return load('audio/ms-MY/'+m[kk])
    raise KeyError(k)
N=[(0.06,3.44),(5.0,9.78),(10.87,16.47),(17.5,23.26),(24.2,28.05),(29.0,33.94),(34.82,37.64)]
nar=[load(f'{S}/vo.mp3',a-0.05,b+0.12) for a,b in N]
ev=[]; T={}
t=0.35
def seq(name,x,gap,g=1.0,fx=False):
    global t
    t+=gap; ev.append((t,x,g,fx)); T[name]=round(t,2); t+=len(x)/SR; T[name+'_end']=round(t,2)
seq('salam',clip('assalamualaikum, kakak!'),0)
seq('n1',nar[0],0.3)
seq('n2',nar[1],0.3)
seq('q1',clip('ini huruf e.'),0.6,0.9); seq('q2',clip('mana satu lagi huruf e?'),0.12,0.9)
seq('tap',clip('huruf e'),0.7,0.95); seq('puji',clip('pandainya, kakak!'),0.12,0.95)
seq('n3',nar[2],0.3)
seq('bunyi',load('audio/sfx/kambing.mp3'),0.9,0.8,True)
seq('n4',nar[3],0.25)
seq('n5',nar[4],0.3)
seq('n6',nar[5],0.3)
seq('rehat',clip('jom rehatkan mata, kakak!'),0.25,0.95)
seq('n7',nar[6],0.4)
T['end']=round(t+2.0,2)
json.dump(T,open(f'{S}/T.json','w')); print(T)
if MODE=='mix':
    L=int(SR*T['end']); voice=np.zeros(L); fxb=np.zeros(L)
    for tt,x,g,isfx in ev:
        b=fxb if isfx else voice; i=int(tt*SR); j=min(L,i+len(x)); b[i:j]+=x[:j-i]*g
    mus=load(f'{S}/music.wav')[:L]; mus=np.pad(mus,(0,L-len(mus)))
    env=np.convolve(np.abs(voice+fxb),np.ones(int(SR*0.05))/int(SR*0.05),'same')
    duck=np.where(env>0.01,0.28,0.75); kk=int(SR*0.3); duck=np.convolve(duck,np.ones(kk)/kk,'same')
    fade=np.ones(L); fl=int(SR*1.5); fade[-fl:]=np.linspace(1,0,fl)
    mix=voice+fxb+mus*duck*0.55*fade
    mix/=max(1,np.abs(mix).max()/0.95)
    w=wave.open(f'{S}/mix.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype(np.int16).tobytes()); w.close()
