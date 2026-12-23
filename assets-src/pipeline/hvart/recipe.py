"""What a recipe declares, and the steps that turn it into pipeline output.

A recipe module (assets-src/recipes/<asset>.py) has a `build(ctx)` function that declares its
items on the `RecipeContext`: props with a mesh builder per level of detail, textures, or one
rigged creature (the ant: creature/build.py). `build` only declares; the context then builds
(`finish`), or works on an adopted .blend (`adopt`, `finish_adopted`): validates, exports,
saves the .blend, renders the preview sheet and returns the result (with every part's
fingerprint) that the Node side merges into assets-src/manifest.json.
"""

import random
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import bpy

from . import env, export, fingerprint, materials, palette, preview, validate
from .creature import build as creature_build
from .meshgen.primitives import MeshBuilder

PropBuilder = Callable[[MeshBuilder, int, random.Random], None]
"""Adds a prop's parts to the builder for one level of detail (0 = most detailed)."""

PLACEHOLDER_SHAPES = ("box", "ellipsoid")
TEXTURE_EXTENSIONS = (".png", ".webp")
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
    extension: str


class RecipeContext:
    def __init__(self, asset_id: str, paths: Paths) -> None:
        self.asset_id = asset_id
        self.paths = paths
        self._props: list[_Prop] = []
        self._textures: list[_Texture] = []
        self._creatures: list[creature_build.Creature] = []

    def prop(self, item_id: str, label: str, builder: PropBuilder, placeholder: str,
             colour_slot: str, budget: tuple[int, int, int] = DEFAULT_TRIANGLE_BUDGET) -> None:
        """Declares a prop: three levels of detail from one builder, plus its placeholder.

        `label` is for the preview sheet only; the game's texts live in src/ui/i18n.
        """
        if placeholder not in PLACEHOLDER_SHAPES:
            raise env.PipelineError(f"{item_id}: placeholder must be one of {PLACEHOLDER_SHAPES}")
        if colour_slot not in palette.SLOTS:
            raise env.PipelineError(f"{item_id}: unknown palette slot {colour_slot}")
        if self._creatures:
            raise env.PipelineError(f"{item_id}: a creature's recipe cannot declare props")
        self._props.append(_Prop(item_id, label, builder, placeholder, colour_slot, budget))

    def texture(self, item_id: str, label: str, writer: Callable[[Path], None],
                filter: str = "linear", extension: str = ".png") -> None:
        """Declares a texture; `filter` is `nearest` for colour cells, `linear` otherwise.

        `extension` is the file type the writer saves: `.png` (lossless, colour cells) or
        `.webp` (photographic images such as the garden backdrop).
        """
        if filter not in ("nearest", "linear"):
            raise env.PipelineError(f"{item_id}: filter must be nearest or linear")
        if extension not in TEXTURE_EXTENSIONS:
            raise env.PipelineError(f"{item_id}: extension must be one of {TEXTURE_EXTENSIONS}")
        self._textures.append(_Texture(item_id, label, writer, filter, extension))

    def creature(self, item_id: str, label: str, spec: Any,
                 budget: tuple[int, int, int],
                 clips: tuple[str, ...] = creature_build.WORKER_CLIPS,
                 anatomy: creature_build.Anatomy | None = None) -> None:
        """Declares a rigged creature built from `spec`: skeleton, three levels of detail and
        its clips (the contract's, and the queen's `lay`); `anatomy` for another body than an
        ant's (MS-08). One per recipe, and not mixed with
        props (one .glb per asset)."""
        if self._creatures or self._props:
            raise env.PipelineError(f"{item_id}: a creature needs a recipe of its own")
        anatomy = anatomy or creature_build.Anatomy()
        unknown = [name for name in clips if name not in anatomy.makers]
        if unknown:
            raise env.PipelineError(f"{item_id}: ismeretlen klip: {', '.join(unknown)}")
        self._creatures.append(creature_build.Creature(item_id, label, spec, budget, clips,
                                                        anatomy))

    # -- the pipeline steps --------------------------------------------------------------------

    def finish(self) -> dict:
        """assets:gen: builds everything in the empty scene, checks, exports, saves the
        generated .blend and renders the preview."""
        items: dict[str, dict] = {}
        outputs: dict[str, str] = {}
        for texture in self._textures:
            path = self.paths.raw / f"{texture.item_id}{texture.extension}"
            texture.writer(path)
            outputs[f"texture:{texture.item_id}"] = str(path)
            items[texture.item_id] = {"kind": "texture", "label": texture.label,
                                      "filter": texture.filter}
        parts: dict[str, str] = {}
        blend = self.paths.blend / f"{self.asset_id}.blend"

        def save() -> Path:
            env.save_generated_blend(blend)
            return blend

        if self._props:
            material = materials.palette_material()
            for prop in self._props:
                collection = env.new_collection(prop.item_id)
                prop.lods = [self._prop_lod(prop, level, material, collection)
                             for level in range(validate.LOD_COUNT)]
            parts = self._prop_fingerprints()
            outputs.update(self._publish_props(items, save))
        for creature in self._creatures:
            model = creature_build.build(creature)
            parts = creature_build.fingerprints(creature, model)
            files, item = creature_build.publish(self.asset_id, creature, model, self.paths, save)
            outputs.update(files)
            items[creature.item_id] = item
        return {"asset": self.asset_id, "outputs": outputs, "items": items, "parts": parts}

    def adopt(self, blend: Path) -> dict:
        """assets:adopt: the open file becomes hand-owned; returns its parts' fingerprints."""
        self._require_model()
        parts = self._fingerprints()
        env.save_adopted_blend(blend)
        return {"asset": self.asset_id, "parts": parts}

    def finish_adopted(self, blend: Path, owners: dict[str, dict], regenerate: bool) -> dict:
        """assets:export (and assets:gen on an adopted asset, `regenerate`): checks that no
        script-owned part was edited by hand, rebuilds the script-owned parts if asked, then
        checks, exports and renders the preview from the open adopted file."""
        self._require_model()
        current = self._fingerprints()
        unknown = sorted(set(owners) - set(current))
        if unknown:
            raise env.PipelineError(f"ismeretlen rész a manifestben: {', '.join(unknown)}")
        # A part the recipe added since the adoption (a new clip) belongs to the script, and
        # the file must not have it yet.
        expected = {part: info["fingerprint"] for part, info in owners.items()
                    if info.get("owner") == "script"}
        expected.update({part: "missing" for part in current if part not in owners})
        script = set(expected)
        edited = sorted(part for part in script if current[part] != expected[part])
        if edited:
            first = edited[0]
            raise env.PipelineError(
                f"kézzel módosult, de a szkripté: {', '.join(edited)}. Vedd át "
                f"(pnpm assets:adopt {self.asset_id} --part {first}), vagy állítsd vissza a "
                f"fájlt a biztonsági másolatból (assets-src/blend/backup/)."
            )
        saved: list[Path] = []

        def save() -> Path | None:
            if regenerate:
                env.save_adopted_blend(blend)
                saved.append(blend)
                return blend
            return None

        items: dict[str, dict] = {}
        outputs: dict[str, str] = {}
        if self._props:
            for prop in self._props:
                prop.lods = self._find_prop_lods(prop)
            if regenerate:
                self._regenerate_props(script)
            parts = self._prop_fingerprints()
            outputs.update(self._publish_props(items, save))
        else:
            creature = self._creatures[0]
            model = creature_build.find(creature)
            if regenerate:
                model = creature_build.regenerate(creature, model, script)
            parts = creature_build.fingerprints(creature, model)
            files, item = creature_build.publish(self.asset_id, creature, model, self.paths, save)
            outputs.update(files)
            items[creature.item_id] = item
        return {"asset": self.asset_id, "outputs": outputs, "items": items, "parts": parts}

    # -- helpers -------------------------------------------------------------------------------

    def _require_model(self) -> None:
        if not self._props and not self._creatures:
            raise env.PipelineError(f"{self.asset_id}: nincs benne modell, nincs mit átvenni")
        if self._textures:
            raise env.PipelineError(f"{self.asset_id}: textúrás recept nem vehető át")

    def _fingerprints(self) -> dict[str, str]:
        if self._props:
            for prop in self._props:
                prop.lods = self._find_prop_lods(prop, required=False)
            return self._prop_fingerprints()
        creature = self._creatures[0]
        return creature_build.fingerprints(creature, creature_build.find(creature))

    def _prop_lod(self, prop: _Prop, level: int, material: bpy.types.Material,
                  collection: bpy.types.Collection, name: str | None = None) -> bpy.types.Object:
        builder = MeshBuilder(level)
        prop.builder(builder, level, env.rng_for(f"{self.asset_id}/{prop.item_id}/{level}"))
        builder.rest_on_ground()
        return builder.to_object(name or f"{prop.item_id}_LOD{level}", material, collection)

    def _find_prop_lods(self, prop: _Prop, required: bool = True) -> list[bpy.types.Object]:
        lods = []
        for level in range(validate.LOD_COUNT):
            obj = bpy.data.objects.get(f"{prop.item_id}_LOD{level}")
            if obj is None or obj.type != "MESH":
                if required:
                    raise env.PipelineError(
                        f"{prop.item_id}: nincs „{prop.item_id}_LOD{level}” háló")
                continue
            lods.append(obj)
        return lods

    def _prop_fingerprints(self) -> dict[str, str]:
        found = {f"mesh.{prop.item_id}_LOD{level}": "missing"
                 for prop in self._props for level in range(validate.LOD_COUNT)}
        objects = [obj for prop in self._props for obj in prop.lods]
        for obj in objects:
            found[f"mesh.{obj.name}"] = fingerprint.mesh(obj)
        found["materials"] = fingerprint.materials(objects)
        return found

    def _regenerate_props(self, script: set[str]) -> None:
        material = materials.palette_material()
        for prop in self._props:
            for level, old in enumerate(prop.lods):
                if f"mesh.{old.name}" not in script:
                    continue
                kept = [slot.material for slot in old.material_slots]
                collection = old.users_collection[0]
                name = old.name
                old.name = f"{name}_old"
                mesh = old.data
                bpy.data.objects.remove(old)
                if mesh.users == 0:
                    bpy.data.meshes.remove(mesh)
                obj = self._prop_lod(prop, level, material, collection, name)
                if "materials" not in script:
                    obj.data.materials.clear()
                    for kept_material in kept:
                        obj.data.materials.append(kept_material)
                prop.lods[level] = obj
        if "materials" in script:
            for prop in self._props:
                for obj in prop.lods:
                    obj.data.materials.clear()
                    obj.data.materials.append(material)

    def _publish_props(self, items: dict[str, dict],
                       save: Callable[[], Path | None]) -> dict[str, str]:
        exported: list[bpy.types.Object] = []
        for prop in self._props:
            prop.triangles = validate.check_prop(prop.item_id, prop.lods, prop.budget)
            exported.extend(prop.lods)
            env.log(f"{prop.item_id}: {' / '.join(str(t) for t in prop.triangles)} háromszög")

        model = self.paths.raw / f"{self.asset_id}.glb"
        export.export_glb(model, exported)
        blend = save()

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
        outputs = {"model": str(model), "preview": str(sheet)}
        if blend is not None:
            outputs["blend"] = str(blend)
        return outputs
