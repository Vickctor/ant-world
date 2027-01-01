"""The worker ant (M0-10): Lasius niger, about 4 mm, with the contract skeleton and clips.

Proportions, joints and gait live in hvart/creature/spec.py (`AntSpec`); a different look is a
replaced value here, e.g. `replace(AntSpec(), head=Ellipsoid(...))`, never an edit of the
generated .blend. Triangle budgets follow docs/ASSETS.md: about 1400 / 350 / 100.

Only the worker eats out in the garden, so her two clips for it are here (M8-19): `bite` at
something solid, `drink` at something liquid.
"""

import math

from hvart.anim import gait
from hvart.anim.gait import TAU, Clip, Pose, X, Y, Z, bake
from hvart.anim.kinematics import turn
from hvart.creature.build import WORKER_CLIPS, Anatomy
from hvart.creature.rig import Rig
from hvart.creature.spec import AntSpec
from mathutils import Vector

BITE_FRAMES = 72
DRINK_FRAMES = 72
FIGHT_FRAMES = 60
CHOMPS = 3
"""Bites at one hold, before the tug."""
CHOMP_SHARE = 0.6
"""The part of `bite` spent biting; the rest is tearing."""


def _swell(u: float, start: float, end: float) -> float:
    """0 outside start..end, 1 in its middle, with soft ends."""
    v = (u - start) / (end - start)
    return math.sin(math.pi * v) ** 2 if 0.0 < v < 1.0 else 0.0


def _jaws(pose: Pose, open_: float) -> None:
    pose.turn("mandible.L", turn(Z, open_))
    pose.turn("mandible.R", turn(Z, -open_))
    pose.follow("socket_mouth")


def _feelers(pose: Pose, out: float, down: float, tap: float, beat: float) -> None:
    """The antennae held `out` to the sides and `down`, tapping in turn."""
    for side, phase in (("L", 0.0), ("R", math.pi)):
        sign = 1.0 if side == "L" else -1.0
        pose.turn(f"antenna_scape.{side}", turn(Z, sign * out),
                  turn(X, down + tap * math.sin(beat + phase)))
        pose.turn(f"antenna_funiculus.{side}", turn(X, down + tap * math.sin(beat + phase + 0.7)),
                  turn(Z, sign * 0.05 * math.sin(beat + phase)))


def _stand(pose: Pose, rig: Rig) -> None:
    for index, leg in enumerate(rig.legs):
        pose.leg(index, leg.foot.copy())


def bite(rig: Rig, spec: AntSpec) -> Clip:
    """Cutting a piece off something solid: the head goes down to it, the jaws open wide and
    shut three times, then she holds on and tears, leaning back on planted feet and twisting
    her head from side to side."""
    def write(pose: Pose, u: float) -> None:
        chomp = 0.0
        for k in range(CHOMPS):
            chomp += _swell(u, k * CHOMP_SHARE / CHOMPS, (k + 1) * CHOMP_SHARE / CHOMPS)
        tug = _swell(u, CHOMP_SHARE, 1.0)
        shake = tug * math.sin(TAU * 3 * (u - CHOMP_SHARE) / (1.0 - CHOMP_SHARE))
        # Forward is -y: she lunges a little with every bite and leans back as she tears.
        pose.lift("root", Vector((0.0, 0.3 * tug - 0.08 * chomp, -0.03 - 0.06 * tug)))
        pose.turn("mesosoma", turn(X, 0.09 - 0.07 * tug), turn(Z, 0.14 * shake))
        pose.turn("head", turn(X, 0.12 + 0.15 * chomp - 0.05 * tug), turn(Z, 0.3 * shake),
                  turn(Y, 0.3 * shake))
        _feelers(pose, 0.26, -0.04, 0.12, TAU * 3 * u)
        _jaws(pose, 0.02 + 0.5 * chomp)
        pose.turn("gaster", turn(X, 0.05 + 0.16 * tug), turn(Z, -0.16 * shake))
        _stand(pose, rig)

    return bake(rig, "bite", BITE_FRAMES, write)


def drink(rig: Rig, spec: AntSpec) -> Clip:
    """Drinking: crouched over bent front legs, the head low with the mouth in the liquid, the
    jaws apart and still, lapping in small nods while the gaster pumps the crop full."""
    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        lap = math.sin(5 * a)
        pose.lift("root", Vector((0.0, -0.03, -0.05 + 0.006 * math.sin(a))))
        pose.turn("mesosoma", turn(X, 0.11 + 0.008 * math.sin(a)))
        pose.turn("head", turn(X, 0.17 + 0.08 * lap), turn(Z, 0.05 * math.sin(a)))
        _feelers(pose, 0.3, 0.0, 0.12, 2 * a)
        _jaws(pose, 0.16 + 0.03 * lap)
        pose.turn("gaster", turn(X, 0.05 + 0.1 * math.sin(3 * a)))
        _stand(pose, rig)

    return bake(rig, "drink", DRINK_FRAMES, write)


def fight(rig: Rig, spec: AntSpec) -> Clip:
    """Holding on to an insect (M8-26): the jaws shut on it, she heaves back twice, shaking her
    head, then bites anew and bends her gaster under her to spray it with acid."""
    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        heave = _swell(u, 0.0, 0.34) + _swell(u, 0.28, 0.62)
        spray = _swell(u, 0.58, 1.0)
        shake = heave * math.sin(4 * a)
        pose.lift("root", Vector((0.05 * shake, 0.24 * heave - 0.1 * spray,
                                  -0.06 * heave + 0.31 * spray)))
        pose.turn("mesosoma", turn(X, 0.06 - 0.08 * heave + 0.03 * spray), turn(Z, 0.16 * shake))
        pose.turn("head", turn(X, 0.16 + 0.06 * heave), turn(Z, 0.28 * shake), turn(Y, 0.2 * shake))
        _feelers(pose, 0.42, -0.2, 0.14, 5 * a)
        _jaws(pose, 0.03 + 0.5 * _swell(u, 0.6, 0.74))
        pose.turn("gaster", turn(X, 0.18 * heave - 0.56 * spray), turn(Z, -0.18 * shake))
        _stand(pose, rig)

    return bake(rig, "fight", FIGHT_FRAMES, write)


OUTDOORS = (bite, drink, fight)


def build(ctx) -> None:
    names = tuple(make.__name__ for make in OUTDOORS)
    ctx.creature("ant_worker", "dolgozó hangya", AntSpec(), budget=(1500, 400, 128),
                 clips=(*WORKER_CLIPS, *names),
                 anatomy=Anatomy(makers={**gait.MAKERS, **dict(zip(names, OUTDOORS))}))
