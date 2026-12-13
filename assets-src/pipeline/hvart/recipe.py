"""What a recipe declares, and the steps that turn it into pipeline output.

A recipe module (assets-src/recipes/<asset>.py) has a `build(ctx)` function that declares its
items on the `RecipeContext`: props with a mesh builder per level of detail, or textures. The
context then validates, exports, saves the .blend, renders the preview sheet and returns the
result that the Node side merges into assets-src/manifest.json.
"""

import random
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

import bpy

from . import env, export, materials, palette, preview, validate
from .meshgen.primitives import MeshBuilder

PropBuilder = Callable[[MeshBuilder, int, random.Random], None]
"""Adds a prop's parts to the builder for one level of detail (0 = most detailed)."""

PLACEHOLDER_SHAPES = ("box", "ellipsoid")
DEFAULT_TRIANGLE_BUDGET = (900, 300, 100)


@dataclass(frozen=True)
class Paths:
    raw: Path
    previews: Path
    blend: Path


@dataclass
class _Prop:
    item_id: str
    label: str
    builder: PropBuilder
    placeholder: str
    colour_slot: str
    budget: tuple[int, int, int]
    lods: list[bpy.types.Object] = field(default_factory=list)
    triangles: list[int] = field(default_factory=list)


@dataclass
class _Texture:
    item_id: str
    label: str
    writer: Callable[[Path], None]
    filter: str


class RecipeContext:
    def __init__(self, asset_id: str, paths: Paths) -> None:
        self.asset_id = asset_id
        self.paths = paths
        self._props: list[_Prop] = []
        self._textures: list[_Texture] = []

    def prop(self, item_id: str, label: str, builder: PropBuilder, placeholder: str,
             colour_slot: str, budget: tuple[int, int, int] = DEFAULT_TRIANGLE_BUDGET) -> None:
        """Declares a prop: three levels of detail from one builder, plus its placeholder.

        `label` is for the preview sheet only; the game's texts live in src/ui/i18n.
        """
        if placeholder not in PLACEHOLDER_SHAPES:
            raise env.PipelineError(f"{item_id}: placeholder must be one of {PLACEHOLDER_SHAPES}")
        if colour_slot not in palette.SLOTS:
            raise env.PipelineError(f"{item_id}: unknown palette slot {colour_slot}")
        self._props.append(_Prop(item_id, label, builder, placeholder, colour_slot, budget))

    def texture(self, item_id: str, label: str, writer: Callable[[Path], None],
                filter: str = "linear") -> None:
        """Declares a texture; `filter` is `nearest` for colour cells, `linear` otherwise."""
        if filter not in ("nearest", "linear"):
            raise env.PipelineError(f"{item_id}: filter must be nearest or linear")
        self._textures.append(_Texture(item_id, label, writer, filter))

    # -- the pipeline steps --------------------------------------------------------------------

    def finish(self) -> dict:
        items: dict[str, dict] = {}
        outputs: dict[str, str] = {}
        for texture in self._textures:
            path = self.paths.raw / f"{texture.item_id}.png"
            texture.writer(path)
            outputs[f"texture:{texture.item_id}"] = str(path)
            items[texture.item_id] = {"kind": "texture", "label": texture.label,
                                      "filter": texture.filter}
        if self._props:
            outputs.update(self._finish_props(items))
        return {"asset": self.asset_id, "outputs": outputs, "items": items}

    def _finish_props(self, items: dict[str, dict]) -> dict[str, str]:
        material = materials.palette_material()
        exported: list[bpy.types.Object] = []
        for prop in self._props:
            collection = env.new_collection(prop.item_id)
            for level in range(validate.LOD_COUNT):
                builder = MeshBuilder()
                prop.builder(builder, level, env.rng_for(f"{self.asset_id}/{prop.item_id}/{level}"))
                builder.rest_on_ground()
                obj = builder.to_object(f"{prop.item_id}_LOD{level}", material, collection)
                prop.lods.append(obj)
            prop.triangles = validate.check_prop(prop.item_id, prop.lods, prop.budget)
            exported.extend(prop.lods)
            env.log(f"{prop.item_id}: {' / '.join(str(t) for t in prop.triangles)} háromszög")

        model = self.paths.raw / f"{self.asset_id}.glb"
        export.export_glb(model, exported)
        blend = self.paths.blend / f"{self.asset_id}.blend"
        env.save_generated_blend(blend)

        sheet = self.paths.previews / f"{self.asset_id}.png"
        preview.prop_sheet(sheet, [preview.SheetRow(p.item_id, p.label, p.lods, p.triangles)
                                   for p in self._props])

        for prop in self._props:
            x, y, z = prop.lods[0].dimensions
            size = [round(x, 3), round(z, 3), round(y, 3)]  # glTF axes: x, up, forward
            items[prop.item_id] = {
                "kind": "prop",
                "label": prop.label,
                "triangles": prop.triangles,
                "placeholder": {
                    "shape": prop.placeholder,
                    "size": size,
                    "color": palette.hex_of(prop.colour_slot),
                },
            }
        return {"model": str(model), "preview": str(sheet), "blend": str(blend)}
