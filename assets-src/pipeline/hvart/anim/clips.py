"""Turns procedural clips (gait.py) into Blender actions, through writer.py only.

A pose holds skinning transforms D (armature space). Blender wants each pose bone's basis:
the transform relative to its rest pose in its parent's frame. With B a bone's rest matrix
and P its parent's: basis = B⁻¹ · D_P⁻¹ · D · B. A bone that turns about its own head gets a
pure rotation; only the root moves.
"""

import bpy
from mathutils import Matrix, Quaternion

from ..creature.rig import Rig
from . import writer
from .gait import Clip


def write_action(rig: Rig, clip: Clip) -> bpy.types.Action:
    names = rig.skeleton.bones
    rotations: dict[str, list[Quaternion]] = {name: [] for name in names}
    locations: dict[str, list[tuple[float, float, float]]] = {name: [] for name in names}
    for pose in clip.poses:
        for name in names:
            parent = rig.skeleton.parent_of(name)
            parent_world = pose[parent] if parent is not None else Matrix.Identity(4)
            rest = rig.rest[name]
            basis = rest.inverted() @ parent_world.inverted() @ pose[name] @ rest
            rotation = basis.to_quaternion()
            previous = rotations[name][-1] if rotations[name] else Quaternion()
            if rotation.dot(previous) < 0:
                rotation.negate()
            rotations[name].append(rotation)
            locations[name].append(tuple(basis.to_translation()))

    channels = []
    for name in names:
        quaternions = rotations[name] + [rotations[name][0]]
        positions = locations[name] + [locations[name][0]]
        path = f'pose.bones["{name}"]'
        for index in range(4):
            channels.append(writer.Channel(f"{path}.rotation_quaternion", index,
                                           [q[index] for q in quaternions]))
        for index in range(3):
            channels.append(writer.Channel(f"{path}.location", index,
                                           [p[index] for p in positions]))
    return writer.write_clip(rig.armature, clip.name, channels)
