#!/usr/bin/env bash
# Original: web/build.gradle.kts
set -eu
cd "$(dirname "$0")"
mkdir -p ../web/build/blood
for pkg in movement perlin glyph hex stats calendar language research battle city backend identifiers; do
    (cd "$pkg" && "${BLOOD:-blood}" build --target wasm32-unknown-unknown --emit cdylib -o "../../web/build/blood/$pkg.wasm")
done
