#!/usr/bin/env bash
# Original: tests/build.gradle.kts
set -eu
cd "$(dirname "$0")"
for pkg in hex stats calendar language rules research combat city backend counter deals difficulty terrain holidays history charts queue movement identifiers bindings civilopedia expressions mod_constants storage basics filters console saves translations victory; do
    echo "Testing $pkg"
    case "$pkg" in
        hex|movement|bindings|saves|basics|filters|stats|translations|storage) (cd "$pkg" && "${BLOOD:-blood}" test -k "$pkg.") ;;
        *) (cd "$pkg" && "${BLOOD:-blood}" test) ;;
    esac
done
bash build.sh
