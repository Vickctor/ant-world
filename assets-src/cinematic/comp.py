"""Finish: depth haze, sun shafts, beam, bloom, anamorphic flare, grade, vignette, grain. comp.py SHOT frames... -> PNG16"""
import sys,os,json,numpy as np,OpenEXR,glob
from scipy.ndimage import gaussian_filter,zoom,map_coordinates
from PIL import Image
OFF=dict(S1=0,S2=48,S3=108,S4=144,S5=216,S6=264,S7=312)
LOOK={ # exposure, haze density/mm, haze start, haze color, shafts, flare, saturation
 'S1':(1.00,.0016,4,(.62,.46,.26),.55,.55,1.02),'S2':(.92,.0026,6,(.66,.50,.28),.60,.6,1.),'S3':(.98,.0026,18,(.64,.49,.28),.65,.6,1.),'S4':(1.02,.0020,17,(.66,.48,.25),.9,.75,1.),'S5':(1.05,.0024,20,(.70,.49,.25),.9,.75,1.),'S6':(1.05,.0022,14,(.60,.44,.26),.3,.3,1.),'S7':(1.02,.0,0,(1,.7,.4),.0,.2,.97)}
def rd(p):
    ch={k if '.' in k else str(q.name())+'.'+k:v for q in OpenEXR.File(p,separate_channels=True).parts for k,v in q.channels.items()}; g=lambda s:np.asarray(next(v.pixels for k,v in ch.items() if k.endswith(s))).astype('f4')
    return np.maximum(np.nan_to_num(np.stack([g('Combined.'+c) for c in 'RGB'],-1)),0),g('Z')
def blur(x,s):
    k=max(1,int(s/2.2)); 
    if k==1: return np.stack([gaussian_filter(x[...,i],s) for i in range(3)],-1)
    h,w=x.shape[:2]; H,W=h//k*k,w//k*k; y=x[:H,:W].reshape(H//k,k,W//k,k,3).mean((1,3)); y=np.stack([gaussian_filter(y[...,i],s/k,mode='nearest') for i in range(3)],-1)
    gy=(np.arange(h)+.5)/k-.5; gx=(np.arange(w)+.5)/k-.5; G=np.meshgrid(gy,gx,indexing='ij'); return np.stack([map_coordinates(y[...,i],G,order=1,mode='nearest') for i in range(3)],-1)
def aces(x):   # filmic curve with hue-preserving desaturation of highlights
    l=x.max(-1,keepdims=True); x=x+(l-x)*np.clip((l-1.2)/7,0,.75); return np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def guided(I,p,r,e):       # edge-aware clean-up of a depth-derived mask
    from scipy.ndimage import uniform_filter as U
    k=2*r+1; mi,mp=U(I,k),U(p,k); a=(U(I*p,k)-mi*mp)/(U(I*I,k)-mi*mi+e); b=mp-a*mi; return U(a,k)*I+U(b,k)
WORK=int(os.environ.get('WORK',2560))
def fit(x,z):
    h,w=z.shape; W=WORK; H=round(W*h/w/2)*2; up=lambda a:np.asarray(Image.fromarray(a).resize((W,H),Image.LANCZOS)); y=np.log1p(x); y=np.stack([up(y[...,i]) for i in range(3)],-1); d=y-blur(y,1.1*W/1600); y=y+np.clip(d*.55,-.12,.12); return np.maximum(np.expm1(y),0),np.asarray(Image.fromarray(z).resize((W,H),Image.BILINEAR))
def comp(shot,f,src,dst):
    x,z=rd(f'{src}/{shot}_{f:03d}.exr'); x,z=fit(x,np.minimum(z,600.)); J=json.load(open(f'{src}/{shot}_{f:03d}.json')); h,w=z.shape; M=np.array(J['M']); lens=J['lens']; ex,dn,z0,hc,sh,fl,sat=LOOK[shot]; hc=np.array(hc); t=J['t']
    s0=w/1920.; yy,xx=np.mgrid[0:h,0:w].astype('f4'); u=(xx-w/2)/w*36/lens; v=-(yy-h/2)/w*36/lens; sd=M[:3,:3].T@np.array(J['sun']); dirn=np.stack([u,v,-np.ones_like(u)],-1); dirn/=np.linalg.norm(dirn,axis=-1,keepdims=True); mu=np.clip(dirn@sd,-1,1)
    z=np.minimum(z,600.); fade=1.
    if shot=='S6': fade=1-ss(8,17,f)          # below ground: no sun, no haze
    if dn and fade>0:
        gg=.72; ph=(1-gg*gg)/(1+gg*gg-2*gg*mu)**1.5*.28+.55; T=np.exp(-dn*np.maximum(z-z0,0)); wp=dirn@M[:3,:3].T*z[...,None]+M[:3,3]
        n=1+.35*np.sin(wp[...,0]*.11+wp[...,2]*.21+t*.8)*np.sin(wp[...,1]*.07+1.3+t*.3); T=T**(n*fade); gl=np.minimum(x.mean(-1),2.)**.45; T=np.clip(guided(gl,gaussian_filter(T,1.5*s0),max(2,int(7*s0)),.004),0,1); x=x*T[...,None]+hc*(1-T)[...,None]*(ph*1.15)[...,None]
    if shot=='S7':                             # the shaft of daylight, ray-marched against depth
        a=np.array([15.5,25,45.]);b=np.array([-.5,-.6,1.]); ax=(b-a)/np.linalg.norm(b-a); q=4; D=dirn[::q,::q]@M[:3,:3].T; Z=z[::q,::q]; acc=np.zeros(Z.shape); O=M[:3,3]; N=36; far=np.minimum(Z/np.maximum(-dirn[::q,::q,2],.3)*0+Z,62)
        for i in range(N):
            s=far*(i+.5)/N; P=O+D*s[...,None]; r=P-a; al=r@ax; rr=np.linalg.norm(r-al[...,None]*ax,axis=-1); R=al*np.tan(np.radians(8.5)); e=ss(1.,.45,rr/np.maximum(R,.1)); th=np.arctan2((r@np.cross(ax,[0,0,1.])),r[...,2]); 
            acc+=e*(1+.45*np.sin(P[...,0]*.55+t*.5)*np.sin(P[...,1]*.4+P[...,2]*.3-t*.3)+.35*np.sin(th*9+rr*.5))*far/N
        G=np.meshgrid(np.arange(h)/q,np.arange(w)/q,indexing='ij'); acc=map_coordinates(gaussian_filter(acc,1.5),G,order=1,mode='nearest'); x=x+acc[...,None]*np.array([1.,.72,.42])*.012
    x=x*ex
    # sun on screen
    vis=0; 
    if sd[2]<-.05: sx=w/2+sd[0]/-sd[2]*lens/36*w; sy=h/2-sd[1]/-sd[2]*lens/36*w
    else: sx=w/2+np.sign(sd[0])*w*1.2; sy=-h*.8
    if sh and fade>0:                          # light shafts streaming from the canopy side
        q=4; br=np.clip(x[::q,::q].mean(-1)-.55,0,2.5)*ss(35,70,gaussian_filter(z,3*s0)[::q,::q]); H2,W2=br.shape; cx,cy=np.clip(sx,-w*1.5,w*2.5)/q,np.clip(sy,-h*4,h*2)/q; Y,X=np.mgrid[0:H2,0:W2].astype('f4'); a=np.zeros_like(br); wt=0; dl=np.hypot(cx-W2/2,cy-H2/2)
        for i in range(48): k=i/47*min(.6,.75*W2/dl); g_=.965**i; a+=g_*map_coordinates(br,[Y+(cy-Y)*k,X+(cx-X)*k],order=1,mode='nearest'); wt+=g_
        a=gaussian_filter(a/wt,2); G=np.meshgrid(np.arange(h)/q,np.arange(w)/q,indexing='ij'); x=x+map_coordinates(a,G,order=1,mode='nearest')[...,None]*np.array([1,.80,.50])*sh*fade*.75
    hi=np.minimum(np.maximum(x-1.15,0),12); b=blur(hi,5*s0)*.20+blur(hi,18*s0)*.14+blur(hi,60*s0)*.10+blur(hi,170*s0)*.08; x=x+b*np.array([1,.90,.76])
    st=np.minimum(np.maximum(x-3.2,0),8).mean(-1); st=gaussian_filter(st,(1.2*s0,0)); st=gaussian_filter(st[:, ::4],(0,60*s0)); st=map_coordinates(st,np.meshgrid(np.arange(h),np.arange(w)/4,indexing='ij'),order=1,mode='nearest'); x=x+st[...,None]*np.array([.45,.62,1.])*.28   # anamorphic streaks
    if fl and shot!='S7' and fade>0:           # veiling glare + ghosts tied to the sun's real position
        d=np.hypot(xx-sx,(yy-sy))/w; x=x+(np.exp(-d/.42)*.16*fl*fade)[...,None]*np.array([1,.74,.44]); 
        if -.6*w<sx<1.6*w and -1.6*h<sy<1.6*h:
            for k,r,c,am in((.45,.035,(.9,.55,.25),.020),(.72,.018,(.35,.7,.5),.026),(1.25,.055,(.35,.45,.8),.014),(1.5,.024,(.9,.4,.3),.020),(1.85,.085,(.4,.6,.45),.010)):
                gx,gy=sx+(w/2-sx)*k,sy+(h/2-sy)*k; e=np.hypot(xx-gx,yy-gy)/w/r; x=x+(ss(1.,.86,e)*(.55+.45*np.clip(e,0,1)**3)*am*fl*fade)[...,None]*np.array(c)
    r2=((xx-w/2)**2+(yy-h/2)**2)/(w/2)**2; x=x*(1/(1+.42*r2)**2)[...,None]
    for c,k in((0,1.0011),(2,.9989)): x[...,c]=map_coordinates(x[...,c],[(yy-h/2)*k+h/2,(xx-w/2)*k+w/2],order=1,mode='nearest')   # lateral CA
    # transitions
    if shot=='S6' and f>=43: x=x+np.array([1.,.66,.34])*ss(44,48,f)*.3
    if shot=='S7' and f<=5: x=x+np.array([1.,.66,.34])*(1-ss(0,5,f))*.4
    if shot=='S1' and f<2: x=x*1.0
    y=aces(x*.92)**(1/2.2); L=(y@np.array([.2126,.7152,.0722]))[...,None]; y=L+(y-L)*(1.06*sat)
    y=y+(1-ss(0,.5,L))*np.array([-.012,.002,.016])+ss(.45,1,L)*np.array([.018,.004,-.022]); y=y+.055*(ss(0,1,y)-y)*2     # teal shadows, warm highlights, soft S
    g_=y[...,1]-np.maximum(y[...,0],y[...,2]); gm=np.clip(g_*3,0,1)[...,None]; y=y*(1-gm*.30)+gm*.30*(L*np.array([1.02,.98,.80]))    # tame neon greens
    if shot=='S7': y=y*(1-ss(45.5,47,f))
    rn=np.random.default_rng(OFF[shot]+f); n=gaussian_filter(rn.standard_normal((h,w)).astype('f4'),.7)*1.9; y=y+(n*(.007+.008*np.clip(1-abs(L[...,0]-.4)*1.6,0,1)))[...,None]*(1 if not(shot=='S7' and f>=47) else 0)
    y=np.clip(y,0,1); out=f'{dst}/{OFF[shot]+f:04d}.png'; Image.fromarray((y*255+rn.random(y.shape)*.999).clip(0,255).astype('u1')).save(out,compress_level=1); return out
if __name__=='__main__':
    src,dst=sys.argv[1:3]; os.makedirs(dst,exist_ok=True)
    for a in sys.argv[3:]:
        s,f=a.split('_'); print(comp(s,int(f),src,dst),flush=True)
