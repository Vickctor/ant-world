"""Builds a rigged creature (the ants, and since MS-08 their prey): rig, three levels of detail, clips, checks,
export, preview sheet with filmstrips, and the manifest entry.

The model is posed and checked inside Blender before export; tools/assets repeats the
contract checks on the .glb and bakes the bone table from its animations (bakeAnim.ts).

An adopted creature (docs/ASSETS.md) is found in its .blend by name instead of built; the
script regenerates only its script-owned parts, and the clips always start from the
armature's actual rest pose.
"""

from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import bpy

from .. import env, export, fingerprint, materials, palette, preview, validate
from ..anim import gait, writer
from ..anim.clips import write_action
from ..meshgen.ant import build_ant
from ..meshgen.primitives import MeshBuilder
from .rig import ANT, Rig, RigBuilder, Skeleton, rig_from_armature

WORKER_CLIPS = tuple(make.__name__ for make in gait.CLIPS)


@dataclass(frozen=True)
class Anatomy:
    """What kind of body a creature has: its skeleton, its mesh and the clips it can play."""

    skeleton: Skeleton = ANT
    mesher: Callable[[MeshBuilder, Any, int], None] = build_ant
    makers: Mapping[str, Callable[[Rig, Any], gait.Clip]] = field(default_factory=lambda: gait.MAKERS)
    colour: str = "ant_body"
    """The palette slot of its placeholder."""


@dataclass
class Creature:
    item_id: str
    label: str
    spec: Any
    """An `AntSpec` for six-legged bodies; the caterpillar has a spec of its own."""
    budget: tuple[int, int, int]
    clips: tuple[str, ...] = WORKER_CLIPS
    """Its clips by name; the worker's by default, the queen adds `lay`."""
    anatomy: Anatomy = field(default_factory=Anatomy)

    @property
    def rig_name(self) -> str:
        return f"{self.item_id}_rig"

    def lod_name(self, level: int) -> str:
        return f"{self.item_id}_LOD{level}"

    def parts(self) -> list[str]:
        """The owner units of an adopted file (docs/ASSETS.md)."""
        return [*(f"mesh.{self.lod_name(level)}" for level in range(validate.LOD_COUNT)), "rig",
                *(f"action.{name}" for name in self.clips), "materials"]


@dataclass
class Model:
    """A creature's Blender objects: what the parts name and what is exported."""

    armature: bpy.types.Object
    lods: list[bpy.types.Object]
    actions: dict[str, bpy.types.Action]


def build(creature: Creature) -> Model:
    """Everything from the spec, in an empty scene (assets:gen)."""
    collection = env.new_collection(creature.item_id)
    armature = RigBuilder(creature.spec, creature.anatomy.skeleton).build(creature.rig_name, collection)
    material = materials.palette_material()
    lods = [_lod(creature, level, armature, collection, material)
            for level in range(validate.LOD_COUNT)]
    return Model(armature, lods, _write_clips(creature, armature, creature.clips))


def find(creature: Creature) -> Model:
    """The creature's objects in an adopted file, by name."""
    armature = bpy.data.objects.get(creature.rig_name)
    if armature is None or armature.type != "ARMATURE":
        raise env.PipelineError(f"{creature.item_id}: nincs „{creature.rig_name}” csontváz")
    lods = []
    for level in range(validate.LOD_COUNT):
        obj = bpy.data.objects.get(creature.lod_name(level))
        if obj is None or obj.type != "MESH":
            raise env.PipelineError(f"{creature.item_id}: nincs „{creature.lod_name(level)}” háló")
        lods.append(obj)
    actions = {name: action for name in creature.clips
               if (action := bpy.data.actions.get(name)) is not None}
    return Model(armature, lods, actions)


def fingerprints(creature: Creature, model: Model) -> dict[str, str]:
    """Each part's fingerprint; `missing` for a part the file lacks."""
    found = dict.fromkeys(creature.parts(), "missing")
    for obj in model.lods:
        found[f"mesh.{obj.name}"] = fingerprint.mesh(obj)
    found["rig"] = fingerprint.rig(model.armature)
    for name, action in model.actions.items():
        found[f"action.{name}"] = fingerprint.action(action)
    found["materials"] = fingerprint.materials(model.lods)
    return found


def regenerate(creature: Creature, model: Model, script_parts: set[str]) -> Model:
    """Rebuilds the script-owned parts of an adopted creature in place."""
    collection = model.armature.users_collection[0]
    if "rig" in script_parts:
        RigBuilder(creature.spec, creature.anatomy.skeleton).shape(model.armature)
    palette_material = materials.palette_material()
    lods = []
    for level, old in enumerate(model.lods):
        if f"mesh.{old.name}" not in script_parts:
            lods.append(old)
            continue
        kept = [slot.material for slot in old.material_slots]
        name = old.name
        old.name = f"{name}_old"
        mesh = old.data
        bpy.data.objects.remove(old)
        if mesh.users == 0:
            bpy.data.meshes.remove(mesh)
        obj = _lod(creature, level, model.armature, collection, palette_material, name)
        if "materials" not in script_parts:
            obj.data.materials.clear()
            for material in kept:
                obj.data.materials.append(material)
        lods.append(obj)
    if "materials" in script_parts:
        for obj in lods:
            obj.data.materials.clear()
            obj.data.materials.append(palette_material)
    stale = [name for name in creature.clips if f"action.{name}" in script_parts]
    actions = {name: action for name, action in model.actions.items() if name not in stale}
    for name in stale:
        if name in model.actions:
            writer.remove(model.actions[name])
    actions.update(_write_clips(creature, model.armature, stale))
    return Model(model.armature, lods, {name: actions[name] for name in sorted(actions)})


def publish(asset_id: str, creature: Creature, model: Model, paths,
            save: Callable[[], Path | None]) -> tuple[dict[str, str], dict]:
    """Checks, exports, saves (`save`) and renders the preview; returns the outputs and the
    manifest item."""
    spec = creature.spec
    skeleton = creature.anatomy.skeleton
    rig = rig_from_armature(model.armature, spec, skeleton)
    triangles = validate.check_creature(creature.item_id, model.lods, model.armature,
                                        skeleton.bones, skeleton.sockets, creature.budget)
    env.log(f"{creature.item_id}: {' / '.join(str(t) for t in triangles)} háromszög, "
            f"{len(skeleton.bones)} csont")

    feet = skeleton.feet
    clips: dict[str, dict] = {}
    for name, action in model.actions.items():
        frames = writer.frame_count(action)
        # Walking clips (walk, carry_walk) move over the ground; the others stand.
        speed = spec.stride_length / frames if name.endswith("walk") else 0.0
        report = validate.check_clip(model.armature, action, frames, feet, spec.stride_length,
                                     speed)
        env.log(f"{name}: {frames} képkocka, legalább {report.min_feet_down} láb a földön, "
                f"talpcsúszás {report.slip:.2%}")
        clips[name] = {"frames": frames, "fps": spec.gait.fps, "loop": True,
                       "minFeetDown": report.min_feet_down, "footSlip": round(report.slip, 5)}
    _rest_pose(model.armature)

    model_path = paths.raw / f"{asset_id}.glb"
    export.export_glb(model_path, [model.armature, *model.lods], animations=True, skins=True)
    blend = save()

    sheet = paths.previews / f"{asset_id}.png"
    rest = [_still(obj, f"{obj.name}_rest") for obj in model.lods]
    strips = [_strip(model.armature, model.lods[0], name, action, clips[name]["frames"])
              for name, action in model.actions.items()]
    preview.prop_sheet(sheet, [preview.SheetRow(creature.item_id, creature.label, rest,
                                                triangles)], strips)

    x, y, z = _rest_size(model.lods[0])
    item = {
        "kind": "creature",
        "label": creature.label,
        "triangles": triangles,
        "bones": list(skeleton.bones),
        "sockets": list(skeleton.sockets),
        "clips": clips,
        "strideLength": round(spec.stride_length, 4),
        "bodyLength": round(spec.body_length, 4),
        "feet": {foot: _gltf(rig.tails[foot]) for foot in feet},
        "placeholder": {
            "shape": "ellipsoid",
            "size": [round(x, 3), round(z, 3), round(y, 3)],
            "color": palette.hex_of(creature.anatomy.colour),
        },
    }
    outputs = {"model": str(model_path), "preview": str(sheet)}
    if blend is not None:
        outputs["blend"] = str(blend)
    return outputs, item


def _lod(creature: Creature, level: int, armature: bpy.types.Object,
         collection: bpy.types.Collection, material: bpy.types.Material,
         name: str | None = None) -> bpy.types.Object:
    builder = MeshBuilder()
    creature.anatomy.mesher(builder, creature.spec, level)
    obj = builder.to_object(name or creature.lod_name(level), material, collection,
                            bones=creature.anatomy.skeleton.bones)
    obj.parent = armature
    modifier = obj.modifiers.new("rig", "ARMATURE")
    modifier.object = armature
    return obj


def _write_clips(creature: Creature, armature: bpy.types.Object,
                 names: tuple[str, ...] | list[str]) -> dict[str, bpy.types.Action]:
    """Writes the named clips, starting from the armature's actual rest pose."""
    rig = rig_from_armature(armature, creature.spec, creature.anatomy.skeleton)
    actions = {}
    for name in creature.clips:
        if name in names:
            actions[name] = write_action(rig, creature.anatomy.makers[name](rig, creature.spec))
    writer.assign(armature, None)
    return actions


def _rest_pose(armature: bpy.types.Object) -> None:
    """No action, every pose bone at rest (unassigning an action keeps its last pose)."""
    writer.assign(armature, None)
    for pose_bone in armature.pose.bones:
        pose_bone.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
        pose_bone.location = (0.0, 0.0, 0.0)
        pose_bone.scale = (1.0, 1.0, 1.0)


def _rest_size(obj: bpy.types.Object) -> tuple[float, float, float]:
    """The bind-pose mesh's extent (Blender axes), whatever pose the armature is in."""
    coordinates = [v.co for v in obj.data.vertices]
    return tuple(max(c[axis] for c in coordinates) - min(c[axis] for c in coordinates)
                 for axis in range(3))


def _gltf(point) -> list[float]:
    """Blender (x, y, z) → glTF (x, z, −y), rounded for the manifest."""
    return [round(point[0], 4), round(point[2], 4), round(-point[1], 4) + 0.0]


def _still(obj: bpy.types.Object, name: str) -> bpy.types.Object:
    """An unlinked, unrigged object sharing `obj`'s rest-pose mesh (for preview copies)."""
    return bpy.data.objects.new(name, obj.data)


def _strip(armature: bpy.types.Object, lod: bpy.types.Object, name: str,
           action: bpy.types.Action, frames: int) -> preview.Strip:
    """Static snapshots of `lod` deformed by `action` at even steps through the clip; a
    clip in which nothing moves is a still pose, which the sheet shows from all around."""
    scene = bpy.context.scene
    writer.assign(armature, action)
    stills = []
    for i in range(preview.STRIP_FRAMES):
        frame = round(i * frames / preview.STRIP_FRAMES)
        scene.frame_set(frame)
        depsgraph = bpy.context.evaluated_depsgraph_get()
        mesh = bpy.data.meshes.new_from_object(lod.evaluated_get(depsgraph))
        stills.append(bpy.data.objects.new(f"{lod.name}_{name}_{frame}", mesh))
    _rest_pose(armature)
    scene.frame_set(0)
    if all(max(keys[1::2]) - min(keys[1::2]) < 1e-9 for _, _, _, keys in writer.curves(action)):
        return preview.Strip(f"{name} · állókép, körben", stills, still=True)
    return preview.Strip(f"{name} · {frames} képkocka", stills)
