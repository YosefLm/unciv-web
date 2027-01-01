#!/usr/bin/env bash
# Original: tests/build.gradle.kts
set -eu
export BLOOD_NO_VERDICT_CACHE=1
cd "$(dirname "$0")"
for pkg in update_key glyph perlin hex stats calendar language rules research combat city backend counter deals difficulty terrain holidays history charts queue movement identifiers bindings civilopedia expressions mod_constants storage basics filters console saves translations victory tutorial_trigger translation_entry console_response multiplayer_config scene; do
    echo "Testing $pkg"
    expected=$(awk '/^test "/ { n++ } END { print n+0 }' "$pkg"/*.blood)
    result=$(case "$pkg" in
        hex|movement|bindings|saves|basics|filters|stats|translations|storage|deals|victory|rules|expressions|combat|queue|calendar) (cd "$pkg" && "${BLOOD:-blood}" test -k "$pkg.") ;;
        mod_constants) (cd "$pkg" && "${BLOOD:-blood}" test -k "mods.") ;;
        *) (cd "$pkg" && "${BLOOD:-blood}" test) ;;
    esac) || { echo "$result" >&2; exit 1; }
    echo "$result"
    if [[ "$expected" == 0 || "$result" != *"picked=$expected executed=$expected passed=$expected failed=0 skipped=0 refused=0"* ]]; then
        echo "$pkg did not pass every declared test ($expected expected)" >&2
        exit 1
    fi
done
bash build.sh
