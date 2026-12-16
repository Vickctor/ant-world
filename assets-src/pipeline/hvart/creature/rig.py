"""The ant skeleton (docs/ASSETS.md "Csontváz"): bone names, parents and rest joints.

`ANT_BONES` is the contract shared with the game (src/view3d/crowd/antRig.ts, checked by
tests/assets): the order is the bone table's row order. A `Skeleton` gathers what the pipeline
needs of one: the ant's (`ANT`, shared by every six-legged insect), the caterpillar's chain of
segments (caterpillar.py, MS-08) or the spider's eight legs (spider.py, MS-11). `RigBuilder` makes the Blender armature from a spec; every bone deforms (the socket too, so the exporter keeps it) and none is
connected, so the procedural clips may rotate each bone about its own head.
"""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

import bpy
from mathutils import Matrix, Vector

from .. import env
from ..anim.kinematics import knee_point
from .spec import AntSpec, LegSpec, Vec3, mirror

SIDES = ("L", "R")
PAIRS = ("front", "mid", "hind")
SEGMENTS = ("coxa", "femur", "tibia")

ANT_BONES: tuple[str, ...] = (
    "root",
    "mesosoma",
    "head",
    "antenna_scape.L",
    "antenna_scape.R",
    "antenna_funiculus.L",
    "antenna_funiculus.R",
    "mandible.L",
    "mandible.R",
    "socket_mouth",
    "gaster",
    *(f"leg_{pair}_{segment}.{side}" for pair in PAIRS for side in SIDES for segment in SEGMENTS),
)

SOCKETS = ("socket_mouth",)
"""Bones without vertices that the game reads positions from (a carried item's anchor)."""


def parent_of(name: str) -> str | None:
    if name == "root":
        return None
    if name == "mesosoma":
        return "root"
    if name in ("head", "gaster") or name.startswith("leg_") and "_coxa." in name:
        return "mesosoma"
    if name.startswith("antenna_funiculus"):
        return "antenna_scape" + name[-2:]
    if name.startswith("leg_"):
        previous = "coxa" if "_femur." in name else "femur"
        pair = name.split("_")[1]
        return f"leg_{pair}_{previous}{name[-2:]}"
    return "head"


@dataclass(frozen=True)
class LegRest:
    """One leg's rest joints (armature space), right side already mirrored."""

    name: str
    """leg_<pair>_<segment>.<side> without the segment: e.g. leg_front_{}.L."""
    hip: Vector
    trochanter: Vector
    knee: Vector
    foot: Vector
    femur: float
    tibia: float
    phase: float

    def bone(self, segment: str) -> str:
        return self.name.format(segment)


Joints = tuple[dict[str, Vector], dict[str, Vector]]
"""Rest head and tail of every bone."""


@dataclass(frozen=True)
class Skeleton:
    """One kind of body: its bones in bone-table order, how they hang together, and where its
    feet are."""

    bones: tuple[str, ...]
    sockets: tuple[str, ...]
    feet: tuple[str, ...]
    """The bones whose tail is a foot point on the ground."""
    parent_of: Callable[[str], str | None]
    joints: Callable[[Any], Joints]
    legs: Callable[[Any], list[LegRest]]
    """The jointed legs solved by inverse kinematics; none on a caterpillar."""
    trunk: str = "mesosoma"
    """The bone the legs hang on."""


@dataclass
class Rig:
    armature: bpy.types.Object
    heads: dict[str, Vector]
    tails: dict[str, Vector]
    rest: dict[str, Matrix]
    """Bone rest matrices in armature space (Blender's bone.matrix_local)."""
    legs: list[LegRest]
    skeleton: Skeleton


def leg_rests(spec: Any) -> list[LegRest]:
    legs = []
    for leg in spec.legs:
        for side in SIDES:
            legs.append(_leg_rest(leg, side))
    return legs


def _leg_rest(leg: LegSpec, side: str) -> LegRest:
    def place(point: Vec3) -> Vector:
        return Vector(point if side == "L" else mirror(point))

    hip, trochanter, foot = place(leg.hip), place(leg.trochanter), place(leg.foot)
    knee = knee_point(trochanter, foot, leg.femur, leg.tibia)
    # Tripod A is front-left, mid-right, hind-left: the right leg is half a cycle off.
    phase = leg.phase if side == "L" else (leg.phase + 0.5) % 1.0
    return LegRest(f"leg_{leg.pair}_{{}}.{side}", hip, trochanter, knee, foot, leg.femur,
                   leg.tibia, phase)


def joints(spec: AntSpec) -> Joints:
    """Rest head and tail of every bone."""
    heads: dict[str, Vector] = {}
    tails: dict[str, Vector] = {}

    def put(name: str, head: Vec3 | Vector, tail: Vec3 | Vector) -> None:
        heads[name] = Vector(head)
        tails[name] = Vector(tail)

    put("root", (0.0, 0.0, 0.0), (0.0, -0.4, 0.0))
    put("mesosoma", spec.mesosoma_joint, spec.neck)
    h = spec.head
    put("head", spec.neck, (0.0, h.center[1] - h.radii[1], h.center[2] - 0.1))
    g = spec.gaster
    put("gaster", spec.gaster_joint, (0.0, g.center[1] + g.radii[1], g.center[2]))
    put("socket_mouth", spec.socket_mouth,
        (0.0, spec.socket_mouth[1] - 0.2, spec.socket_mouth[2]))
    for side in SIDES:
        def place(point: Vec3) -> Vec3:
            return point if side == "L" else mirror(point)

        put(f"antenna_scape.{side}", place(spec.scape[0]), place(spec.scape[-1]))
        put(f"antenna_funiculus.{side}", place(spec.funiculus[0]), place(spec.funiculus[-1]))
        put(f"mandible.{side}", place(spec.mandible[0]), place(spec.mandible[-1]))
    for leg in leg_rests(spec):
        put(leg.bone("coxa"), leg.hip, leg.trochanter)
        put(leg.bone("femur"), leg.trochanter, leg.knee)
        put(leg.bone("tibia"), leg.knee, leg.foot)
    missing = set(ANT_BONES) - set(heads)
    if missing:
        raise env.PipelineError(f"no joint for bones {sorted(missing)}")
    return heads, tails


ANT = Skeleton(
    bones=ANT_BONES,
    sockets=SOCKETS,
    feet=tuple(f"leg_{pair}_tibia.{side}" for pair in PAIRS for side in SIDES),
    parent_of=parent_of,
    joints=joints,
    legs=leg_rests,
)


class RigBuilder:
    """Builds the armature object for a spec, or reshapes an existing one in place (a
    script-owned rig in an adopted file: the meshes keep their skin, bound by bone name)."""

    def __init__(self, spec: Any, skeleton: Skeleton = ANT) -> None:
        self.spec = spec
        self.skeleton = skeleton

    def build(self, name: str, collection: bpy.types.Collection) -> bpy.types.Object:
        armature = bpy.data.objects.new(name, bpy.data.armatures.new(name))
        collection.objects.link(armature)
        self.shape(armature)
        return armature

    def shape(self, armature: bpy.types.Object) -> None:
        """Replaces every bone of `armature` with the spec's skeleton."""
        heads, tails = self.skeleton.joints(self.spec)
        view_layer = bpy.context.view_layer
        for obj in view_layer.objects:
            obj.select_set(False)
        armature.select_set(True)
        view_layer.objects.active = armature
        bpy.ops.object.mode_set(mode="EDIT")
        edit_bones = armature.data.edit_bones
        for bone in list(edit_bones):
            edit_bones.remove(bone)
        for bone_name in self.skeleton.bones:
            bone = edit_bones.new(bone_name)
            bone.head = heads[bone_name]
            bone.tail = tails[bone_name]
            bone.roll = 0.0
            bone.use_deform = True
            bone.use_connect = False
        for bone_name in self.skeleton.bones:
            parent = self.skeleton.parent_of(bone_name)
            if parent is not None:
                edit_bones[bone_name].parent = edit_bones[parent]
        bpy.ops.object.mode_set(mode="OBJECT")
        for pose_bone in armature.pose.bones:
            pose_bone.rotation_mode = "QUATERNION"


def rig_from_armature(armature: bpy.types.Object, spec: Any, skeleton: Skeleton = ANT) -> Rig:
    """The rig as the armature actually is: the clips start from its rest pose, so they follow
    a hand-edited skeleton (docs/ASSETS.md). Gait timing (leg phases) comes from the spec."""
    bones = armature.data.bones
    names = skeleton.bones
    missing = [name for name in names if bones.get(name) is None]
    if missing:
        raise env.PipelineError(f"{armature.name}: hiányzó csontok: {', '.join(missing)}")
    heads = {name: bones[name].head_local.copy() for name in names}
    tails = {name: bones[name].tail_local.copy() for name in names}
    rest = {name: bones[name].matrix_local.copy() for name in names}
    legs = []
    for planned in skeleton.legs(spec):
        hip = heads[planned.bone("coxa")]
        trochanter = heads[planned.bone("femur")]
        knee = tails[planned.bone("femur")]
        foot = tails[planned.bone("tibia")]
        legs.append(LegRest(planned.name, hip, trochanter, knee, foot,
                            (knee - trochanter).length, (foot - knee).length, planned.phase))
    return Rig(armature, heads, tails, rest, legs, skeleton)
