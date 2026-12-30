"""Wolf spider (the game's 'farkaspok'): parts, fur pattern and rig. Body about 13 mm."""
import numpy as np
from sdf import *
from ant import rot,tr,aim,two
CUT,HAIR,EYE=0,1,2
DK=np.array([.075,.05,.032]);MD=np.array([.26,.18,.11]);LT=np.array([.62,.50,.35])
def mix(a,b,t): return a+(b-a)*np.clip(t,0,1)[:,None]
def carapace():
    M=Mesh(); r=np.random.default_rng(1)
    def f(P):
        A=np.abs(P[...,0]); d=ell(P,(0,0,0),(2.45,3.0,1.35)); d=su(d,ell(P,(0,2.1,.75),(1.5,1.5,1.25)),.7)
        d=d+.18*g(A,.12)*g(P[...,1]+.7,.7)*(P[...,2]>0)
        an=np.arctan2(P[...,0],P[...,1]+.6); d=d+.05*np.cos(an*8)*(P[...,2]>0)*sstep(.6,1.6,np.hypot(P[...,0],P[...,1]+.6))
        return d
    v,t=march(f,(-2.8,-3.3,-1.6),(2.8,4.,2.3),.065); M.add(v,t,CUT,.1,mix(DK,MD,.4*np.ones(len(v))))
    # eyes: anterior row, big median pair, rear pair
    E=[(.28,3.52,.80,.14),(.70,3.38,.82,.13),(.52,3.46,1.28,.36),(1.02,2.62,1.90,.31)]
    for x,y,z,rad in E:
        for s in(-1,1):
            u,w=np.meshgrid(np.linspace(0,np.pi,20),np.linspace(0,2*np.pi,30,endpoint=False),indexing='ij')
            V=np.stack([s*x+rad*np.sin(u)*np.cos(w),y+rad*np.cos(u),z+rad*np.sin(u)*np.sin(w)],-1).reshape(-1,3)
            i,j=np.meshgrid(np.arange(19),np.arange(30),indexing='ij');i=i.ravel();j=j.ravel();k=(j+1)%30
            M.add(V,np.c_[i*30+j,i*30+k,(i+1)*30+k,(i+1)*30+j],EYE)
    def clear(c,n):
        m=np.ones(len(c))
        for x,y,z,rad in E: m*=(np.linalg.norm(np.c_[np.abs(c[:,0])-x,c[:,1]-y,c[:,2]-z],axis=1)>rad*1.12)
        return m
    P,N=scatter(v,t,26000,r,clear); a=np.abs(P[:,0])
    band=sstep(.75,.45,a+.12*np.sin(P[:,1]*4))+.75*sstep(1.7,2.1,a); c=mix(DK*1.1,LT,band)*r.uniform(.6,1.3,(len(P),1))
    away=np.c_[P[:,0]*.4,-np.ones(len(P)),0*a]; hairs(M,P,N,away,.42,.011,r,1.7,.4,.22,HAIR,.6,c)
    P,N=scatter(v,t,500,r,lambda c,n:clear(c,n)*(c[:,1]>1.2)); hairs(M,P,N,(0,.3,.6),.85,.011,r,.4,.4,.25,HAIR,.6,DK*1.3,3); return M.done()
def abdomen():
    M=Mesh(); r=np.random.default_rng(2)
    f=lambda P: su(su(ell(P,(0,-3.6,.35),(2.5,3.6,2.15)),ell(P,(0,-2.4,.3),(2.1,2.4,1.9)),.5),cap(P,(0,.1,0),(0,-1,0),.4),.4)
    v,t=march(f,(-2.8,-7.6,-2.2),(2.8,.6,2.9),.085); M.add(v,t,CUT,.1,MD*.6)
    for s in(-1,1): V,F=tube([(s*.25,-7.0,.1),(s*.35,-7.6,.05),(s*.36,-8.0,.1)],[.2,.17,.06],12); M.add(V,F,CUT,.2,MD)
    P,N=scatter(v,t,46000,r); a=np.abs(P[:,0]); y=-P[:,1]
    heart=sstep(.62,.4,a-.1*np.sin(y*2.2))*(y<3.6)*(y>.3); chev=sstep(.25,.7,np.sin((y-a*.9)*3.1))*sstep(1.7,1.,a)*(y>3.2); flank=sstep(1.3,-.3,P[:,2])
    c=mix(DK*1.35,LT,np.clip(.95*heart+.8*chev+.55*flank,0,1))*r.uniform(.6,1.3,(len(P),1))
    hairs(M,P,N,(0,-1,-.1),.55,.012,r,1.6,.45,.2,HAIR,.6,c); P,N=scatter(v,t,1300,r); hairs(M,P,N,(0,-1,0),1.0,.011,r,.5,.5,.2,HAIR,.7,LT*.8,3); return M.done()
def seg(L,rad,seed,nh,rings=(),spines=0,hl=.38,base=MD):
    M=Mesh(); r=np.random.default_rng(seed); n=len(rad); V,F=tube([(0,a,0) for a in np.linspace(0,L,n)],rad,20); M.add(V,F,CUT,.35,base*.55); T=tris(F); V=V.astype('f4')
    P,N=scatter(V,T,nh,r); y=P[:,1]/L; d=sum((g(y-a,.09) for a in rings),np.zeros(len(P))); c=mix(LT*.85,DK,np.clip(d*1.3,0,1))*r.uniform(.6,1.3,(len(P),1))
    hairs(M,P,N,(0,1,0),hl,.0095,r,1.25,.35,.22,HAIR,.6,c); P,N=scatter(V,T,max(6,nh//45),r); hairs(M,P,N,(0,1,0),hl*2.1,.0095,r,.35,.4,.2,HAIR,.7,LT*.7,3)
    if spines: P,N=scatter(V,T,spines,r); hairs(M,P,N,(0,1,0),1.25,.034,r,.9,.15,.1,CUT,.1,DK*.4,3)
    return M
SL=[(4.6,4.6,4.3),(4.3,4.2,4.1),(4.0,3.9,4.0),(5.0,5.0,5.6)]   # femur, patella+tibia, metatarsus+tarsus
def tar(L,seed):
    M=seg(L,[.20,.20,.18,.16,.15,.14,.12,.04],seed,2300,(.3,.62),10,.3)
    for s in(-1,1): V,F=tube([(s*.03,L-.05,.03),(s*.09,L+.12,.08),(s*.1,L+.26,-.02)],[.04,.035,.006],8); M.add(V,F,CUT,0,DK*.3)
    return M.done()
def chel():
    M=seg(1.75,[.45,.60,.60,.52,.36],40,5000,(),0,.36,DK); 
    V,F=tube([(-.12,1.62,-.05),(-.2,1.95,-.05),(-.42,2.2,-.1),(-.72,2.28,-.16)],[.2,.15,.09,.012],14); M.add(V,F,CUT,.15,(.05,.012,.006)); return M.done()
def parts():
    D={'car':carapace(),'abd':abdomen(),'chR':chel(),'pal1':seg(1.9,[.28,.32,.3,.24],50,1500).done(),'pal2':seg(1.9,[.24,.29,.33,.36,.14],51,2200).done()}
    d=dict(D['chR']); d['v']=d['v']*[-1,1,1]; f=d['f']; q=f[:,3]>=0; d['f']=np.where(q[:,None],f[:,[3,2,1,0]],np.c_[f[:,2],f[:,1],f[:,0],f[:,3]]); D['chL']=d
    D['cox']=seg(1.35,[.45,.58,.52,.4],52,900).done()
    for i,(a,b,c) in enumerate(SL):
        D[f'fem{i}']=seg(a,[.36,.52,.55,.50,.44,.38],60+i,4200,(.3,.68),7).done(); D[f'tib{i}']=seg(b,[.34,.42,.36,.36,.35,.31,.26],70+i,4200,(.12,.5,.85),9).done(); D[f'tar{i}']=tar(c,80+i)
    return D
HIP=[(1.55,1.9),(1.9,.7),(1.9,-.55),(1.55,-1.75)]
FOOT=[(5.2,9.2),(8.3,3.4),(8.0,-3.0),(6.0,-10.2)]
def pose(B,feet,chel_open=.1,fang=0,palp=0.,abd=0.,lift=None):
    """feet: dict (i,side)->world tip."""
    out={'car':[B],'abd':[B@tr(0,-2.75,.25)@rot('x',abd)]}; up=B[:3,2]
    out['chR']=[B@tr(.58,3.25,.35)@rot('z',-chel_open)@rot('x',-1.25+.8*chel_open)]; out['chL']=[B@tr(-.58,3.25,.35)@rot('z',chel_open)@rot('x',-1.25+.8*chel_open)]
    out['pal1']=[];out['pal2']=[];out['cox']=[]
    for s in(1,-1):
        Q=B@tr(s*1.15,2.6,-.35)@rot('z',-s*.35)@rot('x',.35+palp*s); out['pal1'].append(Q); out['pal2'].append(Q@tr(0,1.85,0)@rot('x',-1.0))
    for i in range(4):
        a,b,c=SL[i]
        for n in('fem','tib','tar'): out[f'{n}{i}']=[]
        for s in(1,-1):
            F=feet[(i,s)]; h=(B@np.array([s*HIP[i][0],HIP[i][1],-.45,1]))[:3]; v=F-h; v=v-(v@up)*up; v/=max(np.linalg.norm(v),1e-6)
            T=h+(v*.95-up*.05)*1.25; v2=T-F; hh=v2-(v2@up)*up; hh/=max(np.linalg.norm(hh),1e-6); A=F+(hh*.62+up*.78)*c*.98
            K=two(T,A,a,b,up+v*.1); e=A-K; L=np.linalg.norm(e); A=K+e/L*b if L>b*1.001 else A
            out['cox'].append(aim(h,T-h,up)); out[f'fem{i}'].append(aim(T,K-T,up)); out[f'tib{i}'].append(aim(K,A-K,up+v*.5)); out[f'tar{i}'].append(aim(A,F-A,up))
    return out
