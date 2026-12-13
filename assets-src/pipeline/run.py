"""Runs one recipe inside Blender; started by tools/assets (pnpm assets:gen).

blender --background --factory-startup --python-exit-code 1 --python assets-src/pipeline/run.py \
    -- --asset props --recipe assets-src/recipes/props.py --raw … --previews … --blend … --result …

Writes the recipe's result (items, triangle counts, placeholders, output files) as JSON to
--result; the Node side adds the sourceHash and merges it into assets-src/manifest.json.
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
    args = parser.parse_args(argv)

    env.check_version()
    env.reset_scene()
    spec = importlib.util.spec_from_file_location(f"recipe_{args.asset}", args.recipe)
    if spec is None or spec.loader is None:
        raise env.PipelineError(f"a recept nem tölthető be: {args.recipe}")
    recipe = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(recipe)

    context = RecipeContext(args.asset, Paths(args.raw, args.previews, args.blend))
    recipe.build(context)
    result = context.finish()
    args.result.parent.mkdir(parents=True, exist_ok=True)
    args.result.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    try:
        main(arguments)
    except env.PipelineError as error:
        print(f"hvart: HIBA: {error}", file=sys.stderr, flush=True)
        sys.exit(1)
