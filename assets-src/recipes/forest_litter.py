"""What lies under the forest's trees (M7-03a, ADR-0108): oak, birch and beech leaves by three,
a tangle of dry pine needles, a pine cone.

Real millimetres next to a 4 mm ant. The litter is scattered in hundreds, so its shapes are
plain: the models of single leaves near the nest are in garden_props.py.
"""

import math
import random

from mathutils import Matrix

from hvart.meshgen.primitives import MeshBuilder
from hvart.meshgen.wood import hash01


def build(ctx) -> None:
    ctx.prop("litter_oak", "tölgyavar", litter_oak, "box", "leaf_brown", budget=(200, 130, 60))
    ctx.prop("litter_birch", "nyíravar", litter_birch, "box", "leaf_yellow",
             budget=(200, 130, 60))
    ctx.prop("litter_beech", "bükkavar", litter_beech, "box", "leaf_copper",
             budget=(200, 130, 60))
    ctx.prop("litter_needles", "tűavar", litter_needles, "box", "needle_dry",
             budget=(240, 130, 60))
    ctx.prop("cone_pine", "fenyőtoboz", cone_pine, "ellipsoid", "cone", budget=(560, 220, 60))


def _leaves(mb: MeshBuilder, lod: int, rng: random.Random, length: float, width: float, half,
            slots: tuple[str, str]) -> None:
    """Three curled leaves, one over the other."""
    points = (6, 4, 3)[lod]
    for k in range((3, 3, 2)[lod]):
        size = rng.uniform(0.82, 1.12)
        long, wide = length * size, width * size
        right = [(-long / 2 + long * i / points, -wide / 2 * half(i / points, i))
                 for i in range(1, points)]
        outline = [(-long / 2, 0.0), *right, (long / 2, 0.0),
                   *[(x, -y) for x, y in reversed(right)]]
        cup, tip = rng.uniform(1.5, 4.0), rng.uniform(1.0, 5.0)

        def lift(x: float, y: float, cup=cup, tip=tip, long=long, wide=wide) -> float:
            return cup * (2 * y / wide) ** 2 + tip * max(0.0, 2 * x / long) ** 3

        a = 2 * math.pi * k / 3 + rng.uniform(-0.5, 0.5)
        far = rng.uniform(10, 26)
        place = (Matrix.Translation((far * math.cos(a), far * math.sin(a), 0.5 * k))
                 @ Matrix.Rotation(rng.uniform(0, 6.28), 4, "Z"))
        top, under = slots if k < 2 else (slots[1], slots[0])
        mb.slab(outline, 0.4, top, under=under, lift=lift, matrix=place)
    mb.rest_on_ground()


def litter_oak(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    def half(t: float, i: int) -> float:
        lobe = 1.0 if i % 2 else 0.68
        return math.sin(math.pi * t) ** 0.7 * (0.6 + 0.5 * t) * (lobe if lod == 0 else 0.9)

    _leaves(mb, lod, rng, 44.0, 26.0, half, ("leaf_brown", "leaf_brown_dark"))


def litter_birch(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    _leaves(mb, lod, rng, 30.0, 22.0, lambda t, _i: math.sin(math.pi * t ** 0.7) ** 0.9,
            ("leaf_yellow", "leaf_yellow_dark"))


def litter_beech(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    _leaves(mb, lod, rng, 38.0, 23.0, lambda t, _i: math.sin(math.pi * t) ** 0.8,
            ("leaf_copper", "leaf_copper_dark"))


def litter_needles(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """Dry needles in pairs, 40 mm long."""
    for _ in range((19, 10, 5)[lod]):
        x, y = rng.uniform(-24, 24), rng.uniform(-24, 24)
        a = rng.uniform(0, 2 * math.pi)
        z = rng.uniform(0.4, 2.2)
        slot = "needle_dry_light" if rng.random() < 0.35 else "needle_dry"
        for spread in (-0.09, 0.09):
            length = rng.uniform(34, 44)
            tip = (x + length * math.cos(a + spread), y + length * math.sin(a + spread),
                   z + rng.uniform(-0.3, 1.6))
            mb.tube([(x, y, z), tip], [0.75, 0.4], 3, slot, caps=False)
    mb.rest_on_ground()


def cone_pine(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """An open pine cone on its side, 40 mm long."""
    core = mb.ellipsoid((0.0, 0.0, 10.0), (18.0, 8.0, 8.0), (8, 6, 6)[lod], (6, 5, 4)[lod],
                        "cone")
    if lod == 2:
        mb.rest_on_ground()
        return
    for face in core:
        mb.paint((face,), "twig_dark")
    rings = (7, 4)[lod]
    for i in range(rings):
        t = (i + 0.5) / rings
        x = -17 + 34 * t
        r = 9.5 * math.sin(math.pi * (0.12 + 0.8 * t)) ** 0.7
        count = (8, 5)[lod]
        for k in range(count):
            a = 2 * math.pi * (k + 0.5 * (i % 2)) / count
            turn = Matrix.Rotation(a, 3, "X") @ Matrix.Rotation(0.5, 3, "Y")
            slot = "cone_light" if hash01(i, k) > 0.55 else "cone"
            mb.gem((x, -r * math.sin(a), 10.0 + r * math.cos(a)), (3.2, 3.6, 1.5), 0, slot,
                   rotation=turn)
    mb.rest_on_ground()
