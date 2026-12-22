"""The forest's bushes (M7-03b, ADR-0109): raspberry, blackberry, bilberry, hazel and sloe.

A bush is 50 mm in radius (the hazel and the brambles' tips reach further); the game scales it
to its place's radius. Its fruit is painted from the palette's rows 0, 1 and 8–15 only, the plant
itself from rows 2–6: out of season the game leaves the fruit out by that. Change a look here,
never in the generated .blend.
"""

import math
import random

from mathutils import Vector

from hvart.meshgen.foliage import (LONG_OVAL, OVAL, ROUND, UP, along, bend, berry, clump, heading,
                                   leaf, leaflets, pick, stem, thorns)
from hvart.meshgen.primitives import MeshBuilder

BUDGET = (3800, 900, 150)

RASPBERRY = (("foliage_berry", 6), ("plant_green_light", 3), ("foliage_pale", 2))
BLACKBERRY = (("plant_green_dark", 7), ("plant_green", 3), ("foliage_red", 1.2))
BILBERRY = (("plant_green_light", 5), ("foliage_fruit", 4), ("foliage_red", 0.7))
HAZEL = (("foliage_fruit", 5), ("plant_green_light", 4), ("plant_green", 2))
SLOE = (("plant_green_dark", 6), ("foliage_berry", 2), ("needle_green", 2))


def build(ctx) -> None:
    ctx.prop("bush_raspberry", "málnabokor", raspberry, "ellipsoid", "foliage_berry",
             budget=BUDGET)
    ctx.prop("bush_blackberry", "szederbokor", blackberry, "ellipsoid", "plant_green_dark",
             budget=BUDGET)
    ctx.prop("bush_bilberry", "áfonyabokor", bilberry, "ellipsoid", "plant_green_light",
             budget=BUDGET)
    ctx.prop("bush_hazel", "mogyoróbokor", hazel, "ellipsoid", "foliage_fruit", budget=BUDGET)
    ctx.prop("bush_sloe", "kökénybokor", sloe, "ellipsoid", "plant_green_dark", budget=BUDGET)


def _foot(rng: random.Random, angle: float, far: float) -> Vector:
    return Vector((math.cos(angle) * far, math.sin(angle) * far, -1.0)) * rng.uniform(0.6, 1.0)


def _cane_leaves(mb: MeshBuilder, lod: int, rng: random.Random, points, count: int, first: float,
                 length: float, blades: int, slots, rise: float) -> None:
    """A bramble's leaves along one cane, by turns to its sides, smaller at its tip."""
    n = count if lod == 0 else max(2, round(count * 0.7))
    for k in range(n):
        t = first + (1 - first) * (k + 0.7) / n
        at, ahead = along(points, t)
        flat = math.atan2(ahead.y, ahead.x)
        out = heading(flat + (1 if k % 2 else -1) * rng.uniform(0.7, 1.5), rise)
        leaflets(mb, lod, rng, at, out, length * (1.15 - 0.45 * t), blades, pick(rng, slots))


def raspberry(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """Upright, thin brown canes nodding at the tip; light leaves by three, some turned to
    their silvery underside; red berries hanging from the tips."""
    shape = random.Random("raspberry")
    canes = 7
    for k in range(canes):
        angle = 2 * math.pi * (k + shape.uniform(-0.3, 0.3)) / canes
        height = shape.uniform(74, 112)
        points = bend(_foot(shape, angle, 11), angle, shape.uniform(20, 38), height,
                      height * 0.16, 6, 1.5, shape)
        if lod < 2:
            stem(mb, lod, points, 1.5, 0.6, "twig")
            _cane_leaves(mb, lod, rng, points, 6, 0.24, 17, 3, RASPBERRY, 0.2)
        elif k % 2 == 0:
            at, _ = along(points, 0.72)
            clump(mb, rng, at, (24, 24, 27), RASPBERRY[:2])
        if k % 2 == 0:
            for j in range(3):
                at, _ = along(points, 0.86 + 0.07 * j)
                side = heading(angle + 2.1 * j, 0.0) * 5
                berry(mb, lod, at + side - UP * 6, 3.9,
                      ("apple_skin_light", "apple_skin", "apple_skin_light"), 1.2)


def blackberry(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """Long, thorny, reddish canes arching over to the ground; dark leaves by five, a few already
    red; black berries in bunches along the arch."""
    shape = random.Random("blackberry")
    canes = 8
    for k in range(canes):
        angle = 2 * math.pi * (k + shape.uniform(-0.3, 0.3)) / canes
        height = shape.uniform(46, 72)
        points = bend(_foot(shape, angle, 9), angle, shape.uniform(58, 84), height * 1.25,
                      height * 1.05, 8, 1.2, shape)
        if lod < 2:
            stem(mb, lod, points, 2.0, 0.8, "foliage_red")
            _cane_leaves(mb, lod, rng, points, 5, 0.12, 19, 5, BLACKBERRY, 0.35)
        elif k % 2 == 0:
            at, _ = along(points, 0.45)
            clump(mb, rng, at, (32, 32, 19), BLACKBERRY[:2])
        if lod == 0:
            thorns(mb, rng, points, 9, 3.6, "foliage_red")
        if k % 2 == 0:
            for j in range(3):
                at, _ = along(points, 0.5 + 0.1 * j)
                berry(mb, lod, at + heading(angle + 2.1 * j, 0.5) * 6, 4.1,
                      ("insect_body", "beetle_belly", "insect_body_light", "insect_body"), 1.15)


def bilberry(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A knee-low thicket of thin green twigs, small oval leaves close along them, dusty blue
    berries under the leaves."""
    shape = random.Random("bilberry")
    twigs = 22
    for k in range(twigs):
        angle = 2.399963 * k
        far = 40 * math.sqrt((k + 0.5) / twigs)
        height = shape.uniform(27, 43) * (1.1 - 0.35 * far / 40)
        points = bend(_foot(shape, angle, far), angle, shape.uniform(6, 15), height, 0, 4, 1.4,
                      shape)
        if lod == 2:
            if k in (0, 9, 13, 17, 21):
                at, _ = along(points, 0.5)
                clump(mb, rng, at, (22, 22, 17), BILBERRY[:2])
            continue
        if lod == 0 or k % 2 == 0:
            stem(mb, lod, points, 0.9, 0.45, "stalk")
        for j in range((9, 4)[lod]):
            t = 0.25 + 0.75 * (j + 0.8) / (9, 4)[lod]
            at, _ = along(points, t)
            out = heading(angle + 2.4 * j, rng.uniform(0.1, 0.8))
            size = (9.0, 15.0)[lod] * rng.uniform(0.85, 1.15)
            leaf(mb, at, out, size, size * 0.62, pick(rng, BILBERRY), OVAL, 0.1)
        if k % 3 == 1:
            at, _ = along(points, 0.62)
            berry(mb, lod, at + heading(angle, -0.2) * 4, 2.9,
                  ("larva_body", "larva_body_light", "larva_body"))


def hazel(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A tall fan of straight grey-brown stems from one stool, big round leaves with a pointed
    tip, nuts by three in ragged pale husks."""
    shape = random.Random("hazel")
    stems = 7
    for k in range(stems):
        angle = 2 * math.pi * (k + shape.uniform(-0.25, 0.25)) / stems
        inner = k % 3 == 0
        height = shape.uniform(112, 132) if inner else shape.uniform(84, 112)
        points = bend(_foot(shape, angle, 8), angle, shape.uniform(10, 18) if inner
                      else shape.uniform(34, 50), height, 6, 5, 1.0, shape)
        if lod < 2:
            stem(mb, lod, points, 2.7, 0.9, "twig")
        elif k % 2 == 0:
            at, _ = along(points, 0.78)
            clump(mb, rng, at, (31, 31, 27), HAZEL[:2])
            if k == 0:
                stem(mb, lod, [points[0], points[-2]], 4.5, 2.0, "twig")
        for side in range(2):
            twig_at, _ = along(points, 0.45 + 0.25 * side)
            turn = angle + (1 if side else -1) * shape.uniform(0.8, 1.5)
            twig = bend(twig_at, turn, shape.uniform(16, 26), shape.uniform(8, 18), 2, 2)
            if lod == 0:
                stem(mb, lod, twig, 1.1, 0.6, "twig")
            if lod < 2:
                _hazel_leaves(mb, lod, rng, twig, turn, 3)
            if side == 0 and k % 2 == 0:
                _nuts(mb, lod, twig[-1] - UP * 5, turn)
        if lod < 2:
            _hazel_leaves(mb, lod, rng, points[2:], angle, 5)


def _hazel_leaves(mb: MeshBuilder, lod: int, rng: random.Random, points, angle: float,
                  count: int) -> None:
    n = count if lod == 0 else (count + 1) // 2
    for j in range(n):
        at, _ = along(points, 0.2 + 0.8 * (j + 0.8) / n)
        out = heading(angle + 2.2 * j + rng.uniform(-0.3, 0.3), rng.uniform(0.0, 0.45))
        size = (23.0, 32.0)[lod] * rng.uniform(0.85, 1.12)
        leaf(mb, at, out, size, size * 0.86, pick(rng, HAZEL), ROUND if lod == 0 else OVAL,
             rng.uniform(0.2, 0.45), 0.25)


def _nuts(mb: MeshBuilder, lod: int, at: Vector, angle: float) -> None:
    for j in range(3):
        centre = at + heading(angle + 2.1 * j, 0.0) * 4.6
        berry(mb, lod, centre, 4.3, ("seed", "biscuit_dark", "seed"), 1.1)
        if lod == 0:
            for i in range(4):
                out = heading(angle + 1.57 * i, -0.9)
                leaf(mb, centre + UP * 4.5 + out * 1.5, out, 8, 5.5, "caterpillar_belly", OVAL,
                     -0.1, -0.5)


def sloe(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A dense, black-barked, crooked tangle with long thorns, sparse small dark leaves, blue
    sloes close to the wood."""
    shape = random.Random("sloe")
    stems = 6
    for k in range(stems):
        angle = 2 * math.pi * (k + shape.uniform(-0.3, 0.3)) / stems
        points = bend(_foot(shape, angle, 9), angle, shape.uniform(16, 36),
                      shape.uniform(78, 106), 3, 6, 4.0, shape)
        if lod < 2:
            stem(mb, lod, points, 2.8, 0.8, "twig_dark")
        elif k % 2 == 0:
            stem(mb, lod, [points[0], points[-1]], 3.6, 1.2, "twig_dark")
            at, _ = along(points, 0.68)
            clump(mb, rng, at, (25, 25, 25), SLOE[:2])
        for j in range(5):
            at, _ = along(points, 0.3 + 0.15 * j)
            turn = angle + 2.4 * j + shape.uniform(-0.4, 0.4)
            twig = bend(at, turn, shape.uniform(16, 28), shape.uniform(3, 16), 0, 3, 2.0, shape)
            if lod < 2:
                stem(mb, lod, twig, 1.3, 0.4, "twig_dark")
                _sloe_leaves(mb, lod, rng, twig, turn)
            if lod == 0:
                thorns(mb, rng, twig, 4, 7.5, "twig_dark")
            if (j + k) % 2 == 0:
                spot, _ = along(twig, 0.55)
                berry(mb, lod, spot + heading(turn + 1.5, 0.2) * 4.5, 3.9,
                      ("larva_body", "larva_belly", "larva_body", "insect_body"))


def _sloe_leaves(mb: MeshBuilder, lod: int, rng: random.Random, twig, turn: float) -> None:
    n = (5, 2)[lod]
    for i in range(n):
        spot, _ = along(twig, (i + 1) / n)
        out = heading(turn + 2.4 * i, rng.uniform(0.0, 0.7))
        size = (10.5, 19.0)[lod] * rng.uniform(0.85, 1.15)
        leaf(mb, spot, out, size, size * 0.5, pick(rng, SLOE), LONG_OVAL if lod == 0 else OVAL,
             0.15)
