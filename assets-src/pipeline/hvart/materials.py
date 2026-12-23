"""Materials: the one shared palette material every model uses (docs/ASSETS.md, contract).

In Blender the material shows the palette texture with nearest-neighbour sampling, so previews
match the game: a leaf is cut out of the foliage atlas (MR-04, palette.uv_in). The exported .glb keeps only the material's name: the game replaces every
material named `palette` with its own shared palette material.
"""

from pathlib import Path

import bpy

from . import palette

FOLIAGE = Path(__file__).resolve().parents[2] / "scans" / "foliage.webp"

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
    _cut_leaves(nodes, links, texture, shader)
    shader.inputs["Roughness"].default_value = ROUGHNESS
    shader.inputs["Metallic"].default_value = 0.0
    return material


def _cut_leaves(nodes, links, colour, shader) -> None:
    """Where a face points beside its cell's middle, its colour takes the leaf's tone and its
    outline; the bark, which uses its cells another way, stays plain here."""
    uv = nodes.new("ShaderNodeUVMap")
    scaled = nodes.new("ShaderNodeVectorMath")
    scaled.operation = "SCALE"
    scaled.inputs["Scale"].default_value = palette.GRID
    place = nodes.new("ShaderNodeVectorMath")
    place.operation = "FRACTION"
    leaf = nodes.new("ShaderNodeTexImage")
    leaf.image = bpy.data.images.load(str(FOLIAGE), check_existing=True)
    leaf.image.colorspace_settings.name = "Non-Color"
    kinds = nodes.new("ShaderNodeTexImage")
    kinds.image = palette.bark_image()
    kinds.interpolation = "Closest"
    away = nodes.new("ShaderNodeVectorMath")
    away.operation = "DISTANCE"
    away.inputs[1].default_value = (0.5, 0.5, 0.0)
    links.new(uv.outputs["UV"], scaled.inputs[0])
    links.new(scaled.outputs["Vector"], place.inputs[0])
    links.new(place.outputs["Vector"], leaf.inputs["Vector"])
    links.new(place.outputs["Vector"], away.inputs[0])

    def math_node(operation: str, a, b) -> bpy.types.NodeSocket:
        node = nodes.new("ShaderNodeMath")
        node.operation = operation
        for socket, value in zip(node.inputs, (a, b)):
            if isinstance(value, (int, float)):
                socket.default_value = value
            else:
                links.new(value, socket)
        return node.outputs[0]

    parts = nodes.new("ShaderNodeSeparateColor")
    links.new(leaf.outputs["Color"], parts.inputs[0])
    is_leaf = math_node("SUBTRACT", math_node("GREATER_THAN", away.outputs["Value"], 0.002),
                        kinds.outputs["Color"])
    cut = math_node("LESS_THAN", parts.outputs[1], 0.5)
    links.new(math_node("SUBTRACT", 1.0, math_node("MULTIPLY", cut, is_leaf)),
              shader.inputs["Alpha"])
    tone = nodes.new("ShaderNodeMix")
    tone.data_type = "RGBA"
    tone.blend_type = "MULTIPLY"
    links.new(is_leaf, tone.inputs[0])
    links.new(colour.outputs["Color"], tone.inputs[6])
    bright = nodes.new("ShaderNodeCombineColor")
    doubled = math_node("MULTIPLY", parts.outputs[0], 2.0)
    for socket in bright.inputs[:3]:
        links.new(doubled, socket)
    links.new(bright.outputs[0], tone.inputs[7])
    links.new(tone.outputs[2], shader.inputs["Base Color"])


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
