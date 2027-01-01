#!/usr/bin/env bash
# Original: web/build.gradle.kts
set -eu
cd "$(dirname "$0")"
mkdir -p ../web/build/blood
# Host trig imports require wasm-ld flags that native clang rejects.
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
cp perlin/*.blood "$stage/"
sed -i 's/symbols: \["perlin_\*"\]/&, common: Link { ld_flags: ["--allow-undefined"] }/' "$stage/package.blood"
for pkg in update_key movement perlin glyph hex stats calendar language research battle city backend identifiers; do
    source_dir="$pkg"
    if [[ "$pkg" == perlin ]]; then source_dir="$stage"; fi
    output="$PWD/../web/build/blood/$pkg.wasm"
    (cd "$source_dir" && "${BLOOD:-blood}" build --target wasm32-unknown-unknown --emit cdylib -o "$output")
done
