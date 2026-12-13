"""The garden backdrop (M1-01): a hedge behind a wooden picket fence, under the sky.

The owner's choice of 2026-12-13: hedge and wooden picket fence. One tileable strip, rendered
square on with an orthographic camera and blurred like a background out of focus; the game
wraps it around the patch four times. The strip is W mm wide and H mm tall in the real garden;
x runs along the fence, z up, the camera looks along +y.
"""

import math
import random
import tempfile
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix

from hvart import bake, env

WIDTH_MM = 3600.0
HEIGHT_MM = 1800.0
WIDTH_PX = 1024
HEIGHT_PX = 512
SAMPLES = 24
BLUR_PX = 2.2
QUALITY = 85

PICKETS = 36
PICKET_WIDTH = 70.0
PICKET_DEPTH = 18.0
PICKET_HEIGHT = 900.0
PICKET_TIP = 55.0
RAILS_AT = (230.0, 700.0)
POSTS = 2

HEDGE_BLOBS = 620
HEDGE_FRONT_Y = 140.0
HEDGE_BACK_Y = 700.0
HEDGE_TOP = 1380.0
ICOSPHERE_VERTS = 42
CAMERA_TILT = math.radians(7.0)


def build(ctx) -> None:
    ctx.texture("garden_backdrop", "kerti háttér", write_backdrop, filter="linear",
                extension=".webp")


def write_backdrop(path: Path) -> None:
    rng = env.rng_for("garden_backdrop")
    _world()
    _sun()
    _ground()
    _fence(rng)
    _hedge(rng)
    _camera()
    with tempfile.TemporaryDirectory() as scratch:
        pixels = bake.render_pixels(WIDTH_PX, HEIGHT_PX, SAMPLES, Path(scratch))
    bake.save_webp(path, bake.blur_wrapping(pixels, BLUR_PX), QUALITY)


# -- staging -----------------------------------------------------------------------------------

def _material(name: str, base: tuple[float, float, float], variation: float,
              noise_scale: float, roughness: float = 0.85,
              random_tint: tuple[float, float, float] | None = None) -> bpy.types.Material:
    """A Principled material whose colour wanders by `variation` with a noise texture; with
    `random_tint`, every object also shifts towards that colour by its own random amount."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = roughness
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = noise_scale
    shade = nodes.new("ShaderNodeMapRange")
    shade.inputs["To Min"].default_value = 1.0 - variation
    shade.inputs["To Max"].default_value = 1.0 + variation
    links.new(noise.outputs["Fac"], shade.inputs["Value"])
    colour = nodes.new("ShaderNodeRGB")
    colour.outputs[0].default_value = (*base, 1.0)
    tinted = colour.outputs[0]
    if random_tint is not None:
        info = nodes.new("ShaderNodeObjectInfo")
        other = nodes.new("ShaderNodeRGB")
        other.outputs[0].default_value = (*random_tint, 1.0)
        mix = nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        links.new(info.outputs["Random"], mix.inputs["Factor"])
        links.new(colour.outputs[0], mix.inputs["A"])
        links.new(other.outputs[0], mix.inputs["B"])
        tinted = mix.outputs["Result"]
    multiply = nodes.new("ShaderNodeMix")
    multiply.data_type = "RGBA"
    multiply.blend_type = "MULTIPLY"
    multiply.inputs["Factor"].default_value = 1.0
    links.new(tinted, multiply.inputs["A"])
    links.new(shade.outputs["Result"], multiply.inputs["B"])
    links.new(multiply.outputs["Result"], shader.inputs["Base Color"])
    return material


def _object(name: str, bm: bmesh.types.BMesh, material: bpy.types.Material) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material)
    return env.link(bpy.data.objects.new(name, mesh))


def _box(bm: bmesh.types.BMesh, centre: tuple[float, float, float],
         size: tuple[float, float, float]) -> None:
    matrix = Matrix.Translation(centre) @ Matrix.Diagonal((*size, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=matrix)


def _world() -> None:
    """A clear sky: pale at the horizon, blue overhead."""
    world = bpy.data.worlds.new("sky")
    bpy.context.scene.world = world
    world.use_nodes = True
    nodes = world.node_tree.nodes
    links = world.node_tree.links
    background = nodes.get("Background")
    coords = nodes.new("ShaderNodeTexCoord")
    separate = nodes.new("ShaderNodeSeparateXYZ")
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.74, 0.82, 0.86, 1.0)
    ramp.color_ramp.elements[1].position = 0.6
    ramp.color_ramp.elements[1].color = (0.36, 0.55, 0.8, 1.0)
    links.new(coords.outputs["Window"], separate.inputs["Vector"])
    links.new(separate.outputs["Y"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], background.inputs["Color"])
    background.inputs["Strength"].default_value = 1.0


def _sun() -> None:
    """Afternoon sun from the upper left, slightly in front of the fence."""
    light = bpy.data.lights.new("sun", "SUN")
    light.energy = 3.2
    light.angle = math.radians(4.0)
    light.color = (1.0, 0.95, 0.86)
    sun = env.link(bpy.data.objects.new("sun", light))
    sun.rotation_euler = (math.radians(50.0), math.radians(-30.0), math.radians(-25.0))


def _ground() -> None:
    """The lawn in front of the fence and under the hedge."""
    bm = bmesh.new()
    _box(bm, (WIDTH_MM / 2, 300.0, -5.0), (WIDTH_MM * 3, 2400.0, 10.0))
    _object("ground", bm, _material("lawn", (0.16, 0.24, 0.07), 0.25, 0.02))


def _fence(rng: random.Random) -> None:
    """Pointed pickets on two rails, with a post every half strip."""
    wood = _material("wood", (0.34, 0.2, 0.1), 0.18, 0.05, roughness=0.8,
                     random_tint=(0.42, 0.27, 0.14))
    spacing = WIDTH_MM / PICKETS
    for i in range(PICKETS):
        bm = bmesh.new()
        x = (i + 0.5) * spacing
        height = PICKET_HEIGHT + rng.uniform(-12.0, 12.0)
        lean = rng.uniform(-0.012, 0.012)
        _box(bm, (x, 0.0, height / 2), (PICKET_WIDTH, PICKET_DEPTH, height))
        tip = bmesh.ops.create_cone(bm, segments=4, radius1=PICKET_WIDTH / math.sqrt(2),
                                    radius2=0.0, depth=PICKET_TIP,
                                    matrix=Matrix.Translation((x, 0.0, height + PICKET_TIP / 2))
                                    @ Matrix.Rotation(math.pi / 4, 4, "Z")
                                    @ Matrix.Diagonal((1.0, PICKET_DEPTH / PICKET_WIDTH, 1.0, 1.0)))
        del tip
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(x, 0.0, 0.0),
                         matrix=Matrix.Rotation(lean, 3, "Y"))
        _object(f"picket_{i}", bm, wood)
    for z in RAILS_AT:
        bm = bmesh.new()
        _box(bm, (WIDTH_MM / 2, PICKET_DEPTH + 10.0, z), (WIDTH_MM * 1.2, 22.0, 75.0))
        _object(f"rail_{int(z)}", bm, wood)
    for k in range(POSTS + 1):
        bm = bmesh.new()
        _box(bm, (k * WIDTH_MM / POSTS, PICKET_DEPTH + 50.0, 470.0), (90.0, 90.0, 940.0))
        _object(f"post_{k}", bm, wood)


def _hedge(rng: random.Random) -> None:
    """A trimmed hedge of leafy clumps, its top waving gently; clumps near an end of the strip
    are repeated past the other end, so the strip tiles."""
    leaves = _material("hedge", (0.06, 0.15, 0.04), 0.3, 0.012, roughness=0.9,
                       random_tint=(0.14, 0.26, 0.06))
    phase = rng.uniform(0.0, 2 * math.pi)
    for i in range(HEDGE_BLOBS):
        radius = rng.uniform(80.0, 170.0)
        x = rng.uniform(0.0, WIDTH_MM)
        y = rng.uniform(HEDGE_FRONT_Y + radius * 0.5, HEDGE_BACK_Y)
        top = HEDGE_TOP + 70.0 * math.sin(2 * math.pi * 2 * x / WIDTH_MM + phase)
        z = rng.uniform(radius * 0.3, top - radius * 0.6)
        jitter = [(rng.uniform(-0.12, 0.12) * radius, rng.uniform(-0.12, 0.12) * radius)
                  for _ in range(ICOSPHERE_VERTS)]
        copies = [x]
        if x < radius:
            copies.append(x + WIDTH_MM)
        if x > WIDTH_MM - radius:
            copies.append(x - WIDTH_MM)
        for k, cx in enumerate(copies):
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0,
                                       matrix=Matrix.Translation((cx, y, z))
                                       @ Matrix.Diagonal((radius, radius * 0.9, radius * 0.85, 1.0)))
            for vert, (dx, dz) in zip(bm.verts, jitter):
                vert.co.x += dx
                vert.co.z += dz
            _object(f"hedge_{i}_{k}", bm, leaves)


def _camera() -> None:
    """Orthographic, framing exactly one strip of the fence."""
    data = bpy.data.cameras.new("camera")
    data.type = "ORTHO"
    data.ortho_scale = WIDTH_MM
    data.clip_start = 10.0
    data.clip_end = 10_000.0
    camera = env.link(bpy.data.objects.new("camera", data))
    # Tilted down a little, so the lawn in front of the fence fills the bottom rows and meets
    # the game's ground.
    camera.location = (WIDTH_MM / 2, -3000.0, HEIGHT_MM / 2 + 3000.0 * math.tan(CAMERA_TILT))
    camera.rotation_euler = (math.pi / 2 - CAMERA_TILT, 0.0, 0.0)
    bpy.context.scene.camera = camera
