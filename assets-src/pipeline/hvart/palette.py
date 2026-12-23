"""The shared colour palette: named slots in a grid of flat colour cells (docs/ASSETS.md).

Every model maps its faces onto cell centres, so all assets share one material and one small
texture. A slot's cell never moves once assets use it: moving one changes this file, which makes
every asset stale (sourceHash) and forces a regeneration.

Rows group a family of colours, the columns within a row are its shades. Rows 8–15 are kept free
for the runtime palette rows (species, seasons) of later milestones.
"""

from pathlib import Path

import bpy

GRID = 16
"""Cells per side."""

CELL_PX = 8
"""Pixels per cell side; with nearest filtering and no mipmaps a cell never bleeds."""

SIZE_PX = GRID * CELL_PX

# name: (column, row, sRGB hex)
SLOTS: dict[str, tuple[int, int, str]] = {
    # Food: honeydew, crumbs, seeds, apple
    "honey": (0, 0, "#e3a133"),
    "honey_light": (1, 0, "#f4cf74"),
    "honey_dark": (2, 0, "#b8741f"),
    "biscuit": (3, 0, "#d59a55"),
    "biscuit_light": (4, 0, "#ecc68d"),
    "biscuit_dark": (5, 0, "#a76d36"),
    # Seeds with their oily elaiosome, and an apple slice (M1-05)
    "seed": (6, 0, "#7a4d27"),
    "seed_dark": (7, 0, "#553419"),
    "elaiosome": (8, 0, "#eadfae"),
    "apple_flesh": (9, 0, "#f1e2b4"),
    "apple_flesh_dark": (10, 0, "#d8c58f"),
    "apple_skin": (11, 0, "#b53228"),
    "apple_skin_light": (12, 0, "#d55a3c"),
    # Insects
    "insect_body": (0, 1, "#3d3b42"),
    "insect_body_light": (1, 1, "#615d68"),
    "insect_eye": (2, 1, "#8e3329"),
    "insect_wing": (3, 1, "#cdd6de"),
    "insect_leg": (4, 1, "#29282c"),
    "insect_belly": (5, 1, "#8a7d62"),
    # Soil
    "soil": (0, 2, "#7b5638"),
    "soil_light": (1, 2, "#9c7352"),
    "soil_dark": (2, 2, "#5a3d27"),
    # The forest's bark (M7-03a): furrow, ridge and a lighter plate for each big tree; an old
    # pine's stem turns orange higher up
    "bark_pine_dark": (3, 2, "#3f2c22"),
    "bark_pine": (4, 2, "#6b4a36"),
    "bark_pine_light": (5, 2, "#8a6650"),
    "bark_pine_high": (6, 2, "#b06a3c"),
    "bark_oak_dark": (7, 2, "#37312a"),
    "bark_oak": (8, 2, "#5f574b"),
    "bark_oak_light": (9, 2, "#7d7465"),
    "bark_beech_dark": (10, 2, "#6f716b"),
    "bark_beech": (11, 2, "#8d8f87"),
    "bark_beech_light": (12, 2, "#a8aa9f"),
    "bark_birch_dark": (13, 2, "#35302d"),
    "bark_birch": (14, 2, "#d3cfc3"),
    "bark_birch_light": (15, 2, "#ebe8de"),
    # Stone
    "stone": (0, 3, "#857f77"),
    "stone_light": (1, 3, "#a29c92"),
    "stone_dark": (2, 3, "#625e59"),
    "moss": (3, 3, "#5d6a32"),
    "moss_light": (4, 3, "#7d8b44"),
    # Dead wood (M7-03a): fresh and rotten, a hollow's inside, the bracket fungus, the lichen
    "wood_pale": (5, 3, "#b7935f"),
    "wood_rotten": (6, 3, "#7f5a38"),
    "wood_rotten_dark": (7, 3, "#573a24"),
    "wood_hollow": (8, 3, "#2a1c13"),
    "bracket": (9, 3, "#b98a55"),
    "bracket_rim": (10, 3, "#ead9b4"),
    "lichen": (11, 3, "#a3ad8a"),
    # A stone lying in the shade: the game grows moss on its top (MR-04)
    "stone_shade": (12, 3, "#7d786f"),
    # Midden waste: husks, bits of prey, old soil
    "waste": (0, 4, "#4b3c2d"),
    "waste_light": (1, 4, "#7d6b50"),
    "husk": (2, 4, "#ab9668"),
    # The forest's undergrowth (MR-04): ferns, wild flowers, mushrooms
    "fern": (3, 4, "#567a35"),
    "fern_dark": (4, 4, "#3d5c28"),
    "petal_yellow": (5, 4, "#ecd03e"),
    "petal_blue": (6, 4, "#6c8fe0"),
    "petal_violet": (7, 4, "#a468cf"),
    "petal_red": (8, 4, "#d8523f"),
    "petal_white": (9, 4, "#f1eee6"),
    "petal_orange": (10, 4, "#ef9340"),
    "mushroom_cap": (11, 4, "#95502f"),
    "mushroom_stalk": (12, 4, "#d9cfb6"),
    # Fallen leaves: oak brown, birch yellow, maple orange, each with a darker underside
    "leaf_brown": (0, 5, "#80552f"),
    "leaf_brown_dark": (1, 5, "#5d3d22"),
    "leaf_yellow": (2, 5, "#b8923f"),
    "leaf_yellow_dark": (3, 5, "#8d6f31"),
    "leaf_orange": (4, 5, "#ab5f31"),
    "leaf_orange_dark": (5, 5, "#804624"),
    "leaf_vein": (6, 5, "#d9bd82"),
    # The forest floor (M7-03a): beech copper, dry needles, a pine cone's scales
    "leaf_copper": (7, 5, "#93522f"),
    "leaf_copper_dark": (8, 5, "#6c3a22"),
    "needle_dry": (9, 5, "#9a6233"),
    "needle_dry_light": (10, 5, "#bd8447"),
    "cone": (11, 5, "#74502f"),
    "cone_light": (12, 5, "#9c7446"),
    # Garden plants: leaves, stalks, the dandelion's flower and seed head
    "plant_green": (0, 6, "#4c6f2d"),
    "plant_green_light": (1, 6, "#627f3a"),
    "plant_green_dark": (2, 6, "#375220"),
    "stalk": (3, 6, "#7a9442"),
    "dandelion": (4, 6, "#f2c522"),
    "dandelion_deep": (5, 6, "#dc9b16"),
    "seed_white": (6, 6, "#ebeae2"),
    # Bushes and young trees (for M7-03b, added now: every new slot makes every asset stale)
    "needle_green": (7, 6, "#4a6236"),
    "needle_green_dark": (8, 6, "#33482a"),
    "foliage_oak": (9, 6, "#54702c"),
    "foliage_fruit": (10, 6, "#5e7a37"),
    "foliage_berry": (11, 6, "#436d34"),
    "foliage_pale": (12, 6, "#7c9160"),
    "foliage_red": (13, 6, "#8f4a33"),
    "twig": (14, 6, "#6a5240"),
    "twig_dark": (15, 6, "#40332a"),
    # The young (M2-01): creamy eggs and larvae, a larva's gut showing through its skin, and
    # Lasius niger's pale tan cocoons with the dark spot of the shed larval gut at one end
    "brood": (0, 7, "#efe7d2"),
    "brood_light": (1, 7, "#fbf8ee"),
    "brood_shade": (2, 7, "#d3c7a8"),
    "brood_gut": (3, 7, "#a99267"),
    "cocoon": (4, 7, "#d6bb84"),
    "cocoon_light": (5, 7, "#ead4a3"),
    "cocoon_dark": (6, 7, "#b0915e"),
    "cocoon_spot": (7, 7, "#4f3b28"),
    # Neutral grey for debug shapes
    "neutral": (15, 7, "#bdbdbd"),
    # Ant species rows (8–15): one row per species, one column per body part, in the order of
    # ANT_PARTS (src/view3d/crowd/antColors.ts). The game takes the part from the column and the
    # species from the instance, so a new species is a new row. Row 8: Lasius niger, the
    # owner's choice of 2026-12-13: blackish brown, slightly lighter legs and antennae.
    "ant_body": (0, 8, "#2b211b"),
    "ant_body_light": (1, 8, "#4a392d"),
    "ant_belly": (2, 8, "#1d1713"),
    "ant_limb": (3, 8, "#5a4434"),
    "ant_eye": (4, 8, "#0f0c0b"),
    "ant_glint": (5, 8, "#f3efe4"),
    "ant_mandible": (6, 8, "#6b4a2f"),
    "ant_joint": (7, 8, "#3b2d23"),
    "ant_marking": (8, 8, "#2b211b"),
}

BARK_SLOTS = tuple(name for name, (col, row, _) in SLOTS.items()
                   if name.startswith("bark_") or name.startswith("twig") or name.startswith("wood_rotten"))
"""On these a place inside the cell is a place on the bark's tile, not on the foliage atlas."""

ANT_PARTS = ("ant_body", "ant_body_light", "ant_belly", "ant_limb", "ant_eye", "ant_glint",
             "ant_mandible", "ant_joint", "ant_marking")
"""Body parts in column order; the ant's UVs point at row 8, the game reads the column. An ant
has no markings: that column is the prey's (MS-08)."""

ANT_SPECIES_ROW = 8

PREY_ROWS: dict[str, tuple[int, tuple[str, ...]]] = {
    # The ants' prey (MS-08): a row per insect, the same columns as the ant's. Rows must match
    # ANT_LOOKS (src/view3d/crowd/antColors.ts).
    "beetle": (9, ("#26312e", "#3b5548", "#171a1b", "#9a6533", "#0c0c0d", "#f3efe4",
                   "#7a4a26", "#5f3d20", "#d0a04a")),
    "nymph": (10, ("#4a3426", "#775238", "#b5653a", "#2b1e19", "#6e1f18", "#f0e4cb",
                   "#8a5a38", "#3a2a22", "#e08a3a")),
    "larva": (11, ("#46546b", "#667897", "#8d9099", "#23262d", "#0c0c0d", "#f3efe4",
                   "#1c1f26", "#2b303a", "#f08a2a")),
    "caterpillar": (12, ("#6b9130", "#86aa45", "#a9b878", "#9a7440", "#17130f", "#f7f3e2",
                         "#6b4a2a", "#8f5f2a", "#dcdc9a")),
    # The wolf spider (MS-11), which hunts the ants: dark brown, a pale band down the back.
    "spider": (13, ("#4b3a2b", "#6b543d", "#8a7558", "#7b6142", "#0b0a0a", "#f3efe4",
                    "#2e2119", "#3a2c20", "#ad9064")),
    # The rare prey (M5-05b): the golden ground beetle, green with a coppery sheen on red legs,
    # and the stag beetle's grub, cream with an orange head.
    "carabus": (14, ("#3f7a2c", "#8fae35", "#1d2417", "#b5532a", "#0c0c0d", "#f7f3e2",
                     "#6b2f1c", "#7d3a20", "#d3b13f")),
    "grub": (15, ("#e3d3ae", "#f1e6cb", "#cbb78c", "#b9712f", "#1a120c", "#f7f3e2",
                  "#3a2114", "#b5652a", "#d8c193")),
}
"""Insect: (row, colours in ANT_PARTS order)."""

ELATER = ("#5a3a2a", "#8a5a3c", "#2a1d17", "#6e4a30", "#0c0c0d", "#f3efe4", "#4a2f20",
          "#3f2a1e", "#a9744a")
"""The click beetle (M5-05b), in ANT_PARTS order. The creatures' rows are full: its colours lie in
the free cells beside the first ones, for its dead body. The living one is drawn on the ground
beetle's row, and the game gives it these colours by its look (ANT_LOOKS)."""

for _insect, (_row, _colours) in PREY_ROWS.items():
    for _part, _colour in zip(ANT_PARTS, _colours, strict=True):
        _column = SLOTS[_part][0]
        SLOTS[f"{_insect}_{_part.removeprefix('ant_')}"] = (_column, _row, _colour)

for _k, (_part, _colour) in enumerate(zip(ANT_PARTS, ELATER, strict=True)):
    SLOTS[f"elater_{_part.removeprefix('ant_')}"] = (9 + _k % 7, 8 + _k // 7, _colour)


def _check_slots() -> None:
    cells = {}
    for name, (col, row, colour) in SLOTS.items():
        if not (0 <= col < GRID and 0 <= row < GRID):
            raise ValueError(f"palette slot {name} is outside the {GRID}x{GRID} grid")
        if (col, row) in cells:
            raise ValueError(f"palette slots {cells[(col, row)]} and {name} share a cell")
        if len(colour) != 7 or not colour.startswith("#"):
            raise ValueError(f"palette slot {name} needs a #rrggbb colour")
        cells[(col, row)] = name


_check_slots()


def hex_of(slot: str) -> str:
    return SLOTS[slot][2]


def rgb_of(slot: str) -> tuple[float, float, float]:
    """sRGB components 0..1 of a slot."""
    colour = SLOTS[slot][2]
    return tuple(int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5))


def uv_for(slot: str) -> tuple[float, float]:
    """The UV of a slot's cell centre, in Blender's convention (v = 0 at the image bottom).

    The glTF exporter flips v, so in the game row 0 is at the top of the texture.
    """
    col, row, _ = SLOTS[slot]
    return ((col + 0.5) / GRID, 1.0 - (row + 0.5) / GRID)


def uv_in(slot: str, x: float, y: float) -> tuple[float, float]:
    """The UV of a place inside a slot's cell (MR-04), 0 … 1 from its left and top: the cell gives
    the colour, the place a spot on the foliage atlas or on the bark's tile. The very middle
    means neither: a plain face (`uv_for`)."""
    col, row, _ = SLOTS[slot]
    return ((col + x) / GRID, 1.0 - (row + y) / GRID)


def image() -> bpy.types.Image:
    """The palette as an in-memory sRGB image (built once per Blender session)."""
    existing = bpy.data.images.get("palette")
    if existing is not None:
        return existing
    img = bpy.data.images.new("palette", SIZE_PX, SIZE_PX, alpha=False)
    pixels = [0.5, 0.5, 0.5, 1.0] * (SIZE_PX * SIZE_PX)
    for name, (col, row, _) in SLOTS.items():
        r, g, b = rgb_of(name)
        top = row * CELL_PX
        for py in range(top, top + CELL_PX):
            blender_row = SIZE_PX - 1 - py
            for px in range(col * CELL_PX, (col + 1) * CELL_PX):
                i = (blender_row * SIZE_PX + px) * 4
                pixels[i:i + 4] = (r, g, b, 1.0)
    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def write_png(path: Path) -> None:
    """Writes the palette as a lossless sRGB PNG; unused cells are mid grey."""
    img = image()
    path.parent.mkdir(parents=True, exist_ok=True)
    img.filepath_raw = str(path)
    img.file_format = "PNG"
    img.save()


def bark_image() -> bpy.types.Image:
    """White on the bark's cells, black elsewhere, for the previews."""
    existing = bpy.data.images.get("bark_cells")
    if existing is not None:
        return existing
    img = bpy.data.images.new("bark_cells", GRID, GRID, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    pixels = [0.0, 0.0, 0.0, 1.0] * (GRID * GRID)
    for name in BARK_SLOTS:
        col, row, _ = SLOTS[name]
        at = 4 * ((GRID - 1 - row) * GRID + col)
        pixels[at:at + 3] = [1.0, 1.0, 1.0]
    img.pixels[:] = pixels
    return img
