"""The forest's fallen fruit and nuts (M5-02f, ADR-0093), without a rig.

Real millimetres next to a 4 mm Lasius niger worker, lying where they fell. Each builder makes
one level of detail: 0 is the close-up, 2 the far view. The colours come from the shared
palette's existing cells (a new cell would make every asset stale). Change a look here, never in
the generated .blend.
"""

import math
import random

from mathutils import Matrix, Vector

from hvart.meshgen.primitives import MeshBuilder

# Lathe shapes stand on +Z; this lays them along +X.
LIE_DOWN = Matrix.Rotation(math.radians(90), 3, "Y")


def build(ctx) -> None:
    ctx.prop("strawberry", "erdei szamóca", strawberry, "ellipsoid", "apple_skin",
             budget=(800, 320, 90))
    ctx.prop("raspberry", "málna", raspberry, "ellipsoid", "apple_skin_light",
             budget=(1700, 520, 100))
    ctx.prop("blackberry", "szeder", blackberry, "ellipsoid", "insect_body",
             budget=(1700, 520, 100))
    ctx.prop("bilberry", "fekete áfonya", bilberry, "ellipsoid", "larva_body",
             budget=(400, 180, 60))
    ctx.prop("sloe", "kökény", sloe, "ellipsoid", "larva_body", budget=(460, 200, 60))
    ctx.prop("wild_apple", "vadalma", wild_apple, "ellipsoid", "caterpillar_belly",
             budget=(800, 320, 100))
    ctx.prop("wild_pear", "vadkörte", wild_pear, "ellipsoid", "caterpillar_marking",
             budget=(800, 320, 100))
    ctx.prop("acorn", "makk", acorn, "ellipsoid", "leaf_brown", budget=(700, 300, 90))
    ctx.prop("hazelnut", "mogyoró", hazelnut, "ellipsoid", "seed", budget=(500, 220, 90))


def _verts(faces):
    return {vert for face in faces for vert in face.verts}


def _lay(faces, turn: Matrix = LIE_DOWN, shift: Vector | None = None) -> None:
    """Turns the parts' vertices by `turn` about the origin, then moves them by `shift`."""
    for vert in _verts(faces):
        vert.co = turn @ vert.co
        if shift is not None:
            vert.co += shift


def _stalk(mb: MeshBuilder, base: Vector, tip: Vector, radius: float, lod: int) -> None:
    if lod < 2:
        mb.tube((tuple(base), tuple(tip)), (radius, radius * 0.7), (5, 3)[lod], "leaf_brown_dark")


def strawberry(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A wild strawberry, about 1 cm long, on its side: a red cone dotted with yellow seeds,
    a green calyx at the stalk end."""
    segments = (10, 7, 5)[lod]
    profile = [(0.0, -4.8), (1.7, -4.0), (3.1, -2.1), (3.8, 0.0), (3.6, 1.8), (2.6, 3.2),
               (0.0, 3.6)]
    body = mb.lathe(profile, segments, "apple_skin", smooth=lod == 0)
    mb.paint_by_normal(body, up="apple_skin_light", side="apple_skin", down="insect_eye")
    _lay(body)
    if lod == 2:
        mb.rest_on_ground()
        return
    for k in range((14, 6)[lod]):
        a = 2 * math.pi * k / 7 + (k // 7) * 0.45
        x = -3.0 + 4.2 * ((k * 0.37) % 1.0)
        r = 3.4 * math.sqrt(max(0.15, 1.0 - ((x + 0.6) / 4.6) ** 2))
        mb.ellipsoid((x, r * math.cos(a), r * math.sin(a)), (0.32, 0.26, 0.26), 4, 3,
                     "dandelion_deep")
    for k in range(5):
        a = 2 * math.pi * k / 5 + rng.uniform(-0.2, 0.2)
        turn = Matrix.Rotation(a, 3, "X")
        tip = turn @ Vector((3.9, 0.0, 2.6))
        mb.ellipsoid(tuple((tip + Vector((3.4, 0.0, 0.0))) * 0.5 + Vector((1.8, 0.0, 0.0))),
                     (0.5, 0.9, 0.25), 5, 3, "plant_green", rotation=turn)
    _stalk(mb, Vector((3.7, 0.0, 0.0)), Vector((5.6, 0.4, 0.9)), 0.3, lod)
    mb.rest_on_ground()


def _drupelets(mb: MeshBuilder, lod: int, rng: random.Random, size: tuple[float, float],
               slots: tuple[str, str, str], hollow: bool) -> None:
    """A berry of many small drupelets on a dome, lying on its side: a raspberry (hollow,
    thimble-shaped) or a blackberry (full, rounder)."""
    length, width = size
    if lod == 2:
        mb.gem((0.0, 0.0, width), (length, width, width), 1, slots[0])
        return
    rows, around = ((6, 9), (4, 6))[lod]
    segments, rings = ((5, 4), (4, 3))[lod]
    bead = width * (0.36 if lod == 0 else 0.5)
    for i in range(rows):
        t = (i + 0.5) / rows
        x = -length + 2 * length * t
        r = width * math.sqrt(max(0.05, 1.0 - (x / length) ** 2)) * (1.0 if not hollow
                                                                     else 0.85 + 0.15 * t)
        for k in range(around):
            a = 2 * math.pi * (k + 0.5 * (i % 2)) / around
            centre = (x, r * math.cos(a), width + r * math.sin(a))
            slot = slots[(i * 7 + k * 3) % 3]
            mb.ellipsoid(centre, (bead, bead, bead), segments, rings, slot)
    # The stalk end: a little dark base and the stub of the stalk.
    mb.ellipsoid((length * 1.02, 0.0, width), (0.6, width * 0.5, width * 0.5), 5, 3,
                 "plant_green_dark")
    _stalk(mb, Vector((length * 1.05, 0.0, width)), Vector((length + 2.0, 0.3, width + 0.8)),
           0.35, lod)
    mb.rest_on_ground()


def raspberry(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A raspberry, about 1.5 cm: pinkish red drupelets round a hollow middle."""
    _drupelets(mb, lod, rng, (6.5, 5.6), ("apple_skin_light", "apple_skin", "insect_eye"), True)


def blackberry(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A blackberry, about 1.6 cm: glossy black-purple drupelets, the light catching a few."""
    _drupelets(mb, lod, rng, (7.0, 6.2), ("insect_body", "beetle_belly", "insect_body_light"),
               False)


def bilberry(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A bilberry, about 7 mm: a dusty blue ball with the little crown of its blossom."""
    segments, rings = ((10, 7), (7, 5), (5, 3))[lod]
    berry = mb.ellipsoid((0.0, 0.0, 3.3), (3.5, 3.5, 3.3), segments, rings, "larva_body",
                         smooth=lod == 0)
    mb.paint_by_normal(berry, up="larva_body_light", side="larva_body", down="insect_body")
    if lod < 2:
        # The blossom's crown, on the side the berry lies towards.
        tilt = Matrix.Rotation(math.radians(-40), 3, "Y")
        mb.ellipsoid((-2.1, 0.0, 5.85), (1.1, 1.1, 0.4), (8, 5)[lod], 3, "insect_body",
                     rotation=tilt)
        mb.ellipsoid((-2.25, 0.0, 6.05), (0.55, 0.55, 0.25), 6, 3, "larva_belly", rotation=tilt)
    mb.rest_on_ground()


def sloe(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A sloe, about 1.3 cm: blue-black under a pale bloom, with a short stalk."""
    segments, rings = ((10, 7), (7, 5), (5, 3))[lod]
    fruit = mb.ellipsoid((0.0, 0.0, 6.0), (6.5, 6.1, 6.0), segments, rings, "larva_body",
                         smooth=lod == 0)
    mb.paint_by_normal(fruit, up="larva_belly", side="larva_body", down="insect_body",
                       up_above=0.7)
    _stalk(mb, Vector((5.8, 0.0, 8.5)), Vector((8.4, 0.5, 10.6)), 0.4, lod)
    mb.rest_on_ground()


def _split(mb: MeshBuilder, faces, centre: Vector, reach: float, slot: str) -> None:
    """Paints the faces near `centre` with `slot`: where the skin split in the fall."""
    for face in faces:
        if (face.calc_center_median() - centre).length < reach:
            mb.paint((face,), slot)


def wild_apple(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A wild apple, about 3 cm: yellow-green with a red cheek, a short stalk in its dimple,
    and a split in the skin where it hit the ground."""
    segments = (14, 9, 6)[lod]
    profile = [(0.0, -11.0), (4.0, -11.6), (9.5, -9.0), (13.6, -3.0), (14.0, 1.5),
               (11.8, 7.5), (6.0, 11.2), (2.2, 10.0), (0.0, 9.0)]
    body = mb.lathe(profile, segments, "caterpillar_belly", smooth=lod == 0)
    mb.paint_by_normal(body, up="apple_skin_light", side="caterpillar_belly",
                       down="plant_green_light", up_above=0.75)
    _lay(body, Matrix.Rotation(math.radians(30), 3, "Y"))
    if lod < 2:
        _split(mb, body, Vector((-9.0, 7.0, 4.0)), 4.0, "apple_flesh")
        _split(mb, body, Vector((-9.0, 7.0, 4.0)), 2.0, "apple_flesh_dark")
    _stalk(mb, Vector((4.5, 0.0, 7.8)), Vector((7.0, 0.6, 12.5)), 0.6, lod)
    mb.rest_on_ground()


def wild_pear(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A wild pear, about 3 cm long, on its side: pale yellow-green with russet spots, narrow
    towards the stalk."""
    segments = (14, 9, 6)[lod]
    profile = [(0.0, -10.5), (5.0, -10.0), (10.5, -6.5), (12.0, -1.5), (9.5, 4.0),
               (6.0, 8.5), (4.6, 13.5), (2.8, 17.0), (0.0, 17.6)]
    body = mb.lathe(profile, segments, "caterpillar_marking", smooth=lod == 0)
    mb.paint_by_normal(body, up="caterpillar_marking", side="caterpillar_belly",
                       down="plant_green_light")
    if lod == 0:
        for face in body:
            if rng.random() < 0.12:
                mb.paint((face,), "leaf_yellow")
    _lay(body)
    _stalk(mb, Vector((17.4, 0.0, 0.0)), Vector((21.0, 0.8, 1.6)), 0.6, lod)
    mb.rest_on_ground()


def acorn(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """An acorn, about 2 cm long, on its side: glossy brown with a dark tip, its scaly cup still
    on, a small bore hole where a weevil got in."""
    segments = (12, 8, 6)[lod]
    profile = [(0.0, -9.5), (1.2, -9.0), (3.6, -6.8), (5.2, -3.0), (5.6, 0.5), (5.4, 4.0),
               (4.6, 6.0), (0.0, 6.4)]
    nut = mb.lathe(profile, segments, "leaf_brown", smooth=lod == 0)
    mb.paint_by_normal(nut, up="leaf_orange", side="leaf_brown", down="leaf_brown_dark")
    for face in nut:
        if face.calc_center_median().z < -8.0:
            mb.paint((face,), "leaf_brown_dark")
    _lay(nut)
    if lod < 2:
        cup = mb.lathe([(4.4, 3.4), (6.3, 4.6), (6.6, 6.5), (5.2, 8.6), (1.5, 9.4), (0.0, 9.0)],
                       segments, "husk")
        mb.paint_by_normal(cup, up="cocoon_dark", side="husk", down="waste_light")
        if lod == 0:
            mb.jitter(cup, 0.18, rng)
        _lay(cup)
        mb.ellipsoid((-2.0, 3.0, 4.6), (0.6, 0.6, 0.6), 5, 3, "waste")
    mb.rest_on_ground()


def hazelnut(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A hazelnut, about 1.6 cm: a round brown shell with faint stripes, a pale rough scar at
    its base and a little point at its tip; cracked on one side."""
    segments = (12, 8, 6)[lod]
    profile = [(0.0, -6.8), (4.8, -6.4), (7.2, -3.6), (7.6, 0.0), (6.6, 4.0), (3.6, 7.6),
               (1.0, 9.0), (0.0, 9.4)]
    shell = mb.lathe(profile, segments, "seed", smooth=lod == 0)
    for i, face in enumerate(shell):
        z = face.calc_center_median().z
        mb.paint((face,), "husk" if z < -5.8 else ("seed_dark" if i % 3 == 0 else "seed"))
    _lay(shell, Matrix.Rotation(math.radians(80), 3, "Y"))
    if lod < 2:
        _split(mb, shell, Vector((1.0, 6.6, 3.0)), 2.2, "elaiosome")
    mb.rest_on_ground()
