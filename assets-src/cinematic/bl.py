"""Blender side: mesh upload, materials, instances, keyed transforms, render settings."""
import bpy,numpy as np,os
from mathutils import Matrix
PH=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','ph')
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def upload(name,d,mats):
    f=d['f']; me=bpy.data.meshes.new(name); q=f[:,3]>=0; cnt=np.where(q,4,3); fl=f.ravel(); loops=fl[fl>=0]
    me.vertices.add(len(d['v'])); me.vertices.foreach_set('co',d['v'].astype('f4').ravel()); me.loops.add(len(loops)); me.loops.foreach_set('vertex_index',loops.astype('i4'))
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.r_[0,np.cumsum(cnt)[:-1]].astype('i4'))
    if 'm' in d: me.polygons.foreach_set('material_index',d['m'].astype('i4'))
    for n in ('soft',):
        if n in d: me.attributes.new(n,'FLOAT','POINT').data.foreach_set('value',d[n].astype('f4'))
    if 'col' in d: me.attributes.new('col','FLOAT_VECTOR','POINT').data.foreach_set('vector',d['col'].astype('f4').ravel())
    if 'uv' in d: me.uv_layers.new(name='UVMap').data.foreach_set('uv',d['uv'][loops].astype('f4').ravel())
    me.update(calc_edges=True); me.shade_smooth()
    for m in mats: me.materials.append(m)
    return me
class NT:
    def __init__(s,m): s.m=m; s.t=m.node_tree; s.n=s.t.nodes; s.l=s.t.links
    def __call__(s,ty,ins=None,out=0,**kw):
        n=s.n.new(ty)
        for k,v in kw.items(): setattr(n,k,v)
        for k,v in (ins or {}).items():
            i=n.inputs[k]
            if isinstance(v,tuple) and len(v)==2 and hasattr(v[0],'outputs'): s.l.new(v[0].outputs[v[1]],i)
            elif hasattr(v,'outputs'): s.l.new(v.outputs[0],i)
            elif hasattr(v,'is_output'): s.l.new(v,i)
            else: i.default_value=v
        return n
    def math(s,op,a,b=0.,c=None,clamp=False):
        d={0:a,1:b}; 
        if c is not None: d[2]=c
        return s('ShaderNodeMath',d,operation=op,use_clamp=clamp)
    def ramp(s,f,stops):
        n=s('ShaderNodeValToRGB',{0:f}); e=n.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for x,(p,c) in zip(e,stops): x.position=p; x.color=(*c,1)
        return n
    def mix(s,f,a,b,mode='MIX'):
        n=s('ShaderNodeMix',data_type='RGBA',blend_type=mode)
        for i,v in((0,f),(6,a),(7,b)):
            if hasattr(v,'outputs'): s.l.new(v.outputs[2] if v.bl_idname=='ShaderNodeMix' else v.outputs[0],n.inputs[i])
            elif hasattr(v,'is_output'): s.l.new(v,n.inputs[i])
            else: n.inputs[i].default_value=(*v,1) if isinstance(v,tuple) and len(v)==3 else v
        return n.outputs[2]
    def out(s,sh,disp=None): 
        o=s('ShaderNodeOutputMaterial',{0:sh}); 
        if disp is not None: s.l.new(disp.outputs[0],o.inputs[2])
def mat(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; m.node_tree.nodes.clear(); return m,NT(m)
def cuticle(name,dark,warm,rough=.34,cell=62,scale=1.,bump=.25,usecol=False):
    """Insect cuticle: near-black polished shell with micro-reticulation, amber where thin and backlit."""
    m,N=mat(name); co=N('ShaderNodeTexCoord').outputs['Object']; soft=N('ShaderNodeAttribute',attribute_name='soft').outputs['Fac']
    v=N('ShaderNodeTexVoronoi',{'Vector':co,'Scale':cell/scale},feature='DISTANCE_TO_EDGE'); w=N.math('MINIMUM',v,.12)
    n=N('ShaderNodeTexNoise',{'Vector':co,'Scale':9/scale,'Detail':6.,'Roughness':.6}); h=N.math('ADD',N.math('MULTIPLY',w,5.),N.math('MULTIPLY',n,.7))
    b=N('ShaderNodeBump',{'Height':h,'Strength':bump,'Distance':.006*scale})
    base=N.mix(soft,dark,warm)
    if usecol: base=N('ShaderNodeAttribute',attribute_name='col').outputs['Color']
    r=N('ShaderNodeMapRange',{0:n,1:.3,2:.7,3:rough*.8,4:rough*1.35})
    p=N('ShaderNodeBsdfPrincipled',{'Base Color':base,'Roughness':r,'IOR':1.56,'Coat Weight':.25,'Coat Roughness':.18,'Normal':b})
    t=N('ShaderNodeBsdfTranslucent',{'Color':N.mix(.0,(.75,.24,.05),(.75,.24,.05))})
    N.out(N('ShaderNodeMixShader',{0:N.math('MULTIPLY',soft,.55,clamp=True),1:p,2:t})); return m
def hairmat(name,gain=1.,trans=.45,rough=.35):
    m,N=mat(name); c=N('ShaderNodeAttribute',attribute_name='col').outputs['Color']; c2=N.mix(1.,c,(gain,gain,gain),'MULTIPLY')
    p=N('ShaderNodeBsdfPrincipled',{'Base Color':c2,'Roughness':rough,'Specular IOR Level':.7}); t=N('ShaderNodeBsdfTranslucent',{'Color':N.mix(1.,c,(gain*1.5,gain*1.4,gain*1.2),'MULTIPLY')})
    N.out(N('ShaderNodeMixShader',{0:trans,1:p,2:t})); return m
def eyemat(name,cell=0.,scale=1.,col=(.006,.005,.006),rough=.09):
    m,N=mat(name); d={'Base Color':(*col,1),'Roughness':rough,'IOR':1.6,'Coat Weight':1.,'Coat Roughness':.03}
    if cell:
        co=N('ShaderNodeTexCoord').outputs['Object']; v=N('ShaderNodeTexVoronoi',{'Vector':co,'Scale':cell/scale,'Randomness':.25}); d['Normal']=N('ShaderNodeBump',{'Height':N.math('POWER',v,2.),'Strength':.6,'Distance':-.02*scale}); d['Roughness']=.2; d['Coat Weight']=.4
    N.out(N('ShaderNodeBsdfPrincipled',d)); return m
def ant_mats(scale=1.,tag=''):
    return [cuticle('cut'+tag,(.0105,.0065,.0048),(.085,.030,.011),.33,60,scale),hairmat('anthair'+tag,.9),eyemat('eye'+tag,58,scale)]
def spider_mats(): return [cuticle('spcut',DK_,DK_,.4,9,1.,.3,True),hairmat('fur',1.,.3,.5),eyemat('speye',0,1.,(.012,.008,.006),.05)]
DK_=(.05,.03,.02)

class Rigged:
    """One creature: an object per rigid part, sharing meshes; transforms are keyed per frame for true motion blur."""
    def __init__(s,name,meshes,layout,coll):
        s.ob={}; s.fc=[]
        for part,n in layout.items():
            s.ob[part]=[]
            for i in range(n):
                o=bpy.data.objects.new(f'{name}.{part}{i}',meshes[part]); coll.objects.link(o); o.rotation_mode='QUATERNION'; s.ob[part].append(o)
        s.prev={}
    def key(s,frames,poses):
        """poses: list of part->[4x4], one per (sub)frame."""
        for part,obs in s.ob.items():
            for i,o in enumerate(obs):
                keyobj(o,frames,[p[part][i] for p in poses])
def fcurves(o,n=10,paths=(('location',3),('rotation_quaternion',4),('scale',3))):
    ad=o.animation_data
    if ad and ad.action and '_fc' in o: pass
    if not ad or not ad.action:
        a=bpy.data.actions.new(o.name); o.animation_data_create().action=a
        slot=a.slots.new(id_type='OBJECT',name=o.name); o.animation_data.action_slot=slot
        bag=a.layers.new('L').strips.new(type='KEYFRAME').channelbag(slot,ensure=True)
        for p,c in paths:
            for i in range(c): bag.fcurves.new(p,index=i)
    a=o.animation_data.action; return a.layers[0].strips[0].channelbags[0].fcurves
def keyobj(o,frames,Ms):
    M=[Matrix(np.asarray(m).tolist()) for m in Ms]; T=[];pq=None
    for m in M:
        l,q,sc=m.decompose()
        if pq is not None and pq.dot(q)<0: q=-q
        pq=q; T.append((*l,*q,*sc))
    T=np.array(T)
    for k,fc in enumerate(fcurves(o)):
        if len(fc.keyframe_points)!=len(frames):
            fc.keyframe_points.clear(); fc.keyframe_points.add(len(frames))
            fc.keyframe_points.foreach_set('interpolation',np.ones(len(frames),'i4'))
        fc.keyframe_points.foreach_set('co',np.c_[frames,T[:,k]].astype('f4').ravel()); fc.update()
def tex(name,path,data=False):
    i=bpy.data.images.load(os.path.abspath(os.path.join(PH,path)),check_existing=True)
    if data: i.colorspace_settings.name='Non-Color'
    return i
def world(hdr,strength=1.,rotz=0.,tint=None):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; w.node_tree.nodes.clear(); N=NT(w)
    c=N('ShaderNodeTexCoord').outputs['Generated']; mp=N('ShaderNodeMapping',{'Vector':c}); mp.inputs['Rotation'].default_value=(0,0,rotz)
    e=N('ShaderNodeTexEnvironment',{'Vector':mp}); e.image=tex('hdr',hdr); N('ShaderNodeOutputWorld',{0:N('ShaderNodeBackground',{0:N.mix(1.,e,tint or (1,1,1),'MULTIPLY'),1:strength})})
    w.cycles.sampling_method='MANUAL'; w.cycles.sample_map_resolution=1024; return w
def sun(d,strength,col,angle=.53):
    from mathutils import Vector
    l=bpy.data.lights.new('sun','SUN'); l.energy=strength; l.color=col; l.angle=np.radians(angle); o=bpy.data.objects.new('sun',l); o.rotation_mode='QUATERNION'; o.rotation_quaternion=Vector(d).to_track_quat('Z','Y'); bpy.context.scene.collection.objects.link(o); return o
def camera(lens=50,fstop=2.8):
    c=bpy.data.cameras.new('cam'); o=bpy.data.objects.new('cam',c); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera=o; o.rotation_mode='QUATERNION'; c.sensor_width=36; c.lens=lens; c.clip_start=.02; c.clip_end=5000; c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.aperture_blades=0; return o
def look(p,t,roll=0.):
    p=np.asarray(p,float);t=np.asarray(t,float); f=t-p; f/=np.linalg.norm(f); x=np.cross(f,[0,0,1]); x/=np.linalg.norm(x); u=np.cross(x,f)
    c,s=np.cos(roll),np.sin(roll); x,u=c*x+s*u,-s*x+c*u; M=np.eye(4); M[:3,0]=x;M[:3,1]=u;M[:3,2]=-f;M[:3,3]=p; return M
def settings(w,h,spp,mb=True,passes=True):
    s=bpy.context.scene; r=s.render; r.engine='CYCLES'; c=s.cycles; c.device='CPU'; r.resolution_x=w; r.resolution_y=h; r.resolution_percentage=100; r.fps=24
    c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.04; c.adaptive_min_samples=max(8,spp//3); c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'; c.denoising_prefilter='FAST'
    c.max_bounces=6; c.diffuse_bounces=3; c.glossy_bounces=3; c.transmission_bounces=4; c.transparent_max_bounces=12; c.sample_clamp_indirect=4; c.sample_clamp_direct=0; c.caustics_reflective=False; c.caustics_refractive=False; c.blur_glossy=1.
    r.use_motion_blur=mb; r.motion_blur_shutter=.5; r.use_persistent_data=True; s.view_settings.view_transform='Raw'; s.view_settings.look='None'
    if passes: s.view_layers[0].use_pass_z=True
    r.image_settings.media_type='MULTI_LAYER_IMAGE' if passes else 'IMAGE'; r.image_settings.file_format='OPEN_EXR_MULTILAYER' if passes else 'OPEN_EXR'; r.image_settings.color_depth='16'; r.image_settings.exr_codec='DWAA'
