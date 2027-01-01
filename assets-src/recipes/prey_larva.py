"""A seven-spot ladybird's larva (MS-08), about 7 mm: the aphids' enemy.

Slate blue with rows of dark warts and orange spots on the first and fourth ring of the
abdomen; the legs sprawl from the front third. Besides walking it eats (the ant's `tend` clip:
the head lowered, working).
"""

from hvart.anim import throes
from hvart.creature.build import Anatomy
from hvart.creature.prey import LARVA
from hvart.meshgen.insects import insect, larva_body


def build(ctx) -> None:
    ctx.creature("prey_larva", "katicalárva", LARVA, budget=(30000, 2600, 700),
                 clips=("idle", "walk", "tend", "struggle"),
                 anatomy=Anatomy(makers=throes.SIX_LEGS,
                                 mesher=insect("larva", larva_body), colour="larva_body"))
