"""A small ground beetle (MS-08), about 4.5 mm: the fast, hard prey.

A Bembidion-like carabid: bronze-green wing cases with two pale spots, long reddish legs. It
runs on the ant's skeleton and tripod gait, with longer legs than the ant's.
"""

from dataclasses import replace

from hvart.creature.build import Anatomy
from hvart.creature.spec import AntSpec, Ellipsoid, Gait, LegSpec
from hvart.meshgen.insects import beetle_body, insect

BEETLE = AntSpec(
    gaster=Ellipsoid((0, 0.72, 0.74), (0.95, 1.42, 0.5), tilt_deg=-3),
    gaster_joint=(0, -0.45, 0.62),
    pronotum=Ellipsoid((0, -1.02, 0.7), (0.74, 0.5, 0.36)),
    propodeum=Ellipsoid((0, -0.45, 0.55), (0.6, 0.6, 0.28)),
    mesosoma_joint=(0, -0.6, 0.6),
    neck=(0, -1.4, 0.66),
    head=Ellipsoid((0, -1.72, 0.66), (0.46, 0.44, 0.31), tilt_deg=10),
    eye=Ellipsoid((0.4, -1.82, 0.76), (0.13, 0.17, 0.14)),
    glint=Ellipsoid((0.48, -1.93, 0.84), (0.032, 0.032, 0.032)),
    mandible=((0.17, -2.04, 0.54), (0.16, -2.2, 0.5), (0.04, -2.31, 0.48)),
    mandible_radii=(0.07, 0.055, 0.02),
    socket_mouth=(0, -2.34, 0.45),
    scape=((0.24, -2.0, 0.7), (0.55, -2.3, 0.95)),
    scape_radii=(0.045, 0.05),
    funiculus=((0.55, -2.3, 0.95), (0.95, -2.65, 1.0), (1.3, -2.85, 0.85), (1.6, -2.95, 0.65)),
    funiculus_radii=(0.045, 0.05, 0.05, 0.035),
    legs=(
        LegSpec("front", (0.4, -1.05, 0.5), (0.62, -1.15, 0.4), (1.35, -1.85, 0.0),
                femur=0.95, tibia=1.05, femur_radius=0.1, tibia_radius=0.055, phase=0.0),
        LegSpec("mid", (0.45, -0.45, 0.48), (0.75, -0.4, 0.38), (1.85, -0.1, 0.0),
                femur=1.0, tibia=1.15, femur_radius=0.1, tibia_radius=0.055, phase=0.5),
        LegSpec("hind", (0.42, 0.0, 0.48), (0.72, 0.2, 0.36), (1.65, 1.6, 0.0),
                femur=1.2, tibia=1.5, femur_radius=0.11, tibia_radius=0.055, phase=0.0),
    ),
    coxa_radius=0.12,
    mesosoma_lod2_radii=(0.7, 0.75, 0.36),
    gait=replace(Gait(), stride=0.62, walk_frames=20),
)


def build(ctx) -> None:
    ctx.creature("prey_beetle", "kis futóbogár", BEETLE, budget=(1800, 600, 140),
                 clips=("idle", "walk"),
                 anatomy=Anatomy(mesher=insect("beetle", beetle_body), colour="beetle_body"))
