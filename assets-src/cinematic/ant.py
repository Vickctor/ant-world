"""Lasius niger worker and queen: parts (joint at origin, +Y forward, +Z up, mm) and rig poses."""
import numpy as np
from sdf import *
CUT,HAIR,EYE=0,1,2
SEED=np.random.default_rng
GOLD=(.62,.42,.2)

def head():
    M=Mesh(); r=SEED(1)
    def f(P):
        A=np.abs(P[...,0]); Q=np.stack([A,P[...,1],P[...,2]],-1)
        d=ell(Q,(0,.44,0),(.43,.5,.33)); d=su(d,ell(Q,(.19,.2,.02),(.25,.25,.27)),.1)
        d=su(d,ell(Q,(.19,.7,-.05),(.2,.25,.2)),.1); d=su(d,ell(Q,(0,.86,-.04),(.23,.17,.15)),.07)
        d=ss(d,ell(Q,(0,-.12,.1),(.14,.12,.4)),.1)                       # occipital notch
        d=su(d,cap(Q,(.105,.6,.29),(.15,.76,.2),.022),.05)               # frontal carinae
        d=ss(d,ell(Q,(.185,.75,.19),(.055,.06,.07)),.03)                 # antennal sockets
        d=d+.010*g(P[...,1]-(.77+.3*A**2),.016)*(P[...,2]>0)*(A<.24)     # clypeal suture
        d=d+.006*g(A,.010)*(P[...,1]>.35)*(P[...,1]<.75)*(P[...,2]>0)    # frontal line
        d=ss(d,ell(Q,(0,1.0,-.2),(.24,.18,.09)),.05)                     # mouth
        return d-.012
    v,t=march(f,(-.62,-.2,-.5),(.62,1.15,.5),.0125)
    M.add(v,t,CUT,sstep(.75,1.,v[:,1])*.35)
    for s in(-1,1):
        u,w=np.meshgrid(np.linspace(0,np.pi,26),np.linspace(0,2*np.pi,40,endpoint=False),indexing='ij')
        V=np.stack([s*.40+np.sin(u)*np.cos(w)*.085,.34+np.cos(u)*.148,.10+np.sin(u)*np.sin(w)*.12],-1).reshape(-1,3)
        i,j=np.meshgrid(np.arange(25),np.arange(40),indexing='ij');i=i.ravel();j=j.ravel();k=(j+1)%40
        F=np.c_[i*40+j,i*40+k,(i+1)*40+k,(i+1)*40+j]; M.add(V,F if s>0 else F[:,::-1],EYE)
        # palps
        V,F=tube([(s*.09,.86,-.2),(s*.16,.93,-.33),(s*.15,1.02,-.42),(s*.12,1.1,-.47)],[.022,.026,.022,.008],10); M.add(V,F,CUT,.8)
    n=lambda c,nn:(1-g(np.abs(c[:,0])-.4,.09)*g(c[:,1]-.34,.16)*g(c[:,2]-.1,.14))
    P,N=scatter(v,t,2600,r,n); hairs(M,P,N,(0,.8,-.2),.05,.0016,r,1.6,.4,.2,HAIR,1,GOLD)      # pubescence
    P,N=scatter(v,t,170,r,lambda c,nn:n(c,nn)*(.3+(nn[:,2]>.1)+2*(c[:,1]>.8))); hairs(M,P,N,(0,.7,0),.15,.0034,r,.35,.5,.2,HAIR,1,GOLD,3)
    return M.done()

def mandible():            # right side (+x), inner margin towards -x
    M=Mesh(); r=SEED(2)
    ol=[(.05,0),(.085,.08),(.10,.2),(.085,.32),(.04,.43),(-.03,.51),(-.13,.565)]
    te=[]; a=np.array((-.13,.565)); b=np.array((-.10,.20)); n=8; inn=np.array((-1,-.12))
    for i in range(n):
        p=a+(b-a)*(i+.55)/n; q=a+(b-a)*(i+1)/n
        te+= [tuple(p)] if i==0 else []
        te+= [tuple(q+inn*(.045-.028*i/n)+(a-b)*.03),tuple(q+(b-a)*.25/n)]
    ol=np.array(ol+te+[(-.05,.12),(-.05,0)],'f4')
    def f(P):
        x=P[...,:2]; d=np.full(x.shape[:-1],1e9,'f4'); s=np.ones_like(d); N=len(ol)
        for i in range(N):
            a=ol[i];b=ol[i-1]; e=b-a; w=x-a; q=w-e*np.clip((w@e)/(e@e),0,1)[...,None]; d=np.minimum(d,(q**2).sum(-1))
            c1=x[...,1]>=a[1]; c2=x[...,1]<b[1]; c3=e[0]*w[...,1]>e[1]*w[...,0]; s=np.where((c1&c2&c3)|(~c1&~c2&~c3),-s,s)
        d=s*np.sqrt(d); zc=-.35*(P[...,1]-.1)**2; th=.058-.05*P[...,1]+.02*(P[...,0]>.03)
        return np.maximum(d,np.abs(P[...,2]-zc)-th)-.006
    v,t=march(f,(-.24,-.03,-.2),(.14,.62,.1),.0065)
    # soften voxel edges
    for _ in range(6):
        acc=np.zeros_like(v);c=np.zeros(len(v))
        for i in range(3):
            np.add.at(acc,t[:,i],v[t[:,(i+1)%3]]); np.add.at(c,t[:,i],1)
        v=v*.5+acc/c[:,None]*.5
    M.add(v,t,CUT,.45-.35*sstep(.35,.55,v[:,1])*(v[:,0]<0))
    P,N=scatter(v,t,70,r); hairs(M,P,N,(0,1,0),.08,.0022,r,1,.3,.2,HAIR,1,GOLD,3); return M.done()

def meso(q=1.):
    M=Mesh(); r=SEED(3)
    def f(P):
        y=P[...,1]; z=P[...,2]; A=np.abs(P[...,0]); Q=np.stack([A,y,z],-1)
        d=ell(P,(0,.36,.08),(.31*q,.32,.27*q)); d=su(d,ell(P,(0,.02,.12*q),(.235*q,.3,.23*q)),.09); d=su(d,ell(P,(0,-.42,0),(.22,.28,.23)),.07)
        d=su(d,cap(P,(0,.5,.06),(0,.72,.1),.13,.085),.08); d=su(d,ell(Q,(.12,.05,-.12),(.15,.52,.14)),.1)
        d=su(d,ell(P,(0,-.66,-.06),(.1,.1,.1)),.08)
        d=d+.022*g(y-.165-.22*(z-.1),.018)+.026*g(y+.15+.1*z,.025)          # pro/mesonotal and metanotal sutures
        d=d+.012*g(z+.03-.12*np.sin(6*y),.014)*(A>.12)                          # pleural suture
        return d
    v,t=march(f,(-.36*q-.04,-.82,-.34),(.36*q+.04,.86,.42*q),.0125); M.add(v,t,CUT,.12*sstep(0,-.2,v[:,2]))
    P,N=scatter(v,t,3200,r); hairs(M,P,N,(0,-1,-.2),.05,.0016,r,1.6,.4,.2,HAIR,1,GOLD)
    P,N=scatter(v,t,110,r,lambda c,n:np.clip(n[:,2],0.02,1)); hairs(M,P,N,(0,-1,0),.17,.0034,r,.3,.5,.2,HAIR,1,GOLD,3); return M.done()

def petiole():
    M=Mesh(); r=SEED(4)
    f=lambda P: su(su(cap(P,(0,.02,0),(0,-.36,-.02),.075),ell(P,(0,-.17,.15),(.15,.055,.2)),.06),ell(P,(0,-.17,.0),(.1,.12,.1)),.05)
    v,t=march(f,(-.25,-.5,-.2),(.25,.15,.42),.0125); M.add(v,t,CUT,.15); P,N=scatter(v,t,40,r); hairs(M,P,N,(0,-1,.3),.1,.003,r,.3,.4,.2,HAIR,1,GOLD,3); return M.done()

def gaster(L=1.5,W=.62,H=.56):
    M=Mesh(); r=SEED(5); E=[.36,.60,.79,.92]
    def f(P):
        u=-P[...,1]/L; d=ell(P,(0,-L*.5,.04),(W,L*.52,H)); d=su(d,ell(P,(0,-L*.36,.05),(W*.98,L*.34,H*.99)),.12)
        for e in E:
            x=(u-e-.05*(P[...,2]/H)**2)*L; d=d+.034*W/.62*np.where(x>0,np.exp(-x/(.14*L)),0)*sstep(0,.018,x)
        return su(d,cap(P,(0,.02,0),(0,-.15,.02),.07),.06)
    h=.0165*(L/1.5)**.6; v,t=march(f,(-W-.08,-L*1.08,-H-.06),(W+.08,.12,H+.14),h); u=-v[:,1]/L
    rim=sum(np.where(u<e+.0,np.exp(-np.maximum(e-u,0)*L/.035),0) for e in E); M.add(v,t,CUT,np.clip(rim*.5+.03,0,.6))
    k=(L*W)/(1.5*.62); P,N=scatter(v,t,int(9000*k),r); hairs(M,P,N,(0,-1,0),.075,.0019,r,1.9,.35,.18,HAIR,1,GOLD)
    P,N=scatter(v,t,int(420*k),r); hairs(M,P,N,(0,-1,0),.18,.0036,r,.45,.6,.2,HAIR,1,GOLD,3); return M.done()

def limb(L,rad,seed,soft=(.25,.4),nh=260,bow=.0,erect=14,sides=18):
    M=Mesh(); r=SEED(seed); n=len(rad); y=np.linspace(0,L,n); V,F=tube([(0,a,bow*np.sin(a/L*np.pi)) for a in y],rad,sides)
    M.add(V,F,CUT,soft[0]+(soft[1]-soft[0])*V[:,1]/L); T=tris(F)
    P,N=scatter(V.astype('f4'),T,nh,r); hairs(M,P,N,(0,1,0),.05,.0017,r,1.4,.3,.2,HAIR,1,GOLD)
    if erect: P,N=scatter(V.astype('f4'),T,erect,r); hairs(M,P,N,(0,1,0),.085,.0028,r,.9,.3,.2,HAIR,1,GOLD,3)
    return M
def tarsus(L,seed):
    M=Mesh(); r=SEED(seed); e=np.r_[0,.46,.64,.77,.87,1.]*L; p=[];q=[]
    for i in range(5):
        a,b=e[i],e[i+1]; w=.030-.0025*i
        p+=[a+.004,a+.3*(b-a),b-.012]; q+=[w*.55,w*.85,w*1.05]
    p.append(L); q.append(.012); V,F=tube([(0,a,-.02*np.sin(a/L*3.14)) for a in p],q,12,1,4); M.add(V,F,CUT,.55); T=tris(F)
    P,N=scatter(V.astype('f4'),T,420,r); hairs(M,P,N,(0,1,0),.055,.0016,r,.9,.2,.2,HAIR,1,GOLD)
    for s in(-1,1): V,F=tube([(0,L-.01,0),(s*.03,L+.03,.012),(s*.045,L+.075,-.004),(s*.042,L+.095,-.03)],[.011,.011,.008,.002],8); M.add(V,F,CUT,.6)
    return M.done()
def funiculus(L=1.12):
    M=Mesh(); r=SEED(8); e=np.r_[0,.12,np.linspace(.12,.86,10)[1:],1.]*L; p=[];q=[]
    for i in range(11):
        a,b=e[i],e[i+1]; w=.034+.018*i/10
        p+=[a+.004,a+.45*(b-a),b-.008]; q+=[w*.62,w,w*.9]
    p.append(L); q.append(.012); V,F=tube([(0,a,-.10*(a/L)**2) for a in p],q,16,1,4); M.add(V,F,CUT,.42); T=tris(F)
    P,N=scatter(V.astype('f4'),T,1500,r); hairs(M,P,N,(0,1,0),.03,.0012,r,1.,.2,.2,HAIR,1,GOLD); return M.done()

LEN={'f':(.34,.98,.80,.80),'m':(.28,1.02,.88,.86),'h':(.30,1.26,1.16,1.05)}
def parts(queen=False):
    k=1.784 if queen else 1.
    D={'head':head(),'mandR':mandible(),'meso':meso(1.35 if queen else 1.),'pet':petiole(),
       'gas':gaster(*((2.55,.82,.74) if queen else (1.5,.62,.56))),'scape':limb(.86,[.05,.034,.036,.042,.047,.035],20,(.3,.35),300,.03).done(),'fun':funiculus()}
    for n,(c,f,t,s) in LEN.items():
        D[n+'cox']=limb(c,[.085,.12,.10,.065],30,(.1,.2),160,0,8).done()
        D[n+'fem']=limb(f,[.045,.062,.084,.082,.066,.05,.038],31,(.16,.28),420,.02).done()
        D[n+'tib']=limb(t,[.036,.043,.05,.054,.05,.04],32,(.3,.42),420,-.01,26).done()
        D[n+'tar']=tarsus(s,33)
    m=D['mandR']; L=dict(m); L['v']=m['v']*[-1,1,1]; f=m['f'].copy(); q=f[:,3]>=0; L['f']=np.where(q[:,None],f[:,[3,2,1,0]],np.c_[f[:,2],f[:,1],f[:,0],f[:,3]]); D['mandL']=L
    for d in D.values(): d['v']=d['v']*k
    return D,k

# ---------------- rig ----------------
def rot(ax,a):
    c,s=np.cos(a),np.sin(a); M=np.eye(4); i,j={'x':(1,2),'y':(2,0),'z':(0,1)}[ax]; M[i,i]=c;M[j,j]=c;M[i,j]=-s;M[j,i]=s; return M
def tr(x,y,z): M=np.eye(4); M[:3,3]=(x,y,z); return M
def aim(p,d,up):
    y=d/np.linalg.norm(d); x=np.cross(y,up); x/=max(np.linalg.norm(x),1e-6); z=np.cross(x,y); M=np.eye(4); M[:3,0]=x;M[:3,1]=y;M[:3,2]=z;M[:3,3]=p; return M
HIP={'f':(.16,.40,-.17),'m':(.18,.02,-.19),'h':(.16,-.38,-.18)}
FOOT={'f':(1.05,1.55),'m':(1.62,.02),'h':(1.38,-1.55)}
PHASE={'fR':0,'mL':0,'hR':0,'fL':.5,'mR':.5,'hL':.5}
def two(T,A,a,b,up):
    v=A-T; d=np.linalg.norm(v); 
    d2=min(max(d,abs(a-b)+1e-3),(a+b)*.999); u=v/d; ca=(a*a+d2*d2-b*b)/(2*a*d2); n=up-(up@u)*u; n/=np.linalg.norm(n)
    return T+u*a*ca+n*a*np.sqrt(max(0,1-ca*ca))
def pose(B,feet,k=1.,head=(0,0,0),mand=.15,ant=((.0,.0,.0),(.0,.0,.0)),gas=0.,gasy=0.,queen=False,twist=0.):
    """B: 4x4 of the mesosoma; feet: dict 'fR'.. -> world tips. Returns part name -> list of 4x4."""
    out={}; S=lambda x,y,z:tr(x*k,y*k,z*k); up=B[:3,2]
    out['meso']=[B]; H=B@S(0,.80,.10)@rot('z',head[0])@rot('x',-.62+head[1])@rot('y',head[2]); out['head']=[H]
    out['mandR']=[H@S(.17,.86,-.13)@rot('z',-mand)@rot('x',.12)]; out['mandL']=[H@S(-.17,.86,-.13)@rot('z',mand)@rot('x',.06)]
    out['scape']=[];out['fun']=[]
    for s,a in((1,ant[0]),(-1,ant[1])):
        Q=H@S(s*.185,.755,.2)@rot('z',-s*(.85+a[0]))@rot('x',.75+a[1]); out['scape'].append(Q)
        out['fun'].append(Q@S(0,.85,.0)@rot('z',s*(.35+.4*a[0]))@rot('x',-1.15+a[2]))
    P=B@S(0,-.70,-.05)@rot('x',gas*.4)@rot('z',gasy*.5); out['pet']=[P]; out['gas']=[P@S(0,-.34,.0)@rot('x',gas+(-.02))@rot('z',gasy)]
    for n in 'fmh':
        for nm in('cox','fem','tib','tar'): out[n+nm]=[]
        c,f,t,s=[q*k for q in LEN[n]]
        for sd in(1,-1):
            F=feet[n+('R' if sd>0 else 'L')]; hx,hy,hz=HIP[n]; w=(1.25 if queen else 1.)
            h=(B@np.array([sd*hx*k*w,hy*k,hz*k,1]))[:3]; v=F-h; v=v-(v@up)*up; v/=max(np.linalg.norm(v),1e-6)
            T=h+(v*.62-up*.55+B[:3,0]*sd*.25)/np.linalg.norm(v*.62-up*.55+B[:3,0]*sd*.25)*c
            v2=T-F; hh=v2-(v2@up)*up; hh/=max(np.linalg.norm(hh),1e-6); A=F+(hh*.80+up*.60)*s*.97
            K=two(T,A,f,t,up*1.+v*.25)
            # keep joints connected if over-stretched
            e=A-K; L=np.linalg.norm(e); A=K+e/L*t if L>t*1.001 else A
            out[n+'cox'].append(aim(h,T-h,up)); out[n+'fem'].append(aim(T,K-T,up)); out[n+'tib'].append(aim(K,A-K,up+v*.5)); out[n+'tar'].append(aim(A,F-A,up))
    return out
