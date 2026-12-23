"""What the rare prey leaves (M5-05b): the killed insects, and the shining piece of chitin the
squads bring to the treasury."""

import random

from hvart.creature.caterpillar import GRUB
from hvart.creature.prey import CARABUS, ELATER
from hvart.meshgen.carcass import limp, on_back
from hvart.meshgen.caterpillar import build_grub
from hvart.meshgen.insects import carabus_body, elater_body, insect
from hvart.meshgen.primitives import MeshBuilder


def build(ctx) -> None:
    ctx.prop("dead_carabus", "elejtett aranyos futrinka",
             on_back(insect("carabus", carabus_body), CARABUS),
             "ellipsoid", "carabus_body", budget=(15000, 2000, 650))
    ctx.prop("dead_elater", "elejtett pattanóbogár",
             on_back(insect("elater", elater_body), ELATER),
             "ellipsoid", "elater_body", budget=(15000, 1900, 690))
    ctx.prop("dead_grub", "elejtett szarvasbogárlárva", limp(build_grub, GRUB, 4.4),
             "ellipsoid", "grub_body", budget=(15000, 1700, 570))
    ctx.prop("chitin", "csillogó kitin", chitin, "ellipsoid", "carabus_body",
             budget=(300, 120, 48))


def chitin(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A wing case about 3.4 mm long, lying hollow side down, with two golden ribs."""
    segments, rings = ((14, 8), (9, 6), (6, 4))[lod]
    case = mb.ellipsoid((0.0, 0.0, 0.0), (0.85, 1.7, 0.7), segments, rings, "carabus_body",
                        smooth=lod == 0)
    mb.flatten_below(case, 0.0)
    mb.paint_by_normal(case, up="carabus_body_light", side="carabus_body",
                       down="carabus_belly", up_above=0.85, down_below=-0.2)
    if lod > 0:
        return
    for x, z in ((-0.4, 0.62), (0.4, 0.62)):
        mb.tube([(x * 0.7, -1.15, z * 0.72), (x, 0.0, z), (x * 0.7, 1.15, z * 0.72)],
                [0.02, 0.05, 0.02], 4, "carabus_marking")
