"""The young (M2-01): an egg, a larva and a pupa in its cocoon, without a rig.

Real millimetres next to a 4 mm Lasius niger worker: an egg about 0.5 mm, a grown larva about
3 mm curled into a C, a cocoon about 4 mm. The game draws one of each young ant in piles on
the brood chamber's floor, a larva grown with its progress. Each builder makes one level of
detail: 0 is the close-up, 2 the far view.
"""

import math
import random

from hvart.meshgen.primitives import MeshBuilder


def build(ctx) -> None:
    ctx.prop("brood_egg", "pete", egg, "ellipsoid", "brood", budget=(70, 32, 8))
    ctx.prop("brood_larva", "lárva", larva, "ellipsoid", "brood", budget=(240, 100, 30))
    ctx.prop("brood_pupa", "báb (gubóban)", pupa, "ellipsoid", "cocoon", budget=(160, 60, 16))


def egg(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """An oval egg about 0.5 mm long, lying on its side, glossy and pale."""
    if lod == 2:
        faces = mb.gem((0.0, 0.0, 0.17), (0.17, 0.26, 0.17), 0, "brood")
    else:
        segments, rings = ((8, 5), (5, 4))[lod]
        faces = mb.ellipsoid((0.0, 0.0, 0.17), (0.17, 0.26, 0.17), segments, rings, "brood")
    mb.paint_by_normal(faces, up="brood_light", side="brood", down="brood_shade")


def larva(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A grown larva about 3 mm along its body, curled into a C on its side: plump in the
    middle, the small head at one end tucked in, the gut a darker shadow through its skin."""
    points = []
    radii = []
    count = (9, 6, 4)[lod]
    for i in range(count):
        t = i / (count - 1)
        # Along a C of about 250° from the head (t = 0) to the tail.
        a = math.radians(-35 + 250 * t)
        points.append((0.62 * math.cos(a), 0.62 * math.sin(a), 0.42))
        # Thin at the head, plumpest past the middle, rounded at the tail.
        radii.append(0.12 + 0.32 * math.sin(math.pi * min(1.0, 0.15 + 0.9 * t)) ** 0.8)
    faces = mb.tube(points, radii, (8, 5, 3)[lod], "brood", smooth=lod == 0)
    mb.paint_by_normal(faces, up="brood_light", side="brood", down="brood_shade")
    mb.flatten_below(faces, 0.0)
    if lod < 2:
        head = points[0]
        mb.ellipsoid((head[0], head[1], head[2] + 0.02), (0.13, 0.13, 0.12), 6, 4, "brood_shade")
        if lod == 0:
            # The gut inside, showing as a darker patch on the upper side of the plump middle.
            a = math.radians(120)
            mb.ellipsoid((0.62 * math.cos(a), 0.62 * math.sin(a), 0.62), (0.2, 0.2, 0.08), 6,
                         4, "brood_gut")


def pupa(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A pupa in its silk cocoon, about 4 mm by 1.6 mm, pale tan and a little rough, with the
    dark spot of the shed larval gut at its back end."""
    if lod == 2:
        faces = mb.gem((0.0, 0.0, 0.7), (0.78, 2.0, 0.74), 0, "cocoon")
    else:
        segments, rings = ((10, 7), (6, 4))[lod]
        faces = mb.ellipsoid((0.0, 0.0, 0.7), (0.78, 2.0, 0.74), segments, rings, "cocoon")
        mb.jitter(faces, (0.03, 0.0)[lod], rng)
    mb.flatten_below(faces, 0.0)
    mb.paint_by_normal(faces, up="cocoon_light", side="cocoon", down="cocoon_dark")
    if lod < 2:
        mb.ellipsoid((0.0, 1.9, 0.72), (0.3, 0.14, 0.3), (6, 4)[lod], (4, 3)[lod], "cocoon_spot")
