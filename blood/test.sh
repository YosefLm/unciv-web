#!/usr/bin/env bash
# Original: tests/build.gradle.kts
set -eu
cd "$(dirname "$0")"
for pkg in hex stats calendar language rules; do
    echo "Testing $pkg"
    (cd "$pkg" && "${BLOOD:-blood}" test)
done
bash build.sh
