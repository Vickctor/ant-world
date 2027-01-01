"""The golden ground beetle, Carabus auratus (M5-05b): a rare, big, hard prey, about 7.5 mm.

Green wing cases with golden ribs, coppery red legs. It runs on the ant's skeleton, as the small
ground beetle does.
"""

from hvart.anim import throes
from hvart.creature.build import Anatomy
from hvart.creature.prey import CARABUS
from hvart.meshgen.insects import carabus_body, insect


def build(ctx) -> None:
    ctx.creature("prey_carabus", "aranyos futrinka", CARABUS, budget=(15000, 1900, 600),
                 clips=("idle", "walk", "struggle"),
                 anatomy=Anatomy(makers=throes.SIX_LEGS,
                                 mesher=insect("carabus", carabus_body), colour="carabus_body"))
