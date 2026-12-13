"""The single module that calls the glTF exporter, always with the same settings.

Contract (docs/ASSETS.md): Blender +Z up and −Y forward become glTF +Y up and +Z forward;
1 unit = 1 mm stays 1 unit; one `palette` material per model, exported without its image (the
game owns the palette texture). A Blender update that changes the exporter touches only this
file and anim/writer.py.
"""

from collections.abc import Sequence
from pathlib import Path

import bpy


def export_glb(path: Path, objects: Sequence[bpy.types.Object], animations: bool = False,
               skins: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    view_layer = bpy.context.view_layer
    for obj in view_layer.objects:
        obj.select_set(False)
    for obj in objects:
        obj.select_set(True)
    view_layer.objects.active = objects[0] if objects else None
    result = bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="NONE",
        export_vertex_color="NONE",
        export_attributes=False,
        export_extras=False,
        export_cameras=False,
        export_lights=False,
        export_animations=animations,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_optimize_animation_size=False,
        export_skins=skins,
        export_morph=False,
        export_def_bones=skins,
        export_leaf_bone=False,
        export_shared_accessors=False,
        export_unused_images=False,
        export_unused_textures=False,
        export_copyright="",
    )
    if "FINISHED" not in result:
        raise RuntimeError(f"glTF export failed: {result}")
