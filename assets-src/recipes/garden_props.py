"""Garden props (M1-01): three stones, three fallen leaves and a dandelion; aphids (M1-07).

Sizes are real millimetres next to a 4 mm Lasius niger worker. A stone's footprint is about
10 mm in radius; the game scales it to the blueprint's radius (src/content/blueprints). Leaves
are 38–46 mm long, the dandelion's rosette is about 95 mm across, its flower stands at 105 mm.
Each builder makes one level of detail: 0 is the close-up, 2 the far view. Change a look here,
never in the generated .blend.

The ants climb the dandelion (M1-07, ADR-0025): up one leaf of the rosette, then the flower
stalk, to the aphids. The game walks them on the same shape, so the numbers they climb on are
constants here, and src/content/blueprints/plantShapes.ts holds the same ones (a test
compares the two).
"""

import math
import random

from mathutils import Matrix, Vector

from hvart.meshgen.foliage import (LANCE, LOBED, MAPLE, MOSS, OVAL, PETAL, UP, VARIANTS,
                                   fallen_leaf, heading, leaf)
from hvart.meshgen.primitives import MeshBuilder


PATH_LEAF_YAW = math.pi
"""The leaf the ants walk on to the stalk points along −x: with the blueprint's yaw it faces
the nest. The other leaves are spread around from it."""
PATH_LEAF_LENGTH = 44.0
LEAF_OFFSET = 1.5
"""How far from the centre a leaf starts."""
LEAF_LIFT = (0.3, 6.5)
"""A leaf's underside along its midrib: base + arch × t(1 − t), t from its base to its tip."""
LEAF_THICKNESS = 0.45
FLOWER_STALK = ((0.0, 0.0, 0.12), (2.5, 1.0, 40.0), (5.0, 1.8, 80.0), (6.0, 2.0, 105.0))
"""The flower stalk's axis; it starts a little above the ground, so the model is not lifted
when it is set on the ground."""
FLOWER_STALK_RADII = (1.6, 1.5, 1.35, 1.2)


def build(ctx) -> None:
    ctx.prop("stone_round", "kerek kő", stone_round, "ellipsoid", "stone", budget=(1300, 330, 90))
    ctx.prop("stone_flat", "lapos kő", stone_flat, "ellipsoid", "stone", budget=(1300, 330, 90))
    ctx.prop("stone_mossy", "mohás kő", stone_mossy, "ellipsoid", "stone_shade", budget=(1300, 330, 90))
    ctx.prop("leaf_oak", "tölgylevél", leaf_oak, "box", "leaf_brown", budget=(90, 40, 8))
    ctx.prop("leaf_birch", "nyírfalevél", leaf_birch, "box", "leaf_yellow", budget=(90, 40, 8))
    ctx.prop("leaf_maple", "juharlevél", leaf_maple, "box", "leaf_orange", budget=(90, 40, 8))
    ctx.prop("dandelion", "pitypang", dandelion, "ellipsoid", "plant_green",
             budget=(2600, 900, 280))
    ctx.prop("aphid", "levéltetű", aphid, "ellipsoid", "plant_green_dark", budget=(700, 180, 40))


# -- stones ------------------------------------------------------------------------------------

def _stone(mb: MeshBuilder, lod: int, rng: random.Random, radii: tuple[float, float, float],
           sink: float, roughness: float, slot: str = "stone") -> None:
    """A field stone partly sunk into the ground, worn into soft lumps."""
    faces = mb.gem((0.0, 0.0, radii[2] - sink), radii, (4, 3, 2)[lod], slot)
    mb.roughen(faces, roughness * 3.2, 7.0, rng)
    mb.flatten_below(faces, 0.0)


def stone_round(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A rounded cobble, about as high as half its width."""
    _stone(mb, lod, rng, (10.0, 8.6, 6.2), sink=1.6, roughness=0.55)


def stone_flat(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A flat, worn slab: ants climb around it, the light catches its top."""
    _stone(mb, lod, rng, (10.0, 7.4, 3.4), sink=0.6, roughness=0.6)


def stone_mossy(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A rounded stone in the lawn's shade; the game grows moss on its top."""
    _stone(mb, lod, rng, (10.0, 9.2, 5.6), sink=1.4, roughness=0.5, slot="stone_shade")


# -- fallen leaves -----------------------------------------------------------------------------

def leaf_oak(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """An oak leaf, 46 mm: lobed, brown."""
    fallen_leaf(mb, Matrix.Identity(4), 46.0, 28.0, "leaf_brown", LOBED, cup=2.2, tip=3.5)


def leaf_birch(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A birch leaf, 38 mm: broad, finely toothed, yellow."""
    fallen_leaf(mb, Matrix.Identity(4), 38.0, 27.0, "leaf_yellow", OVAL, cup=2.0, tip=2.5)


def leaf_maple(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A maple leaf, 44 mm across: five pointed lobes, orange."""
    fallen_leaf(mb, Matrix.Identity(4), 46.0, 44.0, "leaf_orange", MAPLE, cup=2.6, tip=3.0)


# -- dandelion ---------------------------------------------------------------------------------

def dandelion(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A dandelion: a rosette of toothed leaves flat on the ground, a flower on a tall stalk
    and a seed clock on a shorter one."""
    leaves = (11, 8, 5)[lod]
    steps = (7, 4, 2)[lod]
    for k in range(leaves):
        # The first leaf is the ants' way up: its length and direction are fixed.
        length = PATH_LEAF_LENGTH if k == 0 else rng.uniform(36.0, 46.0)
        width = rng.uniform(11.0, 14.0)
        jitter = 0.0 if k == 0 else rng.uniform(-0.2, 0.2)
        yaw = Matrix.Rotation(PATH_LEAF_YAW + 2 * math.pi * k / leaves + jitter, 3, "Z")

        def point(t: float, side: float, length=length, width=width, yaw=yaw):
            lift = LEAF_LIFT[0] + LEAF_LIFT[1] * t * (1 - t) + LEAF_THICKNESS
            return tuple(yaw @ Vector((LEAF_OFFSET + length * t, side * width / 2,
                                       lift + 0.9 * side * side)))

        grid = [[point(i / steps, side) for side in (-1, 0, 1)] for i in range(steps + 1)]
        slot = "plant_green" if k % 3 else "plant_green_light"
        mb.card(grid, slot, (k % VARIANTS, LANCE))

    segments = (6, 5, 4)[lod]
    flower = FLOWER_STALK[-1]
    mb.tube(FLOWER_STALK, FLOWER_STALK_RADII, segments, "stalk")
    top = Vector(flower)
    mb.lathe([(1.0, 0.0), (3.4, 2.2), (4.6, 5.0), (3.0, 7.2), (0.0, 7.8)], (12, 8, 5)[lod],
             "plant_green_dark", center=flower)
    # The outer florets lie nearly flat, the inner ones stand up.
    for ring, (count, rise, long) in enumerate(((22, 0.05, 13.0), (18, 0.4, 10.5), (13, 0.8, 8.0),
                                                (8, 1.2, 5.5))):
        n = (count, count // 2, count // 3)[lod]
        for k in range(n):
            angle = 2 * math.pi * (k + 0.5 * (ring % 2)) / n
            out = heading(angle, rise)
            foot = top + UP * (4.6 + ring * 0.9) + heading(angle, 0.0) * (2.4 - 0.5 * ring)
            slot = "dandelion" if ring < 3 else "dandelion_deep"
            leaf(mb, foot, out, long, 2.9 * count / n, slot, PETAL, 0.15, 0.3)

    clock = Vector((-5.0, -3.0, 82.0))
    mb.tube([(0.0, 0.0, 0.12), (-2.5, -1.4, 40.0), tuple(clock)], [1.4, 1.25, 1.1], segments,
            "stalk")
    middle = clock + UP * 2.0
    mb.gem(tuple(middle), (1.9, 1.9, 1.6), (2, 1, 0)[lod], "biscuit_dark")
    seeds = (44, 18, 8)[lod]
    for k in range(seeds):
        # Evenly over the ball (a golden spiral).
        z = 1 - 2 * (k + 0.5) / seeds
        out = Vector((math.cos(2.4 * k) * math.sqrt(1 - z * z),
                      math.sin(2.4 * k) * math.sqrt(1 - z * z), z))
        size = 9.0 * (44 / seeds) ** 0.25
        leaf(mb, middle, out, size, size * 0.62, "seed_white", MOSS, 0.0, 0.0, around=middle)


# -- aphid -------------------------------------------------------------------------------------

def aphid(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A wingless aphid, about 2 mm, dark olive green: a pear-shaped abdomen with two dark
    siphunculi, a small head facing −y (the game's forward), thin legs and long antennae
    swept back. The game seats it on the stalk with its back away from the stalk."""
    body = ((14, 9), (8, 5), (5, 3))[lod]
    mb.ellipsoid((0.0, 0.25, 0.45), (0.55, 0.85, 0.42), body[0], body[1], "plant_green_dark")
    if lod == 2:
        return
    small = ((10, 6), (5, 3))[lod]
    mb.ellipsoid((0.0, -0.55, 0.42), (0.36, 0.34, 0.3), small[0], small[1], "plant_green_dark")
    mb.ellipsoid((0.0, -0.88, 0.4), (0.25, 0.2, 0.22), small[0], small[1], "plant_green_dark")
    for side in (1.0, -1.0):
        mb.tube([(side * 0.24, 0.7, 0.68), (side * 0.32, 1.12, 0.86)], [0.07, 0.05], 3,
                "insect_leg", caps=False)
    for y, reach in ((-0.62, -0.2), (-0.38, 0.05), (-0.1, 0.35)):
        for side in (1.0, -1.0):
            hip = (side * 0.28, y, 0.32)
            knee = (side * 0.7, y + reach * 0.4, 0.5)
            foot = (side * 0.9, y + reach, 0.0)
            # Bent at the knee up close, one straight piece further away.
            joints = [hip, knee, foot] if lod == 0 else [hip, foot]
            radii = [0.05, 0.045, 0.035] if lod == 0 else [0.05, 0.035]
            mb.tube(joints, radii, 3, "insect_leg", caps=False)
    if lod == 1:
        return
    for side in (1.0, -1.0):
        mb.ellipsoid((side * 0.19, -0.97, 0.46), (0.07, 0.06, 0.07), 4, 3, "insect_eye")
        mb.tube([(side * 0.1, -1.05, 0.5), (side * 0.32, -0.95, 0.92), (side * 0.58, -0.2, 1.02)],
                [0.03, 0.025, 0.02], 3, "insect_leg", caps=False)
