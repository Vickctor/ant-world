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
             budget=(300, 120, 48))
    ctx.prop("dead_insect", "elhullott rovar", dead_insect, "ellipsoid", "insect_body",
             budget=(800, 300, 100))
    ctx.prop("biscuit_crumb", "kekszmorzsa", biscuit_crumb, "box", "biscuit",
             budget=(120, 40, 12))
    ctx.prop("seeds", "magvak", seeds, "ellipsoid", "seed", budget=(400, 180, 60))
    ctx.prop("apple_slice", "almaszelet", apple_slice, "box", "apple_flesh",
             budget=(360, 140, 48))
    ctx.prop("soil_pellet", "földgolyó", soil_pellet, "ellipsoid", "soil", budget=(120, 40, 12))
    ctx.prop("waste", "hulladék", waste, "box", "waste", budget=(240, 100, 48))
    ctx.prop("pebble", "kavics", pebble, "ellipsoid", "stone", budget=(400, 120, 40))
    ctx.prop("puddle", "tócsa", puddle, "ellipsoid", "insect_wing", budget=(300, 120, 48))


def honeydew_drop(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A sugary drop about 1.8 mm across, smooth, with a lighter crown."""
    segments, rings = ((14, 9), (9, 6), (6, 4))[lod]
    faces = mb.ellipsoid((0.0, 0.0, 0.28), (0.95, 0.95, 0.56), segments, rings, "honey",
                         smooth=True)
    mb.flatten_below(faces, 0.0)
    mb.paint_by_normal(faces, up="honey_light", side="honey", down="honey_dark", up_above=0.93,
                       down_below=-0.05)


def puddle(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A small puddle after rain, about 3 cm across: a flat, uneven pool in a hollow (M5-02d)."""
    segments, rings = ((12, 4), (8, 3), (6, 3))[lod]
    pools = ((0.0, 0.0, 12.0, 9.0), (9.6, 3.4, 6.7, 5.3), (-5.8, -6.7, 6.2, 4.3))
    for x, y, rx, ry in pools[: 1 if lod == 2 else 3]:
        faces = mb.ellipsoid((x, y, 0.08), (rx, ry, 0.35), segments, rings, "insect_wing",
                             smooth=True)
        mb.flatten_below(faces, 0.0)


def dead_insect(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A small fly, about 5 mm, dead on its back: legs curled up, wings spread on the ground."""
    segments, rings = ((10, 6), (6, 4), (5, 3))[lod]
    mb.ellipsoid((0.0, -0.1, 0.85), (0.95, 1.05, 0.8), segments, rings, "insect_body")
    abdomen = mb.ellipsoid((0.0, 1.6, 0.72), (0.85, 1.35, 0.66), segments, rings,
                           "insect_body_light")
    # On its back the belly faces up.
    mb.paint_by_normal(abdomen, up="insect_belly", side="insect_body_light", down="insect_body")
    mb.ellipsoid((0.0, -1.45, 0.8), (0.75, 0.55, 0.65), segments, rings, "insect_body")

    wing_segments, wing_rings = ((8, 4), (5, 3), (4, 3))[lod]
    for side in (1.0, -1.0):
        turn = Matrix.Rotation(side * math.radians(28), 3, "Z")
        mb.ellipsoid((side * 1.3, 1.05, 0.1), (0.72, 1.85, 0.05), wing_segments, wing_rings,
                     "insect_wing", rotation=turn)
    if lod == 2:
        return

    eye_segments, eye_rings = ((8, 5), (4, 3))[lod]
    for side in (1.0, -1.0):
        mb.ellipsoid((side * 0.48, -1.62, 0.92), (0.38, 0.32, 0.42), eye_segments, eye_rings,
                     "insect_eye")
    leg_sides = (5, 3)[lod]
    for side in (1.0, -1.0):
        for y, reach in ((-0.6, -0.55), (-0.05, 0.0), (0.5, 0.5)):
            start = (side * 0.45, y, 1.45)
            knee = (side * (1.25 + rng.uniform(-0.12, 0.12)), y + reach * 0.5,
                    2.05 + rng.uniform(-0.1, 0.15))
            tip = (side * (0.72 + rng.uniform(-0.1, 0.1)), y + reach,
                   2.6 + rng.uniform(-0.12, 0.1))
            mb.tube((start, knee, tip), (0.13, 0.1, 0.06), leg_sides, "insect_leg")


def biscuit_crumb(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A broken biscuit crumb, about 2 mm: light crust on top, darker broken sides."""
    faces = mb.gem((0.0, 0.0, 0.45), (1.05, 0.85, 0.6), (2, 1, 0)[lod], "biscuit")
    mb.jitter(faces, (0.14, 0.12, 0.06)[lod], rng)
    mb.flatten_below(faces, 0.0)
    mb.paint_by_normal(faces, up="biscuit_light", side="biscuit", down="biscuit_dark")
    for face in faces:
        if abs(face.normal.z) < 0.55 and rng.random() < 0.35:
            mb.paint((face,), "biscuit_dark")


def seeds(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """Three violet seeds, each about 1.5 mm, with the pale oily elaiosome ants carry them for."""
    segments, rings = ((8, 5), (6, 4), (4, 3))[lod]
    spots = ((-0.75, -0.35, 20.0), (0.7, -0.5, 145.0), (0.05, 0.75, 260.0))
    for x, y, angle in spots[: (3, 3, 2)[lod]]:
        turn = Matrix.Rotation(math.radians(angle + rng.uniform(-12, 12)), 3, "Z")
        seed = mb.ellipsoid((x, y, 0.36), (0.78, 0.46, 0.38), segments, rings, "seed",
                            rotation=turn)
        mb.flatten_below(seed, 0.0)
        mb.paint_by_normal(seed, up="seed", side="seed", down="seed_dark", down_below=-0.2)
        if lod < 2:
            # The elaiosome sits on the seed's tip.
            tip = turn @ Vector((0.72, 0.0, 0.0))
            mb.ellipsoid((x + tip.x, y + tip.y, 0.38), (0.3, 0.26, 0.24), (6, 4)[lod],
                         (4, 3)[lod], "elaiosome", rotation=turn)


def apple_slice(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """An apple wedge, about 16 mm long, lying on a cut face: red skin on its round back,
    lighter where it faces up, and pale flesh on the cut faces."""
    along, arc = ((9, 5), (6, 3), (4, 2))[lod]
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
    faces = mb.gem((0.0, 0.0, 0.42), (0.47, 0.45, 0.43), (2, 1, 0)[lod], "soil")
    mb.jitter(faces, (0.05, 0.04, 0.03)[lod], rng)
    mb.flatten_below(faces, 0.0)
    for face in faces:
        roll = rng.random()
        mb.paint((face,), "soil_dark" if roll < 0.25 else "soil_light" if roll < 0.4 else "soil")


def waste(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """Midden waste, about 1.7 mm: a flat dark clump with a seed husk and a crumb on it."""
    clump = mb.gem((0.0, 0.0, 0.18), (0.85, 0.7, 0.3), (2, 1, 1)[lod], "waste")
    mb.jitter(clump, (0.08, 0.06, 0.04)[lod], rng)
    mb.flatten_below(clump, 0.0)
    for face in clump:
        if rng.random() < 0.3:
            mb.paint((face,), "waste_light")
    segments, rings = ((8, 5), (6, 4), (4, 3))[lod]
    mb.ellipsoid((0.25, 0.1, 0.42), (0.28, 0.75, 0.12), segments, rings, "husk",
                 rotation=Matrix.Rotation(math.radians(35), 3, "Z"))
    if lod < 2:
        mb.gem((-0.45, -0.3, 0.33), (0.25, 0.22, 0.2), (1, 0)[lod], "waste_light")


def pebble(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A rounded garden pebble, about 5 mm: lighter on top, darker underneath."""
    faces = mb.gem((0.0, 0.0, 1.1), (2.5, 1.9, 1.35), (3, 2, 1)[lod], "stone")
    mb.jitter(faces, (0.1, 0.13, 0.16)[lod], rng)
    mb.flatten_below(faces, 0.0)
    mb.paint_by_normal(faces, up="stone_light", side="stone", down="stone_dark", up_above=0.7)
    for face in faces:
        if rng.random() < 0.12:
            mb.paint((face,), "stone_dark" if face.normal.z < 0.7 else "stone")
