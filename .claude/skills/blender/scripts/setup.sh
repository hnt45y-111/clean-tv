#!/bin/bash
# Installs Blender (the official "bpy" package from PyPI) once per container, outside the repository.
# Prints the Python to run Blender scripts with. About 1 GB on disk.
set -e
V="${BLENDER_VERSION:-5.3.1}"
D="$HOME/.blender"
P="$D/bin/python"
if ! "$P" -c "import importlib.metadata as m,sys,uharfbuzz,pathops,fontTools; sys.exit(m.version('bpy')!='$V')" 2>/dev/null; then
  if command -v uv >/dev/null; then
    [ -x "$P" ] || uv venv -q --python 3.13 "$D" >&2
    uv pip install -q --python "$P" "bpy==$V" fonttools uharfbuzz skia-pathops >&2
  else
    [ -x "$P" ] || python3.13 -m venv "$D" >&2
    "$P" -m pip install -q "bpy==$V" fonttools uharfbuzz skia-pathops >&2
  fi
fi
echo "$P"
