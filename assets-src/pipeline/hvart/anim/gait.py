"""Procedural clips for the ant (docs/ASSETS.md "A járás generálása"): `walk` and `idle`.

A clip is a list of poses, one per frame at 30 fps; a pose maps every bone to its skinning
transform (kinematics.py). Bones are posed parent first: a body bone turns about its own joint
in its parent's moved frame, and a leg is solved by inverse kinematics towards its foot
target, so feet stay exactly where the gait puts them.

Walk: alternating tripods (front-left, mid-right, hind-left against the rest), 55% of the
cycle on the ground. The ant stays at the origin while the ground slides backwards, so a foot
on the ground moves back at the body's speed: no sliding. Every secondary motion uses whole
harmonics of the cycle, so the last frame equals the first and the clip loops.
"""

import math
from collections.abc import Callable
from dataclasses import dataclass

from mathutils import Matrix, Quaternion, Vector

from ..creature.rig import ANT_BONES, Rig, parent_of
from ..creature.spec import AntSpec
from .kinematics import about, knee_point, segment_transform, turn, yaw_towards

X = (1.0, 0.0, 0.0)
Y = (0.0, 1.0, 0.0)
Z = (0.0, 0.0, 1.0)
TAU = 2 * math.pi


@dataclass(frozen=True)
class Clip:
    name: str
    frames: int
    """Loop length at 30 fps; the written action has frames 0..frames, the last equal to the
    first."""
    poses: list[dict[str, Matrix]]
    """One pose per frame 0..frames-1: bone name → skinning transform."""


class _Pose:
    def __init__(self, rig: Rig) -> None:
        self.rig = rig
        self.world: dict[str, Matrix] = {}

    def turn(self, name: str, *rotations: Quaternion) -> None:
        """Rotates `name` about its joint (rotations in rest axes, applied right to left)."""
        rotation = Quaternion()
        for item in rotations:
            rotation = rotation @ item
        parent = parent_of(name)
        base = self.world[parent] if parent is not None else Matrix.Identity(4)
        self.world[name] = base @ about(self.rig.heads[name], rotation)

    def lift(self, name: str, offset: Vector) -> None:
        """Moves a parentless bone (the root) without turning it."""
        self.world[name] = Matrix.Translation(offset)

    def follow(self, name: str) -> None:
        self.turn(name)

    def leg(self, index: int, target: Vector) -> None:
        """Solves one leg towards `target` (armature space, the foot point)."""
        leg = self.rig.legs[index]
        meso = self.world["mesosoma"]
        local = meso.inverted() @ target
        yaw = yaw_towards(leg.hip, leg.foot, local)
        coxa = about(leg.hip, yaw)
        trochanter = coxa @ leg.trochanter
        knee = knee_point(trochanter, local, leg.femur, leg.tibia)
        self.world[leg.bone("coxa")] = meso @ coxa
        self.world[leg.bone("femur")] = meso @ segment_transform(
            leg.trochanter, leg.knee, trochanter, knee, yaw)
        self.world[leg.bone("tibia")] = meso @ segment_transform(
            leg.knee, leg.foot, knee, local, yaw)

    def done(self) -> dict[str, Matrix]:
        missing = [name for name in ANT_BONES if name not in self.world]
        if missing:
            raise ValueError(f"pose misses bones {missing}")
        return dict(self.world)


PoseWriter = Callable[[_Pose, float], None]


def _bake(rig: Rig, name: str, frames: int, write: PoseWriter) -> Clip:
    poses = []
    for frame in range(frames):
        pose = _Pose(rig)
        write(pose, frame / frames)
        poses.append(pose.done())
    return Clip(name, frames, poses)


def _antennae(pose: _Pose, u: float, sweep: float, nod: float, harmonic: int) -> None:
    for side, phase in (("L", 0.0), ("R", 2.1)):
        sign = 1.0 if side == "L" else -1.0
        a = TAU * harmonic * u + phase
        pose.turn(f"antenna_scape.{side}",
                  turn(Z, sign * sweep * math.sin(a) + sign * 0.3 * sweep * math.sin(3 * a)),
                  turn(X, nod * math.sin(2 * a)))
        pose.turn(f"antenna_funiculus.{side}",
                  turn(X, -1.4 * nod * math.sin(2 * a + 0.9)),
                  turn(Z, sign * 0.5 * sweep * math.sin(a + 1.3)))


def walk(rig: Rig, spec: AntSpec) -> Clip:
    stance = spec.gait.stance
    sweep = spec.sweep
    lift = spec.lift

    def write(pose: _Pose, u: float) -> None:
        a = TAU * u
        pose.lift("root", Vector((0.0, 0.0, 0.012 * math.cos(2 * a))))
        pose.turn("mesosoma", turn(Z, 0.035 * math.sin(a)), turn(Y, 0.025 * math.sin(a)))
        pose.turn("head", turn(Z, -0.03 * math.sin(a)), turn(X, 0.03 * math.sin(2 * a)))
        _antennae(pose, u, 0.12, 0.08, 1)
        pose.follow("mandible.L")
        pose.follow("mandible.R")
        pose.follow("socket_mouth")
        pose.turn("gaster", turn(Z, -0.05 * math.sin(a + 0.6)),
                  turn(X, 0.035 * math.sin(2 * a + 0.5)))
        for index, leg in enumerate(rig.legs):
            p = (u + leg.phase) % 1.0
            target = leg.foot.copy()
            if p < stance:
                target.y = leg.foot.y - sweep / 2 + sweep * (p / stance)
            else:
                v = (p - stance) / (1.0 - stance)
                eased = v * v * (3 - 2 * v)
                target.y = leg.foot.y + sweep / 2 - sweep * eased
                target.z = lift * math.sin(math.pi * v)
                target.x += math.copysign(0.04 * math.sin(math.pi * v), leg.foot.x)
            pose.leg(index, target)

    return _bake(rig, "walk", spec.gait.walk_frames, write)


def idle(rig: Rig, spec: AntSpec) -> Clip:
    def write(pose: _Pose, u: float) -> None:
        a = TAU * u
        pose.follow("root")
        pose.turn("mesosoma", turn(Z, 0.02 * math.sin(a)), turn(Y, 0.015 * math.sin(a + 1.0)))
        pose.turn("head", turn(Z, 0.08 * math.sin(a)), turn(X, 0.04 * math.sin(2 * a)))
        _antennae(pose, u, 0.18, 0.12, 1)
        open_ = 0.06 * (1 - math.cos(2 * a)) / 2
        pose.turn("mandible.L", turn(Z, open_))
        pose.turn("mandible.R", turn(Z, -open_))
        pose.follow("socket_mouth")
        pose.turn("gaster", turn(X, 0.05 * math.sin(a)), turn(Z, 0.02 * math.sin(a + 2.0)))
        for index, leg in enumerate(rig.legs):
            pose.leg(index, leg.foot.copy())

    return _bake(rig, "idle", spec.gait.idle_frames, write)


CLIPS = (idle, walk)
"""The worker's clips in bone-table order (contract: these names are required)."""
