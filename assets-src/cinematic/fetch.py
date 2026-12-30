import json,subprocess,os,concurrent.futures as cf
def j(i): return json.loads(subprocess.run(['curl','-s','-m','60',f'https://api.polyhaven.com/files/{i}'],capture_output=True).stdout)
jobs=[]
for i,r in [('rock_moss_set_01','2k'),('rock_moss_set_02','2k'),('namaqualand_stones_01','1k'),('namaqualand_rocks_01','1k'),('moss_01','1k'),('dry_branches_medium_01','2k'),('bark_debris_01','1k'),('grass_medium_01','1k'),('grass_bermuda_01','1k'),('fern_02','1k'),('dandelion_01','1k')]:
    b=j(i)['blend']; r=r if r in b else sorted(b)[0]; b=b[r]['blend']
    jobs.append((b['url'],f'{i}/{i}.blend')); jobs+= [(v['url'],f'{i}/{k}') for k,v in b['include'].items()]
for i in ['brown_mud_dry','excavated_soil_wall']:
    f=j(i)
    for m,n in [('Diffuse','diff'),('Displacement','disp'),('Rough','rough'),('nor_gl','nor')]:
        jobs.append((f[m]['4k' if m!='Rough' else '2k']['jpg' if m!='Displacement' else 'png']['url'],f'{i}/{n}.'+('png' if m=='Displacement' else 'jpg')))
f=j('forest_slope'); jobs.append((f['hdri']['4k']['hdr']['url'],'forest_slope.hdr'))
def d(a):
    os.makedirs(os.path.dirname(a[1]) or '.',exist_ok=True)
    c=subprocess.run(['curl','-sfL','--retry','3','-o',a[1],a[0]]).returncode
    return a[1],c
for x in cf.ThreadPoolExecutor(6).map(d,jobs):
    if x[1]: print(x)
