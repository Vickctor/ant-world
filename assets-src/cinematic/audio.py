"""Original score and foley, synthesised; every cue sits on a story event. 48 kHz stereo, 15.0 s."""
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
SR=48000; N=15*SR; R=np.random.default_rng(42); TAU=2*np.pi
def T(d): return np.arange(int(d*SR))/SR
def bp(x,a,b,o=2): return sosfilt(butter(o,[a,min(b,23000)],'band',fs=SR,output='sos'),x)
def lp(x,f,o=2): return sosfilt(butter(o,f,'low',fs=SR,output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f,'high',fs=SR,output='sos'),x)
def noise(d): return R.standard_normal(int(d*SR))
def swept(x,fc,q=1.2):      # time-varying state-variable band-pass
    y=np.empty_like(x); l=b=0.; f=2*np.sin(np.pi*np.minimum(fc,9000)/SR); d=1/q
    for i in range(len(x)): h=x[i]-l-d*b; b+=f[i]*h; l+=f[i]*b; y[i]=b
    return y
class Bus:
    def __init__(s): s.b=np.zeros((N+4*SR,2))
    def add(s,x,t,g=1.,pan=0.,pan2=None):
        i=int(max(t,0)*SR); x=x[:len(s.b)-i]; p=np.linspace(pan,pan if pan2 is None else pan2,len(x)); a=(p+1)*np.pi/4; s.b[i:i+len(x)]+=np.c_[x*np.cos(a),x*np.sin(a)]*g*1.2
def ir(d,dark,seed): 
    r=np.random.default_rng(seed); n=int(d*SR); e=np.exp(-6.2*np.arange(n)/n); x=np.stack([lp(r.standard_normal(n),dark)*e for _ in(0,1)],1); return x/np.sqrt((x**2).sum(0))
def rev(b,d,dark,seed): I=ir(d,dark,seed); return np.stack([fftconvolve(b[:,c],I[:,c])[:len(b)] for c in(0,1)],1)
drum,mus,fx,amb=Bus(),Bus(),Bus(),Bus()
def taiko(f=62,d=.9,hard=1.): t=T(d); p=TAU*np.cumsum(f*(1+1.6*np.exp(-t*38)))/SR; return np.tanh((np.sin(p)*np.exp(-t*6.2)+.45*np.sin(1.59*p)*np.exp(-t*12))*1.6)+bp(noise(d),300,3200)*np.exp(-t*55)*.5*hard
def boom(d=2.6,f=38): t=T(d); p=TAU*np.cumsum(f*(1+2.4*np.exp(-t*22)))/SR; return np.tanh(2.2*np.sin(p)*np.exp(-t*2.1))+lp(noise(d),240)*np.exp(-t*7)*1.6+bp(noise(d),900,7000)*np.exp(-t*30)*.35
def saws(f,d,n=5,det=.006): t=T(d); return sum(2*((f*(1+det*(k-(n-1)/2)/(n/2))*t+R.random())%1)-1 for k in range(n))/n
def braam(f,d=1.7): t=T(d); e=np.minimum(1,t/.03)*np.exp(-t*1.7); x=saws(f,d,7,.012)+.8*saws(f*2,d,5,.01)+.5*saws(f*1.5,d,5,.01)+.9*np.sin(TAU*f/2*t); y=swept(x,140+1900*e**1.3,.9)+.6*lp(x,220); return np.tanh(y*1.9*e)
def spic(f,d=.17,br=2600): t=T(d); return lp(saws(f,d,4,.005)+.3*bp(noise(d),1500,6000),br)*np.minimum(1,t/.004)*np.exp(-t*17)
def pad(fs,d,a=.5,r=.6,br=1500,vib=.003):
    t=T(d); o=np.zeros((len(t),2))
    for f in fs:
        for c in(0,1):
            for k in range(3): ph=TAU*np.cumsum(f*(1+vib*np.sin(TAU*(4.6+.3*k)*t+k+c)+.003*(k-1)))/SR; o[:,c]+=(np.sin(ph)+.5*np.sin(2*ph)+.33*np.sin(3*ph)+.22*np.sin(4*ph)+.14*np.sin(5*ph)+.1*np.sin(6*ph))/len(fs)
    o=np.stack([lp(o[:,c],br) for c in(0,1)],1); return o*(np.minimum(1,t/a)*np.minimum(1,(d-t)/r))[:,None]
def st(bus,x,t,g): i=int(t*SR); bus.b[i:i+len(x)]+=x*g
def choir(fs,d,a=.4,r=.5):
    x=pad(fs,d,a,r,5000,.006); return np.stack([bp(x[:,c],550,820)*1.5+bp(x[:,c],1000,1300)*.9+bp(x[:,c],2500,3100)*.5+.15*x[:,c] for c in(0,1)],1)
def whoosh(d,f0,f1,f2,pk=.5,q=1.1): t=T(d)/d; fc=np.interp(t,[0,pk,1],[f0,f1,f2]); e=np.where(t<pk,(t/pk)**2.2,((1-t)/(1-pk))**1.6); return swept(noise(d),fc,q)*e
def click(f,d=.02): t=T(d); return (np.sin(TAU*f*t)+.7*bp(noise(d),f*.6,min(f*2,20000)))*np.exp(-t*380)
D=lambda s:36.708*2**(s/12)   # semitones above D1
# ------------ score ------------
st(mus,pad([D(12),D(19),D(24)],2.3,.05,.4,700),0,.30); mus.add(braam(D(0),2.),.09,.55); drum.add(boom(2.2,40),.10,.8)
for i in range(15): drum.add(hp(click(5200+900*(i%2),.03),3000),.25+i*.125,.05+.012*i,(-1)**i*.5)
mus.add(whoosh(1.5,180,3200,3500,.985,2.),.52,.30); st(mus,pad([D(24),D(25)],1.3,1.1,.05,1800),.72,.20)      # semitone dread before the shadow
os_=[0,0,3,0,5,0,3,7,0,0,3,0,8,7,5,3]
for i in range(20):
    t=2+i*.125; s=os_[i%16]; mus.add(spic(D(24+s)),t,.42+(i%4==0)*.18,-.35); mus.add(spic(D(36+s),.14,3800),t,.17,.4); mus.add(spic(D(12+(0 if s<5 else 0)),.2,900),t,.34)
    if i%4==0: drum.add(taiko(60),t,.62)
    elif i%8 in(3,6): drum.add(taiko(88,.6),t,.40,.35)
    else: drum.add(taiko(140,.25,.6),t,.13,-.5+.1*(i%8))
for k in range(5): drum.add(taiko(105+8*k,.4),4.0+k*.1,.22+.07*k,-.4+.2*k)
drum.add(boom(2.8,36),4.5,1.0); mus.add(braam(D(1),1.8),4.5,.75); mus.add(braam(D(0),1.6),5.25,.62)
st(mus,pad([D(25),D(26),D(31.5),D(37)],1.55,1.2,.06,2600,.012),4.5,.30)
# bullet time: the floor drops out; a held breath, a heart, glass harmonics
drum.add(boom(3.,33),6.0,.9); st(mus,pad([D(0),D(12)],3.1,.4,.5,260),6.05,.55); st(mus,choir([D(36),D(43),D(48),D(51)],2.75,.9,.35),6.15,.55); 
for t in(6.55,7.30,8.0): drum.add(lp(taiko(46,.5,.1),150),t,1.0); drum.add(lp(taiko(42,.45,.1),140),t+.17,.62)
for i,s in enumerate([60,63,67,72,75]): x=T(2.2); mus.add(np.sin(TAU*D(s)*x)*np.exp(-x*1.7)+.4*np.sin(TAU*D(s)*2.76*x)*np.exp(-x*4),6.7+i*.32,.075,(-1)**i*.6)
mus.add(whoosh(1.3,150,4500,4800,.99,2.),7.72,.42)
for i in range(6): drum.add(taiko(70+9*i,.3),8.5+i*.0833,.25+.1*i)
# the colony answers
for i in range(16):
    t=9+i*.125; ch=[0,0,0,0,-4,-4,-2,-2][i//2]; s=os_[i]; mus.add(spic(D(24+s+(0 if ch==0 else ch)),.17,3400),t,.50,-.4); mus.add(spic(D(36+s+(0 if ch==0 else ch)),.15,5000),t,.26,.45); mus.add(spic(D(12+ch),.22,1000),t,.45)
    drum.add(taiko(58),t,.72) if i%4==0 else drum.add(taiko(84,.6),t,.46,.3 if i%2 else -.3); drum.add(hp(noise(.05)*np.exp(-T(.05)*90),6000),t,.07,.2)
drum.add(boom(2.4,37),9.,1.)
for t0,d,root in((9.,1.,0),(10.,.5,-4),(10.5,.56,-2)): st(mus,choir([D(24+root),D(31+root),D(36+root),D(39+root if root==0 else 40+root)],d+.12,.05,.12),t0,.85); mus.add(braam(D(12+root),d+.3),t0,.42)
for t0,d,s in((9.,.75,24),(9.75,.25,27),(10.,.5,31),(10.5,.52,34)): x=T(d+.08); e=np.minimum(1,x/.03)*np.minimum(1,(d+.08-x)/.07); mus.add(np.tanh(lp(saws(D(s+12),d+.08,6,.007),2300)*1.7)*e,t0,.36,.1)
# dive: everything is dragged down with the camera
drum.add(boom(2.2,35),11.,.7); x=T(2.1); g=np.exp(-x*.62); mus.add(np.tanh(lp(sum(2*((np.cumsum(D(36+k)*g)/SR+R.random())%1)-1 for k in(0,.12,7,12.1))/3,1500))*np.minimum(1,(2.1-x)/.25),11.,.30)
for i in range(13): drum.add(lp(taiko(64-1.5*i,.5),2200*.82**i+120),11+i*.125+.02*i*0,.55*(.95**i),(-1)**i*.25)
mus.add(whoosh(.9,300,2600,3000,.98,1.6),12.12,.22)
# the queen: D minor opens into D major
st(mus,pad([D(0),D(12),D(19)],2.4,.10,.3,420),13.,.50); st(mus,pad([D(24),D(28),D(31),D(36)],2.3,.25,.3,2200),13.,.52); st(mus,choir([D(36),D(40),D(43),D(48)],2.2,.35,.35),13.05,.75)
for t,s in((13.,48),(13.25,52),(13.5,55),(13.75,60),(14.,64),(14.5,67)): x=T(1.8); mus.add((np.sin(TAU*D(s)*x)+.3*np.sin(TAU*D(s)*3.01*x)*np.exp(-x*5))*np.exp(-x*2.3),t,.16,.3*np.sin(s))
drum.add(lp(boom(2.2,37),500),13.,.55); drum.add(taiko(55,.9,.3),14.,.45); drum.add(boom(1.2,34),14.5,.75); mus.add(braam(D(0),.7)*.6,14.5,.35)
# ------------ foley ------------
def forest(d): t=T(d); return np.stack([bp(noise(d),250,1800,1)*(.6+.4*np.sin(t*.9+c)) for c in(0,1)],1)*.05
st(amb,forest(11.3)*np.minimum(1,(11.3-T(11.3))/.5)[:,None],0,.9)
for t,f in((.45,4100),(.62,4600),(1.7,3700),(5.9,4300)): x=T(.16); amb.add(np.sin(TAU*np.cumsum(f+700*np.sin(TAU*17*x))/SR)*np.sin(np.pi*x/.16)**2,t,.035,.7)
for dt,f in((0,2100),(.006,3300),(.016,1500)): fx.add(click(f,.05),.11+dt,.85,-.1); 
fx.add(bp(noise(.12),900,9000)*np.exp(-T(.12)*45),.11,.5,.1); fx.add(taiko(120,.25,1.),.11,.55)
def skitter(t0,d,rate,g,lo=2500,hi=7500,p0=-.4,p1=.4,slow=1.):
    n=int(d*rate)
    for i in range(n): u=(i+R.uniform(-.25,.25))/n; f=np.exp(R.uniform(np.log(lo),np.log(hi))); fx.add(click(f,.018*slow)*R.uniform(.35,1),t0+max(0,u)*d,g,np.clip(p0+(p1-p0)*u+R.normal(0,.2),-1,1))
def grit(t0,d,g,pan=0,f=(1200,9000)): x=bp(noise(d),*f); e=np.zeros(len(x)); k=R.integers(0,len(x),int(d*420)); e[k]=R.random(len(k))**3; e=fftconvolve(e,np.exp(-T(.012)*500))[:len(x)]; fx.add(x*e*np.minimum(1,(d-T(d))/.1),t0,g,pan)
skitter(.95,1.,18,.10); fx.add(whoosh(1.0,60,190,70,.45,.8),1.02,1.7,.8,-.8); fx.add(lp(noise(.9),110)*np.sin(np.pi*T(.9)/.9),1.05,1.5); fx.add(whoosh(.28,500,3800,900,.8),1.78,.55,-.6,.6)
skitter(2.,2.5,6.7*6,.30,1800,6500,-.1,.1); skitter(2.,2.5,75,.09); fx.add(whoosh(2.6,240,900,380,.5,.6),2.,.55,-.3,.3)
for t,p in((2.35,-1),(2.72,1),(3.05,-1),(3.36,1),(3.62,1),(3.95,-1),(4.22,1)): fx.add(whoosh(.30,350,2400,300,.45),t-.13,.42,p*.95,p*.2)
grit(2.,2.5,.8); grit(4.5,.5,1.4,.2)
for i,a in enumerate((.12,.22,.34,.46)): fx.add(boom(1.,58)*.8,4.5+a,.55,(-.5,.5)[i%2]); grit(4.5+a,.45,1.8,(-.5,.5)[i%2]); fx.add(bp(noise(.09),500,5000)*np.exp(-T(.09)*60),4.5+a,.6)
def hiss(d,f=1.): x=T(d)/d; h=swept(noise(d),(2600+1500*np.sin(np.pi*x))*f,1.6)*(1+.5*np.sign(np.sin(TAU*46*T(d))))*np.sin(np.pi*x)**.6; return h+.8*np.tanh(3*bp(saws(58,d,3,.02)*(1+.6*np.sin(TAU*23*T(d))),90,700))*np.sin(np.pi*x)
fx.add(hiss(.85),5.18,.42,-.1); fx.add(whoosh(.34,200,3600,500,.7),5.98,.95,-.4,.2); grit(6.05,.35,1.6); 
fx.add(np.interp(np.linspace(0,.8,int(2.3*SR)),np.arange(int(.85*SR))/SR,hiss(.85,.8)),6.35,.35,-.3,.4); fx.add(whoosh(2.2,900,140,90,.06,.8),6.27,.7)        # time stretches
for i in range(26): fx.add(click(R.uniform(900,2600),.06)*.5,6.5+R.random()*1.9,.12,R.uniform(-.9,.9))
fx.add(whoosh(.55,90,2600,900,.88),8.42,1.1,.6,-.2); fx.add(boom(1.6,48),8.97,.8); fx.add(hiss(1.0,1.1),9.15,.40,.2); fx.add(hiss(.7,1.25),10.2,.40,-.2)
skitter(9.,2.,190,.13,1500,8000,-.9,.9); skitter(9.,2.,60,.28,1000,4000,.6,-.6); grit(9.,2.,1.3); fx.add(bp(noise(2.),700,5200)*(.6+.4*np.sin(TAU*7*T(2.)))*np.minimum(1,(2-T(2.))/.2),9.,.14)
for t in np.linspace(9.,10.6,9): fx.add(boom(.6,66)*.6,t+.02,.30,R.uniform(-.6,.6))
fx.add(whoosh(.75,300,3300,700,.72),11.,.75,-.5,.4); d=1.6; x=T(d); fx.add(swept(noise(d),520+260*np.sin(TAU*1.7*x)+500*(x/d)**2,1.)*np.minimum(1,x/.15)*np.minimum(1,(d-x)/.15),11.48,.85,-.3,.3); fx.add(lp(noise(1.7),95)*np.minimum(1,(1.7-T(1.7))/.3),11.45,1.6); 
for t in(11.55,11.78,11.98,12.2,12.38,12.55,12.72,12.85): fx.add(whoosh(.2,400,2000,300,.45),t-.08,.45,R.choice([-1,1])*.9,0)
skitter(11.5,1.5,70,.13,1200,4500); skitter(13.1,1.7,26,.07,1500,5000,-.7,.7); fx.add(lp(noise(2.),160)*np.minimum(1,T(2.)/.2),13.,.35)
for i in range(16): fx.add(click(R.uniform(1800,3800),.03),14.05+abs(R.normal(0,.2)),.09,R.uniform(-.9,.9))      # the attendants look up together
# ------------ mix ------------
hall=rev(mus.b,2.8,5200,1); room=rev(drum.b,1.7,3800,2); air=rev(fx.b,.9,7000,3); cave=rev(fx.b,2.6,2600,4)
tt=np.arange(len(fx.b))/SR; cw=np.clip((tt-11.35)/.3,0,1)[:,None]; sl=(np.clip((tt-6.2)/.2,0,1)*np.clip((8.6-tt)/.2,0,1))[:,None]
m=mus.b*.80+hall*.50; duck=1-.35*np.clip(np.abs(lp(np.abs(drum.b.sum(1)),9)),0,1)[:,None]; y=m*duck*.95+drum.b*.85+room*.34+fx.b*.62+air*.20*(1-cw)+cave*(.55*cw+.45*sl)+amb.b*(1-sl*.8)
y=y[:N]; env=np.interp(np.arange(N)/SR,[0,1.9,2.,4.4,4.5,5.9,6.,6.35,6.6,8.4,8.55,8.95,9.,10.95,11.,12.9,13.,15],[1.,1.,2.0,2.0,1.35,1.35,1.2,.8,.42,.55,.85,.9,1.25,1.25,1.2,1.25,.62,.72]); y=y*env[:,None]; y=np.stack([hp(y[:,c],24) for c in(0,1)],1); y/=np.percentile(np.abs(y),99.6); y=np.tanh(y*.95)/np.tanh(1.35)
e=np.ones(N); k=int(.10*SR); e[-k:]=np.cos(np.linspace(0,np.pi/2,k))**2; e[:48]=np.linspace(0,1,48); y=(y*e[:,None]); y=y/np.abs(y).max()*.93
wavfile.write('out/score.wav',SR,(y*8388607*256).astype('i4')); print('ok',np.sqrt((y**2).mean()))
for a in range(15): print(a,round(float(20*np.log10(np.sqrt((y[a*SR:(a+1)*SR]**2).mean())+1e-9)),1),end=' ')
