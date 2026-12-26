# Original: tests/build.gradle.kts
# Check draft test syntax separately from the green suite. Name resolution
# failures are expected here and do not establish that the tests can run.
set -eu
cd "$(dirname "$0")"
status=0
for pkg in pending/*; do
    [ -f "$pkg/package.blood" ] || continue
    if result=$(cd "$pkg" && "${BLOOD:-blood}" test --list 2>&1); then
        printf '%s now lists tests. Review integration.\n' "$pkg"
    elif grep -q 'rejected unbound_name' <<<"$result" && ! grep -q 'syntax_error' <<<"$result"; then
        printf '%s unresolved names\n' "$pkg"
    else
        printf '%s\n%s\n' "$pkg" "$result" | head -n 12
        status=1
    fi
done
exit "$status"
