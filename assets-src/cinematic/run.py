"""python run.py SHOT f0,f1,.. W H SPP OUTDIR
Gentle on a laptop: THREADS=4 (cores used), WORK_MIN=10 REST_MIN=5 (a cooling break after that much work)."""
import sys,time,os,json,numpy as np,bpy
from bl import *; import shots
n,fr,w,h,spp,out=sys.argv[1:7]; w,h,spp=int(w),int(h),int(spp); os.makedirs(out,exist_ok=True); t=time.time(); reset(); s=shots.SHOTS[n](); s.build(); print('BUILD',round(time.time()-t,1),flush=True)
settings(w,h,spp); bpy.context.scene.render.motion_blur_shutter=getattr(s,'shutter',.5); sc=bpy.context.scene; sc.frame_start=-100; sc.frame_end=500
THREADS,WORK,REST=int(os.environ.get('THREADS',0)),float(os.environ.get('WORK_MIN',0))*60,float(os.environ.get('REST_MIN',0))*60; since=time.time()
if THREADS: sc.render.threads_mode='FIXED'; sc.render.threads=THREADS
for f in ([int(x) for x in fr.split(',')] if ',' in fr or fr.isdigit() else range(*[int(x) for x in fr.split(':')])):
    p=f'{out}/{n}_{f:03d}.exr'
    if os.path.exists(p): continue
    if WORK and REST and time.time()-since>WORK: print('REST',round(REST/60,1),'min',flush=True); time.sleep(REST); since=time.time()
    t=time.time(); s.frame(f); sc.frame_set(f); k=s.camera(f); json.dump(dict(M=look(*k[:3]).tolist(),lens=k[3],sun=(s.sunv/np.linalg.norm(s.sunv)).tolist(),t=s.tau(f)),open(p[:-4]+'.json','w')); a=time.time()-t
    sc.render.filepath=p[:-4]+'.tmp.exr'; bpy.ops.render.render(write_still=True); os.replace(p[:-4]+'.tmp.exr',p); print('FRAME',n,f,'pose',round(a,1),'total',round(time.time()-t,1),flush=True)
