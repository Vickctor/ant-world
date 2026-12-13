"""The worker ant (M0-10): Lasius niger, about 4 mm, with the contract skeleton and clips.

Proportions, joints and gait live in hvart/creature/spec.py (`AntSpec`); a different look is a
replaced value here, e.g. `replace(AntSpec(), head=Ellipsoid(...))`, never an edit of the
generated .blend. Triangle budgets follow docs/ASSETS.md: about 1400 / 350 / 100.
"""

from hvart.creature.spec import AntSpec


def build(ctx) -> None:
    ctx.creature("ant_worker", "dolgozó hangya", AntSpec(), budget=(1500, 400, 128))
