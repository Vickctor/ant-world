"""Texture baking and rendering with Cycles on the CPU: fixed seed, no denoiser, so a bake is
repeatable.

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


def render_pixels(width: int, height: int, samples: int, scratch: Path) -> "numpy.ndarray":
    """Renders the scene's camera with Cycles on the CPU and returns its RGB pixels as floats
    (height × width × 3, top row first, display-encoded). A background render has no readable
    Render Result, so the frame goes through a PNG in `scratch`."""
    import numpy

    use_cycles_cpu(samples)
    scene = bpy.context.scene
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "Standard"
    settings = scene.render.image_settings
    settings.file_format = "PNG"
    settings.color_mode = "RGB"
    settings.color_depth = "16"
    scratch.mkdir(parents=True, exist_ok=True)
    frame = scratch / "frame.png"
    scene.render.filepath = str(frame)
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(str(frame))
    pixels = numpy.empty(width * height * 4, dtype=numpy.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    # Blender's pixel rows run bottom to top.
    return pixels.reshape(height, width, 4)[::-1, :, :3].copy()


def blur_wrapping(pixels: "numpy.ndarray", sigma_px: float) -> "numpy.ndarray":
    """A Gaussian blur that wraps around left and right (a tileable strip) and holds the top
    and bottom rows."""
    import numpy

    radius = max(1, int(round(3 * sigma_px)))
    offsets = numpy.arange(-radius, radius + 1)
    kernel = numpy.exp(-(offsets ** 2) / (2 * sigma_px * sigma_px))
    kernel /= kernel.sum()
    across = numpy.zeros_like(pixels)
    for offset, weight in zip(offsets, kernel):
        across += weight * numpy.roll(pixels, int(offset), axis=1)
    padded = numpy.pad(across, ((radius, radius), (0, 0), (0, 0)), mode="edge")
    height = pixels.shape[0]
    out = numpy.zeros_like(pixels)
    for offset, weight in zip(offsets, kernel):
        start = radius + int(offset)
        out += weight * padded[start:start + height]
    return out


def save_webp(path: Path, pixels: "numpy.ndarray", quality: int) -> None:
    """Saves display-encoded RGB float pixels (top row first) as a lossy WebP."""
    import numpy

    height, width = pixels.shape[:2]
    image = bpy.data.images.new("webp_out", width, height, alpha=False)
    rgba = numpy.ones((height, width, 4), dtype=numpy.float32)
    rgba[:, :, :3] = numpy.clip(pixels[::-1], 0.0, 1.0)
    image.pixels.foreach_set(rgba.ravel())
    scene = bpy.context.scene
    settings = scene.render.image_settings
    settings.file_format = "WEBP"
    settings.color_mode = "RGB"
    settings.quality = quality
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save_render(str(path), scene=scene)
    bpy.data.images.remove(image)
