# Original: settings.gradle.kts
"""Verify every migration source reference against the pinned fork revision."""
from pathlib import Path
import argparse
import csv
import io
import zipfile
import re
import subprocess
import sys

BASE = "0e86d0865585e269b1a9498ce88ea579792104a1"
ROOT = Path(__file__).resolve().parents[1]


def files(*args):
    result = subprocess.check_output(["git", *args], cwd=ROOT)
    return set(result.decode("utf-8").splitlines())


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--index", action="store_true", help="Write an index of Kotlin sources and their Blood references")
parser.add_argument("--require-all", action="store_true", help="Require complete JUnit references, including dependency-blocked tests")
args = parser.parse_args()
if args.require_all:
    args.index = True
originals = files("ls-tree", "-r", "--name-only", BASE)
added = files("ls-files", "--cached", "--others", "--exclude-standard", "--", "blood", "progress.md", "bugs.md")
links = {path: [] for path in originals if path.endswith(".kt")}
added -= files("ls-files", "--deleted", "--", "blood")
case_links = {}
errors = []
for name in sorted(added):
    text = (ROOT / name).read_text(encoding="utf-8")
    refs = re.findall(r"^(?://|#|<!--) Original: ([^\s]+)", text, re.MULTILINE)
    if name.endswith(".blood"):
        for source, method, test in re.findall(
            r'^// KotlinTest: ([^#]+)#([^\n]+)\ntest "([^"]+)"', text, re.MULTILINE
        ):
            if source not in refs:
                errors.append(f"{name} is missing the test source {source}")
            case_links.setdefault((source, method), []).append(f"{name}#{test}")
    if not refs:
        errors.append(f"{name} has no Original reference")
    for ref in refs:
        if ref in links and name.endswith(".blood") and not name.endswith("/package.blood"):
            links[ref].append(name)
        if ref not in originals:
            errors.append(f"{name} refers to missing file {ref}")
for key, targets in case_links.items():
    if len(targets) != 1:
        errors.append(f"Multiple translations of {key}: {targets}")
if errors:
    raise SystemExit("\n".join(errors))
print(f"Verified original references in {len(added)} files at {BASE}")

# Reviewed by source file. This tracks translated logic separately from runtime cutover.
# Never count a helper's reference to a Kotlin dependency as a port of that dependency.
standalone = {
    "Perlin", "Constants", "FixedPointMovement",
    "BattleConstants", "BuildConfig", "PlayerType", "CityStatePersonality", "DiplomaticStatus",
    "NeighborDirection", "BaseRuleset", "TerrainType", "GameResource", "INamed",
    "MapResourceSetting", "TradeOfferType", "UncivSound", "Counter", "NamedStats", "SubStat", "YearTextUtil",
}
dependencies = {"NotificationIcons", "Fonts", "ModConstants", "ImageGetter", "WebLauncher"}

def classify(original, targets):
    stem = Path(original).stem
    if not targets:
        return "unstarted"
    if all("test" in Path(t).stem for t in targets):
        return "test only"
    if stem in dependencies:
        return "dependency"
    # Candidate packages alone do not establish coverage of the production API.
    reviewed = {
        "core/src/com/unciv/ui/images/ImageWithCustomSize.kt": {"blood/scene/image_with_custom_size.blood", "blood/scene/image_with_custom_size_tests.blood"},
        "core/src/com/unciv/ui/images/ClippingImage.kt": {"blood/scene/clipping_image.blood", "blood/scene/clipping_image_tests.blood"},
        "core/src/com/unciv/ui/components/NonTransformGroup.kt": {"blood/scene/non_transform_group.blood", "blood/scene/non_transform_group_tests.blood"},
        "core/src/com/unciv/logic/map/tile/TileInterface.kt": {"blood/terrain/tile_interface.blood"},
        "core/src/com/unciv/logic/multiplayer/apiv2/Conf.kt": {"blood/multiplayer_config/multiplayer_config.blood"},
        "core/src/com/unciv/utils/StringExtensions.kt": {"blood/rules/string_extensions.blood"},
        "core/src/com/unciv/utils/EnumLookup.kt": {"blood/rules/enum_lookup.blood"},
        "core/src/com/unciv/models/translations/CompletionPercentage.kt": {"blood/language/completion.blood"},
        "core/src/com/unciv/ui/audio/MusicTrackChooserFlags.kt": {"blood/rules/music_track_chooser_flags.blood"},
        "core/src/com/unciv/ui/screens/devconsole/DevConsoleResponse.kt": {"blood/console_response/console_response.blood", "blood/console_response/console_response_tests.blood"},
        "core/src/com/unciv/logic/event/Event.kt": {"blood/rules/event.blood"},
        "core/src/com/unciv/ui/components/input/ActivationTypes.kt": {"blood/rules/activation_types.blood"},
        "core/src/com/unciv/ui/audio/MusicMood.kt": {"blood/rules/music_mood.blood"},
        "core/src/com/unciv/ui/components/fonts/FontMetricsCommon.kt": {"blood/glyph/font_metrics_common.blood"},
        "core/src/com/unciv/ui/components/tilegroups/UpdateKey.kt": {"blood/update_key/update_key.blood"},
        "core/src/com/unciv/models/TutorialTrigger.kt": {"blood/tutorial_trigger/tutorial_trigger.blood", "blood/tutorial_trigger/tutorial_trigger_tests.blood"},
        "core/src/com/unciv/logic/map/tile/RoadStatus.kt": {"blood/terrain/terrain.blood", "blood/terrain/terrain_tests.blood"},
        "core/src/com/unciv/logic/multiplayer/ServerFeatureSet.kt": {"blood/multiplayer_config/server_features.blood"},
        "core/src/com/unciv/ui/components/extensions/TimeExtensions.kt": {"blood/saves/time_extensions.blood"},
        "core/src/com/unciv/models/ruleset/tile/ResourceType.kt": {"blood/rules/resource_type.blood"},
        "core/src/com/unciv/models/ruleset/unique/UniqueFlag.kt": {"blood/rules/generated_flags.blood", "blood/rules/flag_tests.blood"},
    }
    if original in reviewed and reviewed[original].issubset(targets):
        return "standalone translation"
    if stem in standalone:
        return "standalone translation"
    return "partial or under review"


if args.index:
    index = ROOT / "web/build/blood/source-index.csv"
    index.parent.mkdir(exist_ok=True, parents=True)
    with index.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["Original", "Fork URL", "Status", "Blood files referencing this source"])
        for original, targets in sorted(links.items()):
            url = f"https://github.com/YosefLm/unciv-web/blob/{BASE}/{original}"
            writer.writerow([original, url, classify(original, targets), " | ".join(targets)])
    print(f"{sum(bool(v) for v in links.values())} of {len(links)} Kotlin files referenced. References do not imply completion.")
    from collections import Counter
    print(dict(Counter(classify(k,v) for k,v in links.items())))
    print(index)

    # Collect named JUnit methods from the immutable input. Ignore commented-out
    # annotations. A case is mapped only when a Blood test names its source.
    methods = {}
    ignored = set()
    archive = subprocess.check_output(["git", "archive", "--format=zip", BASE, "tests"], cwd=ROOT)
    with zipfile.ZipFile(io.BytesIO(archive)) as sources:
        for path in sources.namelist():
            if not path.endswith(".kt"):
                continue
            source = sources.read(path).decode("utf-8")
            for annotation in re.finditer(r"(?m)^[ \t]*(?:@Test[ \t]+)?@Ignore\b", source):
                target = re.search(r"\bfun\s+(`[^`]+`|\w+)\s*\(", source[annotation.end():])
                if target:
                    ignored.add((path, target[1].strip("`")))
            for match in re.finditer(r"(?m)^[ \t]*@Test\b", source):
                declaration = re.search(r"\bfun\s+(`[^`]+`|\w+)\s*\(", source[match.end():])
                if not declaration:
                    raise SystemExit(f"Cannot identify test in {path}")
                key = (path, declaration[1].strip("`"))
                if key in methods:
                    raise SystemExit(f"Ambiguous test {key}")
                methods[key] = source.count("\n", 0, match.start()) + 1
    if ignored - methods.keys():
        raise SystemExit(f"Unknown ignored methods: {ignored - methods.keys()}")
    print(f"{len(ignored)} JUnit methods marked @Ignore in the fork")
    missing = case_links.keys() - methods.keys()
    if missing:
        raise SystemExit(f"Unknown original tests: {missing}")
    active_packages = set(re.search(r"for pkg in ([^;]+);", (ROOT / "blood/test.sh").read_text())[1].split())
    runnable = {key for key, targets in case_links.items()
                if any(t.split("/")[1] in active_packages for t in targets)}
    print(f"{len(runnable)} in active packages, {len(case_links.keys() - runnable)} pending dependencies, {len(methods) - len(case_links)} unmapped")
    with index.with_name("test-index.csv").open("w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["Original", "JUnit method", "Fork URL", "Blood test", "Package status", "JUnit ignored"])
        for (path, method), line in sorted(methods.items()):
            url = f"https://github.com/YosefLm/unciv-web/blob/{BASE}/{path}#L{line}"
            key = (path, method)
            status = "active" if key in runnable else "pending dependencies" if key in case_links else "unmapped"
            writer.writerow([path, method, url, " | ".join(case_links.get(key, [])), status, key in ignored])
    print(f"{len(case_links)} explicitly mapped JUnit methods out of {len(methods)} in {len(set(k[0] for k in methods))} source files")

    if args.require_all:
        unmapped = methods.keys() - case_links.keys()
        if len(methods) != 945 or unmapped:
            raise SystemExit(f"Expected 945 pinned methods. Unmapped: {sorted(unmapped)}")

        # Keep the workers' file links current when tests move out of pending.
        if (ROOT / "web/build/oneshot" / BASE[:8] / "plan.json").is_file():
            subprocess.run([sys.executable, "-B", str(ROOT / "blood/oneshot/test_inputs.py")],
                           cwd=ROOT, check=True)
