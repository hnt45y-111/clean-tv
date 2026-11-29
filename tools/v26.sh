#!/bin/bash
# v26 versions: each app counts from its first v26 build — 26.0.0, then 26.0.1, 26.0.2 … one per build, never repeated.
# usage: bash tools/v26.sh <first-v26-run-number> <path/to/app/build.gradle>
# (the number comes from the build's own run number, so builds running at the same time can never get the same version)
set -e
BASE="$1"; G="$2"; RUN="${GITHUB_RUN_NUMBER:-$BASE}"
N=$(( RUN - BASE )); [ "$N" -lt 0 ] && N=0
V="26.0.$N"
sed -i "s/versionName '[^']*'/versionName '$V'/" "$G"
echo "V26=$V" >> "$GITHUB_ENV"
echo "version $V"
