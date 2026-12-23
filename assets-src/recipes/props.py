"""The props: food (M0-09, M1-05), nest material and a garden pebble, without a rig.

Sizes are real millimetres next to a 4 mm Lasius niger worker. Each builder makes one level of
detail: 0 is the close-up, 2 the far view. Change a look here (radii, slots, segment counts),
never in the generated .blend.
"""

import math
import random

from mathutils import Matrix, Vector

from hvart.meshgen.primitives import MeshBuilder


def build(ctx) -> None:
    ctx.prop("honeydew_drop", "mézharmatcsepp", honeydew_drop, "ellipsoid", "honey",
             budget=(700, 200, 60))
    ctx.prop("dead_insect", "elhullott rovar", dead_insect, "ellipsoid", "insect_body",
             budget=(1900, 420, 110))
    ctx.prop("biscuit_crumb", "kekszmorzsa", biscuit_crumb, "box", "biscuit",
             budget=(340, 90, 24))
    ctx.prop("seeds", "magvak", seeds, "ellipsoid", "seed", budget=(1200, 300, 80))
    ctx.prop("apple_slice", "almaszelet", apple_slice, "box", "apple_flesh",
             budget=(900, 240, 60))
    ctx.prop("soil_pellet", "földgolyó", soil_pellet, "ellipsoid", "soil", budget=(340, 90, 24))
    ctx.prop("waste", "hulladék", waste, "box", "waste", budget=(560, 160, 60))
    ctx.prop("pebble", "kavics", pebble, "ellipsoid", "stone", budget=(1300, 340, 90))
    ctx.prop("puddle", "tócsa", puddle, "ellipsoid", "insect_wing", budget=(700, 200, 60))


def honeydew_drop(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A sugary drop about 1.8 mm across, smooth."""
    segments, rings = ((22, 12), (10, 7), (6, 4))[lod]
    faces = mb.ellipsoid((0.0, 0.0, 0.28), (0.95, 0.95, 0.56), segments, rings, "honey",
                         smooth=True)
    mb.flatten_below(faces, 0.0)


def puddle(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A small puddle after rain, about 3 cm across: a flat, uneven pool in a hollow (M5-02d)."""
    segments, rings = ((44, 6), (20, 4), (8, 3))[lod]
    pools = ((0.0, 0.0, 12.0, 9.0), (9.6, 3.4, 6.7, 5.3), (-5.8, -6.7, 6.2, 4.3))
    water = mb.ellipsoid((0.0, 0.0, 0.08), (1.0, 1.0, 0.35), segments, rings, "insect_wing",
                         smooth=True)
    mb.flatten_below(water, 0.0)
    for vert in {vert for face in water for vert in face.verts}:
        around = math.atan2(vert.co.y, vert.co.x)
        near = [_shore(pools, around + k * 0.09) for k in range(-3, 4)]
        reach = sum(near) / len(near)
        vert.co.x *= reach
        vert.co.y *= reach


def _shore(pools: tuple[tuple[float, float, float, float], ...], around: float) -> float:
    """How far the pools reach from the middle, in the direction `around`: one shore for all."""
    far = 0.0
    for x, y, rx, ry in pools:
        dx, dy = math.cos(around) / rx, math.sin(around) / ry
        a, b, c = dx * dx + dy * dy, dx * x / rx + dy * y / ry, (x / rx) ** 2 + (y / ry) ** 2 - 1
        root = b * b - a * c
        if root > 0:
            far = max(far, (b + math.sqrt(root)) / a)
    return far


def dead_insect(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A small fly, about 5 mm, dead on its back: legs curled up, wings spread on the ground."""
    segments, rings = ((18, 11), (8, 5), (5, 3))[lod]
    mb.ellipsoid((0.0, -0.1, 0.85), (0.95, 1.05, 0.8), segments, rings, "insect_body")
    abdomen = mb.ellipsoid((0.0, 1.6, 0.72), (0.85, 1.35, 0.66), segments, rings,
                           "insect_body_light")
    # On its back the belly faces up.
    mb.paint_by_normal(abdomen, up="insect_belly", side="insect_body_light", down="insect_body")
    mb.ellipsoid((0.0, -1.45, 0.8), (0.75, 0.55, 0.65), segments, rings, "insect_body")

    wing_segments, wing_rings = ((14, 4), (6, 3), (4, 3))[lod]
    for side in (1.0, -1.0):
        turn = Matrix.Rotation(side * math.radians(28), 3, "Z")
        mb.ellipsoid((side * 1.3, 1.05, 0.1), (0.72, 1.85, 0.05), wing_segments, wing_rings,
                     "insect_wing", rotation=turn)
    if lod == 2:
        return

    eye_segments, eye_rings = ((12, 7), (5, 3))[lod]
    for side in (1.0, -1.0):
        mb.ellipsoid((side * 0.48, -1.62, 0.92), (0.38, 0.32, 0.42), eye_segments, eye_rings,
                     "insect_eye")
    leg_sides = (7, 3)[lod]
    for side in (1.0, -1.0):
        for y, reach in ((-0.6, -0.55), (-0.05, 0.0), (0.5, 0.5)):
            start = (side * 0.45, y, 1.45)
            knee = (side * (1.25 + rng.uniform(-0.12, 0.12)), y + reach * 0.5,
                    2.05 + rng.uniform(-0.1, 0.15))
            tip = (side * (0.72 + rng.uniform(-0.1, 0.1)), y + reach,
                   2.6 + rng.uniform(-0.12, 0.1))
            mb.tube((start, knee, tip), (0.13, 0.1, 0.06), leg_sides, "insect_leg")


def biscuit_crumb(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A broken biscuit crumb, about 2 mm, with ragged sides."""
    faces = mb.gem((0.0, 0.0, 0.45), (1.05, 0.85, 0.6), (3, 2, 1)[lod], "biscuit")
    mb.roughen(faces, (0.55, 0.45, 0.3)[lod], 0.7, rng)
    mb.flatten_below(faces, 0.0)


def seeds(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """Three violet seeds, each about 1.5 mm, with the pale oily elaiosome ants carry them for."""
    segments, rings = ((14, 9), (7, 5), (4, 3))[lod]
    spots = ((-0.75, -0.35, 20.0), (0.7, -0.5, 145.0), (0.05, 0.75, 260.0))
    for x, y, angle in spots[: (3, 3, 2)[lod]]:
        turn = Matrix.Rotation(math.radians(angle + rng.uniform(-12, 12)), 3, "Z")
        seed = mb.ellipsoid((x, y, 0.36), (0.78, 0.46, 0.38), segments, rings, "seed",
                            rotation=turn)
        mb.flatten_below(seed, 0.0)
        if lod < 2:
            # The elaiosome sits on the seed's tip.
            tip = turn @ Vector((0.72, 0.0, 0.0))
            mb.ellipsoid((x + tip.x, y + tip.y, 0.38), (0.3, 0.26, 0.24), (10, 5)[lod],
                         (7, 3)[lod], "elaiosome", rotation=turn)


def apple_slice(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """An apple wedge, about 16 mm long, lying on a cut face: red skin on its round back,
    lighter where it faces up, and pale flesh on the cut faces."""
    along, arc = ((22, 12), (9, 5), (4, 2))[lod]
    half_length = 8.0
    radius = 7.0
    opening = math.radians(48)
    rings = []
    for i in range(along + 1):
        # Rounded ends: the wedge narrows towards the stalk and the blossom.
        t = -0.94 + 1.88 * i / along
        r = radius * math.sqrt(1.0 - t * t) ** 0.8
        y = t * half_length
        ring = [(-radius * 0.45, y, 0.0)]
        for k in range(arc + 1):
            a = opening * k / arc
            ring.append((-radius * 0.45 + r * math.cos(a), y, r * math.sin(a)))
        rings.append(ring)
    # Edges: core → skin along the ground, the skin's arc, then the upper cut face back.
    slots = ["apple_flesh_dark"] + ["apple_skin"] * (arc - 1) + ["apple_skin_light",
                                                                 "apple_flesh"]
    mb.loft(rings, "apple_flesh_dark", edge_slots=slots)


def soil_pellet(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A pellet of moist soil, about 0.9 mm: what a worker carries out of the nest."""
    faces = mb.gem((0.0, 0.0, 0.42), (0.47, 0.45, 0.43), (3, 2, 0)[lod], "soil")
    mb.roughen(faces, 0.16, 0.35, rng)
    mb.flatten_below(faces, 0.0)


def waste(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """Midden waste, about 1.7 mm: a flat dark clump with a seed husk and a crumb on it."""
    clump = mb.gem((0.0, 0.0, 0.18), (0.85, 0.7, 0.3), (3, 2, 1)[lod], "waste")
    mb.roughen(clump, 0.3, 0.5, rng)
    mb.flatten_below(clump, 0.0)
    segments, rings = ((12, 7), (6, 4), (4, 3))[lod]
    mb.ellipsoid((0.25, 0.1, 0.42), (0.28, 0.75, 0.12), segments, rings, "husk",
                 rotation=Matrix.Rotation(math.radians(35), 3, "Z"))
    if lod < 2:
        mb.gem((-0.45, -0.3, 0.33), (0.25, 0.22, 0.2), (2, 1)[lod], "waste_light")


def pebble(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A rounded garden pebble, about 5 mm."""
    faces = mb.gem((0.0, 0.0, 1.1), (2.5, 1.9, 1.35), (4, 3, 2)[lod], "stone")
    mb.roughen(faces, 0.4, 1.8, rng)
    mb.flatten_below(faces, 0.0)
