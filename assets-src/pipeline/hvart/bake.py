"""Texture baking with Cycles on the CPU: fixed seed, no denoiser, so a bake is repeatable.

The garden backdrop and the wood or smudge textures of later milestones bake through here;
in M0-09 only the doctor's 64 × 64 smoke test uses it.
"""

from pathlib import Path

import bmesh
import bpy

from .env import link


def use_cycles_cpu(samples: int = 1) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.seed = 0


def bake_noise_square(path: Path, size: int = 64) -> bpy.types.Image:
    """Bakes a procedural noise onto a UV-mapped square and saves it as a PNG."""
    use_cycles_cpu()
    mesh = bpy.data.meshes.new("bake_square")
    bm = bmesh.new()
    bm.loops.layers.uv.new("UVMap")
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.0, calc_uvs=True)
    bm.to_mesh(mesh)
    bm.free()
    obj = link(bpy.data.objects.new("bake_square", mesh))

    image = bpy.data.images.new("bake_target", size, size, alpha=False)
    material = bpy.data.materials.new("bake_noise")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    for node in list(nodes):
        nodes.remove(node)
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 6.0
    emit = nodes.new("ShaderNodeEmission")
    output = nodes.new("ShaderNodeOutputMaterial")
    target = nodes.new("ShaderNodeTexImage")
    target.image = image
    links.new(noise.outputs["Color"], emit.inputs["Color"])
    links.new(emit.outputs["Emission"], output.inputs["Surface"])
    nodes.active = target
    mesh.materials.append(material)

    view_layer = bpy.context.view_layer
    for other in view_layer.objects:
        other.select_set(False)
    obj.select_set(True)
    view_layer.objects.active = obj
    bpy.ops.object.bake(type="EMIT", margin=0, use_clear=True)

    path.parent.mkdir(parents=True, exist_ok=True)
    image.filepath_raw = str(path)
    image.file_format = "PNG"
    image.save()
    return image
