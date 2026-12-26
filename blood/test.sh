#!/usr/bin/env bash
# Original: tests/build.gradle.kts
set -eu
cd "$(dirname "$0")"
for pkg in hex stats calendar language rules research combat city backend counter deals difficulty terrain holidays history charts queue movement identifiers bindings civilopedia expressions mod_constants; do
    echo "Testing $pkg"
    (cd "$pkg" && "${BLOOD:-blood}" test)
done
bash build.sh
