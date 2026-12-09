#!/usr/bin/env bash
set -euo pipefail

vendor="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
upstream="2a7717eef4ba86236d1d1649784e4ebab4743602"

if [[ $# -gt 0 ]]; then
  mkdir -p "$1"
  output="$(cd "$1" && pwd)"
  if [[ -n "$(find "$output" -mindepth 1 -maxdepth 1 -print -quit)" ]]; then
    printf 'Choose an empty output directory to avoid retaining stale assets.\n' >&2
    exit 1
  fi
else
  output="$(mktemp -d "${TMPDIR:-/tmp}/cozy-mah-runtime.XXXXXX")"
fi

source="$(mktemp -d "${TMPDIR:-/tmp}/cozy-mah-source.XXXXXX")"
trap 'rm -rf -- "$source"' EXIT
curl --fail --location --silent --show-error --retry 2 \
  "https://codeload.github.com/ffalt/mah/tar.gz/$upstream" |
  tar -xz --strip-components=1 -C "$source"

cd "$source"
patch -p1 < "$vendor/cozyweb.patch"
cp "$vendor/build-config.json" custom-build-config.json
node "$vendor/localize-boards.mjs" src/assets/data/boards.json "$vendor/boards.zh.json"
npm ci --no-audit --no-fund
npm run build -- --configuration production --base-href /games/mah/

cp -R dist/. "$output/"
cp LICENSE "$vendor/CREDITS.html" "$output/"
mkdir -p "$output/licenses"
cp src/app/components/icons/README.md "$output/licenses/ICONS.md"
printf '%s\n' "$output"
