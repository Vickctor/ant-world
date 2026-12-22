"""The caterpillar's mesh (MS-08): one soft skin through all its segments, each ring of
vertices bound to its segment's bone, so the crawl stretches and gathers it without a gap."""

import math

from ..creature.caterpillar import CATERPILLAR_BONES, SEGMENT_NAMES, SEGMENTS, CaterpillarSpec
from .insects import row_of
from .primitives import MeshBuilder

LEGS = (0, 1, 2)
"""The three pairs of true legs, behind the head: pointed."""
PROLEGS = (5, 6, 7, 8, 9)
"""The soft legs of the belly, and the claspers at the end."""


def build_grub(mb: MeshBuilder, spec: CaterpillarSpec, lod: int) -> None:
    """The stag beetle's grub (M5-05b): the same soft body, only the true legs under it."""
    _build(mb, spec, lod, "grub", LEGS)


def build_caterpillar(mb: MeshBuilder, spec: CaterpillarSpec, lod: int) -> None:
    _build(mb, spec, lod, "caterpillar", (*LEGS, *PROLEGS))


def _build(mb: MeshBuilder, spec: CaterpillarSpec, lod: int, species: str,
           legs: tuple[int, ...]) -> None:
    bone = {name: index for index, name in enumerate(CATERPILLAR_BONES)}
    _skin(mb, spec, lod, bone)
    _head(mb, spec, lod, bone)
    if lod < 2:
        for side in (1, -1):
            _feet(mb, spec, lod, side, bone, legs)
    mb.recolour(row_of(species))


def _skin(mb: MeshBuilder, spec: CaterpillarSpec, lod: int, bone: dict[str, int]) -> None:
    offsets = {0: (-0.5, -0.22, 0.22), 1: (-0.45, 0.1), 2: (0.0,)}[lod]
    points, radii, bones = [], [], []
    for k in range(SEGMENTS):
        # Slimmer at both ends.
        end = min(k, SEGMENTS - 1 - k)
        girth = spec.radius * (0.84 if end == 0 else 0.95 if end == 1 else 1.0)
        for offset in offsets:
            crease = 0.84 if offset <= -0.45 else 1.0
            points.append((0.0, spec.y(k) + offset * spec.segment_mm, spec.height))
            radii.append(girth * crease)
            bones.append(bone[SEGMENT_NAMES[k]])
    points.append((0.0, spec.y(SEGMENTS - 1) + 0.6 * spec.segment_mm, spec.height - 0.1))
    radii.append(spec.radius * 0.45)
    bones.append(bone[SEGMENT_NAMES[-1]])
    sides = (12, 8, 4)[lod]
    faces = mb.tube(points, radii, sides, "ant_body", ring_bones=bones)
    # A lighter back, a pale line along each flank, and a pale belly.
    for face in faces:
        middle = face.calc_center_median()
        angle = math.atan2(middle.z - spec.height, abs(middle.x))
        mb.paint((face,), "ant_body_light" if angle > 1.1
                 else "ant_marking" if lod < 2 and 0 < angle < 0.45
                 else "ant_belly" if angle < -1.1 else "ant_body")


def _head(mb: MeshBuilder, spec: CaterpillarSpec, lod: int, bone: dict[str, int]) -> None:
    r = spec.head_radius
    y = spec.y(0) - spec.segment_mm * 0.5 - r * 0.55
    z = spec.height - 0.04
    if lod == 2:
        faces = mb.gem((0, y, z), (r, r * 0.85, r), 0, "ant_joint")
    else:
        faces = mb.ellipsoid((0, y, z), (r, r * 0.85, r), *((12, 8), (6, 4))[lod], "ant_joint")
    mb.assign(faces, bone["head"])
    if lod == 2:
        return
    for side in (1, -1):
        eye = mb.gem((side * r * 0.62, y - r * 0.5, z + r * 0.12), (0.13, 0.12, 0.15),
                     1 if lod == 0 else 0, "ant_eye")
        mb.assign(eye, bone["head"])
        if lod == 0:
            glint = mb.gem((side * r * 0.66, y - r * 0.66, z + r * 0.26), (0.035, 0.035, 0.035),
                           0, "ant_glint")
            jaw = mb.tube([(side * 0.2, y - r * 0.62, z - r * 0.55),
                           (side * 0.05, y - r * 0.85, z - r * 0.68)], [0.1, 0.04], 4,
                          "ant_mandible")
            feeler = mb.tube([(side * 0.3, y - r * 0.6, z - r * 0.3),
                              (side * 0.42, y - r * 1.05, z - r * 0.28)], [0.05, 0.025], 4,
                             "ant_limb")
            for piece in (glint, jaw, feeler):
                mb.assign(piece, bone["head"])


def _feet(mb: MeshBuilder, spec: CaterpillarSpec, lod: int, side: int,
          bone: dict[str, int], legs: tuple[int, ...]) -> None:
    sides = 5 if lod == 0 else 3
    low = spec.height - spec.radius * 0.75
    for k in legs:
        true_leg = k in LEGS
        x = side * spec.radius * 0.48
        out = side * spec.radius * (0.72 if true_leg else 0.62)
        lean = -0.12 if true_leg else 0.0
        faces = mb.tube([(x, spec.y(k), low), (out, spec.y(k) + lean, 0.0)],
                        [0.14, 0.04] if true_leg else [0.19, 0.16], sides,
                        "ant_limb" if true_leg else "ant_body")
        mb.assign(faces, bone[SEGMENT_NAMES[k]])
