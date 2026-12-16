"""The garden's insects killed by a squad (MS-09): food that lies where they fell.

Each is its living animal's own body (hvart/creature/prey.py), so the hunted insect and what is
left of it look the same.
"""

from hvart.creature.caterpillar import CaterpillarSpec
from hvart.creature.prey import BEETLE, LARVA, NYMPH
from hvart.creature.spider import SPIDER
from hvart.meshgen.carcass import limp, on_back
from hvart.meshgen.caterpillar import build_caterpillar
from hvart.meshgen.insects import beetle_body, insect, larva_body, nymph_body
from hvart.meshgen.spider import build_spider


def build(ctx) -> None:
    ctx.prop("dead_beetle", "elejtett futóbogár", on_back(insect("beetle", beetle_body), BEETLE),
             "ellipsoid", "beetle_body", budget=(1800, 600, 140))
    ctx.prop("dead_nymph", "elejtett poloskalárva", on_back(insect("nymph", nymph_body), NYMPH),
             "ellipsoid", "nymph_body", budget=(1900, 650, 140))
    ctx.prop("dead_larva", "elejtett katicalárva", on_back(insect("larva", larva_body), LARVA),
             "ellipsoid", "larva_body", budget=(2600, 700, 140))
    ctx.prop("dead_caterpillar", "elejtett hernyó",
             limp(build_caterpillar, CaterpillarSpec(), 3.6),
             "ellipsoid", "caterpillar_body", budget=(1600, 520, 130))
    ctx.prop("dead_spider", "elejtett farkaspók", on_back(build_spider, SPIDER),
             "ellipsoid", "spider_body", budget=(2600, 800, 200))
