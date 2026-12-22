"""Leaves, twigs and berries for the forest's bushes and young trees (M7-03b).

A leaf is an open, folded blade of a few triangles, drawn from both sides by the game's leaf
material: half the cost of a closed plate. A plant's stems are laid out from its own random
stream, the same at every level of detail; only the leaves on them get fewer and larger.
"""

import math
import random
from collections.abc import Sequence

from mathutils import Matrix, Vector

from .primitives import MeshBuilder

UP = Vector((0.0, 0.0, 1.0))
Shape = Sequence[tuple[float, float]]
"""A blade's outline: (how far along it, 0 … 1, its half width as a share of the widest)."""

OVAL: Shape = ((0.45, 1.0),)
LONG_OVAL: Shape = ((0.3, 0.85), (0.65, 0.9))
TOOTHED: Shape = ((0.22, 0.85), (0.5, 1.0), (0.78, 0.55))
ROUND: Shape = ((0.2, 0.8), (0.55, 1.0), (0.85, 0.6))
LOBED: Shape = ((0.25, 0.5), (0.38, 0.32), (0.55, 0.9), (0.66, 0.5), (0.84, 0.75))


def leaf(mb: MeshBuilder, base: Vector, along: Vector, length: float, width: float, slot: str,
         shape: Shape = OVAL, droop: float = 0.25, fold: float = 0.35) -> None:
    """A blade from `base` towards `along`, its middle vein lower than its edges by `fold`, its
    tip bent down by `droop` of its length."""
    ahead = along.normalized()
    side = ahead.cross(UP)
    side = side.normalized() if side.length > 1e-4 else Vector((1.0, 0.0, 0.0))
    over = side.cross(ahead).normalized()

    def vein(t: float) -> Vector:
        return base + ahead * (length * t) - UP * (droop * length * t * t)

    new = mb.bm.verts.new
    middle = [new(vein(t)) for t in (0.0, *[t for t, _ in shape], 1.0)]
    faces = []
    for sign in (-1.0, 1.0):
        edge = [new(vein(t) + side * (sign * width / 2 * w) + over * (fold * width / 2 * w))
                for t, w in shape]
        rows = [middle[0], *edge, middle[-1]]
        for i in range(len(rows) - 1):
            ring = [middle[i], rows[i], rows[i + 1], middle[i + 1]]
            corners = list(dict.fromkeys(ring))
            faces.append(mb.bm.faces.new(corners if sign > 0 else list(reversed(corners))))
    for face in faces:
        face.smooth = False
    mb.paint(faces, slot)


def heading(angle: float, rise: float) -> Vector:
    """A direction round the stem at `angle`, `rise` radians over the ground."""
    return Vector((math.cos(angle) * math.cos(rise), math.sin(angle) * math.cos(rise),
                   math.sin(rise)))


def pick(rng: random.Random, slots: Sequence[tuple[str, float]]) -> str:
    """One of the slots, by its share."""
    return rng.choices([slot for slot, _ in slots], [share for _, share in slots])[0]


def bend(start: Vector, angle: float, reach: float, rise: float, sag: float, steps: int,
         wobble: float = 0.0, rng: random.Random | None = None) -> list[Vector]:
    """A stem from `start`, `reach` outwards and `rise` upwards, falling by `sag` at its end."""
    points = []
    for k in range(steps + 1):
        t = k / steps
        out = reach * t
        point = start + Vector((math.cos(angle) * out, math.sin(angle) * out,
                                rise * (1 - (1 - t) ** 1.6) - sag * t ** 2.4))
        if rng is not None and 0 < k:
            point += Vector([rng.uniform(-wobble, wobble) for _ in range(3)])
        points.append(point)
    return points


def along(points: Sequence[Vector], t: float) -> tuple[Vector, Vector]:
    """The place and the direction at `t` (0 … 1) of a stem."""
    at = min(max(t, 0.0), 1.0) * (len(points) - 1)
    k = min(int(at), len(points) - 2)
    a, b = points[k], points[k + 1]
    return a.lerp(b, at - k), (b - a).normalized()


def stem(mb: MeshBuilder, lod: int, points: Sequence[Vector], thick: float, thin: float,
         slot: str) -> None:
    """A tapered twig; far away with fewer bends and sides."""
    kept = list(points) if lod == 0 else [points[0], points[len(points) // 2], points[-1]]
    if len(kept) == 3 and kept[1] in (kept[0], kept[2]):
        kept = [kept[0], kept[2]]
    last = len(kept) - 1
    radii = [thick + (thin - thick) * k / last for k in range(last + 1)]
    sides = 5 if lod == 0 and thick > 2 else 3
    mb.tube([tuple(p) for p in kept], radii, sides, slot, caps=False)


def leaflets(mb: MeshBuilder, lod: int, rng: random.Random, base: Vector, out: Vector,
             length: float, count: int, slot: str, shape: Shape = TOOTHED) -> None:
    """A bramble's leaf: three or five blades from one stalk."""
    if lod > 0:
        leaf(mb, base, out, length * 1.75, length * 1.45, slot, OVAL)
        return
    foot = base + out * (length * 0.35)
    leaf(mb, foot, out, length, length * 0.68, slot, shape, rng.uniform(0.15, 0.4))
    for k in range(count - 1):
        turn = (1 if k % 2 else -1) * (1.15 if k < 2 else 2.0)
        size = length * (0.86 if k < 2 else 0.66)
        leaf(mb, foot, Matrix.Rotation(turn, 3, "Z") @ out, size, size * 0.68, slot, LONG_OVAL,
             rng.uniform(0.15, 0.4))


def thorns(mb: MeshBuilder, rng: random.Random, points: Sequence[Vector], count: int,
           length: float, slot: str) -> None:
    """Thorns along a stem, one thin blade each."""
    for k in range(count):
        at, ahead = along(points, (k + 0.6) / count)
        out = heading(rng.uniform(0, 2 * math.pi), rng.uniform(-0.1, 0.7))
        a = mb.bm.verts.new(at - ahead * length * 0.22)
        b = mb.bm.verts.new(at + ahead * length * 0.22)
        tip = mb.bm.verts.new(at + out * length)
        face = mb.bm.faces.new((a, b, tip))
        face.smooth = False
        mb.paint((face,), slot)


def berry(mb: MeshBuilder, lod: int, centre: Vector, radius: float, slots: Sequence[str],
          tall: float = 1.0) -> None:
    """A round fruit: faces of its shades, plainer far away, none in the plainest."""
    if lod == 2:
        return
    faces = mb.gem(tuple(centre), (radius, radius, radius * tall), 2 if lod == 0 else 0, slots[0])
    for k, face in enumerate(faces):
        mb.paint((face,), slots[(k * 7 + k // 3) % len(slots)])


def clump(mb: MeshBuilder, rng: random.Random, centre: Vector, radii: tuple[float, float, float],
          slots: Sequence[tuple[str, float]]) -> None:
    """The far view's foliage: one faceted ball, its faces in the leaves' greens."""
    faces = mb.gem(tuple(centre), radii, 1, slots[0][0])
    mb.jitter(faces, min(radii) * 0.16, rng)
    for face in faces:
        mb.paint((face,), pick(rng, slots))
