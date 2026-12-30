"""The clearing (units: mm): terrain, scanned rocks, soil crumbs, grass, moss, nest."""
import numpy as np,bpy,os
from scipy.ndimage import map_coordinates,gaussian_filter,zoom
from scipy.interpolate import CubicSpline
from PIL import Image; Image.MAX_IMAGE_PIXELS=None
from bl import *; from sdf import tube,sstep,g
import sdf
TILE=95.; HOLE=np.array([12.,235.]); HR=5.2
_r=np.random.default_rng(77)
def _noise(n,sig):
    a=gaussian_filter(_r.standard_normal((n,n)).astype('f4'),sig,mode='wrap'); return a/a.std()
N1=_noise(512,14); N2=_noise(512,3.)
_d=np.asarray(Image.open(os.path.join(PH,'brown_mud_dry/disp.png')).resize((2048,2048),Image.LANCZOS)).astype('f4')
if _d.ndim>2:_d=_d[...,0]
DISP=(_d-_d.mean())/65535. if _d.max()>300 else (_d-_d.mean())/255.
DISP=DISP/ DISP.std(); DS=gaussian_filter(DISP,7,mode='wrap')
def smp(A,x,y,per): n=A.shape[0]; return map_coordinates(A,[(-y/per*n)%n,(x/per*n)%n],order=1,mode='grid-wrap')
def track(y): return 3.2*np.sin(y/17.)+1.6*np.sin(y/7.3+1)          # the ants' trail, x at y
def height(x,y,fine=True):
    x=np.asarray(x,'f8');y=np.asarray(y,'f8'); s=x.shape; x=x.ravel();y=y.ravel()
    c=np.exp(-((x-track(y))/6.)**2)*(1-sstep(195,215,y)); a=1-.62*c
    h=1.5*smp(N1,x,y,460.)*a+.30*smp(N2,x,y,170.)*a+(.42*smp(DS,x,y,TILE)*a)
    if fine: h=h+.13*(smp(DISP,x,y,TILE)-smp(DS,x,y,TILE))*(a*.6+.4)
    r=np.hypot(x-HOLE[0],y-HOLE[1]); h=h+17*np.exp(-(r/30.)**2)-13*np.exp(-(r/8.5)**4)
    return h.reshape(s)
def surf(u,v): return np.array([u,v,float(height(np.array([u]),np.array([v]),False)[0])])
def warp(a,b,lo,hi,d):
    c=np.arange(a,b+d,d); o=[];p=b;st=d
    while p<hi: st*=1.13; p+=st; o.append(p)
    q=[];p=a;st=d
    while p>lo: st*=1.13; p-=st; q.append(p)
    return np.r_[q[::-1],c,o]
def ground(box,d=.07,hole=False):
    x=warp(box[0],box[1],-900,900,d); y=warp(box[2],box[3],-700,1300,d); X,Y=np.meshgrid(x,y); Z=height(X,Y); n,m=X.shape
    i,j=np.meshgrid(np.arange(n-1),np.arange(m-1),indexing='ij'); i=i.ravel();j=j.ravel(); F=np.c_[i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j]
    if hole: cx=(X.ravel()[F].mean(1)-HOLE[0]);cy=(Y.ravel()[F].mean(1)-HOLE[1]); F=F[np.hypot(cx,cy)>HR]
    print('ground',X.shape); me=upload('ground',dict(v=np.c_[X.ravel(),Y.ravel(),Z.ravel()],f=F),[soil()]); o=bpy.data.objects.new('ground',me); bpy.context.scene.collection.objects.link(o); return o
def soil(name='soil',gain=(1.,1.,1.),tile=TILE,wet=0.,sub='brown_mud_dry'):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m,N=mat(name); co=N('ShaderNodeTexCoord').outputs['Object']; mp=N('ShaderNodeMapping',{'Vector':co}); mp.inputs['Scale'].default_value=(1/tile,)*3
    def T(f,data): n=N('ShaderNodeTexImage',{'Vector':mp},projection='BOX',projection_blend=.25); n.image=tex(f,f'{sub}/{f}',data); return n
    c=T('diff.jpg',False); dp=T('disp.png',True); ro=T('rough.jpg',True)
    n1=N('ShaderNodeTexNoise',{'Vector':co,'Scale':.12,'Detail':4.}); n2=N('ShaderNodeTexNoise',{'Vector':co,'Scale':5.,'Detail':5.,'Roughness':.7}); v=N('ShaderNodeTexVoronoi',{'Vector':co,'Scale':7.})
    c1=N.mix(1.,c,(gain[0],gain[1],gain[2]),'MULTIPLY'); c2=N.mix(1.,c1,N.ramp(n1,[(.3,(.62,.56,.52)),(.7,(1.15,1.1,1.05))]),'MULTIPLY'); c3=N.mix(.55,c2,N.ramp(n2,[(.3,(.45,.42,.4)),(.7,(1.5,1.45,1.4))]),'MULTIPLY')
    hh=N.math('ADD',N.math('MULTIPLY',dp,1.),N.math('ADD',N.math('MULTIPLY',n2,.09),N.math('MULTIPLY',v,.05)))
    b=N('ShaderNodeBump',{'Height':hh,'Strength':.75,'Distance':1.1}); N.out(N('ShaderNodeBsdfPrincipled',{'Base Color':c3,'Roughness':N.math('MULTIPLY',ro,1-.45*wet),'Specular IOR Level':.35+.3*wet,'Normal':b})); return m
# ---------- scanned props ----------
LIB={}
def lib(i,pick=None,lod='LOD0'):
    if i in LIB: return LIB[i]
    p=os.path.join(PH,i,i+'.blend')
    with bpy.data.libraries.load(p) as (a,b): b.objects=[n for n in a.objects if ('LOD' not in n or n.endswith(lod)) and 'nodes' not in n.replace('geonodes','') and (pick is None or any(q in n for q in pick))]
    L=[]
    for o in b.objects:
        if o.type!='MESH': continue
        me=o.data; n=len(me.vertices); v=np.empty(n*3,'f4'); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); R=np.array(o.matrix_world)[:3,:3]; v=v@R.T
        c=(v.max(0)+v.min(0))/2; c[2]=v[:,2].min(); v=(v-c)/np.ptp(v,axis=0).max(); me.vertices.foreach_set('co',v.ravel()); me.update(); L.append(me)
    LIB[i]=L; print(i,len(L)); return L
def put(me,loc,size,rot=(0,0,0),name=None):
    o=bpy.data.objects.new(name or me.name,me); o.location=loc; o.scale=(size,)*3 if np.isscalar(size) else size; o.rotation_euler=rot; bpy.context.scene.collection.objects.link(o); return o
def place(i,k,x,y,size,rz=0,sink=.12,rx=0,ry=0):
    L=lib(i); return put(L[k%len(L)],(x,y,float(height(np.array([x]),np.array([y]),False)[0])-sink*size*.4),size,(rx,ry,rz))
_gn={}
def scatter(name,meshes,P,S,R,idx):
    col=bpy.data.collections.new('c_'+name)
    for i,m in enumerate(meshes): col.objects.link(bpy.data.objects.new(f'{name}_{i:03d}',m))
    me=bpy.data.meshes.new('p_'+name); me.vertices.add(len(P)); me.vertices.foreach_set('co',np.asarray(P,'f4').ravel())
    S=np.asarray(S,'f4'); S=np.repeat(S[:,None],3,1) if S.ndim==1 else S
    me.attributes.new('s','FLOAT_VECTOR','POINT').data.foreach_set('vector',S.ravel()); me.attributes.new('r','FLOAT_VECTOR','POINT').data.foreach_set('vector',np.asarray(R,'f4').ravel()); me.attributes.new('k','INT','POINT').data.foreach_set('value',np.asarray(idx,'i4'))
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); t=bpy.data.node_groups.new('gn_'+name,'GeometryNodeTree')
    t.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); t.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry'); N=t.nodes
    a=N.new('NodeGroupInput');b=N.new('NodeGroupOutput');i=N.new('GeometryNodeInstanceOnPoints');c=N.new('GeometryNodeCollectionInfo'); c.inputs[0].default_value=col; c.inputs['Separate Children'].default_value=True; c.inputs['Reset Children'].default_value=True
    def at(n,ty): q=N.new('GeometryNodeInputNamedAttribute'); q.data_type=ty; q.inputs[0].default_value=n; return q.outputs[0]
    L=t.links; L.new(a.outputs[0],i.inputs['Points']); L.new(c.outputs[0],i.inputs['Instance']); i.inputs['Pick Instance'].default_value=True; L.new(at('k','INT'),i.inputs['Instance Index'])
    e=N.new('FunctionNodeEulerToRotation'); L.new(at('r','FLOAT_VECTOR'),e.inputs[0]); L.new(e.outputs[0],i.inputs['Rotation']); L.new(at('s','FLOAT_VECTOR'),i.inputs['Scale']); L.new(i.outputs[0],b.inputs[0])
    o.modifiers.new('g','NODES').node_group=t; return o
def crumbs():
    """Self-made soil crumbs and quartz grains, plus scanned stones shrunk to grit."""
    r=np.random.default_rng(5); out=[]; ms=soil('crumb',(1.15,1.08,1.),17.)
    m,N=mat('quartz'); co=N('ShaderNodeTexCoord').outputs['Object']; n=N('ShaderNodeTexNoise',{'Vector':co,'Scale':2.5,'Detail':4.}); c=N.ramp(n,[(.3,(.55,.36,.2)),(.6,(.82,.72,.58))]); b=N('ShaderNodeBump',{'Height':n,'Strength':.4,'Distance':.1})
    N.out(N('ShaderNodeMixShader',{0:.5,1:N('ShaderNodeBsdfPrincipled',{'Base Color':c,'Roughness':.16,'Normal':b}),2:N('ShaderNodeBsdfTranslucent',{'Color':c})}))
    for i in range(9):
        off=r.random(3)*50; B=[r.normal(0,1,3) for _ in range(9)]; B=[b/np.linalg.norm(b) for b in B]; q=i>=6
        def f(P):
            d=np.linalg.norm(P,axis=-1)-.46
            for b in B: d=np.maximum(d,P@b-(.33 if q else .40)*(1+.2*np.sin(b[0]*9)))
            if not q:
                p=P+off; d=d+.05*np.sin(p[...,0]*13+3*np.sin(p[...,1]*7))*np.sin(p[...,1]*11+2*np.sin(p[...,2]*9))*np.sin(p[...,2]*12)+.022*np.sin(p[...,0]*31)*np.sin(p[...,1]*29)*np.sin(p[...,2]*33)
            return d
        v,t=sdf.march(f,(-.56,)*3,(.56,)*3,.05 if q else .035); out.append(upload(f'crumb{i}',dict(v=v,f=np.c_[t,-np.ones(len(t),'i4')]),[m if q else ms]))
    return out
def strew(name,box,n,lo,hi,rng,clear=None,meshes=None,power=2.2,hf=height,quartz=.12):
    M=meshes or CR(); P=np.c_[rng.uniform(box[0],box[1],n),rng.uniform(box[2],box[3],n)]; u=rng.random(n); S=(lo**-power+(hi**-power-lo**-power)*u)**(-1/power)
    if clear is not None: k=~clear(P[:,0],P[:,1],S); P=P[k];S=S[k]
    P=P[np.hypot(*(P-HOLE).T)>HR-1] if True else P; S=S[:len(P)]
    z=hf(P[:,0],P[:,1]); idx=np.where(rng.random(len(P))<quartz,rng.integers(6,9,len(P)),rng.integers(0,6,len(P))) if meshes is None else rng.integers(0,len(M),len(P))
    R=rng.uniform(-3.1,3.1,(len(P),3)) if meshes is None else np.c_[rng.normal(0,.35,(len(P),2)),rng.uniform(-3.1,3.1,len(P))]
    return scatter(name,M,np.c_[P,z+S*(.12 if meshes is None else -.08)],S,R,idx)
_cr=[]
def CR():
    if not _cr: _cr.extend(crumbs())
    return _cr
def bladeset():
    r=np.random.default_rng(9); out=[]
    m,N=mat('blade'); uv=N('ShaderNodeUVMap').outputs[0]; sx=N('ShaderNodeSeparateXYZ',{0:uv}); w=N('ShaderNodeTexWave',{'Vector':uv,'Scale':5.5,'Distortion':.4,'Detail':1.}); co=N('ShaderNodeTexCoord').outputs['Object']; n=N('ShaderNodeTexNoise',{'Vector':co,'Scale':14.,'Detail':5.})
    inf=N('ShaderNodeObjectInfo').outputs['Random']; g1=N.ramp(sx.outputs[1],[(0,(.20,.17,.07)),(.12,(.075,.14,.018)),(.8,(.10,.19,.025)),(1,(.34,.25,.08))]); c=N.mix(.35,g1,N.ramp(n,[(.35,(.4,.45,.3)),(.7,(1.3,1.25,1.))]),'MULTIPLY'); c=N.mix(.35,c,N.ramp(w,[(0,(.6,.65,.5)),(1,(1.2,1.2,1.1))]),'MULTIPLY')
    b=N('ShaderNodeBump',{'Height':w,'Strength':.35,'Distance':.05}); t=N.mix(1.,c,(3.2,3.,1.5),'MULTIPLY')
    N.out(N('ShaderNodeMixShader',{0:.45,1:N('ShaderNodeBsdfPrincipled',{'Base Color':c,'Roughness':.38,'Normal':b}),2:N('ShaderNodeBsdfTranslucent',{'Color':t})}))
    for i in range(8):                     # unit length 1, bent strips with a fold
        n1=36;s=np.linspace(0,1,n1); bend=r.uniform(.3,1.5); an=np.cumsum(np.r_[0,np.full(n1-1,bend/n1)*(1+s[1:]*1.6)]); y=np.r_[0,np.cumsum(np.sin(an[1:])/n1)]; z=np.r_[0,np.cumsum(np.cos(an[1:])/n1)]
        w=.021*np.minimum(1,.5+2*s)*np.sqrt(np.clip(1-s**3,0,1))+.0004; tw=r.uniform(-1,1)*s; V=[];U=[]
        for a in(-1,-.5,0,.5,1): V.append(np.c_[a*w*np.cos(tw),y-abs(a)*w*.35+a*w*np.sin(tw),z]); U.append(np.c_[np.full(n1,a*.5+.5),s])
        V=np.stack(V,1).reshape(-1,3);U=np.stack(U,1).reshape(-1,2); a,j=np.meshgrid(np.arange(n1-1),np.arange(4),indexing='ij');a=a.ravel();j=j.ravel(); out.append(upload(f'blade{i}',dict(v=V,f=np.c_[a*5+j,a*5+j+1,(a+1)*5+j+1,(a+1)*5+j],uv=U),[m]))
    return out
_bl=[]
def tufts(name,C,rng,n=(8,18),L=(45,110),spread=3.):
    if not _bl: _bl.extend(bladeset())
    P=[];S=[];R=[]
    for x,y in C:
        for _ in range(rng.integers(*n)):
            a=rng.uniform(0,6.28); q=abs(rng.normal(0,spread)); P.append((x+q*np.cos(a),y+q*np.sin(a))); S.append(rng.uniform(*L)); R.append((rng.normal(0,.12)-.05*q*0,rng.normal(0,.1),a-1.57+rng.normal(0,.5)))
    P=np.array(P); S=np.array(S); W=S*rng.uniform(.8,1.3,len(S))*.95; return scatter(name,_bl,np.c_[P,height(P[:,0],P[:,1],False)-.8],np.c_[W,S,S],R,rng.integers(0,len(_bl),len(P)))
def mosspatch(name,C,rng,n=160,rad=7.,size=(4,10)):
    M=lib('moss_01'); P=np.concatenate([np.c_[x+rng.normal(0,rad*.5,n),y+rng.normal(0,rad*.5,n)] for x,y in C]); S=rng.uniform(*size,len(P)); return scatter(name,M,np.c_[P,height(P[:,0],P[:,1],False)-.6],S,np.c_[rng.normal(0,.3,(len(P),2)),rng.uniform(0,6.28,len(P))],rng.integers(0,len(M),len(P)))
def dress(box,seed=1,crumb=26000,far=True,clear=lambda x,y,s:(np.abs(x-track(y))<3.6)&(s>.42)&(y<215)):
    """Clutter for a shot: `box` is the detailed zone."""
    r=np.random.default_rng(seed); x0,x1,y0,y1=box; ex=lambda e:(x0-e,x1+e,y0-e,y1+e)
    strew('grit',box,crumb,.10,.55,r,clear); strew('crumb',ex(15),crumb//5,.4,2.2,r,clear,power=1.8)
    st=lib('namaqualand_stones_01')+lib('namaqualand_rocks_01'); cl=lambda x,y,s:(np.abs(x-track(y))<4.+s*.7)&(y<215)
    strew('stones',ex(40),260,1.6,9,r,cl,st,1.6)
    if far:
        R=np.random.default_rng(3); C=[]
        for _ in range(260):
            x=R.uniform(-170,190); y=R.uniform(-90,420)
            if abs(x-track(min(y,215)))>17 and np.hypot(x-HOLE[0],y-HOLE[1])>42 and not(-26<x<30 and 78<y<128): C.append((x,y))
        tufts('grass',C,R); mosspatch('moss',[c for c in C[::4]],R)
        gm=lib('grass_medium_01',lod='LOD1'); P=np.c_[R.uniform(-420,420,150),R.uniform(-300,760,150)]; k=(np.abs(P[:,0])>115)|(P[:,1]>330)|(P[:,1]<-80); P=P[k]; scatter('gmed',gm,np.c_[P,height(P[:,0],P[:,1],False)-2],R.uniform(110,230,len(P)),np.c_[0*P,R.uniform(0,6.28,len(P))],R.integers(0,len(gm),len(P)))
        for i,(x,y,s,rz) in enumerate([(-22,34,26,.4),(21,58,20,2.),(-30,92,38,1.),(36,112,44,2.6),(-15,132,16,.2),(30,10,22,1.3),(-26,-14,24,2.2),(-34,205,30,.7),(52,215,34,1.9),(-60,150,60,.3),(75,160,70,1.1),(18,150,13,.4),(-9.5,71,8,1.8)]): place('rock_moss_set_01' if i%2 else 'rock_moss_set_02',i,x,y,s,rz)
        for k,x,y,s,rz,ry in[(0,-24,52,62,1.9,0),(1,28,86,70,-.5,0),(2,-20,112,55,.9,0),(1,30,180,75,.4,0),(2,18,-10,40,1.2,0)]: place('dry_branches_medium_01',k,x,y,s,rz,.02)
        for i in range(9): place('bark_debris_01',i,R.uniform(8,30)*R.choice([-1,1]),R.uniform(-10,190),R.uniform(8,18),R.uniform(0,6))
def motes(P,rad,rng,gain=1.):
    """Floating dust, lit by the sun."""
    m,N=mat('mote'); N.out(N('ShaderNodeMixShader',{0:.5,1:N('ShaderNodeBsdfDiffuse',{0:(.9*gain,.8*gain,.65*gain,1)}),2:N('ShaderNodeBsdfTranslucent',{0:(.9*gain,.8*gain,.65*gain,1)})}))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1); o=bpy.context.object; me=o.data; me.materials.append(m); me.shade_smooth(); bpy.data.objects.remove(o); return scatter('motes',[me],P,rad,np.zeros((len(P),3)),np.zeros(len(P),int))
