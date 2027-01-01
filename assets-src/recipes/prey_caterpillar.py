"""A young moth caterpillar (MS-08), about 10.5 mm: the big, soft, slow prey.

Green with a pale line along each flank and a brown head. It crawls in a wave from tail to head
(anim/crawl.py), about a tenth of its length a wave, and curls into a ring when touched.
"""

from hvart.anim import throes
from hvart.creature.build import Anatomy
from hvart.creature.caterpillar import CATERPILLAR, CaterpillarSpec
from hvart.meshgen.caterpillar import build_caterpillar


def build(ctx) -> None:
    ctx.creature("prey_caterpillar", "hernyó", CaterpillarSpec(), budget=(15000, 1600, 520),
                 clips=("idle", "walk", "curl", "struggle"),
                 anatomy=Anatomy(skeleton=CATERPILLAR, mesher=build_caterpillar,
                                 makers=throes.CATERPILLAR, colour="caterpillar_body"))
