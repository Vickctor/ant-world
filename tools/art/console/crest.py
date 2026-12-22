"""Cuts the console's low soil edge out of mound.webp (ADR-0105, M5-02j).

crest.webp: the flat parts with their grass, joined into a strip that repeats without a seam.
hill.webp: the mound alone, its two sides fading out, set small in the middle of the strip.
"""

from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
OUT = HERE / '../../../src/ui/assets/console'
TOP = 34  # nothing is drawn above this row
JOIN = 70  # px two parts fade over each other


def load():
    pixels = np.asarray(Image.open(HERE / 'mound.webp').convert('RGBA')).astype(np.float64) / 255
    pixels = pixels[TOP:].copy()
    pixels[..., :3] *= pixels[..., 3:]  # premultiplied, so transparent edges blend right
    return pixels


def join(a, b):
    ramp = np.linspace(0, 1, JOIN)[None, :, None]
    middle = a[:, -JOIN:] * (1 - ramp) + b[:, :JOIN] * ramp
    return np.concatenate([a[:, :-JOIN], middle, b[:, JOIN:]], axis=1)


def save(pixels, name):
    out = pixels.copy()
    alpha = np.maximum(out[..., 3:], 1e-6)
    out[..., :3] = np.where(out[..., 3:] > 0, out[..., :3] / alpha, 0)
    image = Image.fromarray((np.clip(out, 0, 1) * 255).round().astype(np.uint8))
    image.save(OUT / name, quality=86, method=6)
    print(name, image.size)


def main():
    pixels = load()
    strip = join(pixels[:, 130:760], pixels[:, 1410:1690])
    # The strip's end fades into its own beginning.
    ring = join(strip, strip[:, :JOIN])
    save(ring[:, JOIN:], 'crest.webp')
    hill = pixels[:, 760:1290].copy()
    fade = np.minimum(1, np.minimum(np.arange(530), np.arange(530)[::-1]) / 60)
    save(hill * fade[None, :, None], 'hill.webp')


main()
