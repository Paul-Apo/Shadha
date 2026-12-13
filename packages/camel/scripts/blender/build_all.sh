#!/usr/bin/env bash
# Runs the whole model prep, headless: decimate, mouth, skeleton, eyes, export, then compresses
# the result into <work_dir>/camel.glb and camel-lite.glb.
# Usage: build_all.sh <source.glb> <work_dir>   (about a minute; BLENDER=path if not on PATH)
# Blender's own Python needs numpy for the glTF add-on; point BLENDER_PYDEPS at a folder that has it
# (a numpy wheel for Blender's Python version, unpacked) if the Blender install lacks it.
set -euo pipefail
SRC=$1
WORK=$2
HERE=$(cd "$(dirname "$0")" && pwd)
BLENDER=${BLENDER:-blender}
export PYTHONPATH="${BLENDER_PYDEPS:-}:$HERE"
run() { "$BLENDER" --python-use-system-env -b "$@" 2>&1 | grep -E "^(MESH|DECIM|SEAM|SPLIT|EYE|SAVED|EXPORTED)|Error:|Traceback \(most recent call last\):$" | grep -v cattrs || true; }
mkdir -p "$WORK"
run --python "$HERE/inspect_and_decimate.py" -- "$SRC" "$WORK/base.blend" 160000
run "$WORK/base.blend" --python "$HERE/mouth.py" -- "$WORK/mouth.blend"
run "$WORK/mouth.blend" --python "$HERE/skeleton.py" -- "$WORK/rig.blend"
run "$WORK/rig.blend" --python "$HERE/eyes.py" -- "$WORK/eyes.blend"
run "$WORK/eyes.blend" --python "$HERE/export.py" -- "$WORK/camel-rigged.glb"
node "$HERE/../model/optimise-rigged.mjs" "$WORK/camel-rigged.glb" "$WORK"
