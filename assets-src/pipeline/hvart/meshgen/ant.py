"""The ant's body parts for one level of detail (docs/ASSETS.md "Részletességi szintek").

Every part is bound rigidly to one bone (`MeshBuilder.assign`); a tube that crosses a joint at
the lower levels binds each ring to its own bone and bends there. Colours come from the ant
row of the palette (row 8: Lasius niger), one column per body part, so the game can swap the
species row without touching the mesh.

LOD0 (about 1400 triangles): every segment, eyes with a glint, petiole, coxae, tarsi.
LOD1 (about 350): lower ellipsoids, legs and antennae as triangular prisms, no coxae.
LOD2 (about 100): octahedra for the body, one three-sided tube per leg and antenna.
"""

import math
from collections.abc import Sequence

from mathutils import Matrix, Vector

from ..creature.rig import ANT_BONES, SIDES, LegRest, leg_rests
from ..creature.spec import AntSpec, Ellipsoid, Vec3, mirror
from .primitives import MeshBuilder

BODY = ("ant_body_light", "ant_body", "ant_belly")
"""Upward, side and downward faces of the body: a cheap baked sheen on a dark ant."""


def build_ant(mb: MeshBuilder, spec: AntSpec, lod: int) -> None:
    bone = {name: index for index, name in enumerate(ANT_BONES)}
    detail = _Detail(lod)

    def body(shape: Ellipsoid, bone_name: str, segments: int, rings: int) -> None:
        center = shape.center
        rotation = Matrix.Rotation(math.radians(shape.tilt_deg), 3, "X")
        if segments <= 0:
            faces = mb.gem(center, shape.radii, 0, BODY[1], rotation)
        else:
            faces = mb.ellipsoid(center, shape.radii, segments, rings, BODY[1], rotation)
        mb.paint_by_normal(faces, *BODY)
        mb.assign(faces, bone[bone_name])

    # Body: gaster with petiole, mesosoma, head.
    body(spec.gaster, "gaster", *detail.pick((12, 8), (8, 5), (0, 0)))
    if lod < 2:
        body(spec.petiole, "gaster", *detail.pick((6, 4), (0, 0), (0, 0)))
    if lod < 2:
        body(spec.pronotum, "mesosoma", *detail.pick((10, 6), (6, 4), (0, 0)))
        body(spec.propodeum, "mesosoma", *detail.pick((8, 6), (6, 4), (0, 0)))
    else:
        merged = Ellipsoid(spec.mesosoma_joint, spec.mesosoma_lod2_radii)
        body(merged, "mesosoma", 0, 0)
    body(spec.head, "head", *detail.pick((12, 8), (8, 5), (0, 0)))

    for side in SIDES:
        build_side(mb, spec, lod, side, bone)
    build_legs(mb, spec, lod, bone)


def build_side(mb: MeshBuilder, spec: AntSpec, lod: int, side: str,
               bone: dict[str, int]) -> None:
    """One side's eye, mandible, antenna and wing stumps."""
    def place(point: Vec3) -> Vec3:
        return point if side == "L" else mirror(point)

    if lod < 2:
        eye = spec.eye
        center = place(eye.center)
        if lod == 0:
            faces = mb.ellipsoid(center, eye.radii, 8, 6, "ant_eye")
            glint = mb.gem(place(spec.glint.center), spec.glint.radii, 0, "ant_glint")
            mb.assign(glint, bone["head"])
        else:
            faces = mb.gem(center, eye.radii, 0, "ant_eye")
        mb.assign(faces, bone["head"])

        mandible = [place(p) for p in spec.mandible]
        faces = mb.tube(_thin(mandible, lod), _thin(spec.mandible_radii, lod),
                        (4, 3, 3)[lod], "ant_mandible")
        mb.assign(faces, bone[f"mandible.{side}"])

    _antenna(mb, spec, lod, side, place, bone)

    # A queen's wing stumps (M2-01): small and flat, on the mesosoma.
    if lod < 2:
        for stub in spec.wing_stubs:
            center = place(stub.center)
            rotation = Matrix.Rotation(math.radians(stub.tilt_deg), 3, "X")
            faces = (mb.ellipsoid(center, stub.radii, 6, 4, BODY[0], rotation) if lod == 0
                     else mb.gem(center, stub.radii, 0, BODY[0], rotation))
            mb.assign(faces, bone["mesosoma"])


def build_legs(mb: MeshBuilder, spec: AntSpec, lod: int, bone: dict[str, int]) -> None:
    for leg in leg_rests(spec):
        _leg(mb, spec, lod, leg, bone)


def _antenna(mb: MeshBuilder, spec: AntSpec, lod: int, side: str, place,
             bone: dict[str, int]) -> None:
    scape = f"antenna_scape.{side}"
    funiculus = f"antenna_funiculus.{side}"
    if lod == 2:
        points = [place(spec.scape[0]), place(spec.funiculus[0]), place(spec.funiculus[-1])]
        mb.tube(points, [0.06, 0.055, 0.05], 3, "ant_limb", caps=False,
                ring_bones=[bone[scape], bone[funiculus], bone[funiculus]])
        return
    sides = 5 if lod == 0 else 3
    faces = mb.tube([place(p) for p in spec.scape], list(spec.scape_radii), sides, "ant_limb")
    mb.assign(faces, bone[scape])
    points = [place(p) for p in spec.funiculus]
    radii = list(spec.funiculus_radii)
    if lod == 1:
        points, radii = [points[0], points[2], points[3]], [radii[0], radii[2], radii[3]]
    faces = mb.tube(points, radii, sides, "ant_limb")
    mb.assign(faces, bone[funiculus])


def _leg(mb: MeshBuilder, spec: AntSpec, lod: int, leg: LegRest, bone: dict[str, int]) -> None:
    femur_r, tibia_r = _leg_radii(spec, leg)
    coxa, femur, tibia = (bone[leg.bone(s)] for s in ("coxa", "femur", "tibia"))
    if lod == 2:
        mb.tube([leg.hip, leg.knee, leg.foot], [femur_r, femur_r * 0.8, tibia_r * 0.6], 3,
                "ant_limb", caps=False, ring_bones=[coxa, femur, tibia])
        return
    if lod == 1:
        mb.tube([leg.hip, leg.knee], [femur_r, femur_r * 0.8], 3, "ant_limb",
                ring_bones=[coxa, femur])
        faces = mb.tube([leg.knee, leg.foot], [tibia_r, tibia_r * 0.6], 3, "ant_limb")
        mb.assign(faces, tibia)
        return

    middle = (leg.hip + leg.trochanter) / 2
    axis = (leg.trochanter - leg.hip)
    rotation = Vector((0.0, 0.0, 1.0)).rotation_difference(axis).to_matrix()
    faces = mb.ellipsoid(tuple(middle), (spec.coxa_radius, spec.coxa_radius,
                                         axis.length / 2 + 0.04), 6, 4, "ant_joint", rotation)
    mb.assign(faces, coxa)

    bulge = leg.trochanter + (leg.knee - leg.trochanter) * 0.4
    faces = mb.tube([leg.trochanter, bulge, leg.knee],
                    [femur_r * 0.75, femur_r, femur_r * 0.7], 6, "ant_limb")
    mb.assign(faces, femur)

    ankle = leg.knee + (leg.foot - leg.knee) * 0.72
    faces = mb.tube([leg.knee, ankle, leg.foot], [tibia_r, tibia_r * 0.85, tibia_r * 0.45], 5,
                    "ant_limb")
    mb.assign(faces, tibia)


def _leg_radii(spec: AntSpec, leg: LegRest) -> tuple[float, float]:
    pair = leg.name.split("_")[1]
    source = next(item for item in spec.legs if item.pair == pair)
    return source.femur_radius, source.tibia_radius


def _thin(values: Sequence, lod: int) -> list:
    """The first and last of a part's points at the lower levels of detail."""
    return list(values) if lod == 0 else [values[0], values[-1]]


class _Detail:
    def __init__(self, lod: int) -> None:
        self.lod = lod

    def pick(self, lod0, lod1, lod2):
        return (lod0, lod1, lod2)[self.lod]
