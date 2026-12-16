"""A seven-spot ladybird's larva (MS-08), about 7 mm: the aphids' enemy.

Slate blue with rows of dark warts and orange spots on the first and fourth ring of the
abdomen; the legs sprawl from the front third. Besides walking it eats (the ant's `tend` clip:
the head lowered, working).
"""

from dataclasses import replace

from hvart.creature.build import Anatomy
from hvart.creature.spec import AntSpec, Ellipsoid, Gait, LegSpec
from hvart.meshgen.insects import insect, larva_body

LARVA = AntSpec(
    gaster=Ellipsoid((0, 1.45, 0.66), (0.82, 2.0, 0.5)),
    gaster_joint=(0, -0.6, 0.6),
    pronotum=Ellipsoid((0, -1.6, 0.64), (0.75, 1.15, 0.45)),
    mesosoma_joint=(0, -1.3, 0.6),
    neck=(0, -2.6, 0.62),
    head=Ellipsoid((0, -2.85, 0.6), (0.46, 0.38, 0.33), tilt_deg=14),
    eye=Ellipsoid((0.34, -2.98, 0.7), (0.1, 0.11, 0.11)),
    glint=Ellipsoid((0.4, -3.05, 0.77), (0.028, 0.028, 0.028)),
    mandible=((0.17, -3.13, 0.46), (0.17, -3.28, 0.4), (0.05, -3.37, 0.38)),
    mandible_radii=(0.07, 0.055, 0.02),
    socket_mouth=(0, -3.4, 0.35),
    scape=((0.22, -3.12, 0.64), (0.34, -3.3, 0.7)),
    scape_radii=(0.04, 0.035),
    funiculus=((0.34, -3.3, 0.7), (0.4, -3.4, 0.72), (0.44, -3.47, 0.71), (0.47, -3.53, 0.69)),
    funiculus_radii=(0.035, 0.03, 0.025, 0.02),
    legs=(
        LegSpec("front", (0.42, -2.1, 0.5), (0.7, -2.15, 0.42), (1.6, -2.65, 0.0),
                femur=0.95, tibia=1.0, femur_radius=0.1, tibia_radius=0.07, phase=0.0),
        LegSpec("mid", (0.48, -1.45, 0.5), (0.78, -1.45, 0.42), (1.85, -1.4, 0.0),
                femur=0.95, tibia=1.05, femur_radius=0.1, tibia_radius=0.07, phase=0.5),
        LegSpec("hind", (0.5, -0.85, 0.5), (0.8, -0.8, 0.42), (1.75, -0.1, 0.0),
                femur=1.0, tibia=1.15, femur_radius=0.1, tibia_radius=0.07, phase=0.0),
    ),
    coxa_radius=0.12,
    mesosoma_lod2_radii=(0.75, 1.1, 0.45),
    gait=replace(Gait(), stride=0.28, lift=0.05),
)


def build(ctx) -> None:
    ctx.creature("prey_larva", "katicalárva", LARVA, budget=(2600, 700, 140),
                 clips=("idle", "walk", "tend"),
                 anatomy=Anatomy(mesher=insect("larva", larva_body), colour="larva_body"))
