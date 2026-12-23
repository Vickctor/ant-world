"""A wolf spider (MS-11), about 6 mm with its legs spread twice that: it roams the garden and
catches lone ants.

A Pardosa-like runner, dark brown with a pale band down the back and ringed legs. It walks on a
skeleton of its own with eight legs (hvart/creature/spider.py), in two sets of four.
"""

from hvart.anim import scuttle
from hvart.creature.build import Anatomy
from hvart.creature.spider import SPIDER, WOLF_SPIDER
from hvart.meshgen.spider import build_spider


def build(ctx) -> None:
    ctx.creature("prey_spider", "farkaspók", SPIDER, budget=(30000, 2600, 800),
                 clips=("idle", "walk", "tend"),
                 anatomy=Anatomy(skeleton=WOLF_SPIDER, mesher=build_spider,
                                 makers=scuttle.MAKERS, colour="spider_body"))
