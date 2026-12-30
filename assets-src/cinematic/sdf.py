"""Signed-distance sculpting helpers: numpy grids -> smooth meshes with real hair geometry."""
import numpy as np
from skimage.measure import marching_cubes

def ell(p, c, r):
    q=(p-np.array(c,'f4'))/np.array(r,'f4'); k0=np.linalg.norm(q,axis=-1); k1=np.linalg.norm(q/np.array(r,'f4'),axis=-1)
    return k0*(k0-1)/np.maximum(k1,1e-6)
def cap(p,a,b,ra,rb=None):
    rb=ra if rb is None else rb; a=np.array(a,'f4'); b=np.array(b,'f4'); d=b-a
    t=np.clip(((p-a)@d)/(d@d),0,1); return np.linalg.norm(p-a-t[...,None]*d,axis=-1)-(ra+(rb-ra)*t)
def su(a,b,k):
    if k<=0: return np.minimum(a,b)
    h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def ss(a,b,k): return -su(-a,b,k)   # a minus b
def g(x,w): return np.exp(-(x/w)**2)
def sstep(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)

class Mesh:
    def __init__(s): s.v=[];s.f=[];s.m=[];s.soft=[];s.col=[];s.n=0
    def add(s,v,f,mat,soft=0.,col=(1,1,1)):
        v=np.asarray(v,'f4'); f=np.asarray(f,'i4')
        if f.shape[1]==3: f=np.c_[f,-np.ones(len(f),'i4')]
        s.f.append(np.where(f>=0,f+s.n,-1)); s.v.append(v); s.m.append(np.full(len(f),mat,'i4'))
        s.soft.append(np.broadcast_to(np.asarray(soft,'f4'),(len(v),)).copy()); s.col.append(np.broadcast_to(np.asarray(col,'f4'),(len(v),3)).copy()); s.n+=len(v)
        return s
    def done(s): return dict(v=np.concatenate(s.v),f=np.concatenate(s.f),m=np.concatenate(s.m),soft=np.concatenate(s.soft),col=np.concatenate(s.col))

def march(fn, lo, hi, h):
    ax=[np.arange(l,u+h,h,dtype='f4') for l,u in zip(lo,hi)]
    P=np.stack(np.meshgrid(*ax,indexing='ij'),-1)
    d=fn(P); v,f,n,_=marching_cubes(d,0,spacing=(h,)*3)
    v=v+np.array(lo); return v.astype("f4"), f.astype("i4")

def normals(v,f):
    a,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]]; fn=np.cross(b-a,c-a); n=np.zeros_like(v)
    for i in range(3): np.add.at(n,f[:,i],fn)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12), np.linalg.norm(fn,axis=1)/2

def scatter(v,f,count,rng,mask=None):
    f=f[:,:3]; n,area=normals(v,f)
    w=area.copy()
    if mask is not None: w*=mask(v[f].mean(1),n[f].mean(1))
    i=rng.choice(len(f),count,p=w/w.sum()); r=rng.random((count,2)); s=r.sum(1)>1; r[s]=1-r[s]
    a=1-r.sum(1); b=np.c_[a,r]; P=(v[f[i]]*b[...,None]).sum(1); N=(n[f[i]]*b[...,None]).sum(1)
    return P,N/np.linalg.norm(N,axis=1,keepdims=True)

def hairs(mesh,P,N,back,length,rad,rng,lay=1.,bend=.5,jit=.25,mat=1,soft=1.,col=(1,1,1),segs=2):
    """Tapered three-sided hairs growing from P, leaning along `back`."""
    k=len(P); back=np.broadcast_to(np.asarray(back,'f4'),(k,3)); T=back-(back*N).sum(1,keepdims=True)*N
    d=N+lay*T+rng.normal(0,jit,(k,3)); d/=np.linalg.norm(d,axis=1,keepdims=True)
    L=(np.broadcast_to(length,(k,))*rng.uniform(.6,1.25,k))[:,None]
    side=np.cross(d,N+rng.normal(0,.3,(k,3))); side/=np.maximum(np.linalg.norm(side,axis=1,keepdims=True),1e-6); up=np.cross(side,d)
    R=np.broadcast_to(rad,(k,)); V=[]; p=P-d*L*.03
    for s in range(segs+1):
        r=(R*(1-s/(segs+.0001))+1e-5)[:,None]
        if s<segs:
            for a in (0,2.094,4.189): V.append(p+(np.cos(a)*side+np.sin(a)*up)*r)
        else: V.append(p)
        d2=d+bend*T/segs*(s+1)-bend*.25*N/segs; d2/=np.linalg.norm(d2,axis=1,keepdims=True); p=p+d2*L/segs
    nv=3*segs+1; V=np.stack(V,1).reshape(-1,3); F=[]
    for s in range(segs-1):
        for a in range(3): F.append([3*s+a,3*s+(a+1)%3,3*s+3+(a+1)%3,3*s+3+a])
    for a in range(3): F.append([3*(segs-1)+a,3*(segs-1)+(a+1)%3,nv-1,-1])
    F=np.array(F); off=(np.arange(k)*nv)[:,None,None]; FF=np.where(F[None]>=0,F[None]+off,-1).reshape(-1,4)
    c=np.broadcast_to(np.asarray(col,'f4'),(k,3)); mesh.add(V,FF,mat,np.repeat(np.broadcast_to(soft,(k,)),nv),np.repeat(c,nv,0))

def tube(pts,rad,sides=18,squash=1.,sub=6):
    """Smooth swept limb through pts with radii; closed ends. Returns v,f(quads/tris)."""
    from scipy.interpolate import PchipInterpolator as PI
    pts=np.array(pts,'f4'); rad=np.array(rad,'f4'); t=np.r_[0,np.cumsum(np.maximum(np.linalg.norm(np.diff(pts,axis=0),axis=1),1e-4))]
    tt=np.unique(np.concatenate([np.linspace(t[i],t[i+1],sub,endpoint=False) for i in range(len(t)-1)]+[[t[-1]]]))
    c=PI(t,pts)(tt); r=np.maximum(PI(t,rad)(tt),1e-4); d=np.gradient(c,axis=0); d/=np.maximum(np.linalg.norm(d,axis=1,keepdims=True),1e-9)
    z=np.array([0,0,1.]); x=np.cross(d,z); bad=np.linalg.norm(x,axis=1)<.05; x[bad]=[1,0,0]; x/=np.linalg.norm(x,axis=1,keepdims=True); u=np.cross(x,d)
    a=np.linspace(0,2*np.pi,sides,endpoint=False); n=len(c)
    V=(c[:,None]+(np.cos(a)[None,:,None]*x[:,None]+np.sin(a)[None,:,None]*u[:,None]*squash)*r[:,None,None]).reshape(-1,3)
    i,j=np.meshgrid(np.arange(n-1),np.arange(sides),indexing='ij'); i=i.ravel();j=j.ravel(); k=(j+1)%sides
    F=np.c_[i*sides+j,i*sides+k,(i+1)*sides+k,(i+1)*sides+j]
    V=np.r_[V,c[:1],c[-1:]]; jj=np.arange(sides); kk=(jj+1)%sides
    caps=np.r_[np.c_[kk,jj,np.full(sides,len(V)-2),np.full(sides,-1)],np.c_[(n-1)*sides+jj,(n-1)*sides+kk,np.full(sides,len(V)-1),np.full(sides,-1)]]
    F=F[:,::-1]; caps=np.c_[caps[:,2],caps[:,1],caps[:,0],caps[:,3]]; return V,np.r_[F,caps]
def tris(f): 
    q=f[f[:,3]>=0]; t=f[f[:,3]<0][:,:3]; return np.r_[q[:,[0,1,2]],q[:,[0,2,3]],t]
