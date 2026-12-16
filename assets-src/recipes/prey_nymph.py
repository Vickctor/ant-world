"""A young stink bug nymph (MS-08), about 4.5 mm: the broad, slow prey that backs away.

After the third instar of the brown marmorated stink bug (Halyomorpha halys), whose second and
third instars Lasius niger is known to kill (Bulgarini et al. 2021): a flat shield with toothed
shoulders and an orange-banded edge, no wings yet.
"""

from dataclasses import replace

from hvart.creature.build import Anatomy
from hvart.creature.spec import AntSpec, Ellipsoid, Gait, LegSpec
from hvart.meshgen.insects import insect, nymph_body

NYMPH = AntSpec(
    gaster=Ellipsoid((0, 0.72, 0.74), (1.36, 1.4, 0.42), tilt_deg=-3),
    gaster_joint=(0, -0.4, 0.62),
    pronotum=Ellipsoid((0, -0.82, 0.68), (1.02, 0.62, 0.32), tilt_deg=6),
    mesosoma_joint=(0, -0.5, 0.6),
    neck=(0, -1.3, 0.58),
    head=Ellipsoid((0, -1.55, 0.56), (0.44, 0.46, 0.24), tilt_deg=12),
    eye=Ellipsoid((0.42, -1.5, 0.63), (0.13, 0.14, 0.13)),
    glint=Ellipsoid((0.5, -1.59, 0.71), (0.03, 0.03, 0.03)),
    mandible=((0.05, -1.92, 0.42), (0.04, -1.98, 0.3), (0.03, -1.98, 0.2)),
    mandible_radii=(0.05, 0.04, 0.02),
    socket_mouth=(0, -2.05, 0.3),
    scape=((0.24, -1.9, 0.58), (0.62, -2.3, 0.85)),
    scape_radii=(0.045, 0.05),
    funiculus=((0.62, -2.3, 0.85), (1.0, -2.7, 0.95), (1.3, -3.0, 0.85), (1.45, -3.2, 0.7)),
    funiculus_radii=(0.05, 0.05, 0.065, 0.05),
    legs=(
        LegSpec("front", (0.5, -0.95, 0.5), (0.8, -1.05, 0.42), (1.6, -1.75, 0.0),
                femur=0.9, tibia=1.05, femur_radius=0.085, tibia_radius=0.06, phase=0.0),
        LegSpec("mid", (0.55, -0.4, 0.5), (0.9, -0.38, 0.42), (2.15, -0.15, 0.0),
                femur=1.0, tibia=1.15, femur_radius=0.085, tibia_radius=0.06, phase=0.5),
        LegSpec("hind", (0.5, 0.05, 0.5), (0.85, 0.2, 0.42), (2.0, 1.5, 0.0),
                femur=1.15, tibia=1.4, femur_radius=0.085, tibia_radius=0.06, phase=0.0),
    ),
    mesosoma_lod2_radii=(1.0, 0.7, 0.32),
    gait=replace(Gait(), stride=0.42),
)


def build(ctx) -> None:
    ctx.creature("prey_nymph", "poloskalárva", NYMPH, budget=(1900, 650, 140),
                 clips=("idle", "walk"),
                 anatomy=Anatomy(mesher=insect("nymph", nymph_body), colour="nymph_body"))
