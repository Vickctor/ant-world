"""Bark, trunks and roots for the forest's wood (M7-03a, ADR-0108).

A stem is a lattice of rings whose radius a function gives by angle and height, so furrows, the
root flare and torn bark are real relief, not only colour. Every face takes its slot from a
function of its place.
"""

import math
import random
from collections.abc import Callable, Sequence

import bmesh
from mathutils import Vector

from .primitives import MeshBuilder, Vec3


def hash01(*values: float) -> float:
    """A steady 0 … 1 value for a place, the same in every level of detail."""
    total = 0.0
    for k, value in enumerate(values):
        total += value * (12.9898 + 41.233 * k)
    return math.sin(total) * 43758.5453 % 1.0


def drift(a: float, b: float) -> float:
    """A smooth 0 … 1 value over a surface: moss and torn bark lie in patches, not in squares."""
    return 0.5 + 0.25 * (math.sin(a * 1.7 + b * 0.9) + math.sin(b * 2.3 - a * 1.1 + 1.3))


def lattice(mb: MeshBuilder, rows: Sequence[float], segments: int,
            place: Callable[[float, float], Vec3],
            slot: Callable[[float, float, bmesh.types.BMFace], str]) -> list[bmesh.types.BMFace]:
    """An open tube of `segments` × `rows`: `place(angle, row)` is a vertex, `slot(angle, row,
    face)` a face's colour, by its middle."""
    rings = [[mb.bm.verts.new(place(2 * math.pi * k / segments, row)) for k in range(segments)]
             for row in rows]
    faces = []
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        middle = (rows[i] + rows[i + 1]) / 2
        for k in range(segments):
            k2 = (k + 1) % segments
            face = mb.bm.faces.new((a[k], a[k2], b[k2], b[k]))
            face.smooth = False
            face.normal_update()
            mb.paint((face,), slot(2 * math.pi * (k + 0.5) / segments, middle, face))
            faces.append(face)
    return faces


def cap(mb: MeshBuilder, faces: Sequence[bmesh.types.BMFace], segments: int, last: bool,
        centre: Vec3, slot: str) -> None:
    """Closes a lattice's first or last ring towards `centre`."""
    ring = faces[-segments:] if last else faces[:segments]
    middle = mb.bm.verts.new(centre)
    for face in ring:
        verts = list(face.verts)
        a, b = (verts[3], verts[2]) if last else (verts[1], verts[0])
        made = mb.bm.faces.new((a, b, middle))
        made.smooth = False
        mb.paint((made,), slot)


def root(mb: MeshBuilder, rng: random.Random, lod: int, angle: float, start: float, reach: float,
         thick: float, slots: tuple[str, str], mossy: float) -> None:
    """A root over the ground: from the trunk's foot, winding, sinking into the soil at its end;
    up close with a side root."""
    steps = (8, 5, 2)[lod]
    sides = (7, 5, 3)[lod]
    bend = rng.uniform(-0.45, 0.45)
    wave = rng.uniform(0, 6.28)
    points = []
    radii = []
    for k in range(steps + 1):
        t = k / steps
        a = angle + bend * t * t + 0.07 * math.sin(5 * t + wave)
        r = start + reach * t
        points.append((r * math.cos(a), r * math.sin(a), thick * (0.55 - 0.75 * t)))
        radii.append(thick * (1 - 0.72 * t))
    faces = mb.tube(points, radii, sides, slots[0], caps=False)
    _bark(mb, faces, slots, mossy)
    side_at = steps // 2
    if lod == 0:
        foot = Vector(points[side_at])
        turn = angle + bend + rng.choice((-1, 1)) * rng.uniform(0.6, 0.9)
        length = reach * rng.uniform(0.3, 0.45)
        tip = foot + Vector((math.cos(turn), math.sin(turn), 0)) * length
        middle = (foot + tip) / 2
        size = radii[side_at] * 0.7
        side = mb.tube([tuple(foot), (middle.x, middle.y, size * 0.4), (tip.x, tip.y, -size * 0.4)],
                       [size, size * 0.7, size * 0.3], 5, slots[0], caps=False)
        _bark(mb, side, slots, mossy)


def _bark(mb: MeshBuilder, faces: Sequence[bmesh.types.BMFace], slots: tuple[str, str],
          mossy: float) -> None:
    """A root's bark: ridges and furrows, moss on what faces up."""
    for face in faces:
        face.normal_update()
        c = face.calc_center_median()
        roll = hash01(c.x, c.y)
        if face.normal.z > 0.55 and roll < mossy:
            mb.paint((face,), "moss_light" if roll < mossy * 0.35 else "moss")
        else:
            mb.paint((face,), slots[1] if roll > 0.62 else slots[0])


def cushions(mb: MeshBuilder, rng: random.Random, lod: int, count: int, near: float,
             far: float) -> None:
    """Moss cushions on the ground between the roots."""
    if lod == 2:
        return
    for _ in range(count if lod == 0 else count // 2):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(near, far)
        size = rng.uniform(9, 20)
        faces = mb.gem((r * math.cos(a), r * math.sin(a), 0.0), (size, size * 0.85, size * 0.42),
                       2 if lod == 0 else 1, "moss")
        mb.jitter(faces, size * 0.06, rng)
        for face in faces:
            face.normal_update()
            if hash01(face.normal.x, face.normal.y) < 0.4:
                mb.paint((face,), "moss_light")
