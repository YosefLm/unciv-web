<!-- Original: web/validation/quickstart/README.md -->
<!-- Original: web/BUILDING.md -->
# Browser screen parity

Run from the worktree root. Use the same OS, installed fonts and Chrome binary for each run. Set `CHROME_PATH` when Chrome is outside the default Windows location. The installation and generated PNGs live under ignored `web/build`.

```powershell
.\gradlew.bat -Pweb -PwebCompilerInProcess=true "-Dorg.gradle.jvmargs=-Xmx8192m -XX:MaxMetaspaceSize=1024m" :web:gdx_teavm_web_js_build
npm install --prefix web/build/validation/blood --ignore-scripts --no-audit --no-fund playwright@1.55.1 pngjs@7.0.0
node --test blood/parity/run.test.cjs
# After building the Blood modules
node blood/stage.mjs
$env:BLOOD_OPTIONS = '1'
$env:BLOOD_WORLD = '1'
python blood/parity/verify.py
```

The verifier serves the two builds on ephemeral loopback ports, captures twice from the original, checks repeatability and compares against the staged candidate. It prints a fresh output path under `web/build/validation/blood` and exits nonzero on a failure.

With `BLOOD_OPTIONS=1`, the runner visits Gameplay, Display, Automation and Language options from the menu before Quickstart. It requires three stable frames for each tab and rejects a repeated frame from a prior tab. Without this flag it runs the shorter picker, menu and world route.

With `BLOOD_WORLD=1`, the runner continues through the second tutorial, leader introduction, map and Empire Overview tabs. The launcher turns both flags on for verification.

## Individual steps

For troubleshooting, serve `web/build/dist/js/webapp` on port 18082 and `web/build/blood/site` on port 18083. Then run

```powershell
$dir = "web/build/validation/blood"
node blood/parity/run.cjs capture http://127.0.0.1:18082/ "$dir/original"
node blood/parity/run.cjs capture http://127.0.0.1:18082/ "$dir/repeat"
node blood/parity/run.cjs compare "$dir/original" "$dir/repeat"
$env:BLOOD_EXPECT_CALLS = "1"
try { node blood/parity/run.cjs capture http://127.0.0.1:18083/ "$dir/port" }
finally { Remove-Item Env:BLOOD_EXPECT_CALLS }
node blood/parity/run.cjs compare "$dir/original" "$dir/port"
```

Stop on any nonzero exit. Use fresh directories for each run. The repeat comparison detects unstable reference frames. A reference compared with itself cannot establish port parity. Append `01-language` or `02-main-menu` to each command to stop at an earlier checkpoint. The default includes `03-world` after Quickstart.

Each capture starts with empty storage in headless Chromium at 1280×720, DPR 1, en-US, UTC, sRGB and software WebGL. The same Chrome flags disable font hinting, subpixel positioning and LCD text in both browsers. Without those flags, repeated original runs showed differences on the accented ê in the language options list. The runner seeds Math.random. It intercepts `app.js` in each browser context to set identical game inputs in both builds. The two map seed assignments from `MapParameters.kt` use 1736942400000. The new game ID assignment from `GameInfo.kt` uses `a1120f23-f36f-47a3-b4e2-fdb29fc3baa6`. As described in `GameStarter.kt`, the game ID affects starting resources even for a fixed terrain seed. The runner rejects an unexpected number of assignment sites. When testing options, the harness supplies the same 60 FPS telemetry value to the Display tab's label in both browser contexts. Different digits in the offscreen label change glyph packing and therefore mipmap sampling. Clocks and scheduling are unchanged. World capture waits out the opening highlight and samples off its blink period. Neither build on disk changes. Rendering, asynchronous loading, wall clocks and browser crypto still run live. Screen cues follow the original browser smoke test. After a cue, three successive captures must match. The comparator checks dimensions and every decoded 8-bit RGBA channel of the entire viewport, including alpha. It reports the SHA-256 of equal raw pixels or the count and first location of differing bytes. The Python verifier also requires byte-identical PNG files, including compression and metadata.

This covers only the specified states at this viewport. It does not establish equivalence of all interactions, animations, locales, other screens or platforms.

The hybrid candidate must report a positive cumulative Blood glyph call count at each checkpoint. The reference must have no counter.
