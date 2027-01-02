"""usage: python3 make-editor-sounds.py <out folder>
Makes the editor's own sound effects from noise and sine waves, so there is nobody to credit or ask."""
import numpy as np, subprocess, sys
SR=44100; rng=np.random.default_rng(3); out=sys.argv[1]
def band(x,a,b):
    # soft edges, so it doesn't ring
    f=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(np.fft.rfft(x)/(1+(a/np.maximum(f,1))**4)/(1+(f/b)**4),len(x))
t=lambda s: np.arange(int(s*SR))/SR
def sweep(x,f,q=.9):
    # a state variable filter whose centre moves
    lo=bp=0.; y=np.empty_like(x); g=2*np.sin(np.pi*np.clip(f,20,9000)/SR)
    for i in range(len(x)):
        lo+=g[i]*bp; hi=x[i]-lo-q*bp; bp+=g[i]*hi; y[i]=bp
    return y
def save(n,l,r=None,peak=.8):
    x=np.stack([l,l if r is None else r],1); x=np.tanh(x/np.abs(x).max()*1.4); x*=peak/np.abs(x).max()
    k=int(.004*SR); x[-k:]*=np.linspace(1,0,k)[:,None]; x[:32]*=np.linspace(0,1,32)[:,None]
    subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(SR),"-ac","2","-i","-","-c:a","aac","-b:a","112k",f"{out}/{n}.m4a"],input=x.astype(np.float32).tobytes(),check=True)
phase=lambda f: 2*np.pi*np.cumsum(f)/SR
T=t(.62); u=T/T[-1]; env=np.exp(-((u-.52)/.2)**2); f=500+4200*np.exp(-((u-.52)/.22)**2); n=rng.standard_normal(len(T)); w=sweep(n,f,.7)*env; pan=np.clip(u,0,1)
save("whoosh",w*np.cos(pan*np.pi/2)+w*.3,w*np.sin(pan*np.pi/2)+w*.3)
T=t(1.5); n=rng.standard_normal(len(T)); body=np.sin(phase(38+120*np.exp(-T*22)))*np.exp(-T*4.2); crack=band(n,900,7000)*np.exp(-T*38)*.5; room=band(n,1,420)*np.exp(-T*5)*.55
save("impact",body+crack+room,body+np.roll(crack,90)+np.roll(room,700),.92)
T=t(1.9); save("sub",np.sin(phase(28+92*np.exp(-T*1.9)))*np.minimum(1,T*60)*np.exp(-T*1.1),peak=.85)
T=t(1.714); u=T/T[-1]; n=rng.standard_normal(len(T)); tone=np.sin(phase(180*2**(u*3)))*.25*(.6+.4*np.sin(phase(6+26*u))); r=sweep(n,300+7000*u**2,.5)*.8+tone; save("riser",r*u**2.2,np.roll(r,300)*u**2.2)
T=t(.34); k=np.floor(T*46).astype(int); lv=rng.random(k.max()+1)[k]; fr=(200+2600*rng.random(k.max()+1))[k]; save("glitch",np.sign(np.sin(phase(fr)))*(lv>.42)*lv*np.exp(-T*3),peak=.5)
T=t(.9); save("reverse",(rng.standard_normal(len(T))*.5+np.sin(phase(70+50*T/T[-1]))*.6)*np.exp(-(T[-1]-T)*7))
