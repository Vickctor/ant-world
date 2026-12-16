"""Procedural clips for the ant (docs/ASSETS.md "A járás generálása"): `idle`, `walk`, and since
M1-07 `carry_walk` (a load in the mandibles), `feed` (handing food over mouth to mouth) and
`tend` (drumming an aphid with the antennae); `rest` since M1-12, the queen's `lay` since
M2-01, and `dead` (a corpse, one still pose) since M2-03.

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
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from typing import Any

from mathutils import Matrix, Quaternion, Vector

from ..creature.rig import Rig
from ..creature.spec import AntSpec
from .kinematics import about, knee_point, laid, segment_transform, turn, yaw_towards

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


class Pose:
    def __init__(self, rig: Rig) -> None:
        self.rig = rig
        self.world: dict[str, Matrix] = {}

    def turn(self, name: str, *rotations: Quaternion) -> None:
        """Rotates `name` about its joint (rotations in rest axes, applied right to left)."""
        rotation = Quaternion()
        for item in rotations:
            rotation = rotation @ item
        parent = self.rig.skeleton.parent_of(name)
        base = self.world[parent] if parent is not None else Matrix.Identity(4)
        self.world[name] = base @ about(self.rig.heads[name], rotation)

    def lift(self, name: str, offset: Vector) -> None:
        """Moves a parentless bone (the root) without turning it."""
        self.world[name] = Matrix.Translation(offset)

    def place(self, name: str, transform: Matrix) -> None:
        """Puts a parentless bone (the root) anywhere: it may turn too (a body rolled over)."""
        self.world[name] = transform.copy()

    def follow(self, name: str) -> None:
        self.turn(name)

    def leg(self, index: int, target: Vector) -> None:
        """Solves one leg towards `target` (armature space, the foot point)."""
        leg = self.rig.legs[index]
        meso = self.world[self.rig.skeleton.trunk]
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

    def limp(self, parent: str, names: Sequence[str], directions: Sequence[Vector],
             grounded: bool = False) -> None:
        """Lays out a chain of bones that hangs limply from `parent` (a leg from its coxa, an
        antenna): each bone runs from the end of the one before along its direction, given in
        `parent`'s frame. `grounded` swings the last one down in its heading until its end lies
        on the ground."""
        base = self.world[parent]
        turned = base.to_quaternion()
        start = base @ self.rig.heads[names[0]]
        for name, direction in zip(names, directions):
            head, tail = self.rig.heads[name], self.rig.tails[name]
            length = (tail - head).length
            reach = (turned @ direction).normalized() * length
            if grounded and name == names[-1]:
                flat = reach.xy.normalized() * math.sqrt(max(0.0, length ** 2 - start.z ** 2))
                reach = Vector((flat.x, flat.y, -start.z))
            self.world[name] = segment_transform(head, tail, start, start + reach, turned)
            start = start + reach

    def done(self) -> dict[str, Matrix]:
        missing = [name for name in self.rig.skeleton.bones if name not in self.world]
        if missing:
            raise ValueError(f"pose misses bones {missing}")
        return dict(self.world)


PoseWriter = Callable[[Pose, float], None]


def bake(rig: Rig, name: str, frames: int, write: PoseWriter) -> Clip:
    poses = []
    for frame in range(frames):
        pose = Pose(rig)
        write(pose, frame / frames)
        poses.append(pose.done())
    return Clip(name, frames, poses)


def _antennae(pose: Pose, u: float, sweep: float, nod: float, harmonic: int) -> None:
    for side, phase in (("L", 0.0), ("R", 2.1)):
        sign = 1.0 if side == "L" else -1.0
        a = TAU * harmonic * u + phase
        pose.turn(f"antenna_scape.{side}",
                  turn(Z, sign * sweep * math.sin(a) + sign * 0.3 * sweep * math.sin(3 * a)),
                  turn(X, nod * math.sin(2 * a)))
        pose.turn(f"antenna_funiculus.{side}",
                  turn(X, -1.4 * nod * math.sin(2 * a + 0.9)),
                  turn(Z, sign * 0.5 * sweep * math.sin(a + 1.3)))


def stride(pose: Pose, rig: Rig, spec: Any, u: float) -> None:
    """The legs of a walk cycle: alternating tripods, feet sliding back on the ground."""
    stance = spec.gait.stance
    sweep = spec.sweep
    lift = spec.lift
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


def _mandibles(pose: Pose, open_: float) -> None:
    pose.turn("mandible.L", turn(Z, open_))
    pose.turn("mandible.R", turn(Z, -open_))
    pose.follow("socket_mouth")


def walk(rig: Rig, spec: AntSpec) -> Clip:
    def write(pose: Pose, u: float) -> None:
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
        stride(pose, rig, spec, u)

    return bake(rig, "walk", spec.gait.walk_frames, write)


def carry_walk(rig: Rig, spec: AntSpec) -> Clip:
    """Walking with a load: the head held up, the mandibles open around the bite, the
    antennae swept back out of its way. The legs keep the walk's stride."""
    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        pose.lift("root", Vector((0.0, 0.0, 0.03 + 0.01 * math.cos(2 * a))))
        pose.turn("mesosoma", turn(X, -0.05), turn(Z, 0.025 * math.sin(a)),
                  turn(Y, 0.02 * math.sin(a)))
        pose.turn("head", turn(X, -0.2 + 0.02 * math.sin(2 * a)), turn(Z, -0.02 * math.sin(a)))
        for side, phase in (("L", 0.0), ("R", 1.7)):
            sign = 1.0 if side == "L" else -1.0
            b = a + phase
            pose.turn(f"antenna_scape.{side}", turn(Z, sign * (0.32 + 0.05 * math.sin(b))),
                      turn(X, -0.3 + 0.04 * math.sin(2 * b)))
            pose.turn(f"antenna_funiculus.{side}", turn(X, 0.25 + 0.06 * math.sin(2 * b + 0.8)),
                      turn(Z, sign * 0.04 * math.sin(b)))
        _mandibles(pose, 0.28)
        pose.turn("gaster", turn(X, -0.06 + 0.025 * math.sin(2 * a + 0.5)),
                  turn(Z, -0.03 * math.sin(a + 0.6)))
        stride(pose, rig, spec, u)

    return bake(rig, "carry_walk", spec.gait.walk_frames, write)


def feed(rig: Rig, spec: AntSpec) -> Clip:
    """Handing food over mouth to mouth (trophallaxis): the body raised on straightened legs,
    the head up and forward, the antennae drumming quickly, the mandibles a little open."""
    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        pose.lift("root", Vector((0.0, 0.0, 0.12 + 0.015 * math.sin(2 * a))))
        pose.turn("mesosoma", turn(X, -0.09 + 0.01 * math.sin(2 * a)))
        pose.turn("head", turn(X, -0.12 + 0.03 * math.sin(4 * a)), turn(Z, 0.03 * math.sin(a)))
        for side, phase in (("L", 0.0), ("R", math.pi)):
            sign = 1.0 if side == "L" else -1.0
            b = 4 * a + phase
            pose.turn(f"antenna_scape.{side}", turn(Z, sign * (0.08 + 0.1 * math.sin(b))),
                      turn(X, 0.1 + 0.18 * math.sin(b)))
            pose.turn(f"antenna_funiculus.{side}", turn(X, 0.2 + 0.22 * math.sin(b + 0.7)),
                      turn(Z, sign * 0.06 * math.sin(b + 1.2)))
        _mandibles(pose, 0.1 + 0.03 * math.sin(2 * a))
        pose.turn("gaster", turn(X, -0.08 + 0.02 * math.sin(2 * a + 1.0)))
        for index, leg in enumerate(rig.legs):
            pose.leg(index, leg.foot.copy())

    return bake(rig, "feed", spec.gait.feed_frames, write)


def tend(rig: Rig, spec: AntSpec) -> Clip:
    """Milking an aphid (also drinking at a drop): the head lowered to it, the antennae
    drumming down on it in turn, the mandibles still."""
    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        pose.follow("root")
        pose.turn("mesosoma", turn(X, 0.06 + 0.01 * math.sin(2 * a)), turn(Z, 0.02 * math.sin(a)))
        pose.turn("head", turn(X, 0.26 + 0.04 * math.sin(2 * a)), turn(Z, 0.06 * math.sin(a)))
        for side, phase in (("L", 0.0), ("R", math.pi)):
            sign = 1.0 if side == "L" else -1.0
            b = 4 * a + phase
            pose.turn(f"antenna_scape.{side}", turn(Z, sign * (0.05 + 0.06 * math.sin(a + phase))),
                      turn(X, 0.16 + 0.16 * math.sin(b)))
            pose.turn(f"antenna_funiculus.{side}", turn(X, 0.22 + 0.18 * math.sin(b + 0.6)),
                      turn(Z, sign * 0.05 * math.sin(b)))
        _mandibles(pose, 0.05)
        pose.turn("gaster", turn(X, 0.03 * math.sin(a)), turn(Z, 0.02 * math.sin(a + 2.0)))
        for index, leg in enumerate(rig.legs):
            pose.leg(index, leg.foot.copy())

    return bake(rig, "tend", spec.gait.tend_frames, write)


def idle(rig: Rig, spec: AntSpec) -> Clip:
    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        pose.follow("root")
        pose.turn("mesosoma", turn(Z, 0.02 * math.sin(a)), turn(Y, 0.015 * math.sin(a + 1.0)))
        pose.turn("head", turn(Z, 0.08 * math.sin(a)), turn(X, 0.04 * math.sin(2 * a)))
        _antennae(pose, u, 0.18, 0.12, 1)
        _mandibles(pose, 0.06 * (1 - math.cos(2 * a)) / 2)
        pose.turn("gaster", turn(X, 0.05 * math.sin(a)), turn(Z, 0.02 * math.sin(a + 2.0)))
        for index, leg in enumerate(rig.legs):
            pose.leg(index, leg.foot.copy())

    return bake(rig, "idle", spec.gait.idle_frames, write)


def rest(rig: Rig, spec: AntSpec) -> Clip:
    """Dozing in the nest (M1-12): the body lowered on bent legs, the head down, the antennae
    folded back and still but for a twitch, the gaster breathing slowly."""
    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        breath = math.sin(a)
        pose.lift("root", Vector((0.0, 0.0, -0.07 + 0.006 * breath)))
        pose.turn("mesosoma", turn(X, 0.05 + 0.008 * breath))
        pose.turn("head", turn(X, 0.18 + 0.01 * breath))
        # A twitch of the antennae once a breath, short and small.
        twitch = math.exp(-((u - 0.6) * 14) ** 2)
        for side in ("L", "R"):
            sign = 1.0 if side == "L" else -1.0
            pose.turn(f"antenna_scape.{side}", turn(Z, -sign * 0.42),
                      turn(X, 0.15 + 0.05 * twitch))
            pose.turn(f"antenna_funiculus.{side}", turn(X, 0.3 - 0.08 * twitch),
                      turn(Z, sign * 0.05))
        _mandibles(pose, 0.0)
        pose.turn("gaster", turn(X, -0.04 + 0.03 * breath))
        for index, leg in enumerate(rig.legs):
            pose.leg(index, leg.foot.copy())

    return bake(rig, "rest", spec.gait.rest_frames, write)


def lay(rig: Rig, spec: AntSpec) -> Clip:
    """The queen lays (M2-01): she stands still on spread legs, the head a little down, and
    curls the gaster's tip under and forward once, slowly, the antennae dipping with it."""
    def write(pose: Pose, u: float) -> None:
        a = TAU * u
        # One push a clip: 0 at the ends, 1 in the middle, with eased starts.
        push = (1 - math.cos(a)) / 2
        push *= push
        pose.lift("root", Vector((0.0, 0.0, 0.02 * push)))
        pose.turn("mesosoma", turn(X, 0.04 * push))
        pose.turn("head", turn(X, 0.1 + 0.06 * push), turn(Z, 0.02 * math.sin(a)))
        for side in ("L", "R"):
            sign = 1.0 if side == "L" else -1.0
            pose.turn(f"antenna_scape.{side}", turn(Z, sign * (0.1 + 0.04 * math.sin(a))),
                      turn(X, 0.08 + 0.14 * push))
            pose.turn(f"antenna_funiculus.{side}", turn(X, 0.2 + 0.1 * push),
                      turn(Z, sign * 0.03 * math.sin(2 * a)))
        _mandibles(pose, 0.02)
        # Negative about X takes the gaster's tip down: it curls under the body.
        pose.turn("gaster", turn(X, -0.04 - 0.3 * push), turn(Z, 0.02 * math.sin(a)))
        for index, leg in enumerate(rig.legs):
            pose.leg(index, leg.foot.copy())

    return bake(rig, "lay", spec.gait.lay_frames, write)


DEAD_ROLL = -1.75
"""A corpse lies on its right side and a little on its back (radians about the long axis)."""

DEAD_LEGS = (
    ((-0.50, -0.35, -0.80), (-0.30, 0.65, 0.55)),
    ((0.10, -0.45, -0.89), (0.0, 0.80, 0.55)),
    ((-0.55, 0.05, -0.83), (-0.35, -0.45, 0.65)),
    ((0.12, -0.05, -0.99), (0.0, 0.55, 0.80)),
    ((-0.50, 0.35, -0.80), (-0.30, -0.65, 0.50)),
    ((0.10, 0.45, -0.89), (0.0, -0.80, 0.55)),
)
"""A corpse's legs, drawn up to the belly: per leg (front, mid, hind; left then right) the
directions of the femur and of the tibia folded back on it, in the mesosoma's frame (+x left,
−y forward, −z the belly)."""

DEAD_ANTENNAE = (
    ((0.15, -0.45, -0.55), (-0.20, 0.75, -0.25)),
    ((-0.05, -0.50, -0.50), (0.25, 0.70, -0.30)),
)
"""A corpse's antennae, left then right: the scape drooping down the face and the funiculus
folded back under the chin, as directions in the head's frame."""


def dead(rig: Rig, spec: AntSpec) -> Clip:
    """A corpse (M2-03), one still pose: the ant lies on its right side, the head tucked in,
    the antennae folded down, the mandibles shut, the gaster curled under and the legs drawn
    up to the belly. Head and gaster rest on the ground; the three legs under the body lie on
    it too (three feet down, as the contract asks of every clip), the three above hang."""
    def body(pose: Pose, root: Matrix) -> None:
        pose.place("root", root)
        pose.turn("mesosoma", turn(X, 0.04))
        pose.turn("head", turn(X, 0.55), turn(Z, 0.08))
        _mandibles(pose, 0.0)
        pose.turn("gaster", turn(X, -0.55))

    def write(pose: Pose, u: float) -> None:
        # Posed once with the root at rest to find how the body settles, then laid down.
        body(pose, Matrix.Identity(4))
        body(pose, laid(pose.world, spec, rig.heads["mesosoma"], DEAD_ROLL))
        for side, directions in zip(("L", "R"), DEAD_ANTENNAE):
            pose.limp("head", (f"antenna_scape.{side}", f"antenna_funiculus.{side}"),
                      [Vector(d) for d in directions])
        # The right legs are under the body: their feet lie on the ground.
        for leg, directions in zip(rig.legs, DEAD_LEGS):
            pose.follow(leg.bone("coxa"))
            pose.limp("mesosoma", (leg.bone("femur"), leg.bone("tibia")),
                      [Vector(d) for d in directions], grounded=leg.name.endswith(".R"))

    return bake(rig, "dead", spec.gait.dead_frames, write)


CLIPS = (idle, walk, carry_walk, feed, tend, rest, dead)
"""The worker's clips in bone-table order (contract: these names are required)."""

QUEEN_CLIPS = (*CLIPS, lay)
"""The queen's: the worker's and `lay` (M2-01)."""

MAKERS = {make.__name__: make for make in QUEEN_CLIPS}
"""Every clip maker by its clip's name."""
