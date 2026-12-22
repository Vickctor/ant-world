import numpy as np,cv2,sys
from glb import load
W,H,SS=1920,1200,2; K=W/1440
rng=np.random.default_rng(7)
M={}
for f in ['ant_worker','ant_queen','garden_props','fruit','prey_spider','props','prey_caterpillar','brood']: M.update(load(f))
L=np.array([-.55,.78,.38]);L/=np.linalg.norm(L)
def shade(P,C,amb=.62,k=.58):
    n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    d=n@L; d=np.where(n[:,1]<-.05,np.abs(d)*.3,d)
    s=amb+k*np.clip(d,0,1); c=C*s[:,None]*np.array([1.05,1.0,.9]); return np.clip(c,0,255)
def rot(P,a):
    c,s=np.cos(a),np.sin(a);R=np.array([[c,0,s],[0,1,0],[-s,0,c]]);return P@R.T
class Scene:
    def __init__(s,ppmm,pitch):
        s.ppm=ppmm*K*SS;s.sy=np.sin(np.radians(pitch));s.cy=np.cos(np.radians(pitch));s.objs=[];s.img=None
        s.shadow=np.zeros((H*SS,W*SS),np.uint8)
    def proj(s,P,x,y):
        q=np.empty(P.shape[:-1]+(2,));q[...,0]=P[...,0]*s.ppm+x*K*SS;q[...,1]=(P[...,2]*s.sy-P[...,1]*s.cy)*s.ppm+y*K*SS;return q
    def add(s,P,C,x,y,yaw=0,sc=1,shadow=True,lift=0,z=None,tilt=None):
        P=rot(P*sc,yaw)
        if tilt is not None: P=P@np.array([[np.cos(tilt),np.sin(tilt),0],[-np.sin(tilt),np.cos(tilt),0],[0,0,1]])
        P=P+np.array([0,lift,0])
        col=shade(P,C);dep=(P[...,2]*s.cy+P[...,1]*s.sy).mean(1);o=np.argsort(dep)
        s.objs.append((y if z is None else z,s.proj(P,x,y)[o],col[o]))
        if shadow:
            Q=P.copy();h=np.clip(Q[...,1],0,None);Q[...,0]+=h*.7;Q[...,2]-=h*.35;Q[...,1]=0
            for t in s.proj(Q,x,y): cv2.fillConvexPoly(s.shadow,np.round(t*16).astype(np.int32),255,cv2.LINE_8,4)
    def m(s,name,x,y,**k): P,C=M[name];s.add(P,C,x,y,**k)
    def flush(s,strength=.5):
        sh=cv2.GaussianBlur(s.shadow,(0,0),5).astype(np.float32)/255*strength
        s.img=(s.img*(1-sh[...,None])).astype(np.uint8)
        for _,t,c in sorted(s.objs,key=lambda o:o[0]):
            t=np.round(t*16).astype(np.int32)
            for a,b in zip(t,c): cv2.fillConvexPoly(s.img,a,b[::-1].tolist(),cv2.LINE_AA,4)
        return cv2.resize(s.img,(W,H),interpolation=cv2.INTER_AREA)
def mosaic(colfn,cell=26,jit=.42):
    im=np.zeros((H*SS,W*SS,3),np.uint8);c=cell*K*SS;nx,ny=int(W*SS/c)+5,int(H*SS/c)+5
    g=np.stack(np.meshgrid(np.arange(nx)-1.,np.arange(ny)-1.),-1)+rng.uniform(-jit,jit,(ny,nx,2));g*=c
    for j in range(ny-1):
        for i in range(nx-1):
            a,b,d,e=g[j,i],g[j,i+1],g[j+1,i],g[j+1,i+1]
            for t in ([a,b,d],[b,e,d]):
                t=np.array(t);m=t.mean(0)/(K*SS);cc=np.clip(colfn(m[0],m[1]),0,255)
                cv2.fillConvexPoly(im,np.round(t*16).astype(np.int32),cc[::-1].tolist(),cv2.LINE_8,4)
    return im
def noise(seed,scale):
    r=np.random.default_rng(seed);g=r.uniform(-1,1,(12,16)).astype(np.float32);g=cv2.resize(g,(1500,940),interpolation=cv2.INTER_CUBIC);return lambda x,y:g[int(np.clip(y,0,939)),int(np.clip(x,0,1499))]
def blade(s,x,y,h,w,lean,yaw,col,seg=4,sy=None):
    t=np.linspace(0,1,seg+1);cx=lean*t**2;cyy=h*(t-.18*t**3*abs(lean)/max(h,1));ww=w*(1-t**1.6)
    a=np.stack([cx-ww,cyy,0*t+.4],1);b=np.stack([cx+ww,cyy,0*t+.4],1);mid=np.stack([cx,cyy,0*t-.2],1)
    T=[];C=[]
    for i in range(seg):
        for p,q,k in ((a,mid,.9),(mid,b,1.12)):
            for tri in ((p[i],q[i],p[i+1]),(q[i],q[i+1],p[i+1])): T.append(tri);C.append(np.array(col)*k*(.72+.4*t[i]))
    s.add(np.array(T),np.array(C),x,y,yaw=yaw,shadow=rng.random()<.35)
def curve(p0,p1,p2,n):
    t=np.linspace(0,1,n)[:,None];p0,p1,p2=map(np.array,(p0,p1,p2));q=(1-t)**2*p0+2*t*(1-t)*p1+t**2*p2;d=2*(1-t)*(p1-p0)+2*t*(p2-p1);return q,d
NEST=(690,450)
TR1=(NEST,(800,420),(930,290));TR2=(NEST,(600,520),(480,560))
def forest(alarm=False):
    s=Scene(9,56);n1,n2=noise(1,1),noise(2,1)
    q=np.concatenate([curve(*TR1,40)[0],curve(*TR2,40)[0]])
    def col(x,y):
        g=np.array([104,128,62.]);soil=np.array([139,106,70.]);r=np.hypot((x-NEST[0])/1.35,y-NEST[1])
        m=np.clip(1.25-r/230+.35*n1(x,y),0,1);dd=np.min(np.hypot(q[:,0]-x,q[:,1]-y));m=max(m,np.clip(1.4-dd/24,0,.9))
        c=g*(1-m)+soil*m;v=1+.10*n2(x,y)+rng.uniform(-.075,.075);e=np.hypot((x-700)/900,(y-430)/560);return c*v*(1.08-.28*e**2)
    s.img=mosaic(col,22)
    # nest mound
    for i in range(420):
        a=rng.uniform(0,6.28);r=abs(rng.normal(0,1))*3.2+2.3
        if r>9: continue
        s.m('soil_pellet_LOD0',NEST[0]+np.cos(a)*r*9,NEST[1]+np.sin(a)*r*7.4,yaw=a*3,sc=rng.uniform(1.1,2.1),lift=max(0,(6-abs(r-4.2)*1.6))*.28,z=NEST[1]+np.sin(a)*r*7.4)
    c=tuple(int(v*K*SS) for v in NEST);cv2.ellipse(s.img,c,(int(23*K*SS),int(17*K*SS)),0,0,360,(16,24,36),-1,cv2.LINE_AA)
    for n,x,y,yaw,sc in [('stone_mossy_LOD0',1040,560,1,1.25),('stone_flat_LOD0',430,300,2,1.1),('stone_round_LOD0',1240,470,.5,1.4),('stone_round_LOD0',300,420,2.5,.9),('pebble_LOD0',800,560,1,1.2),('pebble_LOD0',610,330,2,1),('pebble_LOD0',870,590,3,.8),('leaf_oak_LOD0',770,170,.5,.8),('leaf_birch_LOD0',1130,640,2.2,.7),('leaf_maple_LOD0',250,640,1.2,.7),('leaf_oak_LOD0',1290,700,2.4,1),('acorn_LOD0',600,150,.7,.9)]: s.m(n,x,y,yaw=yaw,sc=sc)
    for x,y,yaw,sc in [(945,262,.4,.85),(985,288,2,.75),(975,240,3.4,.7)]: s.m('raspberry_LOD0',x,y,yaw=yaw,sc=sc)
    s.m('dandelion_LOD0',430,570,yaw=.6,sc=.42)
    s.m('dandelion_LOD0',1330,250,yaw=2.6,sc=.6)
    s.m('honeydew_drop_LOD0',500,585,sc=1.5);s.m('seeds_LOD0',850,500,sc=1.6,yaw=1)
    s.m('biscuit_crumb_LOD0',760,600,sc=1.8)
    for x,y in [(425,540),(437,530),(431,518),(442,547),(420,527)]: s.m('aphid_LOD0',x,y,yaw=rng.uniform(0,6),sc=1.5,shadow=False,lift=5,z=571)
    def ants(tr,n,sg=1,sp=5):
        p,d=curve(*tr,n)
        for (x,y),v in zip(p[2:],d[2:]):
            back=rng.random()<.5;a=np.arctan2(v[0],v[1]/.83)+(np.pi if back else 0)+np.pi
            s.m('ant_worker_LOD0',x+rng.normal(0,sp),y+rng.normal(0,sp),yaw=a+rng.normal(0,.2),sc=1.25)
    ants(TR1,12);ants(TR2,9)
    ring=lambda cx,cy,rx,ry,n:[s.m('ant_worker_LOD0',cx+np.cos(a)*rx,cy+np.sin(a)*ry,yaw=np.arctan2(-np.cos(a),-np.sin(a))+np.pi+rng.normal(0,.3),sc=1.25) for a in np.linspace(.2,6.2,n)+rng.normal(0,.1,n)]
    ring(962,274,66,48,11)
    if alarm:
        s.m('prey_spider_LOD0',800,300,yaw=2.2,sc=1.75)
        ring(650,320,38,26,9);ring(690,350,30,18,7)
    else:
        ring(455,585,62,30,10);s.m('prey_caterpillar_LOD0',610,232,yaw=1.2,sc=1.25)
        for x,y,a in [(560,400,1),(790,350,2.5),(850,470,4),(620,560,.5)]: s.m('ant_worker_LOD0',x,y,yaw=a,sc=1.25)
    G=[(92,128,52),(110,146,58),(78,112,48),(128,158,70)]
    for _ in range(520):
        x,y=rng.uniform(-30,1470),rng.uniform(60,1000);e=max(abs(x-740)/560,abs(y-400)/330)
        if e<.8 and rng.random()>.10: continue
        big=np.clip(e-.75,0,.8); 
        if min(np.hypot(q[:,0]-x,q[:,1]-y))<45 or np.hypot(x-962,y-274)<110 or np.hypot(x-NEST[0],y-NEST[1])<130 or np.hypot(x-610,y-240)<80: continue
        blade(s,x,y,rng.uniform(7,13)+big*30,rng.uniform(.5,.9)+big*.8,rng.uniform(-7,7)*(1+big*2),rng.uniform(-.6,.6),G[rng.integers(4)])
    return s.flush(.48)
CH=[('queen',770,500,128,46),('brood',850,322,112,40),('store',480,372,112,40),('store',440,560,96,36)]
TUN=[[(640,150),(652,220),(640,290),(662,360),(650,440),(700,490)],[(642,285),(700,300),(760,318)],[(655,350),(600,360),(560,370)],[(650,440),(590,510),(520,550)]]
CH=[(n,x+110,y,a,b) for n,x,y,a,b in CH];TUN=[[(x+110,y) for x,y in t] for t in TUN]
def nest():
    s=Scene(9,10);n1,n2=noise(5,1),noise(6,1);SUR=150
    mask=np.zeros((H*SS,W*SS),np.uint8);k=K*SS
    for t in TUN:
        p=cv2.resize(np.array(t,np.float32).reshape(-1,1,2),(1,60),interpolation=cv2.INTER_LINEAR).reshape(-1,2)
        p=np.stack([np.convolve(np.pad(p[:,i],6,'edge'),np.ones(13)/13,'valid') for i in (0,1)],1)
        cv2.polylines(mask,[np.round(p*k).astype(np.int32)],False,255,int(24*k),cv2.LINE_AA)
    for _,x,y,a,b in CH:
        th=np.linspace(0,6.283,30,endpoint=False);r=1+rng.uniform(-.05,.05,30);sy=np.where(np.sin(th)>0,.8,1.0)
        cv2.fillPoly(mask,[np.round(np.stack([x+a*np.cos(th)*r,y+b*np.sin(th)*r*sy],1)*k).astype(np.int32)],255,cv2.LINE_AA)
    def col(x,y):
        if y<SUR+3*n1(x,300): return np.array([150,186,196.])*(1+.0*x)+(y/8)
        d=(y-SUR)/750;c=np.array([122,88,56.])*(1-d)+np.array([84,62,46.])*d
        if y<SUR+34: c=np.array([88,70,42.])
        return c*(1+.12*n1(x,y)+rng.uniform(-.07,.07))
    im=mosaic(col,20);n0=n1
    def cav(x,y): return np.array([66,45,32.])*(1+rng.uniform(-.08,.08))
    cave=mosaic(cav,16);m=mask.astype(np.float32)[...,None]/255
    up=cv2.GaussianBlur(np.roll(mask,int(16*k),0),(0,0),14*k/2).astype(np.float32)[...,None]/255
    rim=cv2.GaussianBlur(mask,(0,0),5*k).astype(np.float32)[...,None]/255
    im=im*(1-.28*rim); im=im*(1-m)+cave*(.55+.6*up)*m; s.img=im.astype(np.uint8)
    P=lambda n,x,y,**kw:s.m(n,x+110,y,**kw)
    P('ant_queen_LOD0',800,535,yaw=1.45,sc=1.55,shadow=False)
    for x,y,a in [(700,528,1.3),(727,538,4.4),(868,534,4.6),(845,514,1.7),(780,350,1.5),(925,345,4.7),(888,352,1.4),(400,398,1.6),(560,396,4.5),(505,402,1.5),(390,584,4.7),(480,588,1.6),(640,155,.3),(600,158,1.5),(700,160,4.7)]: P('ant_worker_LOD0',x,y,yaw=a+rng.normal(0,.15),sc=1.35,shadow=False)
    for t,ys in ((TUN[0],[(646,235,.1),(655,335,3),(652,425,.2)]),): 
        for x,y,a in ys: P('ant_worker_LOD0',x,y,yaw=1.5,sc=1.2,shadow=False,tilt=1.4+a*.1)
    for i in range(26): P('brood_larva_LOD0',800+rng.uniform(-10,110),350-rng.uniform(0,9),yaw=rng.uniform(0,6),sc=1.5,shadow=False)
    for i in range(9): P('brood_pupa_LOD0',800+rng.uniform(-20,30),350-rng.uniform(0,10),yaw=rng.uniform(1,2),sc=1.3,shadow=False)
    for i in range(18): P('brood_egg_LOD0',735+rng.uniform(-14,18),540-rng.uniform(0,6),yaw=rng.uniform(0,6),sc=2.6,shadow=False)
    for i in range(16): P('honeydew_drop_LOD0',430+rng.uniform(0,100),399-rng.uniform(0,8),sc=rng.uniform(1.3,2.2),shadow=False)
    for i in range(12): P('seeds_LOD0',420+rng.uniform(0,40),588-rng.uniform(0,7),sc=1.7,yaw=rng.uniform(0,6),shadow=False)
    for i in range(3): P('dead_insect_LOD0',405+i*32,585,sc=1.2,yaw=i,shadow=False)
    for i in range(120):
        a=rng.normal(0,48);P('soil_pellet_LOD0',640+a+np.sign(a)*14,150-max(0,16-abs(a)*.25)*rng.random(),sc=rng.uniform(1.2,2),yaw=i,shadow=False)
    G=[(92,128,52),(110,146,58),(78,112,48),(128,158,70)]
    P('stone_mossy_LOD0',930,156,sc=.9,shadow=False);P('dandelion_LOD0',1180,156,sc=.5,shadow=False)
    for _ in range(330):
        x=rng.uniform(-20,1460)
        if abs(x-750)<85: continue
        blade(s,x,152+rng.uniform(0,8),rng.uniform(4,13),rng.uniform(.4,.7),rng.uniform(-4,4),0,G[rng.integers(4)])
    return s.flush(0)
if __name__=='__main__':
    for n,f in (('forest',forest),('alarm',lambda:forest(True)),('nest',nest)):
        rng=np.random.default_rng(7);cv2.imwrite(n+'.jpg',f(),[cv2.IMWRITE_JPEG_QUALITY,88]);print(n)
