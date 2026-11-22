import numpy as np, wave
SR=48000; D=5.0; out=np.zeros(int(SR*D)+SR)
def note(f,t,d,a,br=1.0):
    n=int(SR*d); tt=np.arange(n)/SR; env=np.exp(-tt*9/d)*np.minimum(1,tt*400)
    w=np.sin(2*np.pi*f*tt)+0.4*br*np.sin(4*np.pi*f*tt)+0.15*br*np.sin(6*np.pi*f*tt); i=int(t*SR); out[i:i+n]+=a*w*env
hz=lambda m:440*2**((m-69)/12)
E=60/132/2; bass=[45,None,52,None,45,None,52,None]; mel=[57,None,60,None,59,None,58,None]
k=0;t=0.0
while t<4.8:
    b=bass[k%8]; m=mel[k%8]
    if b: note(hz(b),t,0.18,0.3)
    if m and t>1.0: note(hz(m+12),t,0.13,0.12,1.5)
    k+=1;t+=E
def sweep(t,f0,f1,d,a):  # cartoon slide
    n=int(SR*d); tt=np.arange(n)/SR; f=f0*(f1/f0)**(tt/d); ph=2*np.pi*np.cumsum(f)/SR
    i=int(t*SR); out[i:i+n]+=a*np.sin(ph)*np.sin(np.pi*tt/d)
sweep(0.3,300,700,0.45,0.25)   # antennae rise
sweep(1.05,250,520,0.45,0.22)  # eyes peek
for i,tt in enumerate([1.75,2.05,2.35]): note(1200+i*80,tt,0.05,0.08)  # glance ticks
note(1800,2.3,0.04,0.12)        # blink
sweep(2.55,180,900,0.3,0.35)    # pop up "boing"
w=wave.open('laugh1.wav'); L=np.frombuffer(w.readframes(w.getnframes()),np.int16)/32768
i=int(3.05*SR); seg=out[i:i+len(L)]; seg*=0.4; seg+=1.15*L[:len(seg)]
out=out[:int(SR*D)]; n=int(0.3*SR); out[-n:]*=np.linspace(1,0,n)
out/=np.abs(out).max()/0.89
w=wave.open('sfx5.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out*32767).astype(np.int16).tobytes())
