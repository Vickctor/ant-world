"""The bodies of the six-legged prey (MS-08): a ground beetle, a stink bug nymph and a ladybird
larva, on the ant's skeleton; and the rare ones (M5-05b), a golden ground beetle and a click
beetle. Their recipes make the living animals of them, `prey_dead` (MS-09)
the killed ones."""

from dataclasses import replace

from .spec import AntSpec, Ellipsoid, Gait, LegSpec, scaled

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

CARABUS = scaled(replace(
    BEETLE,
    gaster=Ellipsoid((0, 0.85, 0.76), (0.98, 1.6, 0.56), tilt_deg=-3),
    pronotum=Ellipsoid((0, -1.02, 0.7), (0.68, 0.54, 0.36)),
), 1.5)
"""The golden ground beetle, drawn at about 7.5 mm: a third of its real size, like the others."""

ELATER = scaled(replace(
    BEETLE,
    gaster=Ellipsoid((0, 1.0, 0.66), (0.68, 1.85, 0.42), tilt_deg=-2),
    pronotum=Ellipsoid((0, -1.0, 0.66), (0.66, 0.72, 0.36)),
    head=Ellipsoid((0, -1.72, 0.6), (0.4, 0.36, 0.26), tilt_deg=14),
    eye=Ellipsoid((0.34, -1.82, 0.68), (0.1, 0.13, 0.11)),
    glint=Ellipsoid((0.41, -1.9, 0.75), (0.028, 0.028, 0.028)),
    gait=replace(Gait(), stride=0.4, walk_frames=22),
), 1.2)
"""A click beetle: long and narrow, on short steps."""
