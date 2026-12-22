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
SEGMENTS = (32, 16, 8)
ROWS = (17, 8, 3)
BUDGET = (3600, 800, 160)


def build(ctx) -> None:
    ctx.prop("trunk_pine", "erdeifenyő", trunk_pine, "box", "bark_pine", budget=BUDGET)
    ctx.prop("trunk_oak", "kocsánytalan tölgy", trunk_oak, "box", "bark_oak", budget=BUDGET)
    ctx.prop("trunk_beech", "bükk", trunk_beech, "box", "bark_beech", budget=BUDGET)
    ctx.prop("trunk_birch", "nyír", trunk_birch, "box", "bark_birch", budget=BUDGET)


def _rows(lod: int) -> list[float]:
    count = ROWS[lod]
    return [HEIGHT * (k / count) ** 1.5 for k in range(count + 1)]


def _tree(mb: MeshBuilder, lod: int, rng: random.Random, relief, slot, roots: int, flare: float,
          root_size: tuple[float, float], bark: tuple[str, str], mossy: float,
          uneven: float = 0.75) -> None:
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

    lattice(mb, rows, SEGMENTS[lod], place, slot)
    reach, thick = root_size
    for angle in angles:
        root(mb, rng, lod, angle, RADIUS * 0.95, reach * rng.uniform(0.75, 1.25),
             thick * rng.uniform(0.8, 1.15), bark, mossy)
    cushions(mb, rng, lod, 9, RADIUS * 1.25, RADIUS * 2.0)
    mb.flatten_below(mb.bm.faces, 0.0)


def _turn(angle: float) -> float:
    return (angle + math.pi) % (2 * math.pi) - math.pi


def _moss_foot(angle: float, z: float, reach: float) -> str | None:
    """Moss climbs the shady side of a trunk's foot."""
    shade = 0.5 + 0.5 * math.cos(angle - 1.9)
    if hash01(angle * 3, z * 0.05) * reach * (0.25 + shade) > z:
        return "moss_light" if hash01(z, angle) < 0.3 else "moss"
    return None


def trunk_pine(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A Scots pine: thick plates split by dark furrows, orange higher up."""
    def relief(angle: float, z: float) -> float:
        k = round(angle / (2 * math.pi) * SEGMENTS[lod])
        plate = hash01(k // 2, z // 90)
        return (-0.055 if k % 3 == 0 else 0.02 * plate) if lod < 2 else 0.0

    def slot(angle: float, z: float, _face) -> str:
        moss = _moss_foot(angle, z, 90)
        if moss:
            return moss
        k = int(angle / (2 * math.pi) * SEGMENTS[lod])
        roll = hash01(k, z * 0.013)
        if lod < 2 and k % 3 == 0:
            return "bark_pine_dark"
        if z > 330 + 260 * hash01(k * 1.7, 2.0) * (lod < 2):
            return "bark_pine_high" if roll < 0.7 else "bark_pine_light"
        return "bark_pine_light" if roll > 0.66 else "bark_pine"

    _tree(mb, lod, rng, relief, slot, 6, 0.45, (150.0, 27.0), ("bark_pine", "bark_pine_dark"),
          0.35)


def trunk_oak(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """An old oak: deep, winding furrows in grey-brown bark, heavy mossy roots."""
    def relief(angle: float, z: float) -> float:
        if lod == 2:
            return 0.0
        k = round(angle / (2 * math.pi) * SEGMENTS[lod])
        winding = 0.5 * math.sin(z / 60.0 + k)
        return (0.045 if k % 2 == 0 else -0.05) + 0.015 * winding

    def slot(angle: float, z: float, face) -> str:
        moss = _moss_foot(angle, z, 230)
        if moss:
            return moss
        k = int(angle / (2 * math.pi) * SEGMENTS[lod])
        roll = hash01(k * 1.3, z * 0.017)
        if lod == 2:
            return "bark_oak"
        if roll < 0.28:
            return "bark_oak_dark"
        if roll > 0.96:
            return "lichen"
        return "bark_oak_light" if roll > 0.66 else "bark_oak"

    _tree(mb, lod, rng, relief, slot, 7, 0.6, (175.0, 32.0), ("bark_oak", "bark_oak_dark"), 0.6)


def trunk_beech(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A beech: smooth silver-grey bark with faint level lines, long flat roots."""
    def relief(angle: float, z: float) -> float:
        return 0.02 * math.sin(3 * angle + 0.7) + 0.008 * math.sin(z / 33.0 + 2 * angle)

    def slot(angle: float, z: float, _face) -> str:
        moss = _moss_foot(angle, z, 120)
        if moss:
            return moss
        k = int(angle / (2 * math.pi) * SEGMENTS[lod])
        roll = hash01(k // 3, z * 0.021)
        if lod == 2:
            return "bark_beech"
        if lod == 0 and hash01(z * 0.09, k // 3) < 0.05:
            return "bark_beech_dark"
        if roll > 0.93:
            return "lichen"
        return "bark_beech_light" if roll > 0.8 else "bark_beech"

    _tree(mb, lod, rng, relief, slot, 7, 0.75, (190.0, 25.0), ("bark_beech", "bark_beech_dark"),
          0.4, uneven=0.35)


def trunk_birch(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A birch: white bark with black level scars, split and dark at the foot."""
    def relief(angle: float, z: float) -> float:
        k = round(angle / (2 * math.pi) * SEGMENTS[lod])
        rough = math.exp(-z / 130.0)
        return rough * (0.05 if k % 2 == 0 else -0.05) if lod < 2 else 0.0

    def slot(angle: float, z: float, _face) -> str:
        moss = _moss_foot(angle, z, 60)
        if moss:
            return moss
        k = int(angle / (2 * math.pi) * SEGMENTS[lod])
        if hash01(k * 2.1, z * 0.03) < 0.9 * math.exp(-z / 110.0):
            return "bark_birch_dark"
        # A scar runs level over a few faces.
        if lod == 0 and hash01((k + int(z)) // 3, round(z)) < 0.12:
            return "bark_birch_dark"
        return "bark_birch_light" if hash01(k, z) > 0.4 else "bark_birch"

    _tree(mb, lod, rng, relief, slot, 5, 0.4, (125.0, 20.0), ("bark_birch_dark", "bark_oak"), 0.3)
