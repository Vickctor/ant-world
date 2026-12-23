"""The wolf spider's mesh (MS-11): a high, narrow head end with two big eyes over a row of small
ones, an oval abdomen with a pale leaf mark, and eight strong, ringed legs. Painted in the ant's
slots, then moved to the spider's own palette row."""

import math
import random

from mathutils import Matrix, Vector

from ..creature.rig import LegRest
from ..creature.spec import Vec3
from ..creature.spider import SPIDER_BONES, WOLF_SPIDER, SpiderSpec
from .insects import mark, part, refined, row_of
from .primitives import MeshBuilder

EYES: tuple[tuple[Vec3, float], ...] = (
    ((0.3, -2.02, 1.62), 0.2),
    ((0.5, -1.55, 1.75), 0.15),
    ((0.13, -2.18, 1.32), 0.085),
    ((0.36, -2.12, 1.3), 0.075),
)
"""The left half of the eight, with their sizes: the big pair looks ahead."""


@refined
def build_spider(mb: MeshBuilder, spec: SpiderSpec, lod: int) -> None:
    bone = {name: index for index, name in enumerate(SPIDER_BONES)}
    front = part(mb, spec.prosoma, bone["prosoma"], [(14, 8), (8, 5)][lod])
    back = part(mb, spec.abdomen, bone["abdomen"], [(14, 10), (8, 6)][lod])
    a, p = spec.abdomen, spec.prosoma
    # A pale band down the carapace, and a leaf-shaped mark that narrows to the tail.
    mark(mb, front, "ant_marking", lambda q: q[2] > p.center[2] + 0.2 and abs(q[0]) < 0.24)
    mark(mb, back, "ant_marking",
         lambda q: q[2] > a.center[2] + 0.3
         and abs(q[0]) < 0.3 * (a.center[1] + 1.0 - q[1]))
    _face(mb, lod, bone["prosoma"])
    for side in (1, -1):
        palp = mb.tube([(side * x, y, z) for x, y, z in spec.palp], list(spec.palp_radii),
                       5 if lod == 0 else 3, "ant_limb")
        mb.assign(palp, bone["palp.L" if side == 1 else "palp.R"])
    for leg in WOLF_SPIDER.legs(spec):
        _leg(mb, spec, lod, leg, bone)
    if mb.fine > 1:
        rng = random.Random(8)
        legs = {index for name, index in bone.items() if "femur" in name or "tibia" in name}
        limbs = [face for face in mb.bm.faces if face.verts[0][mb.bone] in legs]
        mb.hairs(back, 620, 0.26, 0.009, "ant_marking", rng)
        mb.hairs(front, 260, 0.2, 0.009, "ant_marking", rng)
        mb.hairs(limbs, 700, 0.24, 0.009, "ant_joint", rng, Vector((0.0, 0.0, -0.5)))
    mb.recolour(row_of("spider"))


def _face(mb: MeshBuilder, lod: int, head: int) -> None:
    for side in (1, -1):
        for (x, y, z), size in EYES if lod == 0 else EYES[:2]:
            mb.assign(mb.gem((side * x, y, z), (size, size, size), 1 if lod == 0 else 0,
                             "ant_eye"), head)
        if lod > 0:
            continue
        mb.assign(mb.gem((side * 0.36, -2.17, 1.72), (0.05, 0.05, 0.05), 0, "ant_glint"), head)
        jaw = mb.tube([(side * 0.2, -2.08, 1.1), (side * 0.22, -2.25, 0.8),
                       (side * 0.12, -2.2, 0.55)], [0.19, 0.17, 0.05], 6, "ant_mandible")
        mb.assign(jaw, head)


def _leg(mb: MeshBuilder, spec: SpiderSpec, lod: int, leg: LegRest, bone: dict[str, int]) -> None:
    pair = leg.name.split("_")[1]
    plan = next(item for item in spec.legs if item.pair == pair)
    thick, thin = plan.femur_radius, plan.tibia_radius
    coxa, femur, tibia = (bone[leg.bone(s)] for s in ("coxa", "femur", "tibia"))
    if lod == 1:
        mb.tube([leg.hip, leg.knee], [thick, thick * 0.8], 3, "ant_limb",
                ring_bones=[coxa, femur])
        mb.assign(mb.tube([leg.knee, leg.foot], [thin * 1.3, thin * 0.5], 3, "ant_limb"), tibia)
        return
    axis = leg.trochanter - leg.hip
    rotation: Matrix = Vector((0.0, 0.0, 1.0)).rotation_difference(axis).to_matrix()
    mb.assign(mb.ellipsoid(tuple((leg.hip + leg.trochanter) / 2),
                           (0.2, 0.2, axis.length / 2 + 0.08), 6, 4, "ant_joint", rotation), coxa)
    reach = leg.knee - leg.trochanter
    upper = mb.tube([leg.trochanter, leg.trochanter + reach * 0.4, leg.knee],
                    [thick * 0.8, thick, thick * 0.75], 6, "ant_limb")
    mb.assign(upper, femur)
    shin = leg.foot - leg.knee
    lower = mb.tube([leg.knee, leg.knee + shin * 0.22, leg.knee + shin * 0.6,
                     leg.knee + shin * 0.68, leg.foot],
                    [thin * 1.6, thin * 1.5, thin * 1.1, thin, thin * 0.45], 5, "ant_limb")
    # Dark rings on the shin.
    length = shin.length
    mark(mb, lower, "ant_joint",
         lambda q: 0.6 < (Vector(q) - leg.knee).length / length < 0.68)
    mark(mb, lower, "ant_joint", lambda q: math.dist(q, leg.knee) / length < 0.16)
    mb.assign(lower, tibia)
