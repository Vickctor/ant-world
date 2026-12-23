"""Cuts the portraits' animals out of their blue pictures and sets them on scanned ground (MR-07).

First: pnpm test:perf portraits (from the repo's root).
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]
SHOTS = ROOT / 'perf-results/portraits'
SCANS = ROOT / 'assets-src/scans'
OUT = ROOT / 'src/ui/assets/console'
SIZE = (253, 461)
# picture, portrait, ground, the ground's tint, how much of the picture's width the animal fills
PORTRAITS = (
    ('ant_worker', 'portrait_ant', 'forest_ground_04', (0.80, 0.88, 0.52), 0.94),
    ('ant_queen', 'portrait_queen', 'farm_soil', (1.25, 1.05, 0.85), 0.94),
    ('prey_spider', 'portrait_spider', 'forest_ground_04', (1.12, 0.60, 0.44), 0.98),
    ('prey_caterpillar', 'portrait_cat', 'forest_ground_04', (0.80, 0.88, 0.52), 0.94),
)


def cut(shot):
    """How much of each pixel is the animal, and how lit the ground is where it is not."""
    red, green, blue = shot[..., 0], shot[..., 1], shot[..., 2]
    bluish = np.clip((blue - np.maximum(red, green)) / np.maximum(blue, 0.02), 0, 1)
    lit = np.median(blue[:40, -40:])
    own = np.clip(1 - bluish / 0.55, 0, 1)
    return own, np.clip(blue / lit, 0, 1.1)


def middle(own):
    """Only the animal nearest the picture's middle: the coarser ones stand beside it."""
    solid = Image.fromarray(((own > 0.35) * 255).astype(np.uint8)).copy()
    rows, columns = np.where(own > 0.6)
    near = np.argmin((rows - own.shape[0] / 2) ** 2 + (columns - own.shape[1] / 2) ** 2)
    ImageDraw.floodfill(solid, (int(columns[near]), int(rows[near])), 128)
    return np.where(np.asarray(solid) == 128, own, 0)


def main():
    for shot_name, name, ground, tint, share in PORTRAITS:
        shot = np.asarray(Image.open(SHOTS / f'{shot_name}.png').convert('RGB')) / 255.0
        own, light = cut(shot)
        own = middle(own)
        rows, columns = np.where(own > 0.6)
        left, right, top, bottom = columns.min(), columns.max(), rows.min(), rows.max()
        width = max((right - left) / share, (bottom - top) / 0.72 * SIZE[0] / SIZE[1])
        height = width * SIZE[1] / SIZE[0]
        x, y = (left + right - width) / 2, (top + bottom) / 2 - height * 0.52
        box = (x, y, x + width, y + height)

        def piece(plane, fill):
            image = Image.fromarray((np.clip(plane, 0, 1) * 255).astype(np.uint8))
            wide = Image.new(image.mode, (image.width + 2400, image.height + 2400), fill)
            wide.paste(image, (1200, 1200))
            moved = tuple(round(v) + 1200 for v in box)
            return np.asarray(wide.crop(moved).resize(SIZE, Image.LANCZOS)) / 255.0

        mask = piece(own, 0)[..., None]
        shade = piece(light / 1.1, int(255 / 1.1))[..., None] * 1.1
        # Blue light on the edges goes with the ground.
        animal = piece(shot, (0, 0, 0))
        animal[..., 2] = np.minimum(animal[..., 2], np.maximum(animal[..., 0], animal[..., 1]))
        scan = Image.open(SCANS / f'{ground}.webp').convert('RGB')
        scan = scan.resize((760, 760), Image.LANCZOS).crop((200, 100, 200 + SIZE[0], 100 + SIZE[1]))
        soil = np.asarray(scan) / 255.0
        high = np.linspace(-1, 1, SIZE[1])[:, None, None]
        soil = soil * np.array(tint) * shade * (1.12 - 0.5 * high**2)
        picture = animal * mask + soil * (1 - mask)
        out = Image.fromarray((np.clip(picture, 0, 1) * 255).round().astype(np.uint8))
        out.save(OUT / f'{name}.jpg', quality=88)


main()
