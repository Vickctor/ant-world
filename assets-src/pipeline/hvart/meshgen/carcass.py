"""Killed insects (MS-09) as props: the living animal's own mesh, laid on its back with the legs
drawn up, or the soft caterpillar limp on its side."""

import math
from collections.abc import Callable
from dataclasses import replace
from typing import Any

from mathutils import Matrix, Vector

from ..creature.spec import AntSpec
from ..creature.spider import SpiderSpec
from .primitives import MeshBuilder

Mesher = Callable[[MeshBuilder, Any, int], None]
Prop = Callable[[MeshBuilder, int, Any], None]

CURL_IN = 0.42
"""The feet of a dead insect are this share of their reach from its middle line…"""
CURL_UP = -0.55
"""…and this far beyond its belly (mm)."""


def on_back(mesher: Mesher, spec: AntSpec | SpiderSpec) -> Prop:
    """An insect or a spider dead on its back, its legs folded over the belly."""
    legs = tuple(replace(leg, foot=(leg.foot[0] * CURL_IN, leg.foot[1] * 0.75, CURL_UP))
                 for leg in spec.legs)
    folded = replace(spec, legs=legs)
    over = Matrix.Rotation(math.pi, 3, "Y") @ Matrix.Rotation(math.radians(-4), 3, "X")

    def build(mb: MeshBuilder, lod: int, rng: Any) -> None:
        mb.finest = 2
        mesher(mb, folded, lod)
        for vert in mb.bm.verts:
            vert.co = over @ vert.co
        mb.rest_on_ground()

    return build


def limp(mesher: Mesher, spec: Any, bend_mm: float) -> Prop:
    """A caterpillar dead on its side, bent in an arc of radius `bend_mm`."""
    side = Matrix.Rotation(math.radians(78), 3, "Y")
    middle = Vector((0.0, 0.0, spec.height))

    def build(mb: MeshBuilder, lod: int, rng: Any) -> None:
        mb.finest = 2
        mesher(mb, spec, lod)
        for vert in mb.bm.verts:
            flat = side @ (vert.co - middle)
            angle = flat.y / bend_mm
            reach = bend_mm + flat.x
            vert.co = Vector((reach * math.cos(angle) - bend_mm * 0.75,
                              reach * math.sin(angle), flat.z))
        mb.rest_on_ground()

    return build
