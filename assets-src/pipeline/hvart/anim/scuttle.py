"""The wolf spider's clips (MS-11): `idle`, `walk` and `tend` (eating).

The walk is the ants' own stride on eight legs, four of them down at any time. `tend` is the
spider at its meal: crouched over it, the palps working. A spider waits almost motionless, so
`idle` moves only the palps and, barely, the abdomen.
"""

import math

from mathutils import Vector

from ..creature.rig import Rig
from ..creature.spider import SpiderSpec
from .gait import TAU, X, Y, Z, Clip, Pose, bake, stride
from .kinematics import turn


def _palps(pose: Pose, u: float, swing: float, beats: int) -> None:
    for side, phase in (("L", 0.0), ("R", math.pi)):
        pose.turn(f"palp.{side}", turn(X, swing * math.sin(TAU * beats * u + phase)))


def _stand(pose: Pose, rig: Rig) -> None:
    for index, leg in enumerate(rig.legs):
        pose.leg(index, leg.foot.copy())


def walk(rig: Rig, spec: SpiderSpec) -> Clip:
    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        pose.lift("root", Vector((0.0, 0.0, 0.03 * math.cos(2 * a))))
        pose.turn("prosoma", turn(Z, 0.02 * math.sin(a)), turn(Y, 0.015 * math.sin(a)))
        pose.turn("abdomen", turn(Z, -0.03 * math.sin(a + 0.6)), turn(X, 0.02 * math.sin(2 * a)))
        _palps(pose, u, 0.1, 1)
        stride(pose, rig, spec, u)

    return bake(rig, "walk", spec.gait.walk_frames, write)


def idle(rig: Rig, spec: SpiderSpec) -> Clip:
    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        pose.follow("root")
        pose.follow("prosoma")
        pose.turn("abdomen", turn(X, 0.025 * math.sin(a)))
        _palps(pose, u, 0.14, 2)
        _stand(pose, rig)

    return bake(rig, "idle", spec.gait.idle_frames, write)


def tend(rig: Rig, spec: SpiderSpec) -> Clip:
    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        pose.lift("root", Vector((0.0, 0.0, -0.22 + 0.02 * math.sin(a))))
        pose.turn("prosoma", turn(X, 0.16 + 0.02 * math.sin(2 * a)))
        pose.turn("abdomen", turn(X, -0.1 + 0.02 * math.sin(a)))
        _palps(pose, u, 0.22, 3)
        _stand(pose, rig)

    return bake(rig, "tend", spec.gait.tend_frames, write)


MAKERS = {make.__name__: make for make in (idle, walk, tend)}
