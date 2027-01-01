"""The prey's struggle (M8-26): `struggle`, an insect held by the ants trying to get free.

Every body twists and jerks on feet that stay planted while the others kick about in the air:
the six-legged ones and the spider by turns, half of their legs at a time, the caterpillars with
both ends of their ring. How often it plays is the game's (preySnapshot.ts): the weaker the
insect, the seldomer.
"""

import math
from typing import Any

from mathutils import Matrix, Vector

from ..creature.caterpillar import SEGMENT_NAMES, SEGMENTS, CaterpillarSpec
from ..creature.rig import Rig
from ..creature.spec import AntSpec
from ..creature.spider import SpiderSpec
from . import crawl, gait, scuttle
from .gait import TAU, X, Y, Z, Clip, Pose, bake
from .kinematics import turn

FRAMES = 54
KICK_SHARE = 0.21
"""How far a kicking foot swings, in body lengths."""
KICK_BEATS = 3
"""Kicks of a leg while it is off the ground."""

HELD_SEGMENTS = (3, 4, 5, 6)
"""The caterpillar's middle, which stays on the ground."""
OPENING = 0.85
"""How much of the ring's bend its ends let go of."""
REAR_MM = 0.5
"""How high the ends rise."""


def _swell(u: float, start: float, end: float) -> float:
    """0 outside start..end, 1 in its middle, with soft ends."""
    v = (u - start) / (end - start)
    return math.sin(math.pi * v) ** 2 if 0.0 < v < 1.0 else 0.0


def _kick(pose: Pose, rig: Rig, reach: float, u: float) -> None:
    """The legs of one set kick in the first half, the others' in the second."""
    for index, leg in enumerate(rig.legs):
        start = 0.0 if leg.phase % 1.0 < 0.25 else 0.5
        up = _swell(u, start, start + 0.5)
        beat = TAU * KICK_BEATS * 2 * (u - start) + 1.3 * index
        target = leg.foot.copy()
        target.z = reach * up * (0.75 + 0.25 * math.sin(beat))
        target.y += reach * up * math.sin(beat)
        target.x += math.copysign(0.35 * reach * up * math.cos(beat), leg.foot.x)
        pose.leg(index, target)


def _jerk(pose: Pose, size: float, u: float) -> tuple[float, float, float]:
    """Throws the body about; the trunk's yaw, pitch and roll that go with it."""
    a = TAU * u
    pose.lift("root", Vector((0.035 * size * math.sin(2 * a), 0.03 * size * math.sin(3 * a + 0.5),
                              -0.012 * size * (1 + math.sin(4 * a)))))
    return (0.13 * math.sin(2 * a) + 0.06 * math.sin(5 * a),
            0.06 * math.sin(3 * a + 0.9), 0.15 * math.sin(3 * a))


def six_legged(rig: Rig, spec: AntSpec) -> Clip:
    size = spec.body_length

    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        yaw, pitch, roll = _jerk(pose, size, u)
        pose.turn("mesosoma", turn(Z, yaw), turn(X, pitch), turn(Y, roll))
        pose.turn("head", turn(Z, 0.24 * math.sin(3 * a + 0.4)), turn(X, 0.14 * math.sin(4 * a)))
        gait._antennae(pose, u, 0.4, 0.3, 3)
        gait._mandibles(pose, 0.22 + 0.22 * math.sin(6 * a))
        pose.turn("gaster", turn(Z, -0.16 * math.sin(2 * a - 0.7)),
                  turn(X, 0.08 * math.sin(3 * a)))
        _kick(pose, rig, KICK_SHARE * size, u)

    return bake(rig, "struggle", FRAMES, write)


def spider(rig: Rig, spec: SpiderSpec) -> Clip:
    size = spec.body_length

    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        yaw, pitch, roll = _jerk(pose, size, u)
        pose.turn("prosoma", turn(Z, yaw), turn(X, pitch), turn(Y, roll))
        pose.turn("abdomen", turn(Z, -0.18 * math.sin(2 * a - 0.7)), turn(X, 0.1 * math.sin(3 * a)))
        scuttle._palps(pose, u, 0.35, 5)
        _kick(pose, rig, KICK_SHARE * size, u)

    return bake(rig, "struggle", FRAMES, write)


def caterpillar(rig: Rig, spec: CaterpillarSpec) -> Clip:
    """The ring it curls into, its two ends whipping open and shut in turn."""
    bend = crawl.CURL_ARC / (SEGMENTS - 1)
    radius = (SEGMENTS - 1) * spec.segment_mm / crawl.CURL_ARC
    chord = 2 * radius * math.sin(bend / 2)

    def put(pose: Pose, k: int, spot: Vector, angle: float, roll: float) -> None:
        rest = Vector((0.0, spec.y(k), 0.0))
        pose.place(SEGMENT_NAMES[k], Matrix.Translation(spot)
                   @ (turn(Z, -angle) @ turn(Y, roll)).to_matrix().to_4x4()
                   @ Matrix.Translation(-rest))

    def end(pose: Pose, first: int, way: int, free: float, sway: float) -> None:
        """From the last held segment `first` outwards, the bend let go by `free`."""
        angle = (first / (SEGMENTS - 1) - 0.5) * crawl.CURL_ARC
        spot = Vector((-radius * math.cos(angle), radius * math.sin(angle), 0.0))
        k = first + way
        out = 1
        while 0 <= k < SEGMENTS:
            turned = way * bend * (1.0 - OPENING * free)
            heading = angle + turned / 2
            spot = spot + way * chord * Vector((math.sin(heading), math.cos(heading), 0.0))
            angle += turned
            # Off the ground by a hair at least: a foot that moves is not a planted one.
            spot.z = 0.02 + REAR_MM * free * (out / 3) ** 2
            put(pose, k, spot, angle, sway * out / 3)
            k, out = k + way, out + 1

    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        pose.follow("root")
        for k in HELD_SEGMENTS:
            angle = (k / (SEGMENTS - 1) - 0.5) * crawl.CURL_ARC
            spot = Vector((-radius * math.cos(angle), radius * math.sin(angle), 0.0))
            put(pose, k, spot, angle, 0.0)
        front = max(_swell(u, 0.0, 0.34), 0.8 * _swell(u, 0.3, 0.62))
        back = max(_swell(u, 0.45, 0.78), 0.7 * _swell(u, 0.72, 1.0))
        end(pose, HELD_SEGMENTS[0], -1, front, 0.3 * math.sin(3 * a))
        end(pose, HELD_SEGMENTS[-1], 1, back, 0.3 * math.sin(3 * a + 1.0))
        pose.turn("head", turn(X, 0.35 - 0.6 * front), turn(Z, 0.35 + 0.3 * math.sin(4 * a)))

    return bake(rig, "struggle", FRAMES, write)


def _with(makers: dict[str, Any], struggle: Any) -> dict[str, Any]:
    return {**makers, "struggle": struggle}


SIX_LEGS = _with(gait.MAKERS, six_legged)
SPIDER = _with(scuttle.MAKERS, spider)
CATERPILLAR = _with(crawl.MAKERS, caterpillar)
