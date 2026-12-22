"""Contract checks before export (docs/ASSETS.md); tools/assets/validate.ts repeats them after.

Each check names the object and the rule, so a hand-edited .blend (assets:export, M0-10) gets
an actionable message instead of a broken game asset.
"""

import re
from collections.abc import Sequence
from dataclasses import dataclass

import bpy
from mathutils import Vector

from .anim import writer

from .env import PipelineError
from .materials import PALETTE_MATERIAL
from .meshgen.primitives import triangle_count

LOD_COUNT = 3
LOOP_TOLERANCE = 1e-5
FOOT_GROUND_MM = 0.01
"""A foot this close to the ground (z) counts as standing on it."""
MIN_FEET_DOWN = 3
MAX_SLIP = 0.02
"""Largest foot movement on the ground, as a share of the stride length."""
GROUND_TOLERANCE_MM = 0.01
SIZE_RANGE_MM = (0.2, 900.0)
"""An aphid to the lower stem of a big tree (M7-03a); a model in metres still falls outside."""


def check_prop(item_id: str, lods: Sequence[bpy.types.Object],
               max_triangles: Sequence[int]) -> list[int]:
    """Checks one prop's LOD objects; returns their triangle counts (LOD0 first)."""
    problems: list[str] = []
    triangles = _check_lods(item_id, lods, max_triangles, problems)
    for obj in lods:
        zs = [v.co.z for v in obj.data.vertices]
        if zs and abs(min(zs)) > GROUND_TOLERANCE_MM:
            problems.append(f"{obj.name}: the origin must be on the ground (lowest z = {min(zs):.3f})")
        size = max(obj.dimensions)
        if not SIZE_RANGE_MM[0] <= size <= SIZE_RANGE_MM[1]:
            problems.append(f"{obj.name}: {size:.2f} mm across; 1 unit = 1 mm, expected "
                            f"{SIZE_RANGE_MM[0]}–{SIZE_RANGE_MM[1]}")
    _raise(problems)
    return triangles


def check_creature(item_id: str, lods: Sequence[bpy.types.Object], armature: bpy.types.Object,
                   bones: Sequence[str], sockets: Sequence[str],
                   max_triangles: Sequence[int]) -> list[int]:
    """Checks a rigged model: the LOD rules, the skeleton and the skinning contract (one bone
    per vertex at weight 1, sockets without vertices)."""
    problems: list[str] = []
    triangles = _check_lods(item_id, lods, max_triangles, problems)
    names = [bone.name for bone in armature.data.bones]
    if sorted(names) != sorted(bones):
        extra = sorted(set(names) - set(bones))
        missing = sorted(set(bones) - set(names))
        problems.append(f"{armature.name}: bones differ from the contract (extra {extra}, "
                        f"missing {missing})")
    for bone in armature.data.bones:
        helper = bone.name.startswith(("CTL-", "MCH-"))
        if bone.use_deform == helper:
            problems.append(f"{bone.name}: contract bones deform, CTL-/MCH- helpers do not")
    for obj in lods:
        if obj.parent is not armature:
            problems.append(f"{obj.name}: must be parented to {armature.name}")
        modifiers = [m for m in obj.modifiers if m.type == "ARMATURE"]
        if len(modifiers) != 1 or modifiers[0].object is not armature:
            problems.append(f"{obj.name}: needs one Armature modifier on {armature.name}")
        groups = {group.index: group.name for group in obj.vertex_groups}
        used: set[str] = set()
        bad = 0
        for vert in obj.data.vertices:
            weights = [g for g in vert.groups if g.weight > 0]
            if len(weights) != 1 or abs(weights[0].weight - 1.0) > 1e-6:
                bad += 1
                continue
            used.add(groups.get(weights[0].group, "?"))
        if bad:
            problems.append(f"{obj.name}: {bad} vertices are not bound to exactly one bone at "
                            f"weight 1")
        unknown = sorted(used - set(bones))
        if unknown:
            problems.append(f"{obj.name}: vertices bound to unknown groups {unknown}")
        for socket in sockets:
            if socket in used:
                problems.append(f"{obj.name}: socket {socket} must have no vertices")
    _raise(problems)
    return triangles


@dataclass(frozen=True)
class ClipReport:
    name: str
    frames: int
    min_feet_down: int
    slip: float
    """Largest slide of a planted foot, as a share of the stride length."""


def check_clip(armature: bpy.types.Object, action: bpy.types.Action, frames: int,
               feet: Sequence[str], stride_mm: float, speed_mm: float) -> ClipReport:
    """Plays `action` in Blender and checks it: the last frame equals the first, at least
    three feet are down at every frame, and a planted foot does not slide.

    `feet` are the bones whose tail is the foot point; `speed_mm` is how far the body moves
    forward (−y) per frame, so a planted foot must move back exactly as fast.
    """
    problems: list[str] = []
    gap = writer.loop_gap(action, armature, frames)
    if gap > LOOP_TOLERANCE:
        problems.append(f"{action.name}: frame {frames} differs from frame 0 by {gap:.2e} "
                        f"(a looping clip ends on its first pose)")
    scene = bpy.context.scene
    writer.assign(armature, action)
    points: list[list[Vector]] = []
    for frame in range(frames):
        scene.frame_set(frame)
        evaluated = armature.evaluated_get(bpy.context.evaluated_depsgraph_get())
        points.append([evaluated.matrix_world @ evaluated.pose.bones[name].tail.copy()
                       for name in feet])
    scene.frame_set(0)

    min_down = min(sum(1 for p in frame if p.z <= FOOT_GROUND_MM) for frame in points)
    if min_down < MIN_FEET_DOWN:
        problems.append(f"{action.name}: only {min_down} feet on the ground at some frame "
                        f"(at least {MIN_FEET_DOWN})")
    slip = 0.0
    for foot in range(len(feet)):
        start: Vector | None = None
        for step in range(2 * frames):
            p = points[step % frames][foot]
            ground = Vector((p.x, p.y - speed_mm * step, 0.0))
            if p.z > FOOT_GROUND_MM:
                start = None
            elif start is None:
                start = ground
            else:
                slip = max(slip, (ground - start).length / stride_mm)
    if slip > MAX_SLIP:
        problems.append(f"{action.name}: a planted foot slides {slip:.1%} of the stride "
                        f"(at most {MAX_SLIP:.0%}); is a foot target out of reach?")
    _raise(problems)
    return ClipReport(action.name, frames, min_down, slip)


def _raise(problems: Sequence[str]) -> None:
    if problems:
        raise PipelineError("A szerződés nem teljesül:\n  " + "\n  ".join(problems))


def _check_lods(item_id: str, lods: Sequence[bpy.types.Object],
                max_triangles: Sequence[int], problems: list[str]) -> list[int]:
    if len(lods) != LOD_COUNT:
        problems.append(f"{item_id}: {len(lods)} LOD objects, expected {LOD_COUNT}")
    triangles = []
    for level, obj in enumerate(lods):
        name = f"{item_id}_LOD{level}"
        if obj.name != name:
            problems.append(f"{obj.name}: should be named {name}")
        if not re.fullmatch(r"[a-z][a-z0-9_]*_LOD[0-2]", obj.name):
            problems.append(f"{obj.name}: names are lower_snake_case with an _LOD0..2 suffix")
        if any(abs(c) > 1e-6 for c in obj.location) or any(abs(c) > 1e-6 for c in obj.rotation_euler):
            problems.append(f"{obj.name}: the object transform must be identity (apply it)")
        if any(abs(c - 1.0) > 1e-6 for c in obj.scale):
            problems.append(f"{obj.name}: the object scale must be 1 (apply it)")
        mesh = obj.data
        names = [m.name for m in mesh.materials if m is not None]
        if names != [PALETTE_MATERIAL]:
            problems.append(f"{obj.name}: needs exactly the '{PALETTE_MATERIAL}' material, has {names}")
        if not mesh.uv_layers:
            problems.append(f"{obj.name}: has no UV map onto the palette")
        count = triangle_count(obj)
        triangles.append(count)
        if level < len(max_triangles) and count > max_triangles[level]:
            problems.append(f"{obj.name}: {count} triangles, the budget is {max_triangles[level]}")
    for level in range(1, len(triangles)):
        if triangles[level] >= triangles[level - 1]:
            problems.append(f"{item_id}: LOD{level} ({triangles[level]}) must have fewer "
                            f"triangles than LOD{level - 1} ({triangles[level - 1]})")
    return triangles
