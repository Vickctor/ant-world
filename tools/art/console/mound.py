import scene,cv2,numpy as np
from scene import *
import os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..','src','ui','assets','console')+os.sep
HH=150;B=600;LOW=36
rr=np.random.default_rng(21);wob=cv2.resize(rr.uniform(-1,1,(1,60)).astype(np.float32),(1600,1),interpolation=cv2.INTER_CUBIC)[0]
g=lambda x,c,a,b,p=2.:np.exp(-np.abs((x-c)/np.where(x<c,a,b))**p)
def prof(x):
    x=np.asarray(x,float);w=wob[np.clip(x+60,0,1599).astype(int)]
    return 8+3.5*w+62*g(x,752,120,150,1.75)+15*g(x,905,60,70)+25*g(x,1322,70,55,1.9)+12*g(x,70,80,60)+7*g(x,470,50,60)
HX=757
def draw(bg):
    scene.rng=np.random.default_rng(4);r=np.random.default_rng(5);s=Scene(9,16);k=K*SS;n1=noise(9,1)
    tex=mosaic(lambda x,y:np.array([98,68,44.])*(1+.12*n1(x,y)+scene.rng.uniform(-.09,.09)),16);scene.rng=r
    xs=np.arange(-20,1470,4.);m=np.zeros((H*SS,W*SS),np.uint8)
    cv2.fillPoly(m,[np.round(np.array([[x,B-prof(x)+4] for x in xs]+[[1470,B+LOW],[-20,B+LOW]])*k).astype(np.int32)],255,cv2.LINE_AA)
    a=m[...,None]/255.;s.img=(tex*.8*a+bg*(1-a)).astype(np.uint8)
    P0,C0=M['soil_pellet_LOD0'];C1,=(M['soil_pellet_LOD1'][1],);P1=M['soil_pellet_LOD1'][0]
    def pel(x,y,sc,tint,z,ao=1):
        yaw=r.uniform(0,6.28);sq=P1*np.array([1,r.uniform(.75,1.05),1])
        if ao: s.add(sq*1.15,np.full_like(C1,0)+np.array([60,40,27.]),x+1.0,y+1.6,yaw=yaw,sc=sc,shadow=False,z=z-.01)
        s.add(sq if sc<1 else P0*np.array([1,r.uniform(.75,1.05),1]),(C1 if sc<1 else C0)*tint,x,y,yaw=yaw,sc=sc,shadow=False,z=z)
    def tint(x,y):
        d=(y-(B-prof(x)));sl=float(prof(x+7)-prof(x-7))/14
        lit=1.10+np.clip(sl,-1,1)*.26-np.clip(d/70,0,1)*.24
        t=np.array([.99,1.01,1.0])*lit*r.uniform(.84,1.16);
        if r.random()<.10:t*=np.array([1.16,1.12,1.02])
        if abs(x-HX)<34 and d<26:t*=.86
        return t
    # crater: back rim, dark opening, then the front grains cover its lower lip
    top=B-float(prof(HX))
    for i in range(60):
        an=r.uniform(-1.45,1.45);pel(HX+np.sin(an)*21,top+4-np.cos(an)*7,r.uniform(.7,1.4),np.array([.86,.82,.76]),top-30+i*.01)
    th=np.linspace(0,2*np.pi,25);el=np.stack([HX+np.cos(th)*21,top+5+np.sin(th)*8],1)
    s.objs.append((B+999,np.stack([np.repeat([[HX,top+5]],24,0),el[:-1],el[1:]],1)*k,np.full((24,3),0)+np.array([24,14,9.])))
    n=8200
    for i in range(n):
        x=r.uniform(-12,1452) if i%5<2 else r.normal(760,92) if i%5<4 else r.normal(1320,48)
        h=float(prof(x));d=r.random()**1.35*(h+LOW-8)
        if abs(x-HX)<19 and d<13: continue
        if d>h and r.random()<(d-h)/(LOW-8)*1.05+.25: continue   # fewer grains further down: melts into the soil
        y=B-h+d;sc=float(np.clip(np.exp(r.normal(-.34,.50)),.38,2.2))*(.82 if d>h else 1)
        pel(x,y+3,sc,tint(x,y),y)
    for i in range(34):  # front lip
        x=HX+r.uniform(-25,25);y=top+15-((x-HX)/25)**2*9+r.uniform(-1,2);pel(x,y+2,r.uniform(.7,1.4),tint(x,y+4),B+1000+y)
    # twigs, stones, a leaf shred
    def twig(x,L,an,w=1.1,c=(116,86,58)):
        y=B-float(prof(x))+3;d=np.array([np.cos(an),np.sin(an)])*L/2;nn=np.array([-np.sin(an),np.cos(an)])*w;T=[];CC=[];N=6;bend=r.uniform(-3,3)
        for i in range(N):
            f=lambda t:np.array([x,y])+d*(2*t-1)+np.array([0,-bend*4*t*(1-t)]);p,q=f(i/N),f((i+1)/N);w1,w2=1-.5*i/N,1-.5*(i+1)/N
            for a1,b1,c1,sh in ((p+nn*w1,q+nn*w2,p,.62),(q+nn*w2,q,p,.62),(p,q,p-nn*w1,1.08),(q,q-nn*w2,p-nn*w1,1.08)):T.append([a1,b1,c1]);CC.append(np.array(c)*sh)
        s.objs.append((y+5,np.array(T)*k,np.clip(np.array(CC),0,255)))
    for x,L,an,w in ((676,44,-.52,1.3),(846,36,.50,1.1),(612,30,-.12,1),(1268,34,-.42,1.2),(1385,26,.4,.9),(118,30,.15,1.1),(980,32,.12,1)): twig(x,L,an,w)
    for x,sc,nm,yw in ((640,.62,'pebble_LOD0',1),(905,.8,'pebble_LOD0',2.2),(931,.45,'pebble_LOD0',.4),(1236,.6,'pebble_LOD0',3),(392,.7,'pebble_LOD0',1.7),(168,.5,'pebble_LOD0',.8),(1080,.55,'pebble_LOD0',2.6)): s.m(nm,x,B-float(prof(x))+5,yaw=yw,sc=sc,shadow=False,z=B-float(prof(x))+7)
    s.m('leaf_birch_LOD0',1012,B-float(prof(1012))+4,yaw=.5,sc=.30,shadow=False,z=B+2)
    s.m('seeds_LOD0',560,B-float(prof(560))+4,yaw=1,sc=1.2,shadow=False,z=B+2)
    G=[(92,128,52),(110,146,58),(78,112,48),(128,158,70),(104,120,50)];DRY=[(176,156,92),(158,132,78)]
    def tuft(c,n,sd,hi):
        for _ in range(n):
            x=c+r.normal(0,sd);fall=np.exp(-((x-c)/sd)**2/3);dry=r.random()<.13
            blade(s,x,B-float(prof(x))+r.uniform(5,12),r.uniform(.45,1)*hi*(.5+.5*fall),r.uniform(.3,.62),r.uniform(-3.4,3.4)+(x-c)/sd*1.3,r.uniform(-.5,.5),(DRY if dry else G)[r.integers(2 if dry else 5)])
    for c,n_,sd,hi in ((14,26,26,8),(338,20,17,6),(516,26,20,7.5),(1130,34,30,7.5),(1196,10,12,5),(1428,28,20,8.5),(890,7,10,3.8)): tuft(c,n_,sd,hi)
    s.shadow[:]=0;im=s.flush(0).astype(np.float32);y1=int((B+LOW)*K);return im[y1-int(HH*K):y1]
b,w=draw(0),draw(255);a=np.clip(255-(w-b).mean(2),0,255);rgb=np.where(a[...,None]>1,b/np.maximum(a[...,None],1)*255,0)
f=np.ones(a.shape[0]);t=int(22*K);f[-t:]=np.linspace(1,0,t)**1.2
# grains stay solid a little longer than the plain soil while the bottom fades out
lum=np.clip((rgb.max(2)-88)/70,0,1);a=a*np.clip(f[:,None]*(1+.7*lum*(f[:,None]>.12)),0,1)
o=np.dstack([np.clip(rgb,0,255),a]).astype(np.uint8);cv2.imwrite(OUT+'mound.webp',o,[cv2.IMWRITE_WEBP_QUALITY,90])
fo=cv2.imread('forest.jpg').astype(float);soil=cv2.imread(OUT+'soil.jpg').astype(float);h0=int(246*K);fo[H-h0:]=cv2.resize(soil,(W,h0));y=H-h0+int(LOW*K)-o.shape[0]
A=o[...,3:]/255.;fo[y:y+o.shape[0]]=fo[y:y+o.shape[0]]*(1-A)+o[...,:3]*A
cv2.imwrite('c.jpg',fo[H-h0-190:H-h0+110].astype(np.uint8),[1,92]);cv2.imwrite('c2.png',fo[H-h0-150:H-h0+70,620:1420].astype(np.uint8));print(o.shape)
