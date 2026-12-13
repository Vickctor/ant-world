"""The shared colour palette texture; the slots and their colours live in hvart/palette.py."""

from hvart import palette


def build(ctx) -> None:
    ctx.texture("palette", "színpaletta", palette.write_png, filter="nearest")
