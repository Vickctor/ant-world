"""The single module that writes actions and keyframes (docs/ASSETS.md, API-sensitive parts).

Blender 5 stores animation in layered actions: action → slot (one per animated data-block)
→ layer → keyframe strip → channelbag → F-curves. When a Blender update changes this API, this
file and export.py are the only ones to revisit.
"""

from collections.abc import Sequence
from dataclasses import dataclass

import bpy


@dataclass(frozen=True)
class Channel:
    """One animated property: e.g. `rotation_quaternion` index 0, or a pose bone's path."""

    data_path: str
    index: int
    values: Sequence[float]
    """One value per frame, starting at frame 0."""


def write_clip(target: bpy.types.Object, name: str, channels: Sequence[Channel],
               interpolation: str = "LINEAR") -> bpy.types.Action:
    """Creates action `name` with one keyframe per frame and assigns it to `target`.

    A looping clip repeats its first values at its last frame (contract: last pose = first).
    """
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    slot = action.slots.new(id_type="OBJECT", name=target.name)
    layer = action.layers.new("base")
    strip = layer.strips.new(type="KEYFRAME")
    bag = strip.channelbag(slot, ensure=True)
    for channel in channels:
        curve = bag.fcurves.new(channel.data_path, index=channel.index)
        curve.keyframe_points.add(len(channel.values))
        coordinates = [c for frame, value in enumerate(channel.values) for c in (frame, value)]
        curve.keyframe_points.foreach_set("co", coordinates)
        for point in curve.keyframe_points:
            point.interpolation = interpolation
        curve.update()
    if target.animation_data is None:
        target.animation_data_create()
    target.animation_data.action = action
    target.animation_data.action_slot = slot
    return action


def channel_values(action: bpy.types.Action, target: bpy.types.Object, data_path: str,
                   index: int, frame: float) -> float:
    """Evaluates one channel of `action` for `target` at `frame` (used by checks)."""
    slot = next(s for s in action.slots if s.identifier.endswith(target.name))
    for layer in action.layers:
        for strip in layer.strips:
            bag = strip.channelbag(slot)
            if bag is None:
                continue
            curve = bag.fcurves.find(data_path, index=index)
            if curve is not None:
                return curve.evaluate(frame)
    raise KeyError(f"{data_path}[{index}] is not animated in {action.name}")
