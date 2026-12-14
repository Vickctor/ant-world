"""The queen (M2-01): a Lasius niger queen after her mating flight, about 8.5 mm, twice a
worker. Built on the worker's skeleton and clips, plus `lay`.

Her proportions differ from a worker's where a real queen's do: the mesosoma long and high
(it held the flight muscles), the stumps where she shed her wings on its sides, and a large
round gaster full of eggs; the head and the legs keep the worker's size at this scale, so they
look smaller on her. She is drawn at the worker's scale first, then grown to her length.
Triangle budgets: a little above the worker's for the wing stumps.
"""

from dataclasses import replace

from hvart.creature.build import WORKER_CLIPS
from hvart.creature.spec import AntSpec, Ellipsoid, scaled

LENGTH_MM = 8.5
"""Mandible tip to the end of the gaster (Lasius niger queens: about 8–9 mm)."""

AT_WORKER_SCALE = replace(
    AntSpec(),
    gaster=Ellipsoid((0, 1.92, 0.8), (0.82, 1.08, 0.7), tilt_deg=-6),
    petiole=Ellipsoid((0, 0.9, 0.66), (0.16, 0.1, 0.24)),
    gaster_joint=(0, 0.82, 0.64),
    pronotum=Ellipsoid((0, -0.3, 0.72), (0.34, 0.38, 0.3), tilt_deg=6),
    propodeum=Ellipsoid((0, 0.3, 0.74), (0.34, 0.5, 0.34), tilt_deg=-6),
    mesosoma_joint=(0, 0.02, 0.7),
    mesosoma_lod2_radii=(0.34, 0.78, 0.34),
    wing_stubs=(
        Ellipsoid((0.3, 0.12, 0.98), (0.08, 0.2, 0.035), tilt_deg=-10),
        Ellipsoid((0.28, 0.5, 0.92), (0.06, 0.14, 0.03), tilt_deg=-10),
    ),
)

QUEEN = scaled(AT_WORKER_SCALE, LENGTH_MM / AT_WORKER_SCALE.body_length)


def build(ctx) -> None:
    ctx.creature("ant_queen", "királynő", QUEEN, budget=(1800, 450, 140),
                 clips=(*WORKER_CLIPS, "lay"))
