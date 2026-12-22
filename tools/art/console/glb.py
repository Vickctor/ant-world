import json,struct,numpy as np,cv2
import os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..','assets-src','raw')+os.sep
PAL=cv2.cvtColor(cv2.imread(R+'palette.png'),cv2.COLOR_BGR2RGB)
CT={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(f):
    b=open(R+f+'.glb','rb').read();l=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+l]);bi=b[28+l:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0)
        n=NC[a['type']];d=CT[a['componentType']];st=v.get('byteStride')
        if st and st!=n*np.dtype(d).itemsize:
            raw=np.frombuffer(bi,np.uint8,st*(a['count']-1)+n*np.dtype(d).itemsize,o)
            return np.stack([np.frombuffer(raw[k*st:k*st+n*np.dtype(d).itemsize].tobytes(),d) for k in range(a['count'])])
        return np.frombuffer(bi,d,a['count']*n,o).reshape(-1,n)
    out={}
    for nd in j['nodes']:
        if 'mesh' not in nd: continue
        P=[];C=[]
        for p in j['meshes'][nd['mesh']]['primitives']:
            v=acc(p['attributes']['POSITION']);uv=acc(p['attributes']['TEXCOORD_0']);ix=acc(p['indices']).reshape(-1,3).astype(int)
            u=uv[ix].mean(1);h,w=PAL.shape[:2]
            P.append(v[ix]);C.append(PAL[np.clip((u[:,1]*h).astype(int),0,h-1),np.clip((u[:,0]*w).astype(int),0,w-1)])
        out[nd['name']]=(np.concatenate(P).astype(float),np.concatenate(C).astype(float))
    return out
if __name__=='__main__':
    print(PAL.shape)
    for f in ['ant_worker','ant_queen','garden_props','fruit','prey_spider','props','prey_caterpillar','brood','prey_larva']:
        for k,(P,C) in load(f).items():
            if 'LOD0' in k: print(k,len(P),(P.reshape(-1,3).min(0)).round(4),(P.reshape(-1,3).max(0)).round(4))
