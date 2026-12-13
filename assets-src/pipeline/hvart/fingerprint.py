"""Fingerprints of an asset's parts (docs/ASSETS.md "Generált és kézzel finomított assetek").

An adopted .blend has an owner per part: `mesh.<object>` (one per level of detail), `rig`,
`action.<clip>` and `materials`. The manifest keeps a fingerprint of every script-owned part as
the script last wrote it; before the script touches the file again it compares them, so a hand
edit of a script-owned part stops the run instead of being overwritten.

A fingerprint is a sha256 over the part's data with floats rounded to 1e-5 (Blender stores
float32; rounding keeps the value stable across save and load).
"""

import hashlib
from collections.abc import Iterable, Sequence

import bpy

from .anim import writer

DIGITS = 5


class _Hash:
    def __init__(self) -> None:
        self._sha = hashlib.sha256()

    def text(self, *values: object) -> None:
        for value in values:
            self._sha.update(str(value).encode("utf-8"))
            self._sha.update(b"\0")

    def floats(self, values: Iterable[float]) -> None:
        self._sha.update(",".join(f"{round(v, DIGITS) + 0.0:.{DIGITS}f}" for v in values)
                         .encode("ascii"))
        self._sha.update(b"\0")

    def matrix(self, matrix) -> None:
        self.floats(value for row in matrix for value in row)

    def digest(self) -> str:
        return self._sha.hexdigest()[:16]


def mesh(obj: bpy.types.Object) -> str:
    """Shape, UVs (the palette cells), skin weights, transform, parent and modifiers."""
    data = obj.data
    h = _Hash()
    h.text(obj.name, obj.type, obj.parent.name if obj.parent else "")
    h.matrix(obj.matrix_parent_inverse)
    h.floats((*obj.location, *obj.rotation_euler, *obj.scale))
    coordinates = [0.0] * (3 * len(data.vertices))
    data.vertices.foreach_get("co", coordinates)
    h.floats(coordinates)
    for polygon in data.polygons:
        h.text(*polygon.vertices)
    for layer in data.uv_layers:
        uvs = [0.0] * (2 * len(layer.data))
        layer.data.foreach_get("uv", uvs)
        h.text(layer.name)
        h.floats(uvs)
    h.text(*(group.name for group in obj.vertex_groups))
    for vertex in data.vertices:
        h.text(*(f"{g.group}:{round(g.weight, DIGITS)}" for g in vertex.groups))
    for modifier in obj.modifiers:
        target = getattr(modifier, "object", None)
        h.text(modifier.type, target.name if target else "")
    return h.digest()


def rig(armature: bpy.types.Object) -> str:
    """Bone names, hierarchy, rest joints and flags, and the armature's transform."""
    h = _Hash()
    h.text(armature.name)
    h.floats((*armature.location, *armature.rotation_euler, *armature.scale))
    for bone in armature.data.bones:
        h.text(bone.name, bone.parent.name if bone.parent else "", bone.use_deform,
               bone.use_connect)
        h.matrix(bone.matrix_local)
        h.floats((*bone.head_local, *bone.tail_local))
    return h.digest()


def action(clip: bpy.types.Action) -> str:
    """Every keyframe of the clip, channel by channel."""
    h = _Hash()
    h.text(clip.name)
    for data_path, index, modes, coordinates in writer.curves(clip):
        h.text(data_path, index, modes)
        h.floats(coordinates)
    return h.digest()


def materials(objects: Sequence[bpy.types.Object]) -> str:
    """Which material each model slot uses, and those materials' node setups."""
    h = _Hash()
    used: dict[str, bpy.types.Material] = {}
    for obj in objects:
        names = [slot.material.name if slot.material else "" for slot in obj.material_slots]
        h.text(obj.name, *names)
        for slot in obj.material_slots:
            if slot.material is not None:
                used[slot.material.name] = slot.material
    for name in sorted(used):
        material = used[name]
        h.text(name, material.use_nodes)
        if material.node_tree is None:
            continue
        for node in sorted(material.node_tree.nodes, key=lambda n: n.name):
            image = getattr(node, "image", None)
            h.text(node.name, node.bl_idname, image.name if image else "",
                   getattr(node, "interpolation", ""))
            for socket in node.inputs:
                value = getattr(socket, "default_value", None)
                if isinstance(value, float):
                    h.floats((value,))
                elif value is not None and hasattr(value, "__len__"):
                    h.floats(tuple(value))
        for link in material.node_tree.links:
            h.text(link.from_node.name, link.from_socket.identifier, link.to_node.name,
                   link.to_socket.identifier)
    return h.digest()
