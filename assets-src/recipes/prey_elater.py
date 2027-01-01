"""A click beetle (M5-05b): a rare prey, about 6.5 mm, long and narrow.

The creatures' palette rows are full, so its preview wears the small ground beetle's colours; the
game gives it its own (ANT_LOOKS), and its dead body has them (palette.ELATER).
"""

from hvart.anim import throes
from hvart.creature.build import Anatomy
from hvart.creature.prey import ELATER
from hvart.meshgen.insects import elater_body, insect


def build(ctx) -> None:
    ctx.creature("prey_elater", "pattanóbogár", ELATER, budget=(15000, 1900, 640),
                 clips=("idle", "walk", "struggle"),
                 anatomy=Anatomy(makers=throes.SIX_LEGS,
                                 mesher=insect("beetle", elater_body), colour="beetle_body"))
