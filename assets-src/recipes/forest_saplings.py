"""The forest's young trees (M7-03b, ADR-0109): pine, oak, wild apple and wild pear.

A sapling is 300 mm tall to the foot of its topmost shoots, its stem as thick as the ants walk
round; the game scales it to its place's height. Its fruit is painted from the palette's rows 0, 1
and 8–15 only, the tree itself from rows 2–6: out of season the game leaves the fruit out by that.
Change a look here, never in the generated .blend.
"""

import math
import random

from mathutils import Vector

from hvart.meshgen.foliage import (LOBED, LONG_OVAL, OVAL, UP, along, bend, berry, clump, heading,
                                   leaf, pick, stem)
from hvart.meshgen.primitives import MeshBuilder

HEIGHT = 300.0
FOOT = 9.0
BUDGET = (4200, 900, 150)

PINE = (("needle_green", 6), ("needle_green_dark", 4))
OAK = (("foliage_oak", 7), ("plant_green", 3), ("foliage_fruit", 1.5))
APPLE = (("foliage_fruit", 5), ("plant_green_light", 4), ("foliage_pale", 0.8))
PEAR = (("plant_green", 6), ("foliage_berry", 3), ("plant_green_dark", 2))


def build(ctx) -> None:
    ctx.prop("sapling_pine", "fenyőcsemete", pine, "ellipsoid", "needle_green", budget=BUDGET)
    ctx.prop("sapling_oak", "tölgycsemete", oak, "ellipsoid", "foliage_oak", budget=BUDGET)
    ctx.prop("sapling_apple", "vadalma", apple, "ellipsoid", "foliage_fruit", budget=BUDGET)
    ctx.prop("sapling_pear", "vadkörte", pear, "ellipsoid", "plant_green", budget=BUDGET)


def _trunk(mb: MeshBuilder, lod: int, shape: random.Random, top: float, slot: str,
           wobble: float) -> list[Vector]:
    points = bend(Vector((0.0, 0.0, -2.0)), shape.uniform(0, 6.28), 14, top, 0, 7, wobble, shape)
    # `bend` slows its rise; a stem grows evenly.
    for k, point in enumerate(points):
        point.z = -2.0 + (top + 2.0) * k / (len(points) - 1)
    if lod < 2:
        kept = points if lod == 0 else points[::3] + [points[-1]] * ((len(points) - 1) % 3 > 0)
        last = len(kept) - 1
        radii = [FOOT * (1.15 - 0.85 * k / last) for k in range(last + 1)]
        mb.tube([tuple(p) for p in kept], radii, (7, 4)[lod], slot, caps=False)
    else:
        mb.tube([tuple(points[0]), tuple(points[-1])], [FOOT * 1.1, FOOT * 0.4], 3, slot,
                caps=False)
    return points


# -- the pine ----------------------------------------------------------------------------------


def pine(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A Scots pine: one straight stem, a whorl of branches for every year, each shoot a brush of
    long needles, a pale candle at the tips."""
    shape = random.Random("pine")
    points = _trunk(mb, lod, shape, 318, "bark_pine_light", 0.8)
    whorls = 5
    if lod == 2:
        for w in range(whorls):
            at, _ = along(points, 0.3 + 0.165 * w)
            size = 84 - 14.5 * w
            faces = mb.lathe([(size, -20), (0.0, 48)], 6, "needle_green", tuple(at))
            for face in faces:
                mb.paint((face,), pick(rng, PINE))
        return
    for w in range(whorls):
        at, _ = along(points, 0.26 + 0.155 * w)
        count = 5 if w < 4 else 4
        length = 82 - 13 * w
        for k in range(count):
            angle = 2 * math.pi * (k + 0.5 * (w % 2) + shape.uniform(-0.15, 0.15)) / count
            branch = bend(at, angle, length * shape.uniform(0.88, 1.1), length * 0.42, 0, 3)
            stem(mb, lod, branch, 2.6, 1.3, "bark_pine_high")
            _needles(mb, lod, rng, branch, 0.25, (50, 13)[lod], 32 - 1.5 * w)
            _candle(mb, lod, branch)
    top = [points[-2], points[-1]]
    _needles(mb, lod, rng, top, 0.1, (60, 16)[lod], 27)
    _candle(mb, lod, top)


def _needles(mb: MeshBuilder, lod: int, rng: random.Random, shoot, first: float, count: int,
             length: float) -> None:
    """Needles all round a shoot, leaning towards its tip: one thin blade each, wider far away."""
    width = (2.9, 8.0)[lod]
    for k in range(count):
        at, ahead = along(shoot, first + (1 - first) * (k + 0.5) / count)
        side = ahead.cross(UP)
        side = side.normalized() if side.length > 0.05 else Vector((1.0, 0.0, 0.0))
        over = side.cross(ahead)
        a = 2.399963 * k
        out = (side * math.cos(a) + over * math.sin(a)) * 0.85 + ahead * 0.62
        out.normalize()
        across = out.cross(ahead).normalized() * (width / 2)
        tip = at + out * length * rng.uniform(0.8, 1.12)
        verts = [mb.bm.verts.new(p) for p in (at - across, at + across, tip)]
        face = mb.bm.faces.new(verts)
        face.smooth = False
        mb.paint((face,), pick(rng, PINE))


def _candle(mb: MeshBuilder, lod: int, shoot) -> None:
    if lod > 0:
        return
    at, ahead = along(shoot, 1.0)
    mb.tube([tuple(at), tuple(at + ahead * 5 + UP * 9)], [1.7, 0.7], 4, "needle_dry_light")


# -- the broadleaves ---------------------------------------------------------------------------


def _crown(mb: MeshBuilder, lod: int, shape: random.Random, points, spread, slot: str,
           count: int, first: float):
    """The branches round the stem, each with two side twigs: the shoots the leaves sit on.
    `spread(t)` gives a branch's reach and rise at `t` of the crown's height."""
    shoots = []
    for k in range(count):
        t = k / (count - 1)
        at, _ = along(points, first + (0.97 - first) * t)
        angle = 2.399963 * k + shape.uniform(-0.3, 0.3)
        reach, rise = spread(t)
        branch = bend(at, angle, reach * shape.uniform(0.85, 1.12), rise, reach * 0.08, 4,
                      reach * 0.03, shape)
        if lod < 2:
            stem(mb, lod, branch, 3.2 - 1.4 * t, 0.9, slot)
        shoots.append((branch[1:], angle))
        for side in (-1, 1):
            foot, _ = along(branch, 0.5)
            turn = angle + side * shape.uniform(0.6, 1.1)
            twig = bend(foot, turn, reach * 0.5, rise * 0.45, 0, 2)
            if lod == 0:
                stem(mb, lod, twig, 1.3, 0.6, slot)
            shoots.append((twig, turn))
    return shoots


def _leaves(mb: MeshBuilder, lod: int, rng: random.Random, shoots, count: int, size: float,
            wide: float, slots, shape, droop: float) -> None:
    n = count if lod == 0 else max(1, round(count * 0.42))
    for shoot, angle in shoots:
        for k in range(n):
            at, _ = along(shoot, (k + 1) / n)
            out = heading(angle + 2.2 * k + rng.uniform(-0.4, 0.4), rng.uniform(-0.1, 0.85))
            length = size * (1.0 if lod == 0 else 1.6) * rng.uniform(0.82, 1.15)
            leaf(mb, at, out, length, length * wide, pick(rng, slots),
                 shape if lod == 0 else OVAL, droop * rng.uniform(0.6, 1.4), 0.3)


def oak(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A young oak: a crooked grey stem, a wide, open crown, long lobed leaves in tufts at the
    ends of its shoots, a few acorns."""
    shape = random.Random("oak")
    points = _trunk(mb, lod, shape, 300, "bark_oak", 4.0)
    if lod == 2:
        for k in range(5):
            at, _ = along(points, 0.62 + 0.09 * k)
            off = heading(2.4 * k, 0.0) * (50 if k < 4 else 8)
            clump(mb, rng, at + off + UP * 14, (54, 54, 36), OAK)
        return
    shoots = _crown(mb, lod, shape, points, lambda t: (92 - 48 * t, 26 + 14 * t), "bark_oak", 9,
                    0.42)
    tufts = [(shoot[-2:], angle) for shoot, angle in shoots]
    _leaves(mb, lod, rng, tufts, 4, 42, 0.52, OAK, LOBED, 0.25)
    for k, (shoot, angle) in enumerate(shoots):
        if k % 4 == 0:
            at = shoot[-1] + heading(angle + 0.7, 0.0) * 6 - UP * 9
            berry(mb, lod, at, 4.6, ("biscuit_dark", "honey_dark"), 1.5)
            berry(mb, lod, at + UP * 4.6, 5.0, ("seed_dark", "seed"), 0.6)


def apple(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A wild apple: a short stem under a low, round, dense crown of light oval leaves, small
    yellow-green apples with a red cheek."""
    shape = random.Random("apple")
    points = _trunk(mb, lod, shape, 268, "twig", 3.0)
    if lod == 2:
        for k in range(5):
            at, _ = along(points, 0.72)
            off = heading(1.571 * k, 0.0) * 44 if k < 4 else UP * 44
            clump(mb, rng, at + off, (50, 50, 46), APPLE[:2])
        return
    shoots = _crown(mb, lod, shape, points,
                    lambda t: (40 + 62 * math.sin(math.pi * (0.25 + 0.6 * t)), 22 + 30 * t),
                    "twig", 10, 0.38)
    _leaves(mb, lod, rng, shoots, 6, 25, 0.66, APPLE, LONG_OVAL, 0.2)
    _hanging(mb, lod, shoots, 8.2, ("caterpillar_belly", "caterpillar_marking",
                                    "caterpillar_belly", "apple_skin_light"), 0.92)


def pear(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A wild pear: a narrow, upright crown on steep branches, dark, glossy leaves, small
    yellow-brown pears."""
    shape = random.Random("pear")
    points = _trunk(mb, lod, shape, 338, "twig_dark", 2.0)
    if lod == 2:
        for k in range(4):
            at, _ = along(points, 0.45 + 0.17 * k)
            size = (46, 50, 40, 25)[k]
            clump(mb, rng, at, (size, size, 44), PEAR)
        return
    shoots = _crown(mb, lod, shape, points, lambda t: (58 - 34 * t, 58 - 12 * t), "twig_dark",
                    12, 0.28)
    _leaves(mb, lod, rng, shoots, 5, 22, 0.7, PEAR, LONG_OVAL, 0.15)
    _hanging(mb, lod, shoots, 7.2, ("caterpillar_marking", "biscuit", "caterpillar_marking",
                                    "honey_dark"), 1.35)


def _hanging(mb: MeshBuilder, lod: int, shoots, radius: float, slots, tall: float) -> None:
    """Fruit under every third shoot's end."""
    for k, (shoot, angle) in enumerate(shoots):
        if k % 3 != 1:
            continue
        at = shoot[-1] + heading(angle, 0.0) * 4 - UP * (radius * tall + 4)
        berry(mb, lod, at, radius, slots, tall)
        if lod == 0:
            mb.tube([tuple(shoot[-1]), tuple(at + UP * radius * tall)], [0.5, 0.5], 3,
                    "seed_dark", caps=False)
