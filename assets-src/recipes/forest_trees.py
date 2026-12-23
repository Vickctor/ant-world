"""The forest's big trees (M7-03a, ADR-0108): pine, oak, beech and birch trunks with their roots.

A trunk's radius is 100 mm above its root flare; the game scales it to the layout's radius and
draws the stem out of the picture. Only the lower 800 mm is modelled: an ant sees no more.
Change a look here, never in the generated .blend.
"""

import math
import random

from hvart.meshgen.primitives import MeshBuilder
from hvart.meshgen.wood import cushions, hash01, lattice, root

RADIUS = 100.0
HEIGHT = 800.0
SEGMENTS = (40, 18, 9)
ROWS = (18, 8, 3)
BUDGET = (4600, 1100, 200)


def build(ctx) -> None:
    ctx.prop("trunk_pine", "erdeifenyő", trunk_pine, "box", "bark_pine", budget=BUDGET)
    ctx.prop("trunk_oak", "kocsánytalan tölgy", trunk_oak, "box", "bark_oak", budget=BUDGET)
    ctx.prop("trunk_beech", "bükk", trunk_beech, "box", "bark_beech", budget=BUDGET)
    ctx.prop("trunk_birch", "nyír", trunk_birch, "box", "bark_birch", budget=BUDGET)


def _rows(lod: int) -> list[float]:
    count = ROWS[lod]
    return [HEIGHT * (k / count) ** 1.5 for k in range(count + 1)]


def _tree(mb: MeshBuilder, lod: int, rng: random.Random, relief, slot: str, roots: int, flare: float,
          root_size: tuple[float, float], uneven: float = 0.5) -> None:
    """A stem that swells into its roots, and the roots running on over the ground."""
    angles = [2 * math.pi * (k + rng.uniform(-0.28, 0.28)) / roots for k in range(roots)]
    lean = rng.uniform(0, 2 * math.pi)

    def radius(angle: float, z: float) -> float:
        lobe = max(0.5 + 0.5 * math.cos(angle - a) if abs(_turn(angle - a)) < math.pi else 0.0
                   for a in angles) ** 10
        swell = math.exp(-z / 45.0)
        return RADIUS * (1 + 0.10 * swell + flare * lobe * math.exp(-z / 60.0)
                         - 0.05 * z / HEIGHT) * (1 + relief(angle, z))

    rows = _rows(lod)
    step = HEIGHT / ROWS[lod]

    def place(angle: float, z: float):
        r = radius(angle, z)
        if 0 < z < HEIGHT:
            # Plates of uneven length: the rings between them do not run level.
            k = round(angle / (2 * math.pi) * SEGMENTS[lod]) % SEGMENTS[lod]
            z += (hash01(k * 1.37, z * 0.011) - 0.5) * min(step, z) * uneven
        off = 9.0 * (z / HEIGHT) ** 2
        return (r * math.cos(angle) + off * math.cos(lean),
                r * math.sin(angle) + off * math.sin(lean), z)

    lattice(mb, rows, SEGMENTS[lod], place, lambda _angle, _z, _face: slot)
    reach, thick = root_size
    for angle in angles:
        root(mb, rng, lod, angle, RADIUS * 0.95, reach * rng.uniform(0.75, 1.25),
             thick * rng.uniform(0.8, 1.15), slot)
    cushions(mb, rng, lod, 9, RADIUS * 1.25, RADIUS * 2.0)
    mb.flatten_below(mb.bm.faces, 0.0)


def _turn(angle: float) -> float:
    return (angle + math.pi) % (2 * math.pi) - math.pi


def trunk_pine(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A Scots pine: thick plates split by dark furrows."""
    def relief(angle: float, z: float) -> float:
        return 0.02 * math.sin(5 * angle + z / 90.0) + 0.012 * hash01(round(angle * 4), z // 90)

    _tree(mb, lod, rng, relief, "bark_pine_light", 6, 0.45, (150.0, 27.0))


def trunk_oak(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """An old oak: a fluted stem of grey-brown bark on heavy roots."""
    def relief(angle: float, z: float) -> float:
        return 0.035 * math.sin(7 * angle + 0.6 * math.sin(z / 110.0)) + 0.015 * math.sin(z / 60.0)

    _tree(mb, lod, rng, relief, "bark_oak", 7, 0.6, (175.0, 32.0))


def trunk_beech(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A beech: smooth silver-grey bark on long flat roots."""
    def relief(angle: float, z: float) -> float:
        return 0.02 * math.sin(3 * angle + 0.7) + 0.008 * math.sin(z / 33.0 + 2 * angle)

    _tree(mb, lod, rng, relief, "bark_beech", 7, 0.75, (190.0, 25.0), uneven=0.2)


def trunk_birch(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A birch: white bark; the game draws its level scars and its split, dark foot."""
    def relief(angle: float, z: float) -> float:
        return 0.05 * math.sin(6 * angle) * math.exp(-z / 130.0)

    _tree(mb, lod, rng, relief, "bark_birch", 5, 0.4, (125.0, 20.0), uneven=0.2)
