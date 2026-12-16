"""The wolf spider's body (MS-11): two parts and eight jointed legs, a skeleton of its own.

The legs are solved by the ant's inverse kinematics (rig.LegRest); only their number, their
names and the trunk they hang on differ. Proportions after a Pardosa female, about 6 mm, the
fourth pair of legs the longest; the eyes are grown for the style.
"""

from collections.abc import Sequence
from dataclasses import dataclass, field

from mathutils import Vector

from .rig import SIDES, Joints, LegRest, Skeleton, leg_rests
from .spec import Ellipsoid, Gait, LegSpec, Vec3, mirror

SPIDER_PAIRS = ("first", "second", "third", "fourth")
SPIDER_BONES: tuple[str, ...] = (
    "root",
    "prosoma",
    "abdomen",
    "palp.L",
    "palp.R",
    *(f"leg_{pair}_{segment}.{side}" for pair in SPIDER_PAIRS for side in SIDES
      for segment in ("coxa", "femur", "tibia")),
)


@dataclass(frozen=True)
class SpiderSpec:
    prosoma: Ellipsoid = Ellipsoid((0, -0.95, 1.25), (0.95, 1.28, 0.62), tilt_deg=-4)
    prosoma_joint: Vec3 = (0, -0.6, 1.15)
    waist: Vec3 = (0, 0.22, 1.2)
    abdomen: Ellipsoid = Ellipsoid((0, 1.72, 1.3), (1.12, 1.6, 0.88), tilt_deg=6)
    palp: tuple[Vec3, ...] = ((0.34, -1.95, 1.05), (0.5, -2.55, 1.1), (0.4, -2.85, 0.55))
    palp_radii: tuple[float, ...] = (0.1, 0.1, 0.12)
    legs: tuple[LegSpec, ...] = (
        LegSpec("first", (0.62, -1.5, 1.0), (0.95, -1.75, 0.95), (2.35, -4.1, 0.0),
                femur=1.75, tibia=2.35, femur_radius=0.2, tibia_radius=0.1, phase=0.0),
        LegSpec("second", (0.72, -1.1, 1.0), (1.12, -1.2, 0.95), (3.35, -2.2, 0.0),
                femur=1.65, tibia=2.2, femur_radius=0.19, tibia_radius=0.1, phase=0.5),
        LegSpec("third", (0.72, -0.65, 1.0), (1.12, -0.6, 0.95), (3.3, 0.4, 0.0),
                femur=1.55, tibia=2.1, femur_radius=0.19, tibia_radius=0.1, phase=0.0),
        LegSpec("fourth", (0.6, -0.25, 1.0), (0.95, -0.05, 0.95), (3.0, 3.1, 0.0),
                femur=2.0, tibia=2.85, femur_radius=0.2, tibia_radius=0.1, phase=0.5),
    )
    gait: Gait = field(default_factory=lambda: Gait(stride=0.62, lift=0.09, walk_frames=18))

    @property
    def body_length(self) -> float:
        a, p = self.abdomen, self.prosoma
        return (a.center[1] + a.radii[1]) - (p.center[1] - p.radii[1])

    @property
    def stride_length(self) -> float:
        return self.gait.stride * self.body_length

    @property
    def sweep(self) -> float:
        return self.gait.stance * self.stride_length

    @property
    def lift(self) -> float:
        return self.gait.lift * self.body_length


SPIDER = SpiderSpec()


def _parent_of(name: str) -> str | None:
    if name == "root":
        return None
    if name == "prosoma":
        return "root"
    if name.startswith("leg_") and "_coxa." not in name:
        previous = "coxa" if "_femur." in name else "femur"
        return f"leg_{name.split('_')[1]}_{previous}{name[-2:]}"
    return "prosoma"


def _joints(spec: SpiderSpec) -> Joints:
    a = spec.abdomen
    heads = {"root": Vector((0, 0, 0)), "prosoma": Vector(spec.prosoma_joint),
             "abdomen": Vector(spec.waist)}
    tails = {"root": Vector((0, -0.4, 0)),
             "prosoma": Vector((0, spec.prosoma.center[1] - spec.prosoma.radii[1], 1.15)),
             "abdomen": Vector((0, a.center[1] + a.radii[1], a.center[2]))}
    for side in SIDES:
        points: Sequence[Vec3] = [p if side == "L" else mirror(p) for p in spec.palp]
        heads[f"palp.{side}"], tails[f"palp.{side}"] = Vector(points[0]), Vector(points[-1])
    for leg in _legs(spec):
        ends = (leg.hip, leg.trochanter, leg.knee, leg.foot)
        for segment, head, tail in zip(("coxa", "femur", "tibia"), ends, ends[1:]):
            heads[leg.bone(segment)], tails[leg.bone(segment)] = head, tail
    return heads, tails


def _legs(spec: SpiderSpec) -> list[LegRest]:
    """Two sets of four feet take turns: first and third of one side, second and fourth of the
    other (`leg_rests` sets the right side half a cycle off)."""
    return leg_rests(spec)


WOLF_SPIDER = Skeleton(
    bones=SPIDER_BONES,
    sockets=(),
    feet=tuple(f"leg_{pair}_tibia.{side}" for pair in SPIDER_PAIRS for side in SIDES),
    parent_of=_parent_of,
    joints=_joints,
    legs=_legs,
    trunk="prosoma",
)
