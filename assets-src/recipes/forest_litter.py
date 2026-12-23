"""What lies under the forest's trees (M7-03a, ADR-0108): oak, birch and beech leaves by three,
a tangle of dry pine needles, a pine cone.

Real millimetres next to a 4 mm ant. The litter is scattered in hundreds, so its shapes are
plain: the models of single leaves near the nest are in garden_props.py.
"""

import math
import random

from mathutils import Matrix

from hvart.meshgen.foliage import LOBED, OVAL, fallen_leaf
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
    ctx.prop("cone_pine", "fenyőtoboz", cone_pine, "ellipsoid", "cone", budget=(1300, 260, 70))


def _leaves(mb: MeshBuilder, lod: int, rng: random.Random, length: float, width: float, kind: int,
            slots: tuple[str, str]) -> None:
    """Three curled leaves, one over the other."""
    for k in range(3):
        size = rng.uniform(0.82, 1.12)
        a = 2 * math.pi * k / 3 + rng.uniform(-0.5, 0.5)
        far = rng.uniform(10, 26)
        place = (Matrix.Translation((far * math.cos(a), far * math.sin(a), 0.5 * k))
                 @ Matrix.Rotation(rng.uniform(0, 6.28), 4, "Z"))
        fallen_leaf(mb, place, length * size, width * size, slots[0 if k < 2 else 1], kind,
                    cup=rng.uniform(1.5, 4.0), tip=rng.uniform(1.0, 5.0))
    mb.rest_on_ground()


def litter_oak(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    _leaves(mb, lod, rng, 50.0, 31.0, LOBED, ("leaf_brown", "leaf_brown_dark"))


def litter_birch(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    _leaves(mb, lod, rng, 32.0, 23.0, OVAL, ("leaf_yellow", "leaf_yellow_dark"))


def litter_beech(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    _leaves(mb, lod, rng, 40.0, 25.0, OVAL, ("leaf_copper", "leaf_copper_dark"))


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
            mb.ellipsoid((x, -r * math.sin(a), 10.0 + r * math.cos(a)), (3.2, 3.6, 1.5),
                         (5, 4)[lod], (3, 2)[lod], slot, rotation=turn)
    mb.rest_on_ground()
