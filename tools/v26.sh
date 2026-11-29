#!/bin/bash
# v26 versions: every app starts at 26.0.0 and each new release of it adds one (26.0.1, 26.0.2 …).
# usage: bash tools/v26.sh <release-tag-prefix> <path/to/app/build.gradle>
# N = how many releases of this app already carry a 26.0.x name; the new build is 26.0.N.
set -e
P="$1"; G="$2"
N=$(gh release list --repo "$GITHUB_REPOSITORY" --limit 400 --json tagName,name \
  --jq "[.[] | select(.tagName | startswith(\"$P-\")) | select(.name | test(\"26[.]0[.][0-9]+\"))] | length" 2>/dev/null || echo 0)
V="26.0.${N:-0}"
sed -i "s/versionName '[^']*'/versionName '$V'/" "$G"
echo "V26=$V" >> "$GITHUB_ENV"
echo "version $V"
