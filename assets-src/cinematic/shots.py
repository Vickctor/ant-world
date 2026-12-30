"""The film: seven shots. Each builds its set once, then poses creatures and camera per frame."""
import numpy as np,bpy
from bl import *; import world as W, ant, spider
from ant import tr,rot
from walk import *
T=W.track; H=lambda x,y:float(W.height(np.array([x]),np.array([y]),False)[0])
SUNV=np.array([.76,.46,.60])
C=lambda:bpy.context.scene.collection
class Shot:
    a=0;b=1;lens=35;sunv=SUNV;suns=15.;amb=1.25
    def __init__(s): s.cast=[]; s.move=[]
    def base(s):
        world('forest_slope.hdr',s.amb,s.hdr if hasattr(s,'hdr') else 2.6,(1.,.96,.92)); sun(s.sunv,s.suns,(1,.74,.46),1.2)
    def ants(s): 
        D,_=ant.parts(); M=ant_mats(); s.am={a:upload(a,b,M) for a,b in D.items()}
    def spid(s):
        D=spider.parts(); M=spider_mats(); s.sm={a:upload('s'+a,b,M) for a,b in D.items()}
    def add(s,w,ms=None,name=None):
        P=w.pose(0.); r=Rigged(name or f'a{len(s.cast)}',ms or s.am,{a:len(b) for a,b in P.items()},C()); s.cast.append((r,w)); return w
    def tau(s,f): return f/24.
    def start(s): s.cam=camera(s.lens,2.8); s.camera_name=s.cam
    def frame(s,f):
        F=[f-.25,f,f+.25]; t=[s.tau(x) for x in F]
        for r,w in s.cast: r.key(F,[w.pose(x) for x in t])
        for fn in s.move: fn(F,t)
        K=[s.camera(x) for x in F]; keyobj(s.cam,F,[look(k[0],k[1],k[2]) for k in K]); p,q,ro,lens,foc,R=K[1]; c=s.cam.data; c.lens=lens; c.dof.focus_distance=float(foc); c.dof.aperture_fstop=lens*1e-3/(2*R)
def shake(f,a,seed=0,sp=1.): return np.array([nz(f/24.,seed+1,5*sp),nz(f/24.,seed+2,6*sp),nz(f/24.,seed+3,5.5*sp)])*a
def straight(x,y,dx,dy,L=40): 
    n=np.hypot(dx,dy); return Path([(x+dx/n*i*L/4,y+dy/n*i*L/4) for i in range(5)])

class S1(Shot):             # HOOK: mandibles snap at the lens, then a shadow falls over her
    n=48
    def build(s):
        s.base(); s.ants(); W.ground((-11,11,-12,9),.05); W.dress((-14,14,-22,12),1,14000)
        def x(t):
            snap=ease(.02,.14,t); op=.95*(1-snap)+.10*snap+.55*ease(.95,1.35,t); al=ease(1.30,1.48,t)
            return dict(head=(.06*nz(t,1,2)+.32*al,.30+.20*(1-ease(0,.2,t))-.42*al,.10*nz(t,2,1.2)-.14*al),mand=op,
              ant=((.25*nz(t,4,2.4)-.25*al,.35+.25*nz(t,5,2.8)+.45*al,.35*nz(t,6,3)+.35*al),(.25*nz(t,7,2.1)-.25*al,.30+.28*nz(t,8,3)+.45*al,.35*nz(t,9,2.7)+.4*al)),off=(0,.16*(1-ease(.0,.22,t))-.14*al,.07*al),pitch=.04+.10*al)
        s.h=s.add(Walker(straight(T(0),-6,.05,1),W.surf,lambda t:6.,3,extra=x))
        for i,(dx,y0,v) in enumerate([(-3.6,-14,6),(3.4,-17,7),(-7.,-19,5),(6.4,-11,4)]): s.add(Walker(Path([(T(y)*.6+dx,y) for y in np.linspace(y0-4,y0+40,9)]),W.surf,lambda t,v=v:4+v*t,20+i))
        r=np.random.default_rng(1); P=np.c_[r.uniform(-9,9,420),r.uniform(-24,6,420),r.uniform(.4,9,420)]; W.motes(P,r.uniform(.006,.022,420),r)
        # the spider's leg shadow: a tapered blocker sweeping through the sun
        s.bl=[]
        for i in range(3):
            v,f=W.tube([(0,0,-40),(0,0,0),(3,0,14),(4,0,60)],[1.6,1.9,1.5,2.],14); o=bpy.data.objects.new('blk',upload('blk',dict(v=v,f=f),[W.soil()])); o.visible_camera=False; o.visible_diffuse=False; o.visible_glossy=False; C().objects.link(o); s.bl.append(o)
        def mv(F,t):
            for i,o in enumerate(s.bl): keyobj(o,F,[tr(*(s.sunv/np.linalg.norm(s.sunv)*16+np.array([0,0,1.]))) @tr((16-24*ease(1.05+.1*i,1.75+.12*i,x))*(-.5),(16-24*ease(1.05+.1*i,1.75+.12*i,x)),i*1.2)@rot('x',.5+.25*i) for x in t])
        s.move.append(mv); s.start()
    def camera(s,f):
        t=f/24; B,_=s.h.base(t); c=B@np.array([0,1.32,.72,1]); u=ease(-.4,1.9,t)
        p=B@np.array([.35+1.75*u,5.7-1.7*u+.25*(1-ease(0,.16,t)),.45+.50*u,1]); q=B@np.array([.0+.10*u,1.5-.15*u,.72+.05*u,1]); kick=np.exp(-((t-.13)/.07)**2)*.05
        return p[:3]+shake(f,.012,1)+[0,0,kick],q[:3],.05-.09*u,44+10*u,np.linalg.norm(p-q)-.10,.045
class S2(Shot):             # FPV chase
    n=60;lens=20
    def build(s):
        s.base(); s.ants(); W.ground((-13,13,4,86),.085); W.dress((-15,15,0,92),2,42000)
        s.dist=lambda t:29*t; tp=lambda dx,a,b,k=1.:Path([(T(y)*k+dx,y) for y in np.linspace(a,b,40)])
        s.pt=tp(0,0,160); s.h=s.add(Walker(s.pt,W.surf,s.dist,3,stride=4.3,start=13.,extra=lambda t:dict(pitch=.03,mand=.25)))
        r=np.random.default_rng(8); 
        for i in range(17):
            back=i%3==0; y0=16+i*4.6+r.uniform(-1,1); dx=(2.5+r.uniform(0,.9))*(-1 if i%2 else 1); v=r.uniform(15,20)
            s.add(Walker(tp(dx,170,-10) if back else tp(dx,-4,180),W.surf,lambda t,v=v:v*t,30+i,stride=3.6,start=(172-y0-32) if back else y0+4))
        # a fallen blade and a twig arch to duck under
        L=W.lib('dry_branches_medium_01'); W.put(L[1],(T(49)-2,49,7.6),(34,30,30),(.10,.22,1.4))
        P=np.c_[r.uniform(-14,14,900),r.uniform(5,110,900),r.uniform(.5,14,900)]; W.motes(P,r.uniform(.012,.04,900),r); s.start()
    def camera(s,f):
        t=f/24; u=t/2.5; hd=13+s.dist(t); cd=s.dist(t)-9.5+4.2*ease(0,1.1,t)-1.6*ease(1.2,2.4,t)+1.5*np.sin(u*6); wx=1.7*np.sin(u*8.2+.6)*(1-.6*u); wz=2.05+.95*np.sin(u*9.4+2.2)-.45*ease(.35,.55,u)*(1-ease(.75,1,u))
        P,_=s.pt.at(13+cd-1); Q,_=s.pt.at(13+cd+9.5); x=P[0]+wx; hh=np.mean([H(x+a,P[1]+b) for a in(-.8,.8) for b in(-1,1,3)]); p=np.array([x,P[1],hh+max(1.15,wz)]); hB,_=s.h.base(t); q=np.array([Q[0],Q[1],H(*Q)+.9])*.55+(hB[:3,3]+[0,3.,.5])*.45 if hB[1,3]>p[1]+1.5 else np.array([Q[0],Q[1],H(*Q)+1.1])
        bank=-.30*np.cos(u*8.2+.6)*(1-.4*u); return p+shake(f,.035,2,1.3),q+shake(f,.10,5),bank,19,max(3.5,np.linalg.norm(hB[:3,3]-p)),.055
AR=np.array([0.,102.])       # where the spider stands
class Arena(Shot):
    def arena(s,seed=3,grit=26000):
        s.base(); s.ants(); s.spid(); s.X=T(90.); W.ground((s.X-20,s.X+20,76,124),.08); W.dress((s.X-22,s.X+22,74,126),seed,grit,clear=lambda x,y,sz:(np.abs(x-s.X)<17)&(y>78)&(y<124)&(sz>.5)); s.fill((s.X-15,78,13),(s.X,98,5),9000,16)
    def fill(s,p,q,e,sz,col=(1,.93,.84)):
        from mathutils import Matrix
        d=bpy.data.lights.new('fill','AREA'); d.energy=e; d.size=sz; d.color=col; o=bpy.data.objects.new('fill',d); C().objects.link(o); o.matrix_world=Matrix(look(p,q).tolist()); o.visible_camera=False
    def spider(s,extra,x=0,y=103.,dist=lambda t:0.,dirn=(0,-1),start=16.): 
        w=Walker(straight(s.X+x-dirn[0]*16,y-dirn[1]*16,dirn[0],dirn[1],60),W.surf,dist,5,kind='sp',ride=2.75,stride=9.,start=start,extra=extra); s.add(w,s.sm,'spider'); return w
class S3(Arena):            # REVEAL: she skids to a halt; the wolf spider steps over the ridge
    n=36;lens=24
    def build(s):
        s.arena(); s.hd=lambda t:9*(1-np.exp(-t*3.2))
        s.h=s.add(Walker(straight(s.X+.6,76,.0,1,60),W.surf,s.hd,3,stride=3.6,start=.5,extra=lambda t:dict(pitch=.03+.14*ease(.5,.8,t),mand=.15+.5*ease(.6,.9,t),head=(0,-.4*ease(.45,.8,t),0),off=(0,-.25*ease(.55,.85,t),.05))))
        s.sd=lambda t:27*ease(-.25,.95,t)
        def x(t):
            r=ease(.72,1.12,t); L=lambda F,M,B:F+np.array([0,-3.0*r,6.8*r]); return dict(off=(0,0,.35*r),pitch=.02+.06*r,chel_open=.1+.45*r,palp=.2*r,feet={(0,1):L,(0,-1):L})
        s.sp=s.spider(x,1.,115,s.sd,(0,-1),4.)
        r=np.random.default_rng(3); P=np.c_[s.X+r.uniform(-16,16,700),r.uniform(80,118,700),r.uniform(.3,14,700)]; W.motes(P,r.uniform(.012,.04,700),r); debris(s,[(s.X+5,97,.22),(s.X-5,96,.34),(s.X+8,102,.46),(s.X-7,103,.12)],70,3); s.start()
    def camera(s,f):
        t=f/24; u=ease(0,1.3,t); hB,_=s.h.base(t); h=hB[:3,3]; sB,_=s.sp.base(t); p=h+np.array([-3.4+.3*u,-4.2-1.0*u,.9+.35*u]); p[2]=max(p[2],H(p[0],p[1])+.55); q=h*(1-.75*u)+(sB[:3,3]+[0,-3,4.4])*.75*u+[0,6*(1-u),.6*(1-u)]
        im=sum(np.exp(-max(0,t-a)*9)*(t>a) for a in(.12,.22,.34,.46)); return p+shake(f,.03+.10*im,7,2),q,.03+.05*u,23,np.linalg.norm(h-p)*(1-u)+np.linalg.norm(sB[:3,3]+[0,-3,3]-p)*u*.97,.07
def debris(s,src,n,seed,v=26,grav=95):
    """Soil thrown up by an impact: ballistic grains with drag. src: (x, y, story time)."""
    r=np.random.default_rng(seed); M=W.CR(); items=[]
    for x,y,t0 in src:
        for i in range(n):
            a=r.uniform(0,6.28); e=r.uniform(.5,1.35); sp=v*r.random()**1.6+3; o=bpy.data.objects.new('deb',M[r.integers(0,9)]); C().objects.link(o); q=r.random()**2*.9; items.append((o,np.array([x+q*np.cos(a),y+q*np.sin(a),0]),np.array([np.cos(a)*np.cos(e),np.sin(a)*np.cos(e),np.sin(e)])*sp,t0,r.uniform(.05,.34)*(1 if i%9 else 2.),r.normal(0,9,3)))
    G=[H(*p[:2]) for _,p,*_ in items]
    def mv(F,t):
        for (o,p,ve,t0,sz,w),g0 in zip(items,G):
            Ms=[]
            for x in t:
                a=max(0,x-t0); k=1.6; d=(1-np.exp(-k*a))/k; q=p+ve*d; z=g0+ve[2]*d-grav/k*(a-d); 
                fl=H(q[0],q[1]) if z<g0+1.5 else -99; z=max(z,fl); Ms.append(tr(q[0],q[1],z-(.6 if a==0 else 0))@rot('x',w[0]*a)@rot('y',w[1]*a)@rot('z',w[2]*a)@np.diag([sz,sz,sz,1]))
            keyobj(o,F,Ms)
    s.move.append(mv)
class S4(Arena):            # BULLET TIME: the lunge
    n=72;lens=30
    def tau(s,f):           # real time -> 5% -> real time
        f=float(f); a=min(f,7)/24*.9; b=max(0,min(f,60)-7)/24*.055; c=max(0,min(f,72)-60)/24*.62; e=max(0,min(f,14)-7); a+=.22*(e/24)*(1-e/14); return a+b+c
    def build(s):
        s.arena(3); Y=90.
        s.h=s.add(Walker(straight(s.X+.3,Y-10,.04,1,60),W.surf,lambda t:0.,3,start=10.,extra=lambda t:s.hero(t))); s.Y=Y
        def x(t):
            u=t/.62; j=np.clip(u,0,1.4); z=7.5*j*(1-j*.72); y=8.8*j; r=ease(0,.22,t)
            def leg(i,sg):
                f0={0:(3.2,10.2,2.4),1:(8.2,7.4,2.2),2:(8.2,-4.6,-3.0),3:(4.4,-12.4,-3.4)}[i]
                def fn(F,M,B): g=(M@np.array([sg*f0[0],f0[1]-1.8*ease(.25,.6,t)*(i<2),f0[2]+(-2.2*ease(.3,.62,t) if i<2 else 0),1]))[:3]; w=ease(-.02+.04*(i<2)*0,.16,t) if i<2 else ease(.05,.24,t); q=F*(1-w)+g*w; q[2]=max(q[2],H(q[0],q[1])); return q
                return fn
            return dict(off=(0,y,z*1.0),pitch=.10*r-.16*ease(.2,.62,t),chel_open=.15+.62*r,palp=.5*r,abd=-.15*r,feet={(i,sg):leg(i,sg) for i in range(4) for sg in(1,-1)})
        s.sp=s.spider(x,0,104,lambda t:0.); r=np.random.default_rng(4)
        P=np.c_[s.X+r.uniform(-15,15,1500),r.uniform(74,116,1500),r.uniform(.2,15,1500)]; W.motes(P,r.uniform(.010,.045,1500),r); debris(s,[(s.X+5,107,.06),(s.X-5,107,.05),(s.X+7,112,.08),(s.X-6,113,.07),(s.X+2,101,.03)],95,5,34); s.start()
    def hero(s,t):
        r=ease(.0,.20,t); L=lambda sg:(lambda F,M,B:F*(1-r)+r*(M@np.array([sg*1.35,1.75,.55,1]))[:3])
        return dict(pitch=.62*r,off=(0,-.35*r,.42*r),head=(.05,.18*r,0),mand=.15+.85*r,gas=-.75*r,ant=((-.2*r,.5*r,.5*r),(-.15*r,.55*r,.4*r)),feet={'fR':L(1),'fL':L(-1)})
    def camera(s,f):
        t=s.tau(f); u=ease(3,68,f); an=np.radians(-164+66*u); c=np.array([s.X+.2,s.Y+2.6+2.4*u,H(s.X,s.Y)+1.9+1.1*np.sin(u*3.1)]); R=12.2+2.6*np.sin(u*np.pi)**1.2+1.6*u; p=c+np.array([np.sin(an)*R,np.cos(an)*R,-.55+.5*u+.5*np.sin(u*3.1)]); p[2]=max(p[2],H(p[0],p[1])+.7)
        hd=np.array([s.X+.3,s.Y+1.5,H(s.X,s.Y)+1.9]); q=c+[0,1.1,1.75-.45*u]; e=np.exp(-max(0,f-66)/2.5)*(f>66); return p+shake(f,.02+.22*e,3,2),q,.10*np.sin(u*3.1),24,np.linalg.norm(hd-p),.055
class S5(Arena):            # SWARM
    n=48;lens=28
    def build(s):
        s.arena(3,20000); r=np.random.default_rng(6); s.sd=lambda t:3+7.*t
        def x(t):
            b=.5+.5*np.sin(t*7); L=lambda sg:(lambda F,M,B:(M@np.array([sg*(3.6+.8*np.sin(t*9+sg)),8.2+1.4*np.sin(t*8+2*sg),4.2+2.2*np.sin(t*7+1.7*sg),1]))[:3]); return dict(pitch=.10+.08*np.sin(t*6),off=(.5*np.sin(t*11),0,.7+.3*b),roll=.09*np.sin(t*8),yaw=.12*np.sin(t*5),chel_open=.55+.2*np.sin(t*9),palp=.5,feet={(0,1):L(1),(0,-1):L(-1)})
        class Back(Walker):
            def pose(q,t): return Walker.pose(q,t)
        s.sp=Back(straight(s.X,106+16,0,-1,60),W.surf,lambda t:16-3.6*t,5,kind='sp',ride=2.75,stride=9.,extra=x); s.add(s.sp,s.sm,'spider')
        k=0
        for i in range(400):
            if k>=76: break
            x0=s.X+r.normal(0,9); y0=r.uniform(70,101); v=r.uniform(17,27); 
            if any(np.hypot(x0-a,y0-b)<2.9 for a,b in getattr(s,'_o',[])): continue
            s._o=getattr(s,'_o',[])+[(x0,y0)]; tx=s.X+(x0-s.X)*.75+r.normal(0,1.2); ty=102+r.uniform(-1,9); pth=Path([(x0-.3*(tx-x0),y0-6),(x0,y0),(x0*.5+tx*.5+r.normal(0,.6),(y0+ty)/2),(tx,ty)]); 
            stop=pth.L-r.uniform(0,3)-6; s.add(Walker(pth,W.surf,lambda t,v=v,m=stop:m*(1-np.exp(-v*t/m*1.15)),100+i,stride=3.6,start=6.,extra=lambda t,i=i:dict(mand=.4+.3*np.sin(t*14+i)))); k+=1
        s.climb(r)
        P=np.c_[s.X+r.uniform(-15,15,900),r.uniform(74,122,900),r.uniform(.2,13,900)]; W.motes(P,r.uniform(.012,.045,900),r); debris(s,[(s.X+r.uniform(-7,7),r.uniform(97,108),a) for a in np.linspace(.0,1.6,9)],34,9,24); s.start()
    def climb(s,r):
        spots=[('fem0',0,.55),('tib0',1,.4),('fem1',0,.45),('fem1',1,.7),('tib1',0,.5),('tib2',1,.35),('fem2',0,.6),('fem3',1,.5),('car',0,(.6,-.6)),('car',0,(-.9,.6)),('abd',0,(.8,-2.4)),('abd',0,(-.9,-3.6)),('abd',0,(.2,-4.9))]
        s.riders=[]
        for i,(pt,ix,u) in enumerate(spots):
            P0=ant.pose(np.eye(4),{n+d:np.zeros(3) for n in 'fmh' for d in 'RL'}); R=Rigged(f'cl{i}',s.am,{a:len(b) for a,b in P0.items()},C()); s.riders.append((R,pt,ix,u,r.uniform(0,6.28),r.uniform(-.5,.5) if isinstance(u,tuple) else r.choice([0,np.pi])))
        def one(PS,pt,ix,u,ph,yw,t,i):
            M=PS[pt][ix]
            if isinstance(u,tuple):
                Rz=(2.45,3.0,1.35,0.) if pt=='car' else (2.5,3.7,2.2,.35); y=u[1]-(0 if pt=='car' else 0); yc=0 if pt=='car' else -3.6; su=lambda a,b:np.array([a,b,Rz[3]+Rz[2]*np.sqrt(max(.02,1-(a/Rz[0])**2-((b-yc)/Rz[1])**2))]); c=su(u[0],y); e=.3; xx=su(u[0]+e,y)-su(u[0]-e,y); yy=su(u[0],y+e)-su(u[0],y-e); zz=np.cross(xx,yy); zz/=np.linalg.norm(zz); yy/=np.linalg.norm(yy); B=np.eye(4);B[:3,1]=yy;B[:3,2]=zz;B[:3,0]=np.cross(yy,zz);B[:3,3]=c
                B=M@B@rot('z',yw+.15*np.sin(t*5+ph)); fl=lambda q:q
                F={n+d:(B@np.array([sg*ant.FOOT[n][0]*.85,ant.FOOT[n][1]*.85,-.28-.12*abs(ant.FOOT[n][1]),1]))[:3] for n in 'fmh' for d,sg in(('R',1),('L',-1))}; ri=.95
            else:
                L=4.6 if 'fem' in pt else 4.4; B=M@tr(0,L*u+.25*np.sin(t*4+ph),0)@rot('y',.5*np.sin(ph))@rot('z',yw)@tr(0,0,.38); F={n+d:(B@np.array([sg*(.42+.1*np.sin(t*9+ph+sg)),ant.FOOT[n][1]*1.05,-.42,1]))[:3] for n in 'fmh' for d,sg in(('R',1),('L',-1))}; ri=.80
            B=B@tr(0,0,ri)@rot('x',-.10+.05*np.sin(t*8+ph)); return ant.pose(B,F,1.,head=(.1*np.sin(t*7+ph),-.2,0),mand=.3+.3*np.sin(t*12+ph),ant=((.2*np.sin(t*9+ph),.2,.2),(.2*np.sin(t*8+ph),.1,.3)),gas=-.25+.1*np.sin(t*6+ph))
        def mv(F,t):
            PS=[s.sp.pose(x) for x in t]
            for i,(R,pt,ix,u,ph,yw) in enumerate(s.riders): R.key(F,[one(PS[j],pt,ix,u,ph,yw,t[j],i) for j in range(3)])
        s.move.append(mv)
    def camera(s,f):
        t=f/24; u=t/2.; sB,_=s.sp.base(t); S=sB[:3,3]; y=82+14*ease(-.2,1.1,u); x=s.X-6.5+4.5*ease(0,1,u); p=np.array([x,y,H(x,y)+2.3+2.6*ease(.1,1,u)]); q=S+np.array([.0,-3.5+1.*u,2.6]); return p+shake(f,.09,11,1.8),q,-.07+.12*u,25,np.linalg.norm(S+[0,-5,3]-p),.07
# ---- nest ----
TP=np.array([(0,0,0),(.4,.6,-9),(-1.,4,-22),(3,14,-34),(9,28,-41),(8,46,-47),(0,60,-54)],float)
class Tunnel:
    def __init__(s,R=5.2):
        z=H(W.HOLE[0]+W.HR,W.HOLE[1]); P=TP+[W.HOLE[0],W.HOLE[1],z]; t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; c=CubicSpline(t,P); T_=np.linspace(0,t[-1],1500); q=c(T_); s.a=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]; s.q=q; s.L=s.a[-1]
        d=np.gradient(q,axis=0); d/=np.linalg.norm(d,axis=1,keepdims=True); n=np.zeros_like(d); n[0]=[1,0,0]
        for i in range(1,len(d)): v=n[i-1]-(n[i-1]@d[i])*d[i]; n[i]=v/np.linalg.norm(v)
        s.d=d;s.n=n;s.b=np.cross(d,n)
    def fr(s,l): f=lambda A:np.array([np.interp(l,s.a,A[:,i]) for i in range(3)]) if np.isscalar(l) else np.stack([np.interp(l,s.a,A[:,i]) for i in range(3)],-1); return f(s.q),f(s.d),f(s.n),f(s.b)
    def rad(s,l,a,fine=True):
        l=np.asarray(l,float);a=np.asarray(a,float); r=5.2-.9*W.sstep(3,16,l)+.45*np.sin(l*.31+2*np.sin(a))+.35*np.sin(3*a+l*.23)+.25*np.sin(5*a-l*.47)
        if fine: u=a/6.2832*47.5*1.;v=l; r=r-(.34*W.smp(W.DS,u,v,47.5)+.10*(W.smp(W.DISP,u,v,47.5)-W.smp(W.DS,u,v,47.5)))*np.minimum(1,.3+l/8)
        return r
    def pt(s,l,a,fine=False): c,d,n,b=s.fr(l); r=np.asarray(s.rad(l,a,fine)); return c+(np.cos(a)[...,None]*n+np.sin(a)[...,None]*b)*r[...,None] if not np.isscalar(l) else c+(np.cos(a)*n+np.sin(a)*b)*float(np.ravel(s.rad(np.array([l]),np.array([a]),fine))[0])
    def surf(s,u,v): return s.pt(float(v),float(-u/4.3))
class S6(Shot):             # FPV DIVE into the nest
    n=48;lens=17;shutter=.2
    def build(s):
        s.base(); s.ants(); X,Y=W.HOLE; W.ground((X-17,X+17,Y-36,Y+15),.075,True); W.dress((X-20,X+20,Y-44,Y+18),7,26000,clear=lambda x,y,z:(np.hypot(x-X,y-Y)<11)&(z>.45)); s.t=Tu=Tunnel()
        l=np.r_[np.linspace(0,Tu.L,1300)]; a=np.linspace(0,2*np.pi,420,endpoint=False); A,L_=np.meshgrid(a,l); V=Tu.pt(L_.ravel(),A.ravel(),True); n,m=L_.shape
        e=np.clip((L_[:,0]-(Tu.L-16))/16,0,1); w=(1+1.6*np.sin(np.pi*np.clip(e*1.15,0,1))**.8)*np.sqrt(np.clip(1-e**6,0,1)); ce=np.repeat(Tu.fr(l)[0],m,0); V=ce+(V-ce)*np.repeat(w,m)[:,None]; rim=V[:m]; ang=np.arctan2(rim[:,1]-Y,rim[:,0]-X); V[:m,0]=X+np.cos(ang)*(W.HR+.5); V[:m,1]=Y+np.sin(ang)*(W.HR+.5); V[:m,2]=W.height(V[:m,0],V[:m,1])-.05
        i,j=np.meshgrid(np.arange(n-1),np.arange(m),indexing='ij');i=i.ravel();j=j.ravel();q=(j+1)%m; C().objects.link(bpy.data.objects.new('tun',upload('tun',dict(v=V,f=np.c_[i*m+j,i*m+q,(i+1)*m+q,(i+1)*m+j]),[W.soil('tsoil',(1.25,1.05,.85),60.,.25)])))
        r=np.random.default_rng(12); N=15000; l=r.uniform(.5,Tu.L-2,N);a=r.uniform(0,6.28,N); S=np.clip(.12*r.random(N)**-.5,.12,1.3); W.scatter('tcr',W.CR(),Tu.pt(l,a,True),S,r.uniform(-3,3,(N,3)),np.where(r.random(N)<.14,r.integers(6,9,N),r.integers(0,6,N)))
        m_,N_=mat('root'); co=N_('ShaderNodeTexCoord').outputs['Object']; nn=N_('ShaderNodeTexNoise',{'Vector':co,'Scale':3.,'Detail':5.}); cc=N_.ramp(nn,[(.3,(.25,.14,.07)),(.7,(.62,.45,.28))]); N_.out(N_('ShaderNodeMixShader',{0:.35,1:N_('ShaderNodeBsdfPrincipled',{'Base Color':cc,'Roughness':.55,'Normal':N_('ShaderNodeBump',{'Height':nn,'Strength':.5,'Distance':.1})}),2:N_('ShaderNodeBsdfTranslucent',{'Color':cc})}))
        for i in range(26):
            l0=r.uniform(14,Tu.L-12);a0=r.uniform(0,6.28);da=r.uniform(.5,1.3)*r.choice([-1,1]); ps=[Tu.pt(l0+dl,a0+da*z)*(1-w)+Tu.fr(l0+dl)[0]*w for z,w,dl in((-.1,-.15,0),(.3,.22,1),(.6,.3,2),(1.,.18,3.),(1.2,-.15,3.6))]; v,f=W.tube(ps,np.array([.2,.17,.15,.13,.12])*r.uniform(.5,1.4),10); C().objects.link(bpy.data.objects.new('rt',upload('rt',dict(v=v,f=f),[m_])))
        for i in range(36):
            l0=5+i*2.4+r.uniform(-1,1); a0=r.uniform(0,6.28); inw=r.random()<.75; v=r.uniform(12,19); u0=-a0*4.3; pth=Path([(u0+r.normal(0,1.0),l0+q*(1 if inw else -1)) for q in np.linspace(-20,70,7)]); s.add(Walker(pth,Tu.surf,lambda t,v=v:20+v*t,200+i,stride=3.6))
        for i in range(34):
            a0=r.uniform(-2.5,-.6) if i<27 else r.uniform(0,6.28); R0=r.uniform(4,22); v=r.uniform(12,18); s.add(Walker(Path([(X+np.cos(a0+.1*np.sin(q))*(R0+q),Y+np.sin(a0+.1*np.sin(q))*(R0+q)) for q in np.linspace(24,-(R0-7),9)]),W.surf,lambda t,v=v:min(v*t,10)*1.,260+i,start=26.))
        def lamp(p,e,rad,col): d=bpy.data.lights.new('l','POINT'); d.energy=e; d.color=col; d.shadow_soft_size=rad; o=bpy.data.objects.new('l',d); C().objects.link(o); o.location=p; return o
        for f_,e in((.30,700),(.58,1700),(.90,3600)): c,_,n_,b_=Tu.fr(Tu.L*f_); lamp(c+n_*1.2,e*.5,1.2,(1,.55,.22))
        s.hl=lamp((0,0,0),900,.8,(1,.70,.42)); P=Tu.fr(r.uniform(2,Tu.L,700)); Pm=P[0]+r.normal(0,1.7,(700,3)); W.motes(Pm,r.uniform(.008,.025,700),r); s.start()
    def camera(s,f):
        t=f/24; u=t/2.; Tu=s.t; top=Tu.q[0]; l=-46+ (46+Tu.L-16)*np.sign(u)*abs(u)**1.08
        def P(l):
            if l>=0: return Tu.fr(l)[0]
            w=-l/46; return top+np.array([-7*w+5*np.sin(w*5),-40*w,20*np.sin(np.pi/2*min(1,w*1.9))-3.*max(0,w-.5)])
        p=P(l); g_=ease(-20,-6,l); q=P(l+8)*g_+(top+[0,1.5,-2.5])*(1-g_); 
        if l<0: p=np.array([p[0],p[1],max(p[2],H(p[0],p[1])+1.6 if np.hypot(p[0]-W.HOLE[0],p[1]-W.HOLE[1])>6 else p[2])])
        if f==int(f): s.hl.location=p+(p-q)/np.linalg.norm(p-q)*1.; s.hl.data.energy=30+900*ease(4,20,l)
        return p+shake(f,.10,21,1.4),q,.55*np.sin(u*6.5)*ease(0,.3,u)*(1-ease(.85,1,u)),16.5,8.,.05
class S7(Shot):             # PAYOFF: the queen
    n=48;lens=32
    def build(s):
        W.world('forest_slope.hdr',.015,0); s.ants(); r=np.random.default_rng(31)
        R=(30,34,13.)
        def nse(P): return .9*np.sin(P[...,0]*.21+1)*np.sin(P[...,1]*.17+2)*np.sin(P[...,2]*.3+.5)+.5*np.sin(P[...,0]*.55+P[...,2]*.4)*np.sin(P[...,1]*.5)+.22*np.sin(P[...,0]*1.3+2*np.sin(P[...,1]*.9))*np.sin(P[...,1]*1.45+P[...,2])
        def cave(P):
            d=W.sdf.ell(P,(0,0,9.),R); d=np.maximum(d,-(P[...,2]-0*P[...,0]))*1.; d=W.sdf.su(d,W.sdf.cap(P,(4,8,14),(16,26,46),3.6,3.0),2.); d=W.sdf.su(d,W.sdf.cap(P,(-14,20,6),(-30,48,10),5,4.5),3); d=W.sdf.su(d,W.sdf.cap(P,(-10,-20,6),(-20,-60,14),6,5),3); return -(d+nse(P)*.8+.10*np.sin(P[...,0]*4+np.sin(P[...,1]*3))*np.sin(P[...,1]*4.3)*np.sin(P[...,2]*4))
        v,f=W.sdf.march(cave,(-36,-46,-3),(36,46,42),.42); ms=W.soil('csoil',(1.,.92,.84),46.,.3); C().objects.link(bpy.data.objects.new('cave',upload('cave',dict(v=v,f=np.c_[f,-np.ones(len(f),'i4')]),[ms])))
        # floor heights for feet
        gx=np.arange(-34,34.1,.25); X,Y=np.meshgrid(gx,gx); lo=np.full(X.shape,-3.);hi=np.full(X.shape,6.)
        for _ in range(22): m=(lo+hi)/2; ins=cave(np.stack([X,Y,m],-1).astype('f4'))<0; lo=np.where(ins,m,lo);hi=np.where(ins,hi,m)
        Z=lo; fl=lambda x,y:float(map_c(Z,x,y)); map_c=lambda Z,x,y:W.map_coordinates(Z,[[(y+34)/.25],[(x+34)/.25]],order=1,mode='nearest')[0]; s.fl=fl; surf=lambda u,v:np.array([u,v,fl(u,v)])
        P,N=W.sdf.scatter(v,f,30000,r); S=np.clip(.13*r.random(len(P))**-.55,.13,1.4); W.scatter('cc',W.CR(),P,S,r.uniform(-3,3,(len(P),3)),np.where(r.random(len(P))<.12,r.integers(6,9,len(P)),r.integers(0,6,len(P))))
        # queen
        D,k=ant.parts(True); M=ant_mats(k,'q'); s.qm={a:upload('q'+a,b,M) for a,b in D.items()}
        def qx(t):
            a=ease(.75,1.45,t); return dict(head=(-.42*(1-a)+.06*nz(t,1),-.05-.38*a+.03*nz(t,2,1.5),.12*(1-a)),mand=.10+.22*ease(1.2,1.5,t),ant=((.12*nz(t,4,1.6),.25*nz(t,5,1.5)+.38*a,.2*nz(t,6,1.8)+.3*a),(.12*nz(t,7,1.4),.25*nz(t,8,1.6)+.38*a,.2*nz(t,9,1.7)+.3*a)),off=(0,.05*a,.12*a+.015*np.sin(t*4)),pitch=.04+.10*a,gas=.04+.02*np.sin(t*4))
        s.q=Walker(straight(0,13,-.05,-1,60),surf,lambda t:0.,3,k=k,start=10.,ride=.86,extra=qx,queen=True); s.add(s.q,s.qm,'queen')
        # attendants, all facing her
        k=0;occ=[]
        for i in range(600):
            if k>=30: break
            a=r.uniform(0,6.28); d=r.uniform(7.,23); x=np.cos(a)*d*1.05; y=1.5+np.sin(a)*d
            if y<-3.5 and abs(x)<5.5 or np.hypot(x,(y-1.5)*.62)<5.2 or any(np.hypot(x-p,y-q)<3.7 for p,q in occ) or (y<-13): continue
            occ.append((x,y)); h=np.array([0-x,1.-y]); h/=np.linalg.norm(h); an=r.normal(0,.35); h=np.array([h[0]*np.cos(an)-h[1]*np.sin(an),h[0]*np.sin(an)+h[1]*np.cos(an)]); mv=(d>15)*r.uniform(0,3.5); w0=1.1+d*.018
            s.add(Walker(straight(x-h[0]*10,y-h[1]*10,h[0],h[1],40),surf,lambda t,mv=mv:mv*t,300+i,start=10.-mv,extra=lambda t,w0=w0,i=i:dict(head=(.1*nz(t,i,1.5),-.30*ease(w0,w0+.3,t)+.05*nz(t,i+1),0),pitch=.12*ease(w0,w0+.3,t),ant=((.15*nz(t,i+2,2),.2*nz(t,i+3,2)+.5*ease(w0,w0+.3,t),.3*nz(t,i+4,2)),(.15*nz(t,i+5,2),.2*nz(t,i+6,2)+.5*ease(w0,w0+.3,t),.3*nz(t,i+7,2)))))); k+=1
        s.brood(r,surf,occ)
        sun((.42,.45,1.02),0.0,(1,.8,.55)); 
        def spot(p,q,e,ang,rad,col,bl=.4): d=bpy.data.lights.new('s','SPOT'); d.energy=e; d.spot_size=np.radians(ang); d.spot_blend=bl; d.shadow_soft_size=rad; d.color=col; o=bpy.data.objects.new('s',d); C().objects.link(o); from mathutils import Matrix; o.matrix_world=Matrix(look(p,q).tolist()); return o
        spot((15.5,25,45),(-.5,-.6,1),4.2e5,17,.7,(1,.80,.55)); 
        def area(p,q,e,sz,col): d=bpy.data.lights.new('a','AREA'); d.energy=e; d.size=sz; d.color=col; o=bpy.data.objects.new('a',d); C().objects.link(o); from mathutils import Matrix; o.matrix_world=Matrix(look(p,q).tolist()); o.visible_camera=False; return o
        area((-20,8,10),(0,0,2),9000,8,(1,.62,.34)); area((14,-18,15),(0,0,2),5200,10,(.62,.74,1.)); area((-12,24,9),(0,6,3),11000,6,(1,.66,.38))
        P=np.c_[r.uniform(-16,18,1100),r.uniform(-17,22,1100),r.uniform(.8,16,1100)]; W.motes(P,r.uniform(.010,.035,1100),r); s.start()
    def brood(s,r,surf,occ):
        def soft(name,c,rad,rough=.32):
            m,N=mat(name); co=N('ShaderNodeTexCoord').outputs['Object']; n=N('ShaderNodeTexNoise',{'Vector':co,'Scale':6.,'Detail':4.}); p=N('ShaderNodeBsdfPrincipled',{'Base Color':(*c,1),'Roughness':rough,'Coat Weight':.4,'Coat Roughness':.12,'Normal':N('ShaderNodeBump',{'Height':n,'Strength':.12,'Distance':.05})}); N.out(N('ShaderNodeMixShader',{0:.55,1:p,2:N('ShaderNodeBsdfTranslucent',{0:(c[0],c[1]*.86,c[2]*.66,1)})})); return m
        eg=soft('egg',(.84,.70,.50),(1,.65,.35),.2); lv=soft('larva',(.86,.74,.54),(1,.55,.25),.28); co=soft('coc',(.70,.50,.28),(1,.5,.2),.55)
        E=W.sdf; v,f=E.march(lambda P:E.ell(P,(0,0,0),(.17,.30,.17)),(-.2,-.34,-.2),(.2,.34,.2),.03); egg=upload('egg',dict(v=v,f=np.c_[f,-np.ones(len(f),'i4')]),[eg])
        def lar(P): y=P[...,1]; z=P[...,2]-.30*(y/.95)**2; Q=np.stack([P[...,0],y,z],-1); return E.ell(Q,(0,0,0),(.42,1.05,.40))+.028*np.cos(y*21)*W.sstep(1.05,.7,np.abs(y))
        v,f=E.march(lar,(-.5,-1.15,-.5),(.5,1.15,.85),.045); la=upload('lar',dict(v=v,f=np.c_[f,-np.ones(len(f),'i4')]),[lv])
        v,f=E.march(lambda P:E.ell(P,(0,0,0),(.62,1.3,.60))+.012*np.sin(P[...,0]*19+3*np.sin(P[...,1]*9))*np.sin(P[...,1]*17),(-.7,-1.4,-.7),(.7,1.4,.7),.05); cc=upload('coc',dict(v=v,f=np.c_[f,-np.ones(len(f),'i4')]),[co])
        Ps=[];Ss=[];Rs=[];I=[]
        def heap(cx,cy,n,ty,sz,rad,ht):
            for _ in range(n):
                q=rad*np.sqrt(r.random()); a=r.uniform(0,6.28); x=cx+q*np.cos(a);y=cy+q*np.sin(a); z=s.fl(x,y)+.22*sz+ht*(1-(q/rad)**2)*r.random()**.6; Ps.append((x,y,z));Ss.append(sz*r.uniform(.85,1.1));Rs.append((r.normal(0,.35),r.normal(0,.35),r.uniform(0,6.28)));I.append(ty)
        for cx,cy in((-5.6,-4.4),(5.6,-5.2)): heap(cx,cy,170,0,1.,1.8,1.15)
        for cx,cy,ht in((-9.5,2.2,2.),(9.6,1.8,1.8),(-13,-6,1.6)): heap(cx,cy,46,1,1.,2.7,ht)
        for cx,cy,ht in((13.5,9,3.),(-14.5,11,3.),(13,-7,2.2)): heap(cx,cy,42,2,1.,3.4,ht)
        W.scatter('brood',[egg,la,cc],Ps,Ss,Rs,I)
    def camera(s,f):
        t=f/24; u=1-(1-np.clip(t/2.05,0,1))**2.6; z0=s.fl(0,-3.); p=np.array([-6.5+5.5*u,-16.5+7.4*u,z0+6.2-4.5*u]); q=np.array([.5*(1-u),.6-1.3*u,z0+1.9-.15*u]); B,_=s.q.base(t); h=(B@np.array([0,3.0,2.0,1]))[:3]; return p+shake(f,.015,31),q,.10*(1-u),30+4*u,np.linalg.norm(h-p),.085
SHOTS=dict(S1=S1,S2=S2,S3=S3,S4=S4,S5=S5,S6=S6,S7=S7)
