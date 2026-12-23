"""The stag beetle's grub (M5-05b), about 11 mm: a rare, fat, slow prey.

Cream with an orange head and dark jaws. It crawls and curls as the caterpillar does.
"""

from hvart.anim import crawl
from hvart.creature.build import Anatomy
from hvart.creature.caterpillar import CATERPILLAR, GRUB
from hvart.meshgen.caterpillar import build_grub


def build(ctx) -> None:
    ctx.creature("prey_grub", "szarvasbogár lárvája", GRUB, budget=(15000, 1600, 520),
                 clips=("idle", "walk", "curl"),
                 anatomy=Anatomy(skeleton=CATERPILLAR, mesher=build_grub,
                                 makers=crawl.MAKERS, colour="grub_body"))
