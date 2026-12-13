"""Contract checks before export (docs/ASSETS.md); tools/assets/validate.ts repeats them after.

Each check names the object and the rule, so a hand-edited .blend (assets:export, M0-10) gets
an actionable message instead of a broken game asset.
"""

import re
from collections.abc import Sequence

import bpy

from .env import PipelineError
from .materials import PALETTE_MATERIAL
from .meshgen.primitives import triangle_count

LOD_COUNT = 3
GROUND_TOLERANCE_MM = 0.01
SIZE_RANGE_MM = (0.2, 120.0)


def check_prop(item_id: str, lods: Sequence[bpy.types.Object],
               max_triangles: Sequence[int]) -> list[int]:
    """Checks one prop's LOD objects; returns their triangle counts (LOD0 first)."""
    problems: list[str] = []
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
        zs = [v.co.z for v in mesh.vertices]
        if zs and abs(min(zs)) > GROUND_TOLERANCE_MM:
            problems.append(f"{obj.name}: the origin must be on the ground (lowest z = {min(zs):.3f})")
        size = max(obj.dimensions)
        if not SIZE_RANGE_MM[0] <= size <= SIZE_RANGE_MM[1]:
            problems.append(f"{obj.name}: {size:.2f} mm across; 1 unit = 1 mm, expected "
                            f"{SIZE_RANGE_MM[0]}–{SIZE_RANGE_MM[1]}")
        count = triangle_count(obj)
        triangles.append(count)
        if level < len(max_triangles) and count > max_triangles[level]:
            problems.append(f"{obj.name}: {count} triangles, the budget is {max_triangles[level]}")
    for level in range(1, len(triangles)):
        if triangles[level] >= triangles[level - 1]:
            problems.append(f"{item_id}: LOD{level} ({triangles[level]}) must have fewer "
                            f"triangles than LOD{level - 1} ({triangles[level - 1]})")
    if problems:
        raise PipelineError("A szerződés nem teljesül:\n  " + "\n  ".join(problems))
    return triangles
