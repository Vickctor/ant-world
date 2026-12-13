"""Garden props (M1-01): three stones, three fallen leaves and a dandelion.

Sizes are real millimetres next to a 4 mm Lasius niger worker. A stone's footprint is about
10 mm in radius; the game scales it to the blueprint's radius (src/content/blueprints). Leaves
are 38–46 mm long, the dandelion's rosette is about 95 mm across, its flower stands at 105 mm.
Each builder makes one level of detail: 0 is the close-up, 2 the far view. Change a look here,
never in the generated .blend.
"""

import math
import random

from mathutils import Matrix

from hvart.meshgen.primitives import MeshBuilder


def build(ctx) -> None:
    ctx.prop("stone_round", "kerek kő", stone_round, "ellipsoid", "stone", budget=(420, 140, 48))
    ctx.prop("stone_flat", "lapos kő", stone_flat, "ellipsoid", "stone", budget=(420, 140, 48))
    ctx.prop("stone_mossy", "mohás kő", stone_mossy, "ellipsoid", "stone", budget=(420, 140, 48))
    ctx.prop("leaf_oak", "tölgylevél", leaf_oak, "box", "leaf_brown", budget=(300, 130, 64))
    ctx.prop("leaf_birch", "nyírfalevél", leaf_birch, "box", "leaf_yellow", budget=(300, 130, 64))
    ctx.prop("leaf_maple", "juharlevél", leaf_maple, "box", "leaf_orange", budget=(300, 130, 64))
    ctx.prop("dandelion", "pitypang", dandelion, "ellipsoid", "plant_green",
             budget=(1700, 700, 280))


# -- stones ------------------------------------------------------------------------------------

def _stone(mb: MeshBuilder, lod: int, rng: random.Random, radii: tuple[float, float, float],
           sink: float, roughness: float) -> list:
    """A field stone partly sunk into the ground: lighter on top, darker underneath."""
    faces = mb.gem((0.0, 0.0, radii[2] - sink), radii, (3, 2, 1)[lod], "stone")
    mb.jitter(faces, roughness * (1.0, 0.8, 0.6)[lod], rng)
    mb.flatten_below(faces, 0.0)
    mb.paint_by_normal(faces, up="stone_light", side="stone", down="stone_dark", up_above=0.7)
    for face in faces:
        if rng.random() < 0.1:
            mb.paint((face,), "stone_dark" if face.normal.z < 0.7 else "stone")
    return faces


def stone_round(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A rounded cobble, about as high as half its width."""
    _stone(mb, lod, rng, (10.0, 8.6, 6.2), sink=1.6, roughness=0.55)


def stone_flat(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A flat, angular slab: ants climb around it, the light catches its top."""
    _stone(mb, lod, rng, (10.0, 7.4, 3.4), sink=0.6, roughness=0.75)


def stone_mossy(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A rounded stone in the lawn's shade, with moss on its top."""
    faces = _stone(mb, lod, rng, (10.0, 9.2, 5.6), sink=1.4, roughness=0.5)
    for face in faces:
        face.normal_update()
        if face.normal.z > 0.62:
            mb.paint((face,), "moss_light" if rng.random() < 0.35 else "moss")


# -- fallen leaves -----------------------------------------------------------------------------

def _curl(length: float, width: float, cup: float, tip: float):
    """The leaf's bend: its sides cup up a little and its tip curls."""
    def lift(x: float, y: float) -> float:
        across = y / (width / 2)
        along = max(0.0, x / (length / 2))
        return cup * across * across + tip * along * along * along
    return lift


def _place(yaw: float, offset_x: float = 0.0) -> Matrix:
    return Matrix.Rotation(yaw, 4, "Z") @ Matrix.Translation((offset_x, 0.0, 0.0))


def _blade_outline(length: float, width_at, points: int) -> list[tuple[float, float]]:
    """A leaf blade from base (−x) to tip (+x), counter-clockwise: `width_at(t)` is the half
    width at t ∈ [0, 1] along it."""
    right = []
    left = []
    for k in range(1, points):
        t = k / points
        x = -length / 2 + t * length
        half = width_at(t)
        right.append((x, -half))
        left.append((x, half))
    return [(-length / 2, 0.0), *right, (length / 2, 0.0), *reversed(left)]


def _leaf(mb: MeshBuilder, lod: int, outline: list[tuple[float, float]], length: float,
          width: float, top: str, under: str, petiole: float) -> None:
    lift = _curl(length, width, cup=(1.4, 1.4, 1.0)[lod], tip=(1.8, 1.8, 1.2)[lod])
    mb.slab(outline, 0.35, top, under=under, lift=lift)
    if lod < 2:
        # Midrib and stalk: a thin vein along the blade, out past its base.
        start = -length / 2 - petiole
        mb.tube([(start, 0.0, 0.35), (-length / 2, 0.0, lift(-length / 2, 0.0) + 0.45),
                 (length * 0.3, 0.0, lift(length * 0.3, 0.0) + 0.45)],
                [0.5, 0.45, 0.2], (5, 3)[lod], "leaf_vein")


def leaf_oak(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """An oak leaf, 46 mm: rounded lobes, brown."""
    length, width = 46.0, 26.0
    points = (22, 12, 6)[lod]
    lobes = (5.0, 5.0, 0.0)[lod]

    def half(t: float) -> float:
        body = math.sin(math.pi * t) ** 0.85 * (0.55 + 0.45 * t)
        return width / 2 * body * (1 - 0.22 * abs(math.sin(math.pi * lobes * t)))

    _leaf(mb, lod, _blade_outline(length, half, points), length, width, "leaf_brown",
          "leaf_brown_dark", petiole=4.0)


def leaf_birch(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A birch leaf, 38 mm: a broad, toothed triangle, yellow."""
    length, width = 38.0, 27.0
    points = (20, 10, 5)[lod]
    teeth = (9.0, 0.0, 0.0)[lod]

    def half(t: float) -> float:
        body = math.sin(math.pi * min(1.0, t ** 0.75)) ** 0.9
        return width / 2 * body * (1 - 0.06 * abs(math.sin(math.pi * teeth * t)))

    _leaf(mb, lod, _blade_outline(length, half, points), length, width, "leaf_yellow",
          "leaf_yellow_dark", petiole=6.0)


def leaf_maple(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A maple leaf, 44 mm across: five pointed lobes, orange."""
    radius = 22.0
    points = (40, 20, 10)[lod]
    outline = []
    for k in range(points):
        angle = 2 * math.pi * k / points
        # Five pointed lobes, one at the tip (+x); the stalk joins between the two lower
        # ones (−x), where the blade is notched deepest.
        phase = ((angle + math.pi / 5) / (2 * math.pi / 5)) % 1.0
        lobe = (1 - abs(2 * phase - 1)) ** 1.6
        notch = 0.55 + 0.45 * (1 - math.exp(-((angle - math.pi) / 0.45) ** 2))
        r = radius * (0.36 + 0.64 * lobe) * notch
        outline.append((r * math.cos(angle), r * math.sin(angle)))
    lift = _curl(2 * radius, 2 * radius, cup=(1.2, 1.2, 0.8)[lod], tip=(1.0, 1.0, 0.6)[lod])
    mb.slab(outline, 0.35, "leaf_orange", under="leaf_orange_dark", lift=lift)
    if lod < 2:
        mb.tube([(-radius - 6.0, 0.0, 0.35), (-radius * 0.3, 0.0, lift(-radius * 0.3, 0.0) + 0.45)],
                [0.5, 0.35], (5, 3)[lod], "leaf_vein")


# -- dandelion ---------------------------------------------------------------------------------

def dandelion(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A dandelion: a rosette of toothed leaves flat on the ground, a flower on a tall stalk
    and a seed clock on a shorter one."""
    leaves = (9, 7, 4)[lod]
    points = (14, 8, 4)[lod]
    teeth = (4.0, 3.0, 0.0)[lod]
    for k in range(leaves):
        length = rng.uniform(38.0, 46.0)
        width = rng.uniform(9.0, 12.0)

        def half(t: float, width: float = width) -> float:
            body = math.sin(math.pi * t ** 0.7) ** 0.8
            return width / 2 * body * (0.62 + 0.38 * abs(math.sin(math.pi * teeth * t)))

        outline = _blade_outline(length, half, points)

        def lift(x: float, y: float, length: float = length) -> float:
            along = (x + length / 2) / length
            return 0.3 + 6.5 * along * (1 - along) + 0.5 * (y / 4) ** 2

        yaw = 2 * math.pi * k / leaves + rng.uniform(-0.2, 0.2)
        slot = "plant_green" if k % 3 else "plant_green_light"
        mb.slab(outline, 0.45, slot, under="plant_green_dark", lift=lift,
                matrix=_place(yaw, offset_x=length / 2 + 1.5))

    segments = (6, 5, 4)[lod]
    flower = (6.0, 2.0, 105.0)
    mb.tube([(0.0, 0.0, 0.0), (2.5, 1.0, 40.0), (5.0, 1.8, 80.0), flower],
            [1.6, 1.5, 1.35, 1.2], segments, "stalk")
    head_segments = (14, 9, 6)[lod]
    mb.lathe([(1.0, 0.0), (3.6, 2.6), (5.4, 4.0)], head_segments, "plant_green_dark",
             center=flower)
    head = mb.lathe([(5.4, 4.0), (13.5, 6.8), (12.5, 8.8), (7.0, 10.4), (0.0, 11.2)],
                    head_segments, "dandelion", center=flower)
    if lod == 0:
        mb.jitter(head, 0.45, rng)
    mb.paint_by_normal(head, up="dandelion", side="dandelion", down="dandelion_deep",
                       up_above=0.3, down_below=-0.2)

    clock = (-5.0, -3.0, 82.0)
    mb.tube([(0.0, 0.0, 0.0), (-2.5, -1.4, 40.0), clock], [1.4, 1.25, 1.1], segments, "stalk")
    mb.gem((clock[0], clock[1], clock[2] + 8.5), (8.5, 8.5, 8.5), (2, 1, 0)[lod], "seed_white")
