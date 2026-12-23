"""Leaves, twigs and berries for the forest's bushes and young trees (M7-03b).

A leaf is a card bent along its middle vein and cut out of the foliage atlas (MR-04), drawn from
both sides by the game's leaf material. Farther away a card shows a whole spray of leaves. A plant's stems are laid out from its own random
stream, the same at every level of detail; only the leaves on them get fewer and larger.
"""

import math
import random
from collections.abc import Sequence

from mathutils import Matrix, Vector

from .. import palette
from .primitives import MeshBuilder

UP = Vector((0.0, 0.0, 1.0))
OVAL, LOBED, NEEDLE, FERN, MAPLE, LANCE, PETAL, MOSS = range(8)
"""The kinds of leaves: the rows of the foliage atlas (tools/art/surfaces/foliage.py)."""
SPRAY = 2
"""The atlas's first column of sprays; before it are the single leaves."""
VARIANTS = 2


def leaf(mb: MeshBuilder, base: Vector, along: Vector, length: float, width: float, slot: str,
         kind: int = OVAL, droop: float = 0.25, fold: float = 0.35, spray: bool = False,
         around: Vector | None = None) -> None:
    """A blade from `base` towards `along`, its middle vein lower than its edges by `fold`, its
    tip bent down by `droop` of its length. In the middle distance it is a spray, larger."""
    ahead = along.normalized()
    side = ahead.cross(UP)
    side = side.normalized() if side.length > 1e-4 else Vector((1.0, 0.0, 0.0))
    over = side.cross(ahead).normalized()
    if mb.lod == 1 and not spray and kind != PETAL:
        spray = True
        length *= 1.3
        width = max(width * 1.5, length * 0.8)
    rows = (0.0, 0.5, 1.0) if mb.lod == 0 else (0.0, 1.0)
    sides = (-1.0, 0.0, 1.0) if mb.lod < 2 else (-1.0, 1.0)

    def point(t: float, across: float) -> Vector:
        vein = base + ahead * (length * t) - UP * (droop * length * t * t)
        return vein + side * (across * width / 2) + over * (fold * width / 2 * abs(across))

    mb.cards += 1
    column = (SPRAY if spray else 0) + mb.cards % VARIANTS
    mb.card([[point(t, a) for a in sides] for t in rows], slot, (column, kind), around)


def fallen_leaf(mb: MeshBuilder, place: Matrix, length: float, width: float, slot: str, kind: int,
                cup: float, tip: float) -> None:
    """A dead leaf on the ground along +x of `place`: its sides cup up, its tip curls."""
    rows, across = ((5, 3), (3, 2), (2, 2))[mb.lod]

    def point(t: float, s: float) -> tuple[float, float, float]:
        curl = tip * max(0.0, 2 * t - 1) ** 2 + 0.25 * tip * max(0.0, 1 - 3 * t)
        return tuple(place @ Vector(((t - 0.5) * length, s * width / 2, cup * s * s + curl + 0.3)))

    mb.cards += 1
    grid = [[point(i / (rows - 1), 2 * k / (across - 1) - 1) for k in range(across)]
            for i in range(rows)]
    mb.card(grid, slot, (mb.cards % VARIANTS, kind))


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
    sides = (7 if thick > 2 else 4) if lod == 0 else 3
    bark = None
    if slot in palette.BARK_SLOTS:
        long = sum((b - a).length for a, b in zip(kept, kept[1:]))
        bark = (1, min(3.0, long / (12 * thick)))
    mb.tube([tuple(p) for p in kept], radii, sides, slot, caps=False, bark=bark)


def leaflets(mb: MeshBuilder, lod: int, rng: random.Random, base: Vector, out: Vector,
             length: float, count: int, slot: str) -> None:
    """A bramble's leaf: three or five blades from one stalk."""
    if lod > 0:
        leaf(mb, base, out, length * 1.4, length * 1.3, slot)
        return
    foot = base + out * (length * 0.35)
    leaf(mb, foot, out, length, length * 0.68, slot, OVAL, rng.uniform(0.15, 0.4))
    for k in range(count - 1):
        turn = (1 if k % 2 else -1) * (1.15 if k < 2 else 2.0)
        size = length * (0.86 if k < 2 else 0.66)
        leaf(mb, foot, Matrix.Rotation(turn, 3, "Z") @ out, size, size * 0.68, slot, OVAL,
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
        mb.paint((face,), slot)


def berry(mb: MeshBuilder, lod: int, centre: Vector, radius: float, slots: Sequence[str],
          tall: float = 1.0) -> None:
    """A round fruit in the first of its shades, plainer far away, none in the plainest."""
    if lod == 2:
        return
    mb.gem(tuple(centre), (radius, radius, radius * tall), 2 if lod == 0 else 1, slots[0])


def clump(mb: MeshBuilder, rng: random.Random, centre: Vector, radii: tuple[float, float, float],
          slots: Sequence[tuple[str, float]], kind: int = OVAL, cards: int = 5) -> None:
    """The far view's foliage: sprays standing across each other, lit as one round crown."""
    rx, ry, rz = radii
    foot = centre - UP * rz * 1.1
    for k in range(cards):
        angle = math.pi * (k + rng.uniform(-0.2, 0.2)) / cards
        lean = heading(angle + math.pi / 2, 0.0) * rng.uniform(-0.45, 0.45)
        up = (UP + lean).normalized()
        side = heading(angle, 0.0)
        wide = (rx + ry) * 0.6
        low, high = foot, foot + up * (rz * 2.3)
        grid = [[low - side * wide, low + side * wide], [high - side * wide, high + side * wide]]
        mb.card(grid, pick(rng, slots), (SPRAY + k % VARIANTS, kind), centre - UP * rz * 0.5)
