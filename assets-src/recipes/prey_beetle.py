"""A small ground beetle (MS-08), about 4.5 mm: the fast, hard prey.

A Bembidion-like carabid: bronze-green wing cases with two pale spots, long reddish legs. It
runs on the ant's skeleton and tripod gait, with longer legs than the ant's.
"""

from hvart.anim import throes
from hvart.creature.build import Anatomy
from hvart.creature.prey import BEETLE
from hvart.meshgen.insects import beetle_body, insect


def build(ctx) -> None:
    ctx.creature("prey_beetle", "kis futóbogár", BEETLE, budget=(15000, 1800, 600),
                 clips=("idle", "walk", "struggle"),
                 anatomy=Anatomy(makers=throes.SIX_LEGS,
                                 mesher=insect("beetle", beetle_body), colour="beetle_body"))
