"""The six-legged prey (MS-08): a ground beetle, a stink bug nymph and a ladybird larva.

They stand on the ant's skeleton and walk its tripod gait, so only the body is drawn here: the
mesosoma bone carries the thorax, the gaster bone the abdomen. Legs, antennae and eyes come
from the ant's builder, their sizes from the recipe's `AntSpec`. Everything is painted in the
ant's slots first, then moved to the insect's own palette row (`palette.PREY_ROWS`).
"""

import math
import random
from collections.abc import Callable
from typing import Any

import bmesh
from mathutils import Matrix, Vector

from .. import palette
from ..creature.rig import ANT_BONES
from ..creature.spec import AntSpec, Ellipsoid, Vec3
from .ant import BODY, build_legs, build_side
from .primitives import MeshBuilder

Faces = list[bmesh.types.BMFace]
Body = Callable[[MeshBuilder, AntSpec, int, dict[str, int]], None]

ALONG = Matrix.Rotation(math.radians(90), 3, "X")
"""Lays a sphere's poles along the body, so its rings run around it like segments."""


def refined(mesher: Callable[[MeshBuilder, Any, int], None]
            ) -> Callable[[MeshBuilder, Any, int], None]:
    """A mesher drawn at `lod` 0 and 1, as three levels (MR-06): a much finer one for the camera
    at its side, then its own two."""
    def build(mb: MeshBuilder, spec: Any, lod: int) -> None:
        mb.fine = mb.finest if lod == 0 else 1
        mesher(mb, spec, max(0, lod - 1))

    return build


def insect(species: str, body: Body) -> Callable[[MeshBuilder, AntSpec, int], None]:
    """The mesh builder of one six-legged insect."""
    @refined
    def build(mb: MeshBuilder, spec: AntSpec, lod: int) -> None:
        bone = {name: index for index, name in enumerate(ANT_BONES)}
        body(mb, spec, lod, bone)
        for side in ("L", "R"):
            build_side(mb, spec, lod, side, bone)
        build_legs(mb, spec, lod, bone)
        shins = [face for face in mb.bm.faces if face.verts[0][mb.bone] in
                 {index for name, index in bone.items() if "tibia" in name}]
        mb.hairs(shins, 150 * (mb.fine > 1), 0.13, 0.008, "ant_limb", random.Random(1),
                 Vector((0.0, 0.0, -0.8)))
        mb.recolour(row_of(species))

    return build


def row_of(species: str) -> dict[str, str]:
    """The ant's slots and the insect's in their place."""
    return {part: f"{species}_{part.removeprefix('ant_')}" for part in palette.ANT_PARTS}


def part(mb: MeshBuilder, shape: Ellipsoid, bone: int, detail: tuple[int, int]) -> Faces:
    """A body part whose rings run around its length."""
    tilt = Matrix.Rotation(math.radians(shape.tilt_deg), 3, "X")
    x, y, z = shape.radii
    faces = mb.ellipsoid(shape.center, (x, z, y), *detail, BODY[1], tilt @ ALONG)
    mb.paint_by_normal(faces, *BODY)
    mb.assign(faces, bone)
    return faces


def mark(mb: MeshBuilder, faces: Faces, slot: str, where: Callable[[Vec3], bool]) -> None:
    """Paints the faces whose middle satisfies `where`."""
    mb.paint([f for f in faces if where(tuple(f.calc_center_median()))], slot)


def beetle_body(mb: MeshBuilder, spec: AntSpec, lod: int, bone: dict[str, int]) -> None:
    """A small ground beetle: a heart-shaped pronotum and long, hard, shining wing cases with a
    seam down the middle and a pale spot towards each tip."""
    part(mb, spec.head, bone["head"], [(10, 6), (6, 4)][lod])
    part(mb, spec.pronotum, bone["mesosoma"], [(12, 6), (8, 4)][lod])
    part(mb, spec.propodeum, bone["mesosoma"], [(10, 5), (6, 3)][lod])
    cases = part(mb, spec.gaster, bone["gaster"], [(16, 10), (8, 6)][lod])
    if lod > 0:
        return
    g = spec.gaster
    _lines(mb, cases, g, 6, 0.045)
    mark(mb, cases, "ant_marking",
         lambda p: 0.2 < abs(p[0]) / g.radii[0] < 0.75 and p[2] > g.center[2]
         and 0.35 < (p[1] - g.center[1]) / g.radii[1] < 0.6)
    tilt = Matrix.Rotation(math.radians(g.tilt_deg), 3, "X")
    seam = [tuple(Vector(g.center) + tilt @ Vector((0, g.radii[1] * t,
                                                    g.radii[2] * math.sqrt(1 - t * t) - 0.015)))
            for t in (-0.8, -0.5, 0.0, 0.5, 0.8)]
    mb.assign(mb.tube(seam, [0.015, 0.03, 0.03, 0.03, 0.015], 4, "ant_belly"), bone["gaster"])


def carabus_body(mb: MeshBuilder, spec: AntSpec, lod: int, bone: dict[str, int]) -> None:
    """The golden ground beetle: the ground beetle's shape, three raised golden ribs along each
    wing case instead of its spots."""
    part(mb, spec.head, bone["head"], [(10, 6), (6, 4)][lod])
    part(mb, spec.pronotum, bone["mesosoma"], [(12, 6), (8, 4)][lod])
    part(mb, spec.propodeum, bone["mesosoma"], [(10, 5), (6, 3)][lod])
    cases = part(mb, spec.gaster, bone["gaster"], [(16, 10), (8, 6)][lod])
    if lod == 0:
        _lines(mb, cases, spec.gaster, 6, 0.04)
        _ribs(mb, spec.gaster, bone["gaster"], (-0.66, -0.4, 0.4, 0.66), 0.05, "ant_marking")
        _ribs(mb, spec.gaster, bone["gaster"], (0.0,), 0.035, "ant_belly")


def elater_body(mb: MeshBuilder, spec: AntSpec, lod: int, bone: dict[str, int]) -> None:
    """A click beetle: long, narrow wing cases with fine ribs, and a big pronotum drawn out into
    a point at each back corner."""
    part(mb, spec.head, bone["head"], [(10, 6), (6, 4)][lod])
    part(mb, spec.pronotum, bone["mesosoma"], [(12, 6), (8, 4)][lod])
    cases = part(mb, spec.gaster, bone["gaster"], [(14, 10), (8, 6)][lod])
    if lod == 0:
        _lines(mb, cases, spec.gaster, 6, 0.035)
        mb.hairs(cases, 160 * (mb.fine > 1), 0.16, 0.007, "ant_marking", random.Random(5))
    t = spec.pronotum
    for side in (1, -1):
        corner = mb.tube([(side * t.radii[0] * 0.8, t.center[1] + t.radii[1] * 0.45, t.center[2]),
                          (side * t.radii[0] * 1.02, t.center[1] + t.radii[1] * 1.1,
                           t.center[2] - 0.05)], [0.16, 0.02], 4, "ant_body")
        mb.assign(corner, bone["mesosoma"])
    if lod == 0:
        _ribs(mb, spec.gaster, bone["gaster"], (-0.5, 0.5), 0.03, "ant_marking")
        _ribs(mb, spec.gaster, bone["gaster"], (0.0,), 0.03, "ant_belly")


def _lines(mb: MeshBuilder, cases: Faces, g: Ellipsoid, count: int, depth: float) -> None:
    """The fine rows of pits along a beetle's wing cases: `count` across them, on their back."""
    if mb.fine == 1:
        return

    def pressed(p: Vector) -> float:
        along = (p.y - g.center[1]) / g.radii[1]
        wide = g.radii[0] * math.sqrt(max(0.02, 1 - along * along))
        across = max(-1.0, min(1.0, (p.x - g.center[0]) / wide))
        if p.z < g.center[2]:
            return 0.0
        wave = 0.5 + 0.5 * math.cos(math.asin(across) * 2 * count)
        return depth * wave ** 1.5 * min(1.0, 3 * (1 - abs(along)))

    mb.groove(cases, pressed)


def _rings(mb: MeshBuilder, faces: Faces, g: Ellipsoid, count: int, depth: float) -> None:
    """The joints between an abdomen's rings."""
    if mb.fine == 1:
        return
    mb.groove(faces, lambda p: depth * (0.5 + 0.5 * math.cos(
        (p.y - g.center[1]) / g.radii[1] * math.pi * count)) ** 5)


def _ribs(mb: MeshBuilder, g: Ellipsoid, bone: int, across: tuple[float, ...], radius: float,
          slot: str) -> None:
    """Lines along the wing cases, each at a share of their width."""
    tilt = Matrix.Rotation(math.radians(g.tilt_deg), 3, "X")
    for u in across:
        line = []
        for t in (-0.75, -0.45, 0.0, 0.45, 0.75):
            wide = math.sqrt(1 - t * t)
            line.append(tuple(Vector(g.center) + tilt @ Vector(
                (g.radii[0] * u * wide, g.radii[1] * t,
                 g.radii[2] * wide * math.sqrt(1 - u * u) - radius * 0.4))))
        mb.assign(mb.tube(line, [radius * 0.4, radius, radius, radius, radius * 0.4], 4, slot),
                  bone)


def nymph_body(mb: MeshBuilder, spec: AntSpec, lod: int, bone: dict[str, int]) -> None:
    """A stink bug nymph: a flat, broad shield without wings, toothed at the shoulders, its
    edge banded with orange and pale marks and dark plates down the middle of the back."""
    part(mb, spec.head, bone["head"], [(10, 6), (6, 4)][lod])
    thorax = part(mb, spec.pronotum, bone["mesosoma"], [(14, 6), (8, 4)][lod])
    abdomen = part(mb, spec.gaster, bone["gaster"], [(18, 10), (10, 6)][lod])
    g = spec.gaster
    _rings(mb, abdomen, g, 5, 0.035)
    ring = math.pi / (10 if lod == 0 else 6)
    mark(mb, abdomen, "ant_marking",
         lambda p: _rim(p, g) > 0.72 and int(_turn(p, g) / ring) % 2 == 0)
    if lod > 0:
        return
    t = spec.pronotum
    mark(mb, thorax, "ant_marking", lambda p: _rim(p, t) > 0.8 and p[2] > t.center[2])
    for k, size in enumerate((0.3, 0.34, 0.26)):
        y = g.center[1] - 0.45 + k * 0.5
        z = g.center[2] + g.radii[2] * 0.93
        plate = mb.gem((0, y, z), (size, 0.17, 0.07), 1, "ant_joint")
        mb.assign(plate, bone["gaster"])
    for side in (1, -1):
        for k, y in enumerate((-0.3, 0.0, 0.3)):
            edge = t.radii[0] * math.sqrt(1 - (y / t.radii[1]) ** 2)
            root = (side * (edge - 0.1), t.center[1] + y, t.center[2])
            tip = (side * (edge + 0.14), t.center[1] + y - 0.09, t.center[2] + 0.02)
            spine = mb.tube([root, tip], [0.07, 0.015], 4, "ant_marking")
            mb.assign(spine, bone["mesosoma"])


def larva_body(mb: MeshBuilder, spec: AntSpec, lod: int, bone: dict[str, int]) -> None:
    """A ladybird larva, the small crocodile of the aphid colonies: three thorax rings with the
    legs, a long tapering abdomen of eight, dark warts in rows and orange spots at the sides."""
    part(mb, spec.head, bone["head"], [(10, 6), (6, 4)][lod])
    detail = ((10, 5), (6, 3))[lod]
    bristles = random.Random(3)
    front = spec.pronotum.center[1] - spec.pronotum.radii[1]
    back = spec.gaster.center[1] + spec.gaster.radii[1]
    rings = 11
    step = (back - front) / rings
    for k in range(rings):
        u = (k + 0.5) / rings
        y = front + (k + 0.5) * step
        # Widest behind the legs, pointed at the tail.
        wide = spec.gaster.radii[0] * (0.72 + 1.0 * u if u < 0.3 else 1.02 - 0.95 * (u - 0.3) ** 1.5)
        high = wide * 0.62
        z = spec.gaster.center[2] - 0.16 * max(0.0, u - 0.55)
        name = "mesosoma" if k < 3 else "gaster"
        part(mb, Ellipsoid((0, y, z), (wide, step * 0.72, high)), bone[name], detail)
        if lod > 0:
            continue
        spotted = k in (3, 6)
        for side in (1, -1):
            for across, size in ((0.34, 0.085), (0.78, 0.1)):
                slot = "ant_marking" if spotted and across > 0.5 else "ant_joint"
                grown = size * (1.7 if slot == "ant_marking" else 1.0)
                wart = mb.gem((side * wide * across, y, z + high * math.sqrt(1 - across ** 2)),
                              (grown, grown, grown), 0, slot)
                mb.assign(wart, bone[name])
                mb.hairs(wart, 5 * (mb.fine > 1), 0.2, 0.012, "ant_limb", bristles)


def _rim(p: Vec3, shape: Ellipsoid) -> float:
    """0 in the middle of the back, 1 at the edge, seen from above."""
    return math.hypot((p[0] - shape.center[0]) / shape.radii[0],
                      (p[1] - shape.center[1]) / shape.radii[1])


def _turn(p: Vec3, shape: Ellipsoid) -> float:
    """The angle from the front to either side, 0…π, seen from above."""
    return math.atan2(abs(p[0] - shape.center[0]) / shape.radii[0],
                      -(p[1] - shape.center[1]) / shape.radii[1])
