"""Materials: the one shared palette material every model uses (docs/ASSETS.md, contract).

In Blender the material shows the palette texture with nearest-neighbour sampling, so previews
match the game. The exported .glb keeps only the material's name: the game replaces every
material named `palette` with its own shared palette material.
"""

import bpy

from . import palette

PALETTE_MATERIAL = "palette"
ROUGHNESS = 0.85


def palette_material() -> bpy.types.Material:
    existing = bpy.data.materials.get(PALETTE_MATERIAL)
    if existing is not None:
        return existing
    material = bpy.data.materials.new(PALETTE_MATERIAL)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    shader = nodes.get("Principled BSDF")
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = palette.image()
    texture.interpolation = "Closest"
    texture.location = (-400, 200)
    links.new(texture.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = ROUGHNESS
    shader.inputs["Metallic"].default_value = 0.0
    return material


def flat_material(name: str, rgb: tuple[float, float, float],
                  emission: bool = False) -> bpy.types.Material:
    """A plain colour, for preview staging (labels, ground) only; never exported."""
    material = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    colour = (*_linear(rgb), 1.0)
    shader.inputs["Base Color"].default_value = colour
    shader.inputs["Roughness"].default_value = 1.0
    if emission:
        shader.inputs["Emission Color"].default_value = colour
        shader.inputs["Emission Strength"].default_value = 1.0
    return material


def _linear(rgb: tuple[float, float, float]) -> tuple[float, float, float]:
    """sRGB → linear, as shader colour inputs expect."""
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb)
