"""The bark (MR-04, ADR-0116): `assets-src/scans/bark.webp`, a tile that repeats both ways.

    python3 tools/art/surfaces/bark.py        (needs numpy, Pillow and cwebp)

Long ragged plates split by furrows, cracked across, computed from noise: there is no scanned bark
in the repository yet. The channels are numbers, not colours: red and green the slope across and
along the trunk (128: level), blue the height, dark in the furrows. The palette gives the colour,
src/view3d/gfx/realistic/surfaceTable.ts how deep each kind of bark is.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np

from foliage import SCANS, save

SIZE = 1024


def noise(cells: tuple[int, int], seed: int) -> np.ndarray:
    """Smooth value noise that repeats, −1 … 1: `cells` across and along the tile."""
    grid = np.random.default_rng(seed).uniform(-1, 1, (cells[1], cells[0]))
    y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE
    x, y = x * cells[0], y * cells[1]
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = x - x0, y - y0
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)

    def at(i: np.ndarray, j: np.ndarray) -> np.ndarray:
        return grid[j % cells[1], i % cells[0]]

    top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx
    low = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx
    return top * (1 - fy) + low * fy


def octaves(cells: tuple[int, int], seed: int, count: int) -> np.ndarray:
    total = np.zeros((SIZE, SIZE))
    for k in range(count):
        total += noise((cells[0] * 2 ** k, cells[1] * 2 ** k), seed + k) * 0.5 ** k
    return total / 1.6


def warped(field: np.ndarray, dx: np.ndarray, dy: np.ndarray) -> np.ndarray:
    """`field` read `dx`, `dy` (shares of the tile) away: straight lines turn ragged."""
    y, x = np.mgrid[0:SIZE, 0:SIZE]
    return field[(y + (dy * SIZE)).astype(int) % SIZE, (x + (dx * SIZE)).astype(int) % SIZE]


def gaps(across: int, along: int, squash: float, seed: int) -> np.ndarray:
    """How far each point is from the gap between two long plates, `across` × `along` to a tile:
    0 in the gap, about 1 in the middle."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE
    first = np.full((SIZE, SIZE), 9.0)
    second = np.full((SIZE, SIZE), 9.0)
    for j in range(along):
        for i in range(across):
            sx = (i + 0.5 * (j % 2) + rng.uniform(0.0, 1.0)) / across
            sy = (j + rng.uniform(0.0, 1.0)) / along
            dx, dy = np.abs(x - sx) % 1, np.abs(y - sy) % 1
            far = np.hypot(np.minimum(dx, 1 - dx) * across, np.minimum(dy, 1 - dy) * along * squash)
            second = np.where(far < first, first, np.minimum(second, far))
            first = np.minimum(first, far)
    return second - first


def height() -> np.ndarray:
    dx = 0.03 * octaves((5, 7), 20, 6)
    dy = 0.06 * octaves((13, 5), 30, 5)
    ridge = np.clip(warped(gaps(13, 4, 0.55, 7), dx, dy) / 0.55, 0, 1) ** 0.75
    crack = np.clip(warped(gaps(23, 13, 0.75, 9), dx * 1.3, dy) / 0.3, 0, 1) ** 0.5
    uneven = 0.5 + 0.5 * octaves((11, 5), 40, 3)
    rough = warped(octaves((34, 22), 45, 5), dx, dy)
    fibres = octaves((110, 9), 50, 3)
    body = ridge * (0.5 + 0.2 * uneven + 0.2 * crack) + 0.13 * rough * (0.3 + 0.7 * ridge)
    return np.clip(0.05 + body + 0.06 * fibres, 0, 1)


def main() -> None:
    tall = height()
    depth = 20.0
    slope_x = (np.roll(tall, 1, 1) - np.roll(tall, -1, 1)) / 2 * depth
    slope_y = (np.roll(tall, 1, 0) - np.roll(tall, -1, 0)) / 2 * depth
    length = np.sqrt(slope_x ** 2 + slope_y ** 2 + 1)
    sheet = np.dstack([0.5 + 0.5 * slope_x / length, 0.5 + 0.5 * slope_y / length, tall])
    save(sheet, SCANS / "bark.webp", 82)


if __name__ == "__main__":
    main()
