"""Runs one recipe inside Blender; started by tools/assets (pnpm assets:gen, adopt, export).

blender --background --factory-startup --python-exit-code 1 --python assets-src/pipeline/run.py \
    -- --asset props --recipe assets-src/recipes/props.py --raw … --previews … --blend … --result …

Modes (--mode): `gen` builds from the recipe in an empty scene; `adopt` marks the adopted
.blend (--open) as hand-owned and fingerprints its parts; `export` checks and exports the
adopted .blend; `regen` first rebuilds its script-owned parts (--owners: a JSON file of each
part's owner and last fingerprint) and saves it.

Writes the result (items, triangle counts, placeholders, output files, part fingerprints) as
JSON to --result; the Node side adds the sourceHash and merges it into assets-src/manifest.json.
"""

import argparse
import importlib.util
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from hvart import env  # noqa: E402
from hvart.recipe import Paths, RecipeContext  # noqa: E402


def main(argv: list[str]) -> None:
    parser = argparse.ArgumentParser(prog="run.py")
    parser.add_argument("--asset", required=True)
    parser.add_argument("--recipe", required=True, type=Path)
    parser.add_argument("--raw", required=True, type=Path)
    parser.add_argument("--previews", required=True, type=Path)
    parser.add_argument("--blend", required=True, type=Path)
    parser.add_argument("--result", required=True, type=Path)
    parser.add_argument("--mode", choices=("gen", "adopt", "export", "regen"), default="gen")
    parser.add_argument("--open", type=Path)
    parser.add_argument("--owners", type=Path)
    args = parser.parse_args(argv)

    env.check_version()
    if args.mode == "gen":
        env.reset_scene()
    else:
        if args.open is None:
            raise env.PipelineError(f"--mode {args.mode}: hiányzik az --open <fájl.blend>")
        env.open_blend(args.open)
    spec = importlib.util.spec_from_file_location(f"recipe_{args.asset}", args.recipe)
    if spec is None or spec.loader is None:
        raise env.PipelineError(f"a recept nem tölthető be: {args.recipe}")
    recipe = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(recipe)

    context = RecipeContext(args.asset, Paths(args.raw, args.previews, args.blend))
    recipe.build(context)
    if args.mode == "gen":
        result = context.finish()
    elif args.mode == "adopt":
        result = context.adopt(args.open)
    else:
        owners = json.loads(args.owners.read_text(encoding="utf-8")) if args.owners else {}
        result = context.finish_adopted(args.open, owners, regenerate=args.mode == "regen")
    args.result.parent.mkdir(parents=True, exist_ok=True)
    args.result.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    try:
        main(arguments)
    except env.PipelineError as error:
        print(f"hvart: HIBA: {error}", file=sys.stderr, flush=True)
        sys.exit(1)
