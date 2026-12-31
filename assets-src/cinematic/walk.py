"""Gait: feet planted on a surface; bodies ride on them. Poses are functions of story time."""
import numpy as np, ant, spider
from ant import tr,rot
from scipy.interpolate import CubicSpline
def nz(t,seed,f=1.):      # smooth value noise in [-1,1]
    t=t*f+seed*17.31; return .5*np.sin(t*2.1+seed)+.3*np.sin(t*4.7+seed*2.3)+.2*np.sin(t*9.1+seed*5.1)
class Path:
    def __init__(s,pts):
        p=np.array(pts,float); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; c=CubicSpline(t,p); T=np.linspace(0,t[-1],600); q=c(T); a=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
        s.L=a[-1]; s.a=a; s.q=q
    def at(s,d):
        k=np.clip(d,0,s.L); p=np.array([np.interp(k,s.a,s.q[:,i]) for i in(0,1)]); e=.4; f=np.array([np.interp(np.clip(k+e,0,s.L),s.a,s.q[:,i])-np.interp(np.clip(k-e,0,s.L),s.a,s.q[:,i]) for i in(0,1)]); f/=max(np.linalg.norm(f),1e-9); return p+f*(d-k),f
class Walker:
    def __init__(s,path,surf,dist,seed=0,k=1.,stride=3.3,kind='ant',ride=.74,start=0.,extra=None,queen=False,beta=.58):
        s.p=path;s.S=surf;s.d=dist;s.seed=seed;s.k=k;s.st=stride*k;s.kind=kind;s.ride=ride*k;s.s0=start;s.x=extra;s.queen=queen;s.beta=beta
        if kind=='ant': s.legs=[(n+d,(sg*ant.FOOT[n][0]*k,ant.FOOT[n][1]*k),(ant.PHASE[n+d]+.04*nz(1,seed+i*3))%1) for i,n in enumerate('fmh') for d,sg in(('R',1),('L',-1))]
        else: s.legs=[((i,sg),(sg*spider.FOOT[i][0]*k,spider.FOOT[i][1]*k),(.5*((i+(sg>0))%2)+.06*i)%1) for i in range(4) for sg in(1,-1)]
    def g2(s,d,off):
        p,f=s.p.at(d); r=np.array([f[1],-f[0]]); return p+r*off[0]+f*off[1]
    def plant(s,n,ph,off,i):
        h=np.sin((n*12.9898+i*78.233+s.seed*3.7))*43758.5453; h-=np.floor(h); o=(off[0]*(1+.12*(h-.5)),off[1]+.35*s.k*(h-.5)); return s.S(*s.g2((n-ph+s.beta/2)*s.st,o))
    def base(s,t):
        d=s.s0+s.d(t); G=[s.S(*s.g2(d,o)) for _,o,_ in s.legs]; G=np.array(G); c=G.mean(0); p,f=s.p.at(d); e=.6*s.k; A=s.S(*s.g2(d,(0,e*2)));Bk=s.S(*s.g2(d,(0,-e*2))); R=s.S(*s.g2(d,(e*2,0)));L=s.S(*s.g2(d,(-e*2,0)))
        y=A-Bk; x=R-L; y=y/np.linalg.norm(y); z=np.cross(x,y); z/=np.linalg.norm(z); x=np.cross(y,z); M=np.eye(4); M[:3,0]=x;M[:3,1]=y;M[:3,2]=z; ce=s.S(*s.g2(d,(0,0))); M[:3,3]=ce+z*(max(0,(c-ce)@z)); return M,d
    def feet(s,d,B=None,lift=None):
        F={}
        for i,(n,o,ph) in enumerate(s.legs):
            c=d/s.st+ph; k=np.floor(c); p=c-k; a=s.plant(k,ph,o,i)
            if p>=s.beta: 
                b=s.plant(k+1,ph,o,i); v=(p-s.beta)/(1-s.beta); e=v*v*(3-2*v); up=B[:3,2] if B is not None else np.array([0,0,1.]); a=a+(b-a)*e+up*np.sin(np.pi*v)*(.42*s.k if s.kind=='ant' else 1.9*s.k)
            F[n]=a
        return F
    def pose(s,t):
        B,d=s.base(t); F=s.feet(d,B); cy=d/s.st*2*np.pi; x=dict(s.x(t)) if s.x else {}; sd=s.seed; k=s.k
        off=x.pop('off',(0,0,0)); pit=x.pop('pitch',0.); rol=x.pop('roll',0.); yaw=x.pop('yaw',0.); fo=x.pop('feet',{})
        M=B@tr(off[0]*k,off[1]*k,s.ride+off[2]*k+.03*k*np.cos(2*cy))@rot('z',yaw+.035*np.sin(cy))@rot('x',pit)@rot('y',rol+.03*np.sin(cy))
        for n,v in fo.items(): F[n]=v(F[n],M,B) if callable(v) else F[n]+(B[:3,:3]@np.array(v))
        if s.kind=='ant':
            q=dict(head=(.10*nz(t,sd,2),.07*nz(t,sd+3,2.3),.05*nz(t,sd+5,1.5)),mand=.12+.08*nz(t,sd+7),ant=((.18*nz(t,sd+1,3.),.22*nz(t,sd+2,3.4),.25*nz(t,sd+4,4.)),(.18*nz(t,sd+6,3.),.22*nz(t,sd+8,3.2),.25*nz(t,sd+9,4.2))),gas=.05*nz(t,sd+11,2)+.04*np.sin(cy),gasy=-.05*np.sin(cy))
            q.update(x); return ant.pose(M,F,k,queen=s.queen,**q)
        q=dict(chel_open=.12+.05*nz(t,sd),palp=.15*nz(t,sd+1,3),abd=.04*nz(t,sd+2,1.5)); q.update(x); return spider.pose(M,F,**q)
def ease(a,b,x): x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
