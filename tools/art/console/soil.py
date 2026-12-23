"""Paints the console's soil and its edge with the garden's scanned ground (MR-07).

soil.jpg: the console's background. crest.webp, hill.webp: the grains keep their light and
their shape, but lose their flat faces to the scan; the grass stays as it is. Run after crest.py.
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
SCANS = ROOT / 'assets-src/scans'
OUT = ROOT / 'src/ui/assets/console'
BROWN = np.array((0.36, 0.245, 0.155))


def scan(size, tile):
    """The nest's soil as light around 1, repeated over `size`."""
    image = Image.open(SCANS / 'farm_soil.webp').convert('RGB').resize((tile, tile), Image.LANCZOS)
    grey = np.asarray(image).astype(np.float64).mean(axis=2)
    grey /= grey.mean()
    down, across = -(-size[1] // tile), -(-size[0] // tile)
    return np.tile(grey, (down, across))[: size[1], : size[0]]


def soil():
    size = (1920, 346)
    light = scan(size, 640) ** 1.15
    depth = np.linspace(1.12, 0.82, size[1])[:, None]
    picture = BROWN * (light * depth)[..., None]
    Image.fromarray((np.clip(picture, 0, 1) * 255).astype(np.uint8)).save(OUT / 'soil.jpg', quality=84)


def blurred(plane):
    image = Image.fromarray((np.clip(plane, 0, 1) * 255).astype(np.uint8))
    return np.asarray(image.filter(ImageFilter.GaussianBlur(1.3))).astype(np.float64) / 255


def edge(name):
    image = Image.open(OUT / name).convert('RGBA')
    pixels = np.asarray(image).astype(np.float64) / 255
    color, alpha = pixels[..., :3], pixels[..., 3:]
    # Grass is green: more green than red.
    earth = np.clip((color[..., 0] - color[..., 1]) / 0.04 + 0.4, 0, 1)[..., None]
    # Blurred with its cover, so the clear parts beside it neither darken nor lighten it.
    grey = blurred(color.mean(axis=2) * alpha[..., 0]) / np.maximum(blurred(alpha[..., 0]), 0.02)
    light = np.clip(grey / np.median(grey[alpha[..., 0] > 0.9]), 0, 1.5)[..., None]
    grain = scan((image.width, image.height), 220)[..., None] ** 1.3
    painted = BROWN * 1.12 * light**1.25 * grain
    out = np.concatenate([color * (1 - earth) + painted * earth, alpha], axis=2)
    image = Image.fromarray((np.clip(out, 0, 1) * 255).round().astype(np.uint8))
    image.save(OUT / name, quality=88, method=6)


soil()
edge('crest.webp')
edge('hill.webp')
