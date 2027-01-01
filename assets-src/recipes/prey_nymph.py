"""A young stink bug nymph (MS-08), about 4.5 mm: the broad, slow prey that backs away.

After the third instar of the brown marmorated stink bug (Halyomorpha halys), whose second and
third instars Lasius niger is known to kill (Bulgarini et al. 2021): a flat shield with toothed
shoulders and an orange-banded edge, no wings yet.
"""

from hvart.anim import throes
from hvart.creature.build import Anatomy
from hvart.creature.prey import NYMPH
from hvart.meshgen.insects import insect, nymph_body


def build(ctx) -> None:
    ctx.creature("prey_nymph", "poloskalárva", NYMPH, budget=(15000, 1900, 650),
                 clips=("idle", "walk", "struggle"),
                 anatomy=Anatomy(makers=throes.SIX_LEGS,
                                 mesher=insect("nymph", nymph_body), colour="nymph_body"))
