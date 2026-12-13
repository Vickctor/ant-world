"""The Blender environment every recipe starts from: version check, empty scene, units, seed."""

import hashlib
import random
from pathlib import Path

import bpy

FPS = 30
"""Animation frame rate of every clip (docs/ASSETS.md, contract)."""

PIPELINE_DIR = Path(__file__).resolve().parents[1]
ASSETS_SRC = PIPELINE_DIR.parent
VERSION_FILE = ASSETS_SRC / "BLENDER_VERSION"


class PipelineError(Exception):
    """A failure the user can act on; the runner prints the message without a traceback."""


def expected_version() -> str:
    """Major.minor from assets-src/BLENDER_VERSION, e.g. "5.3"."""
    return VERSION_FILE.read_text(encoding="utf-8").strip()


def running_version() -> str:
    major, minor = bpy.app.version[0], bpy.app.version[1]
    return f"{major}.{minor}"


def check_version() -> None:
    expected = expected_version()
    actual = running_version()
    if actual != expected:
        raise PipelineError(
            f"Blender {actual} fut, de a pipeline {expected}-ös verziót vár "
            f"(assets-src/BLENDER_VERSION). Telepítsd: brew install --cask blender"
        )


def reset_scene() -> bpy.types.Scene:
    """Removes the factory start-up objects and sets millimetre units and 30 fps.

    1 Blender unit = 1 mm; the scene's unit scale only labels lengths in the UI, the exported
    numbers stay raw units.
    """
    for collection in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.cameras,
                       bpy.data.lights, bpy.data.actions, bpy.data.images, bpy.data.curves,
                       bpy.data.armatures, bpy.data.collections):
        for block in list(collection):
            collection.remove(block)
    scene = bpy.context.scene
    units = scene.unit_settings
    units.system = "METRIC"
    units.scale_length = 0.001
    units.length_unit = "MILLIMETERS"
    scene.render.fps = FPS
    scene.render.fps_base = 1.0
    scene.frame_start = 0
    scene.frame_end = 0
    scene.frame_set(0)
    return scene


def rng_for(asset_id: str) -> random.Random:
    """A random stream fixed by the asset id: the same recipe always builds the same mesh."""
    digest = hashlib.sha256(asset_id.encode("utf-8")).digest()
    return random.Random(int.from_bytes(digest[:8], "big"))


def link(obj: bpy.types.Object, collection: bpy.types.Collection | None = None) -> bpy.types.Object:
    (collection or bpy.context.scene.collection).objects.link(obj)
    return obj


def new_collection(name: str) -> bpy.types.Collection:
    collection = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if collection.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(collection)
    return collection


GENERATED_NOTE = """Ezt a fájlt a pipeline generálta (pnpm assets:gen), és bármikor felülírja.
Kézi szerkesztés előtt vedd át: pnpm assets:adopt <id> (docs/ASSETS.md).
"""


def log(message: str) -> None:
    """A line the Node runner shows even without --verbose."""
    print(f"hvart: {message}", flush=True)


def save_generated_blend(path: Path) -> None:
    """Saves the scene as a throw-away generated .blend, marked so nobody edits it by mistake."""
    scene = bpy.context.scene
    scene["hv_generated"] = True
    note = bpy.data.texts.get("OLVASS_EL") or bpy.data.texts.new("OLVASS_EL")
    note.from_string(GENERATED_NOTE)
    bpy.context.preferences.filepaths.save_version = 0
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(path), check_existing=False, compress=True)


ADOPTED_NOTE = """Átvett fájl (pnpm assets:adopt): kézzel szerkesztheted, a pipeline nem írja felül egészben.
A szkript csak a manifestben „script” tulajdonúnak jelölt részeket generálja újra (pnpm assets:gen),
és előtte ellenőrzi, hogy kézzel nem változtak-e. Exportálás: pnpm assets:export <id>.
A csontneveket, az origót és a méretarányt (1 egység = 1 mm) hagyd meg (docs/ASSETS.md).
"""


def open_blend(path: Path) -> None:
    """Loads an adopted .blend in place of the empty scene."""
    if not path.exists():
        raise PipelineError(f"nincs ilyen fájl: {path}")
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False)


def save_adopted_blend(path: Path) -> None:
    """Saves the adopted .blend in place: marked as hand-owned, with the adoption note."""
    scene = bpy.context.scene
    scene["hv_generated"] = False
    note = bpy.data.texts.get("OLVASS_EL") or bpy.data.texts.new("OLVASS_EL")
    note.from_string(ADOPTED_NOTE)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(path), check_existing=False, compress=True)
