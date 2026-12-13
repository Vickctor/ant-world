"""pnpm assets:doctor inside Blender: the version, then a smoke test of every API we rely on.

1. a layered action with a slot (hvart/anim/writer.py),
2. a 64 × 64 bake with Cycles on the CPU (hvart/bake.py),
3. a background render (the preview sheets),
4. a GLB export with that animation (hvart/export.py), read back.

Prints one line per check and exits with 1 if any of them fails.
"""

import argparse
import json
import struct
import sys
import traceback
from collections.abc import Callable
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import bmesh  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402

from hvart import bake, env, export, materials  # noqa: E402
from hvart.anim import writer  # noqa: E402
from hvart.meshgen.primitives import MeshBuilder  # noqa: E402

Check = Callable[[Path], str]


def check_version(out: Path) -> str:
    env.check_version()
    return f"Blender {bpy.app.version_string}, a pipeline {env.expected_version()}-ös verziót vár"


def check_action_slots(out: Path) -> str:
    env.reset_scene()
    target = env.link(bpy.data.objects.new("probe", None))
    values = [0.0, 1.0, 0.0]
    action = writer.write_clip(target, "probe_clip", [writer.Channel("location", 0, values)])
    if not action.is_action_layered or len(action.slots) != 1:
        raise AssertionError("a layered action with one slot was expected")
    if target.animation_data.action_slot != action.slots[0]:
        raise AssertionError("the slot is not assigned to the object")
    bpy.context.scene.frame_set(1)
    if abs(target.location.x - 1.0) > 1e-6:
        raise AssertionError(f"frame 1 evaluates to x = {target.location.x}, expected 1")
    if abs(writer.channel_values(action, target, "location", 0, 2.0)) > 1e-6:
        raise AssertionError("the loop does not return to its first value")
    return "action slot, réteg, channelbag, F-görbe"


def check_bake(out: Path) -> str:
    env.reset_scene()
    path = out / "doctor_bake.png"
    image = bake.bake_noise_square(path, 64)
    pixels = np.empty(64 * 64 * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    spread = float(pixels.reshape(-1, 4)[:, :3].std())
    if spread < 0.01:
        raise AssertionError(f"the baked image is flat (std {spread:.4f})")
    return f"Cycles CPU, 64 × 64, szórás {spread:.3f}"


def check_render(out: Path) -> str:
    env.reset_scene()
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 4
    scene.render.resolution_x = 64
    scene.render.resolution_y = 64
    scene.render.image_settings.file_format = "PNG"
    _probe_cube()
    light = bpy.data.lights.new("sun", "SUN")
    env.link(bpy.data.objects.new("sun", light)).rotation_euler = (0.6, 0.0, 0.4)
    camera = bpy.data.cameras.new("camera")
    camera_obj = env.link(bpy.data.objects.new("camera", camera))
    camera_obj.location = (6.0, -6.0, 5.0)
    camera_obj.rotation_euler = (0.95, 0.0, 0.785)
    scene.camera = camera_obj
    path = out / "doctor_render.png"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(str(path))
    pixels = np.empty(64 * 64 * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    spread = float(pixels.reshape(-1, 4)[:, :3].std())
    if spread < 0.01:
        raise AssertionError(f"the render is empty (std {spread:.4f})")
    return f"EEVEE, 64 × 64, szórás {spread:.3f}"


def check_export(out: Path) -> str:
    env.reset_scene()
    cube = _probe_cube()
    writer.write_clip(cube, "probe_spin", [
        writer.Channel("rotation_euler", 2, [0.0, 1.5, 3.0, 1.5, 0.0]),
    ])
    path = out / "doctor_export.glb"
    export.export_glb(path, [cube], animations=True)
    document = _read_glb_json(path)
    animations = document.get("animations", [])
    material_names = [m.get("name") for m in document.get("materials", [])]
    if len(animations) != 1 or animations[0].get("name") != "probe_spin":
        raise AssertionError(f"expected one animation named probe_spin, got {animations}")
    if material_names != [materials.PALETTE_MATERIAL]:
        raise AssertionError(f"expected the palette material only, got {material_names}")
    if document.get("images"):
        raise AssertionError("the palette image must not be embedded")
    return f"GLB, {path.stat().st_size} bájt, 1 animáció, palettaanyag kép nélkül"


def _probe_cube() -> bpy.types.Object:
    builder = MeshBuilder()
    builder.gem((0.0, 0.0, 1.0), (1.0, 1.0, 1.0), 1, "neutral")
    collection = env.new_collection("probe")
    return builder.to_object("probe_cube", materials.palette_material(), collection)


def _read_glb_json(path: Path) -> dict:
    data = path.read_bytes()
    magic, _version, _length = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF":
        raise AssertionError("not a GLB file")
    chunk_length, chunk_type = struct.unpack_from("<I4s", data, 12)
    if chunk_type != b"JSON":
        raise AssertionError("the first GLB chunk is not JSON")
    return json.loads(data[20:20 + chunk_length])


CHECKS: list[tuple[str, Check]] = [
    ("verzió", check_version),
    ("animáció", check_action_slots),
    ("sütés", check_bake),
    ("renderelés", check_render),
    ("GLB-export", check_export),
]


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="doctor.py")
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args(argv)
    args.out.mkdir(parents=True, exist_ok=True)
    failed = 0
    for name, check in CHECKS:
        try:
            detail = check(args.out)
            print(f"hvart: ok    {name}: {detail}", flush=True)
        except Exception as error:  # noqa: BLE001 (every failure is reported, then counted)
            failed += 1
            print(f"hvart: HIBA  {name}: {error}", flush=True)
            traceback.print_exc()
            if name == "verzió":
                break
    return 1 if failed else 0


if __name__ == "__main__":
    arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    sys.exit(main(arguments))
