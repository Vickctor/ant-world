"""The caterpillar's clips (MS-08): `idle`, `walk` (the crawl) and `curl`.

The crawl is a wave from the tail to the head: each segment in turn lets go, is lifted and set
down a stride further on, and holds the ground for the rest of the cycle while the body moves
over it. `curl` is what a caterpillar does when an ant touches it: it lies still, rolled up into
a ring with the head tucked in.
"""

import math

from mathutils import Matrix, Vector

from ..creature.caterpillar import SEGMENT_NAMES, SEGMENTS, CaterpillarSpec
from ..creature.rig import Rig
from .gait import TAU, X, Z, Clip, Pose, bake
from .kinematics import turn

CURL_ARC = 1.72 * math.pi
"""How much of a full ring the curled body takes."""
CURL_FRAMES = 60


def walk(rig: Rig, spec: CaterpillarSpec) -> Clip:
    stance = 1.0 - spec.swing
    sweep = stance * spec.stride_length

    def write(pose: Pose, u: float) -> None:
        pose.follow("root")
        for k, name in enumerate(SEGMENT_NAMES):
            # The last segment starts the wave.
            p = (u - (SEGMENTS - 1 - k) * spec.lag) % 1.0
            if p < stance:
                y, z = -sweep / 2 + sweep * (p / stance), 0.0
            else:
                v = (p - stance) / spec.swing
                y = sweep / 2 - sweep * v * v * (3 - 2 * v)
                z = spec.lift_mm * math.sin(math.pi * v)
            pose.place(name, Matrix.Translation((0.0, y, z)))
        a = TAU * u
        pose.turn("head", turn(X, 0.07 * math.sin(a)), turn(Z, 0.06 * math.sin(a + 0.8)))

    return bake(rig, "walk", spec.gait.walk_frames, write)


def idle(rig: Rig, spec: CaterpillarSpec) -> Clip:
    def write(pose: Pose, u: float) -> None:
        for name in ("root", *SEGMENT_NAMES):
            pose.follow(name)
        a = TAU * u
        pose.turn("head", turn(X, 0.1 * math.sin(2 * a)), turn(Z, 0.16 * math.sin(a)))

    return bake(rig, "idle", spec.gait.idle_frames, write)


def curl(rig: Rig, spec: CaterpillarSpec) -> Clip:
    radius = (SEGMENTS - 1) * spec.segment_mm / CURL_ARC

    def write(pose: Pose, u: float) -> None:
        pose.follow("root")
        for k, name in enumerate(SEGMENT_NAMES):
            # Along the ring, its middle at the model's origin; the body turns with it.
            angle = (k / (SEGMENTS - 1) - 0.5) * CURL_ARC
            spot = Vector((radius * (1 - math.cos(angle)) - radius, radius * math.sin(angle), 0.0))
            rest = Vector((0.0, spec.y(k), 0.0))
            pose.place(name, Matrix.Translation(spot) @ turn(Z, -angle).to_matrix().to_4x4()
                       @ Matrix.Translation(-rest))
        a = TAU * u
        pose.turn("head", turn(X, 0.35 + 0.03 * math.sin(a)), turn(Z, 0.35))

    return bake(rig, "curl", CURL_FRAMES, write)


MAKERS = {make.__name__: make for make in (idle, walk, curl)}
