"""Bakes the film ant's sculpted plates down for the game: four levels, normals and crevice
shade taken from the fine sculpt, so the triangles stay as few as before.
Run: PYTHONPATH=<bpy> python3 bake_game.py OUT.bin"""
import json, struct, sys
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import ant
from sdf import normals, scatter, hairs, Mesh, tris

LEVELS = {                 # triangles per level
    'head': (3600, 700, 130, 24), 'mesosoma': (3000, 620, 110, 32), 'petiole': (560, 150, 36, 14),
    'gaster': (3400, 1000, 200, 48), 'mandible.L': (520, 90, 18, 0), 'mandible.R': (520, 90, 18, 0)}
HAIRS = {'head': (260, .13, .0032), 'mesosoma': (230, .15, .0034), 'petiole': (26, .10, .003), 'gaster': (900, .15, .0034),
         'mandible.L': (30, .08, .0024), 'mandible.R': (30, .08, .0024)}
EYE_FACES = (1, .3, .1, .05)

def decimate(v, t, target):
    if len(t) <= target: return v, t
    me = bpy.data.meshes.new('m'); me.from_pydata(v.tolist(), [], t.tolist()); ob = bpy.data.objects.new('m', me)
    bpy.context.scene.collection.objects.link(ob); mod = ob.modifiers.new('d', 'DECIMATE'); mod.ratio = target / len(t); mod.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ev.calc_loop_triangles()
    V = np.array([p.co[:] for p in ev.vertices], 'f4'); T = np.array([l.vertices[:] for l in ev.loop_triangles], 'i4')
    bpy.data.objects.remove(ob); return V, T

RAYS = np.random.default_rng(7).normal(size=(48, 3)); RAYS /= np.linalg.norm(RAYS, axis=1, keepdims=True)
def shade(tree, P, N, reach=.35):
    out = np.ones(len(P), 'f4')
    for i, (p, n) in enumerate(zip(P, N)):
        d = RAYS * np.sign(RAYS @ n)[:, None]; w = d @ n; hit = 0.
        for r, k in zip(d, w):
            h = tree.ray_cast(Vector(p + n * .006), Vector(r), reach)
            if h[0] is not None: hit += k * (1 - h[3] / reach)
        out[i] = 1 - hit / w.sum()
    return out

def bake(name, d, place):
    f = d['f']; v = place(d['v'].astype('f4')); flip = np.linalg.det(place(np.eye(3, dtype='f4')) - place(np.zeros((3, 3), 'f4'))) < 0
    def pick(m, plain=False):
        t = tris(f[d['m'] == m]); u, inv = np.unique(t, return_inverse=True); t = inv.reshape(-1, 3)
        w, back = np.unique(np.round(v[u], 5), axis=0, return_inverse=True); t = back.reshape(-1)[t]          # weld the poles
        t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; s = np.zeros(len(w), 'f4'); s[back.reshape(-1)] = d['soft'][u]
        return w.astype('f4'), (t[:, ::-1] if flip else t).astype('i4'), s
    hv, ht, soft = pick(ant.CUT); hn, _ = normals(hv, ht); tree = BVHTree.FromPolygons(hv.tolist(), ht.tolist())
    has_eye = (d['m'] == ant.EYE).any(); out = []; rng = np.random.default_rng(4)
    for level, target in enumerate(LEVELS[name]):
        if not target: out.append(None); continue
        V, T = decimate(hv, ht, target); found = [tree.find_nearest(Vector(p)) for p in V]; near = [h[2] for h in found]
        n3 = ht[near]; w = 1 / (np.linalg.norm(hv[n3] - V[:, None], axis=2) + 1e-4); w /= w.sum(1, keepdims=True)
        N = (hn[n3] * w[..., None]).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True)
        S = (soft[n3] * w).sum(1); A = shade(tree, np.array([h[0][:] for h in found]), N); K = np.zeros(len(V))
        if has_eye:
            ev, et, _ = pick(ant.EYE); ev, et = decimate(ev, et, max(16, int(900 * EYE_FACES[level]))); en, _ = normals(ev, et)
            T = np.r_[T, et + len(V)]; V = np.r_[V, ev]; N = np.r_[N, en]; S = np.r_[S, 0 * ev[:, 0]]; A = np.r_[A, 1 + 0 * ev[:, 0]]; K = np.r_[K, 1 + 0 * ev[:, 0]]
        if level == 0:
            count, long, rad = HAIRS[name]; m = Mesh(); P, n = scatter(hv, ht, count, rng)
            back = (0, .2, .8) if name.startswith(('head', 'mand')) else (0, .1, -1)
            hairs(m, P, n, back, long, rad, rng, .5, .5, .2, 1, 1., segs=1); h = m.done(); h3 = tris(h['f']); h1, _ = normals(h['v'], h3)
            T = np.r_[T, h3 + len(V)]; V = np.r_[V, h['v']]; N = np.r_[N, h1]; o = 1 + 0 * h['v'][:, 0]; S = np.r_[S, o]; A = np.r_[A, o]; K = np.r_[K, 2 * o]
        print(name, level, len(V), len(T), 'shade', A.min().round(2), flush=True); out.append((V, N, S, A, K, T))
    return out

yup = lambda k, o=(0, 0, 0): lambda p: np.stack([-p[:, 0], p[:, 2], p[:, 1]], 1) * k + np.array(o, 'f4')
mirror = lambda k: lambda p: np.stack([p[:, 0], p[:, 2], p[:, 1]], 1) * k
jaw = ant.mandible()
parts = {'head': bake('head', ant.head(), yup(.92)), 'mesosoma': bake('mesosoma', ant.meso(), yup(.92)),
         'petiole': bake('petiole', ant.petiole(), yup(1.)), 'gaster': bake('gaster', ant.gaster(), yup(1.1, (0, 0, -.33))),
         'mandible.L': bake('mandible.L', jaw, mirror(.92)), 'mandible.R': bake('mandible.R', jaw, yup(.92))}
SPAN = 3.; head = {}; body = b''
for name, levels in parts.items():
    head[name] = []
    for one in levels:
        if one is None: head[name].append(None); continue
        V, N, S, A, K, T = one; head[name].append([len(body), len(V), len(T)])
        extra = np.stack([S * 255, A * 255, K, 0 * K], 1).clip(0, 255).astype('u1')
        body += (V / SPAN * 32767).round().astype('<i2').tobytes() + np.c_[(N * 127).round(), 0 * S].astype('i1').tobytes()[:0] + (N * 127).round().astype('i1').tobytes()
        body += b'\0' * (-len(body) % 4) + extra.tobytes() + T.astype('<u2').tobytes(); body += b'\0' * (-len(body) % 4)
h = json.dumps({'spanMm': SPAN, 'parts': head}).encode(); h += b' ' * (-len(h) % 4)
open(sys.argv[1], 'wb').write(struct.pack('<I', len(h)) + h + body); print('bytes', len(body))
