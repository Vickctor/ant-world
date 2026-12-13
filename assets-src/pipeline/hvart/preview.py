"""Preview sheets (docs/ASSETS.md): what Claude checks before showing an asset to anyone.

A prop sheet has one row per item: front, side, top and three-quarter views, the three levels
of detail with their triangle counts, and a 32 px thumbnail at real size (0.25 mm per pixel for
every prop, so sizes compare across rows), shown 1:1 and enlarged 3×.
"""

import math
import tempfile
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

from . import env, materials

CELL = 10.0
"""World units per sheet cell; every copy is scaled to fit one."""

PX_PER_CELL = 150
LABEL_CELLS = 1.9
THUMB_CELLS = 1.3
HEADER_CELLS = 0.55
THUMB_PX = 32
THUMB_MM = 8.0
"""The thumbnail spans this many millimetres: 0.25 mm per pixel."""

THUMB_ZOOM = 3
PAPER = (0.94, 0.92, 0.86)
INK = (0.17, 0.16, 0.15)

# (label, rotation in degrees, applied Z first, then X)
VIEWS = (
    ("elöl", (0.0, 0.0)),
    ("oldalt", (0.0, 90.0)),
    ("felül", (90.0, 0.0)),
    ("3/4", (25.0, -35.0)),
)
THREE_QUARTER = VIEWS[3][1]


@dataclass(frozen=True)
class SheetRow:
    item_id: str
    label: str
    lods: Sequence[bpy.types.Object]
    triangles: Sequence[int]


def prop_sheet(path: Path, rows: Sequence[SheetRow]) -> None:
    scene = bpy.context.scene
    _stage(scene)
    stage = env.new_collection("preview_stage")
    for collection in bpy.data.collections:
        if collection is not stage:
            collection.hide_render = True

    columns = len(VIEWS) + len(rows[0].lods) if rows else 0
    width_cells = LABEL_CELLS + columns + THUMB_CELLS
    height_cells = HEADER_CELLS + len(rows)
    ink = materials.flat_material("preview_ink", INK, emission=True)

    for c, (label, _) in enumerate(VIEWS):
        _text(stage, ink, label, _cell_x(c), -HEADER_CELLS * CELL * 0.62, 0.32 * CELL)
    for level in range(columns - len(VIEWS)):
        _text(stage, ink, f"LOD{level}", _cell_x(len(VIEWS) + level),
              -HEADER_CELLS * CELL * 0.62, 0.32 * CELL)
    _text(stage, ink, "32 px", (LABEL_CELLS + columns + THUMB_CELLS / 2) * CELL,
          -HEADER_CELLS * CELL * 0.62, 0.26 * CELL)

    for r, row in enumerate(rows):
        centre_z = -(HEADER_CELLS + r + 0.5) * CELL
        reference = row.lods[0]
        fit = 0.74 * CELL / max(max(reference.dimensions), 1e-6)
        for c, (_, rotation) in enumerate(VIEWS):
            _place_copy(stage, reference, rotation, fit, _cell_x(c), centre_z)
        for level, obj in enumerate(row.lods):
            x = _cell_x(len(VIEWS) + level)
            _place_copy(stage, obj, THREE_QUARTER, fit, x, centre_z + 0.08 * CELL)
            _text(stage, ink, f"{row.triangles[level]} △", x, centre_z - 0.42 * CELL, 0.16 * CELL)
        _text(stage, ink, row.label, 0.12 * CELL, centre_z + 0.05 * CELL, 0.2 * CELL, align="LEFT")
        _text(stage, ink, row.item_id, 0.12 * CELL, centre_z - 0.25 * CELL, 0.14 * CELL,
              align="LEFT")

    camera = _camera(scene, width_cells * CELL, (width_cells * CELL / 2, -height_cells * CELL / 2))
    scene.render.resolution_x = round(width_cells * PX_PER_CELL)
    scene.render.resolution_y = round(height_cells * PX_PER_CELL)
    path.parent.mkdir(parents=True, exist_ok=True)
    _render(scene, path)

    with tempfile.TemporaryDirectory() as scratch:
        thumbs = [_thumbnail(scene, stage, row.lods[min(1, len(row.lods) - 1)],
                             Path(scratch) / f"{row.item_id}.png") for row in rows]
        _paste_thumbnails(path, thumbs, columns)
    bpy.data.objects.remove(camera)
    env.log(f"előnézet: {path}")


# -- staging ----------------------------------------------------------------------------------


def _stage(scene: bpy.types.Scene) -> None:
    try:
        scene.render.engine = "BLENDER_EEVEE"
        scene.eevee.taa_render_samples = 16
    except (TypeError, AttributeError):
        scene.render.engine = "BLENDER_WORKBENCH"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.compression = 100
    scene.render.dither_intensity = 0.0
    world = bpy.data.worlds.get("preview") or bpy.data.worlds.new("preview")
    world.use_nodes = True
    background = world.node_tree.nodes["Background"]
    background.inputs["Color"].default_value = (*materials._linear(PAPER), 1.0)
    background.inputs["Strength"].default_value = 1.0
    scene.world = world
    if bpy.data.objects.get("preview_sun") is None:
        light = bpy.data.lights.new("preview_sun", "SUN")
        light.energy = 3.2
        light.angle = math.radians(8)
        sun = bpy.data.objects.new("preview_sun", light)
        sun.rotation_euler = (math.radians(42), 0.0, math.radians(-28))
        scene.collection.objects.link(sun)


def _cell_x(column: int) -> float:
    return (LABEL_CELLS + column + 0.5) * CELL


def _place_copy(stage: bpy.types.Collection, source: bpy.types.Object,
                rotation: tuple[float, float], scale: float, x: float, z: float) -> None:
    copy = source.copy()
    stage.objects.link(copy)
    copy.rotation_mode = "ZXY"
    copy.rotation_euler = (math.radians(rotation[0]), 0.0, math.radians(rotation[1]))
    copy.scale = (scale, scale, scale)
    bpy.context.view_layer.update()
    corners = [copy.matrix_world @ Vector(corner) for corner in copy.bound_box]
    lo = Vector((min(c.x for c in corners), min(c.y for c in corners), min(c.z for c in corners)))
    hi = Vector((max(c.x for c in corners), max(c.y for c in corners), max(c.z for c in corners)))
    middle = (lo + hi) / 2
    copy.location = (x - middle.x, -middle.y, z - middle.z)


def _text(stage: bpy.types.Collection, material: bpy.types.Material, body: str, x: float,
          z: float, size: float, align: str = "CENTER") -> None:
    curve = bpy.data.curves.new(f"label_{body}", "FONT")
    curve.body = body
    curve.size = size
    curve.align_x = align
    curve.align_y = "CENTER"
    curve.materials.append(material)
    label = bpy.data.objects.new(curve.name, curve)
    label.rotation_euler = (math.radians(90), 0.0, 0.0)
    label.location = (x, -CELL, z)
    stage.objects.link(label)


def _camera(scene: bpy.types.Scene, ortho_width: float,
            centre: tuple[float, float]) -> bpy.types.Object:
    data = bpy.data.cameras.new("preview_camera")
    data.type = "ORTHO"
    data.ortho_scale = ortho_width
    data.sensor_fit = "HORIZONTAL"
    data.clip_start = 0.1
    data.clip_end = 1000.0
    camera = bpy.data.objects.new("preview_camera", data)
    camera.location = (centre[0], -200.0, centre[1])
    camera.rotation_euler = (math.radians(90), 0.0, 0.0)
    scene.collection.objects.link(camera)
    scene.camera = camera
    return camera


def _render(scene: bpy.types.Scene, path: Path) -> None:
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


# -- thumbnails -------------------------------------------------------------------------------


def _thumbnail(scene: bpy.types.Scene, stage: bpy.types.Collection, source: bpy.types.Object,
               path: Path) -> np.ndarray:
    """Renders `source` at real size: THUMB_MM across THUMB_PX pixels, three-quarter view."""
    copy = source.copy()
    stage.objects.link(copy)
    copy.rotation_mode = "ZXY"
    copy.rotation_euler = (math.radians(THREE_QUARTER[0]), 0.0, math.radians(THREE_QUARTER[1]))
    copy.location = (-500.0, 0.0, 0.0)
    bpy.context.view_layer.update()
    corners = [copy.matrix_world @ Vector(corner) for corner in copy.bound_box]
    mid_x = (min(c.x for c in corners) + max(c.x for c in corners)) / 2
    mid_z = (min(c.z for c in corners) + max(c.z for c in corners)) / 2
    camera = _camera(scene, THUMB_MM, (mid_x, mid_z))
    scene.render.resolution_x = THUMB_PX
    scene.render.resolution_y = THUMB_PX
    _render(scene, path)
    bpy.data.objects.remove(camera)
    bpy.data.objects.remove(copy)
    return _read_png(path)


def _read_png(path: Path) -> np.ndarray:
    """Pixels as an (h, w, 4) array, top row first."""
    image = bpy.data.images.load(str(path))
    width, height = image.size
    buffer = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(buffer)
    bpy.data.images.remove(image)
    return buffer.reshape(height, width, 4)[::-1]


def _paste_thumbnails(sheet_path: Path, thumbs: Sequence[np.ndarray], columns: int) -> None:
    sheet = _read_png(sheet_path).copy()
    left = round((LABEL_CELLS + columns) * PX_PER_CELL) + 10
    size = THUMB_PX * THUMB_ZOOM
    for r, thumb in enumerate(thumbs):
        top = round((HEADER_CELLS + r + 0.5) * PX_PER_CELL) - size // 2
        sheet[top:top + THUMB_PX, left:left + THUMB_PX] = thumb
        big = np.repeat(np.repeat(thumb, THUMB_ZOOM, axis=0), THUMB_ZOOM, axis=1)
        left_big = left + THUMB_PX + 8
        sheet[top:top + size, left_big:left_big + size] = big
    height, width = sheet.shape[:2]
    image = bpy.data.images.new("preview_sheet", width, height, alpha=True)
    image.pixels.foreach_set(sheet[::-1].ravel())
    image.save_render(str(sheet_path), scene=bpy.context.scene)
    bpy.data.images.remove(image)
