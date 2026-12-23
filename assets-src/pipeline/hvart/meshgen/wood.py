"""Bark, trunks and roots for the forest's wood (M7-03a, ADR-0108).

A stem is a lattice of rings whose radius a function gives by angle and height: the root flare and
torn bark are real relief, the furrows come from the bark's tile laid round it (MR-04). Every face
takes its slot from a function of its place; the moss is the game's, by height and shade.
"""

import math
import random
from collections.abc import Callable, Sequence

import bmesh
from mathutils import Vector

from .foliage import MOSS, UP, heading, leaf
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
            slot: Callable[[float, float, bmesh.types.BMFace], str],
            bark: tuple[float, float] = (2, 3)) -> list[bmesh.types.BMFace]:
    """An open tube of `segments` × `rows`: `place(angle, row)` is a vertex, `slot(angle, row,
    face)` a face's colour, by its middle; `bark`: the bark's tiles round and along it."""
    span = rows[-1] - rows[0]
    rings = [[mb.bm.verts.new(place(2 * math.pi * k / segments, row)) for k in range(segments)]
             for row in rows]
    faces = []
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        middle = (rows[i] + rows[i + 1]) / 2
        for k in range(segments):
            k2 = (k + 1) % segments
            face = mb.bm.faces.new((a[k], a[k2], b[k2], b[k]))
            face.normal_update()
            low, high = ((row - rows[0]) / span for row in rows[i:i + 2])
            corners = [((k + dk) / segments, v)
                       for dk, v in ((0, low), (1, low), (1, high), (0, high))]
            mb.wrap_bark(face, slot(2 * math.pi * (k + 0.5) / segments, middle, face), corners, bark)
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
        mb.paint((made,), slot)


def root(mb: MeshBuilder, rng: random.Random, lod: int, angle: float, start: float, reach: float,
         thick: float, slot: str) -> None:
    """A root over the ground: from the trunk's foot, winding, sinking into the soil at its end;
    up close with a side root."""
    steps = (9, 5, 2)[lod]
    sides = (10, 6, 4)[lod]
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
    mb.tube(points, radii, sides, slot, caps=False, bark=(1, 0.6))
    side_at = steps // 2
    if lod == 0:
        foot = Vector(points[side_at])
        turn = angle + bend + rng.choice((-1, 1)) * rng.uniform(0.6, 0.9)
        length = reach * rng.uniform(0.3, 0.45)
        tip = foot + Vector((math.cos(turn), math.sin(turn), 0)) * length
        middle = (foot + tip) / 2
        size = radii[side_at] * 0.7
        mb.tube([tuple(foot), (middle.x, middle.y, size * 0.4), (tip.x, tip.y, -size * 0.4)],
                [size, size * 0.7, size * 0.3], 8, slot, caps=False, bark=(1, 0.3))


def cushions(mb: MeshBuilder, rng: random.Random, lod: int, count: int, near: float,
             far: float) -> None:
    """Moss cushions on the ground between the roots, bristling with shoots."""
    if lod == 2:
        return
    for _ in range(count if lod == 0 else count // 2):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(near, far)
        cushion(mb, rng, Vector((r * math.cos(a), r * math.sin(a), 0.0)), rng.uniform(9, 20), lod)


def cushion(mb: MeshBuilder, rng: random.Random, at: Vector, size: float, lod: int) -> None:
    faces = mb.gem(tuple(at), (size, size * 0.85, size * 0.42), 2, "moss")
    mb.roughen(faces, size * 0.18, size * 0.6, rng)
    for k in range((9, 4)[lod]):
        out = heading(2.4 * k, 0.0) * (size * 0.8 * math.sqrt((k + 0.5) / (9, 4)[lod]))
        foot = at + out + UP * (size * 0.3 * (1 - (out.length / size) ** 2))
        slot = "moss_light" if k % 3 == 0 else "moss"
        leaf(mb, foot, UP + out / size * 0.6, size * 0.42, size * 0.62, slot, MOSS, 0.0, 0.2,
             spray=True, around=at - UP * size)
