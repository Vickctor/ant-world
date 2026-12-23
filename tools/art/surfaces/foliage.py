"""The foliage atlas (MR-04, ADR-0116): `assets-src/scans/foliage.webp`.

    python3 tools/art/surfaces/foliage.py        (needs numpy, Pillow and cwebp)

4 columns by 8 rows of 256 px tiles. A row is one kind of leaf; its columns are two single
leaves and two sprays of many, for plants seen from farther away. A leaf's foot is at the top of
its tile, its tip at the bottom. The channels are numbers, not colours:

    red    the leaf's own light and dark (128: the mean): the palette gives the colour
    green  where the leaf is
    blue   how much light shines through it (little at the veins)

The oval and the lobed leaves are cut out of the CC0 scans beside the atlas; the others are drawn.
"""

from __future__ import annotations

import math
import random
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SCANS = Path(__file__).resolve().parents[3] / "assets-src" / "scans"
TILE = 256
COLUMNS, ROWS = 4, 8
PAD = 7
DRAWN = 4
"""The drawn leaves are made this many times larger, then scaled down."""

Leaf = np.ndarray
"""TILE × TILE × 3: tone, mask, light, 0 … 1; the foot in the top middle."""


def fit(rgba: Image.Image) -> Image.Image:
    """The leaf, cropped to its outline, filling a tile."""
    box = rgba.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox()
    side = TILE - 2 * PAD
    out = Image.new("RGBA", (TILE, TILE), (0, 0, 0, 0))
    out.paste(rgba.crop(box).resize((side, side), Image.LANCZOS), (PAD, PAD))
    return out


def scanned(name: str, grid: int, col: int, row: int, turn: int) -> Leaf:
    """One leaf of a scan of `grid` × `grid`, turned so that its foot is on top."""
    sheet = Image.open(Path(__file__).parent / f"{name}.webp").convert("RGBA")
    step = sheet.width / grid
    cell = sheet.crop((round(col * step), round(row * step), round((col + 1) * step),
                       round((row + 1) * step)))
    tile = np.asarray(fit(cell.rotate(turn, expand=True))).astype(float) / 255
    mask = tile[..., 3]
    light = tile[..., :3] @ np.array([0.3, 0.59, 0.11])
    mean = (light * mask).sum() / mask.sum()
    tone = np.clip(0.5 * (light / mean) ** 1.25, 0, 1)
    veins = np.clip((light - soft(light, 5)) * 9, 0, 1)
    return np.dstack([tone, mask, 0.85 - 0.6 * veins])


def soft(channel: np.ndarray, radius: float) -> np.ndarray:
    image = Image.fromarray((channel * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius))
    return np.asarray(image).astype(float) / 255


class Pen:
    """Draws one leaf, larger, in tile coordinates 0 … 1 (x across, y from the foot)."""

    def __init__(self, seed: str) -> None:
        self.rng = random.Random(seed)
        side = TILE * DRAWN
        self.layers = [Image.new("L", (side, side), start) for start in (128, 0, 200)]
        self.pens = [ImageDraw.Draw(layer) for layer in self.layers]

    def polygon(self, points, tone: float) -> None:
        at = [self._at(p) for p in points]
        self.pens[0].polygon(at, fill=round(255 * tone))
        self.pens[1].polygon(at, fill=255)

    def line(self, points, width: float, tone: float, light: float | None = None,
             cut: bool = True) -> None:
        at = [self._at(p) for p in points]
        px = max(1, round(width * TILE * DRAWN))
        self.pens[0].line(at, fill=round(255 * tone), width=px, joint="curve")
        if cut:
            self.pens[1].line(at, fill=255, width=px, joint="curve")
        if light is not None:
            self.pens[2].line(at, fill=round(255 * light), width=px, joint="curve")

    def leaf(self, blur: float = 0.6) -> Leaf:
        side = (TILE, TILE)
        done = [np.asarray(layer.filter(ImageFilter.GaussianBlur(blur * DRAWN)).resize(side,
                Image.LANCZOS)).astype(float) / 255 for layer in (self.layers[0], self.layers[2])]
        mask = np.asarray(self.layers[1].resize(side, Image.LANCZOS)).astype(float) / 255
        mottle = grain(self.rng.random(), 14) * 0.1 + grain(self.rng.random(), 4) * 0.07
        return np.dstack([np.clip(done[0] + mottle, 0, 1), mask, done[1]])

    def _at(self, point) -> tuple[float, float]:
        inner = 1 - 2 * PAD / TILE
        scale = TILE * DRAWN
        return ((PAD / TILE + point[0] * inner) * scale, (PAD / TILE + point[1] * inner) * scale)


def grain(seed: float, radius: float) -> np.ndarray:
    """Soft noise, −1 … 1."""
    noise = np.random.default_rng(int(seed * 1e9)).random((TILE, TILE))
    smooth = soft(noise, radius)
    return np.clip((smooth - smooth.mean()) / (3 * smooth.std()), -1, 1)


# -- the drawn leaves ----------------------------------------------------------------------------


def needles(seed: str) -> Leaf:
    """A pine shoot: long needles in pairs along a thin twig, leaning to its tip."""
    pen = Pen(seed)
    rng = pen.rng
    pen.line([(0.5, 0), (0.5, 0.62)], 0.02, 0.36, 0.1)
    for k in range(96):
        t = 0.03 + 0.62 * k / 95
        side = 1 if k % 2 else -1
        lean = rng.uniform(0.45, 1.3) * (1.1 - 0.75 * t)
        length = rng.uniform(0.4, 0.5) * (1 - 0.25 * t)
        x, y = 0.5, t
        tip = (x + side * math.sin(lean) * length, y + math.cos(lean) * length)
        middle = ((x + tip[0]) / 2 + side * 0.012, (y + tip[1]) / 2 - 0.012)
        pen.line([(x, y), middle, tip], 0.0085, rng.uniform(0.38, 0.66), 0.6)
    return pen.leaf(0.3)


def frond(seed: str) -> Leaf:
    """A fern's frond: leaflets on both sides of its stalk, each cut into teeth."""
    pen = Pen(seed)
    rng = pen.rng
    count = 19
    for k in range(count):
        t = 0.06 + 0.92 * (k + 0.5) / count
        reach = 0.48 * math.sin(math.pi * min(1, 0.22 + 0.78 * t) ** 0.9) ** 0.8 + 0.015
        for side in (-1, 1):
            tone = rng.uniform(0.42, 0.56)
            foot = (0.5, t)
            tip = (0.5 + side * reach, min(1.0, t + 0.1 * reach + 0.012))
            wide = 0.025
            edge = [foot]
            teeth = 9
            for i in range(1, teeth):
                s = i / teeth
                w = wide * (1 - s) ** 0.6 * (1.15 if i % 2 else 0.62)
                edge.append((foot[0] + (tip[0] - foot[0]) * s, foot[1] + (tip[1] - foot[1]) * s + w))
            back = [(x, 2 * (foot[1] + (tip[1] - foot[1]) * i / teeth) - y)
                    for i, (x, y) in enumerate(edge)][::-1]
            pen.polygon([*edge, tip, *back], tone)
            pen.line([foot, tip], 0.004, tone * 1.25, 0.35, cut=False)
    pen.line([(0.5, 0), (0.5, 0.97)], 0.012, 0.62, 0.2)
    return pen.leaf()


def lobes(seed: str, tips) -> Leaf:
    """A maple's leaf: pointed lobes round the place where the stalk joins."""
    pen = Pen(seed)
    hub = (0.5, 0.3)
    outline = []
    for i, (angle, reach) in enumerate(tips):
        after = tips[(i + 1) % len(tips)]
        for bit, far in ((-0.26, 0.74), (-0.15, 0.72), (-0.12, 0.87), (0, 1.0), (0.12, 0.87),
                         (0.15, 0.72), (0.26, 0.74)):
            outline.append(polar(hub, angle + bit, reach * far))
        gap = (after[0] + (2 * math.pi if after[0] < angle else 0) + angle) / 2
        outline.append(polar(hub, gap, 0.62 * min(reach, after[1])))
    pen.polygon([(clip(x), clip(y)) for x, y in outline], 0.5)
    for angle, reach in tips:
        end = polar(hub, angle, reach * 0.95)
        pen.line([hub, (clip(end[0]), clip(end[1]))], 0.008, 0.68, 0.3, cut=False)
        for s in (0.35, 0.55, 0.72):
            root = polar(hub, angle, reach * s)
            for turn in (-0.7, 0.7):
                pen.line([root, polar(root, angle + turn, reach * 0.17)], 0.0035, 0.6, 0.45,
                         cut=False)
    pen.line([(0.5, 0), hub], 0.013, 0.6, 0.15)
    return pen.leaf()


def polar(at, angle: float, far: float) -> tuple[float, float]:
    """`angle` 0 points to the tip (down the tile), growing to the right."""
    return (at[0] + math.sin(angle) * far, at[1] + math.cos(angle) * far)


def clip(value: float) -> float:
    return min(1.0, max(0.0, value))


def lance(seed: str) -> Leaf:
    """A dandelion's leaf: narrow at its foot, with backward teeth, a pale middle vein."""
    pen = Pen(seed)
    rng = pen.rng
    right, left = [], []
    teeth = 7
    for k in range(teeth):
        t = 0.1 + 0.62 * k / teeth
        wide = 0.2 + 0.27 * (k + 1) / teeth
        for edge, side in ((right, 1), (left, -1)):
            shift = rng.uniform(-0.015, 0.015)
            edge.append((0.5 + side * wide * rng.uniform(0.86, 1.0), t + shift))
            edge.append((0.5 + side * wide * 0.42, t + 0.05 + shift))
    crown = [(0.5 + 0.46 * math.cos(a), 0.78 + 0.22 * math.sin(a))
             for a in np.linspace(-0.4, math.pi / 2, 9)]
    outline = [(0.53, 0), *right, *crown, *[(1 - x, y) for x, y in reversed(crown)],
               *reversed(left), (0.47, 0)]
    pen.polygon(outline, 0.48)
    pen.line([(0.5, 0), (0.5, 0.96)], 0.05, 0.78, 0.25, cut=False)
    for k in range(9):
        t = 0.2 + 0.075 * k
        for side in (-1, 1):
            pen.line([(0.5, t), (0.5 + side * 0.3, t + 0.07)], 0.006, 0.6, 0.4, cut=False)
    return pen.leaf()


def petal(seed: str) -> Leaf:
    """A flower's petal: round, faintly lined, its foot darker."""
    pen = Pen(seed)
    outline = [(0.5 + (0.05 + 0.44 * math.sin(math.pi * t ** 1.5) ** 0.7) * side, t)
               for side, ts in ((1, np.linspace(0, 1, 24)), (-1, np.linspace(1, 0, 24)))
               for t in ts]
    pen.polygon(outline, 0.5)
    for k in range(7):
        x = 0.5 + (k - 3) * 0.1
        pen.line([(0.5, 0), (x, 0.85)], 0.006, 0.42, 0.6, cut=False)
    leaf = pen.leaf(1.2)
    leaf[..., 0] *= np.linspace(0.8, 1.08, TILE)[:, None]
    return leaf


def tuft(seed: str) -> Leaf:
    """Moss: a brush of short shoots from one foot."""
    pen = Pen(seed)
    rng = pen.rng
    for k in range(46):
        x = rng.uniform(0.08, 0.92)
        height = (0.55 + 0.45 * math.sin(math.pi * x)) * rng.uniform(0.55, 1.0)
        lean = (x - 0.5) * 0.35 + rng.uniform(-0.08, 0.08)
        tone = 0.28 + 0.4 * k / 46
        steps = 9
        spine = [(clip(x + lean * (s / steps) ** 1.5), height * s / steps) for s in range(steps + 1)]
        pen.line(spine, 0.012, tone, 0.5)
        for s in range(2, steps + 1):
            px, py = spine[s]
            for side in (-1, 1):
                pen.line([(px, py - 0.03), (clip(px + side * 0.035), clip(py + 0.012))], 0.009,
                         tone * rng.uniform(0.95, 1.25), 0.8)
    return pen.leaf(0.3)


# -- the sprays ----------------------------------------------------------------------------------


def spray(leaves: list[Leaf], seed: str, count: int, size: float, wide: float) -> Leaf:
    """Many leaves on a forked twig, the lower ones in the shade of the upper ones."""
    rng = random.Random(seed)
    out = np.zeros((TILE, TILE, 3))
    out[..., 0] = 0.4
    out[..., 2] = 0.7
    twigs = Pen(f"{seed} twigs")
    feet = []
    for k in range(count):
        t = (k + 0.6) / count
        side = 1 if k % 2 else -1
        # The leaves' tips stay in the tile: a foot is as far from its edge as a leaf is long.
        room = 0.5 - size * 0.62
        reach = room * math.sin(math.pi * min(0.9, 0.25 + 0.7 * t)) * rng.random() ** 0.6
        foot = (0.5 + side * reach, 0.04 + (0.94 - size * 1.1) * t)
        twigs.line([(0.5, foot[1] * 0.85), foot], 0.012, 0.3, 0.1)
        feet.append((foot, side * rng.uniform(0.1, 1.15) * (1.1 - 0.8 * t), rng.random()))
    twigs.line([(0.5, 0), (0.5, 0.9 - size)], 0.02, 0.3, 0.1)
    lay(out, twigs.leaf(0.3), 1.0)
    for i, (foot, turn, roll) in enumerate(sorted(feet, key=lambda f: f[2])):
        shade = 0.62 + 0.45 * i / max(1, count - 1)
        lay(out, placed(leaves[i % len(leaves)], foot, turn, size * (0.8 + 0.35 * roll), wide), shade)
    fade = np.clip(np.minimum(np.arange(TILE), np.arange(TILE)[::-1]) / PAD - 0.4, 0, 1)
    out[..., 1] *= np.minimum(fade[:, None], fade[None, :])
    return out


def placed(leaf: Leaf, foot, turn: float, size: float, wide: float) -> Leaf:
    """`leaf` at `size` of the tile, its foot at `foot`, turned by `turn` from pointing down."""
    c, s = math.cos(turn), math.sin(turn)
    fx, fy = foot[0] * TILE, foot[1] * TILE
    # Output pixel → the leaf's own pixel.
    back = (c / (size * wide), -s / (size * wide), TILE / 2 - (c * fx - s * fy) / (size * wide),
            s / size, c / size, -(s * fx + c * fy) / size)
    image = Image.fromarray((leaf * 255).astype(np.uint8))
    turned = image.transform((TILE, TILE), Image.AFFINE, back, Image.BICUBIC)
    return np.asarray(turned).astype(float) / 255


def lay(out: np.ndarray, leaf: Leaf, shade: float) -> None:
    mask = np.clip(leaf[..., 1:2] * 1.5 - 0.25, 0, 1)
    rim = np.clip(soft(leaf[..., 1], 3) * 1.3, 0, 1)[..., None]
    out[..., :1] *= 1 - 0.35 * rim * (1 - mask)
    out[..., :1] = out[..., :1] * (1 - mask) + leaf[..., :1] * shade * mask
    out[..., 2:] = out[..., 2:] * (1 - mask) + leaf[..., 2:] * mask
    out[..., 1:2] = np.maximum(out[..., 1:2], leaf[..., 1:2])


def bled(leaf: Leaf) -> Leaf:
    """The leaf's tone and light spread past its edge, so no dark rim shows from afar."""
    mask = leaf[..., 1]
    solid = np.clip(mask * 2 - 1, 0, 1)
    out = leaf.copy()
    for channel in (0, 2):
        filled = leaf[..., channel] * solid
        weight = solid.copy()
        for radius in (2, 5, 12, 40):
            wide_w = soft(solid, radius)
            wide = soft(leaf[..., channel] * solid, radius)
            gap = np.clip(1 - weight, 0, 1)
            filled += gap * np.where(wide_w > 0.02, wide / np.maximum(wide_w, 0.02), 0)
            weight += gap * (wide_w > 0.02)
        out[..., channel] = np.where(weight > 0, filled / np.maximum(weight, 1e-3), 0.5)
    return out


def atlas() -> np.ndarray:
    maple = [(0.0, 0.68), (0.95, 0.52), (1.95, 0.36), (4.33, 0.36), (5.33, 0.52)]
    maple_b = [(0.06, 0.66), (0.88, 0.5), (1.85, 0.38), (4.25, 0.33), (5.4, 0.53)]
    # Per row: the two leaves, then a spray's leaves, their size and width.
    rows = [
        ([scanned("leaves_024", 3, 1, 0, 180), scanned("leaves_024", 3, 0, 1, 180)], 34, 0.3, 0.72),
        ([scanned("leaves_030", 4, 1, 0, 90), scanned("leaves_030", 4, 2, 2, 90)], 26, 0.38, 0.62),
        ([needles("needle a"), needles("needle b")], 15, 0.46, 0.8),
        ([frond("fern a"), frond("fern b")], 9, 0.62, 0.42),
        ([lobes("maple a", maple), lobes("maple b", maple_b)], 18, 0.36, 1.0),
        ([lance("lance a"), lance("lance b")], 11, 0.6, 0.34),
        ([petal("petal a"), petal("petal b")], 22, 0.22, 0.8),
        ([tuft("moss a"), tuft("moss b")], 14, 0.42, 1.0),
    ]
    sheet = np.zeros((ROWS * TILE, COLUMNS * TILE, 3))
    for row, (pair, count, size, wide) in enumerate(rows):
        tiles = [*pair, *(spray(pair, f"spray {row} {k}", count, size, wide) for k in range(2))]
        for col, tile in enumerate(tiles):
            sheet[row * TILE:(row + 1) * TILE, col * TILE:(col + 1) * TILE] = bled(tile)
    return sheet


def save(sheet: np.ndarray, path: Path, quality: int) -> None:
    with tempfile.TemporaryDirectory() as scratch:
        png = Path(scratch) / "sheet.png"
        Image.fromarray((np.clip(sheet, 0, 1) * 255).astype(np.uint8)).save(png)
        subprocess.run(["cwebp", "-quiet", "-sharp_yuv", "-q", str(quality), str(png), "-o",
                        str(path)], check=True)


if __name__ == "__main__":
    save(atlas(), SCANS / "foliage.webp", 88)
