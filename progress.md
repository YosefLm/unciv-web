<!-- Original: README.md -->
# Unciv Blood migration

Source [YosefLm/unciv-web](https://github.com/YosefLm/unciv-web/tree/0e86d0865585e269b1a9498ce88ea579792104a1). The fork contains 850 Kotlin files. **Partial conversion. The latest seven-view comparison failed on Language options.**

- Created isolated worktree on codex/unciv-blood at the fork master revision above.
- Verified Blood 0.0.23 Linux x86-64 against the release SHA256SUMS. Using Ubuntu 24.04 under WSL with Clang 18.
- Built the original browser app and staged a hybrid candidate in web/build/blood/site.
- Acceptance requires identical dimensions and every RGBA byte equal for equivalent states. See screen evidence below.

## First integration

Five packages compile to WebAssembly. The generated browser build calls Blood for these operations.

| Package | Operations in the browser |
| --- | --- |
| glyph | Font metrics, glyph extents, baseline and bearings |
| hex | Tile counts and hex distances including signed 32-bit overflow |
| stats | Empty check and sum, preserving TeaVM number precision |
| calendar | Maya total tuns |
| language | First-run language table width and fractional percentage visibility |

Other converted logic, including map sizing, coordinate serialization, stat formatting, keyboard cycling and rules constants, is tested separately. Kotlin still controls navigation, drawing, most gameplay, storage and platform services. There is no Android or desktop Blood build.

31 Blood tests and six WebAssembly tests passed, including 25,921 hex coordinate pairs, 10,001 years and all 1,001 percentage values. Four comparator tests passed including one-byte alpha changes. The hybrid app still requires TeaVM and Canvas. No standalone Blood client exists yet.

## Run locally

From the worktree root, run `./blood/run.ps1 -Serve` and open [the local game](http://127.0.0.1:18083/). Use `./blood/run.ps1 -Verify` for the browser comparisons. Add `-RebuildWeb` after changing Kotlin or web assets. The first run needs Java 21, Python, Node, Chrome, WSL Ubuntu 24.04, Clang 18, lld 18 and Blood 0.0.23. Set `-Compiler` to a different Linux path if needed.

The [source index](web/build/blood/source-index.csv) lists all 850 Kotlin paths, pinned GitHub links and corresponding Blood files. It is regenerated locally. Blood source and tests refer to 32 Kotlin files, including dependencies. This count does not measure how many files are fully converted.

## Reproduce from this worktree

Run in PowerShell with the verified Linux compiler in WSL. The default Java process exceeded the Windows command length limit (error 206). The in-process command below succeeded.

```powershell
.\gradlew.bat -Pweb -PwebCompilerInProcess=true "-Dorg.gradle.jvmargs=-Xmx8192m -XX:MaxMetaspaceSize=1024m" :web:gdx_teavm_web_js_build
python blood/check_sources.py --index
wsl -d Ubuntu-24.04 -- env BLOOD_CC=clang-18 BLOOD_WASM_LD=wasm-ld-18 BLOOD=/opt/unciv-tools/blood bash blood/test.sh
node --test blood/wasm.test.mjs
node blood/stage.mjs
npm install --prefix web/build/validation/blood --ignore-scripts --no-audit --no-fund playwright@1.55.1 pngjs@7.0.0
node --test blood/parity/run.test.cjs
$env:BLOOD_OPTIONS = '1'
python blood/parity/verify.py
```

The staging script expects the pinned unobfuscated TeaVM output. It checks every replacement occurs once, loads the compiled exports, validates JavaScript syntax and writes a separate candidate under web/build/blood/site. Changes to TeaVM code generation may require updating the script.

## Screen evidence

Chrome 159.0.8154.113 ran at 1280×720 with DPR 1, en-US, UTC, sRGB and software WebGL. Each comparison includes 3,686,400 RGBA bytes and checks encoded PNGs. Both builds received identical test inputs in memory. The map seed alone was insufficient because the game ID affects starting resources. See [test controls](blood/parity/README.md).

The direct Quickstart route passed with two original captures and the hybrid. The extended route opened four options tabs before Quickstart. The candidate recorded 125, 164 and 357 cumulative Blood glyph calls at the picker, menu and world checkpoints. The world checkpoint is the opening view with the welcome popup visible.

### Latest extended run

Six checkpoints matched. The overall result is **FAIL**. Local links point to the ignored build directory.

| View | Result | PNG SHA-256 of candidate |
| --- | --- | --- |
| [01-language](web/build/validation/blood/parity-45v1rzz8/port/01-language.png) | Matched | `1cedac37782e8cfc20b23e01a4a5fc3e0c4866fe4e6a53808497c9df236b5b09` |
| [02-main-menu](web/build/validation/blood/parity-45v1rzz8/port/02-main-menu.png) | Matched | `5d7ba2004a6712e6e5556ea68c6d061a2a1fba1df3cfa7bb0ca8d7379572de23` |
| [options-gameplay](web/build/validation/blood/parity-45v1rzz8/port/options-gameplay.png) | Matched | `152487b44b878f1a68cce89691656eb0c1c41eea001f94c2deb3b7412731f8bb` |
| [options-display](web/build/validation/blood/parity-45v1rzz8/port/options-display.png) | Matched | `4874adf65491643b4b77c96062be6cc47428dcaad60830d8a6d3429412f3be61` |
| [options-automation](web/build/validation/blood/parity-45v1rzz8/port/options-automation.png) | Matched | `3ed36e981780bd2b3fcf2798fb6829ca5316f46c6c4da5230d235f617f901bf5` |
| [options-language](web/build/validation/blood/parity-45v1rzz8/port/options-language.png) | 304 differing bytes | `006e7cd715cdc7c14b298b5bf5f564f2e3d5f25d9d89c22984488880079e3934` |
| [03-world](web/build/validation/blood/parity-45v1rzz8/port/03-world.png) | Matched | `23d20e4b3bffd865550e0fcd09d2304898bd0fdf2e7ef0e7c3ca4431a9da1232` |

[Reference language tab](web/build/validation/blood/parity-45v1rzz8/original/options-language.png) and [candidate language tab](web/build/validation/blood/parity-45v1rzz8/port/options-language.png) first differ at (621, 638) in the red channel, within the ê glyph in Português. An earlier pair matched, but separate original-only repeats differed by 299 and 306 channel bytes. Pinning the Chrome font flags made the last two original captures agree. The remaining discrepancy has no confirmed cause. No masks or tolerance were applied.

## Remaining work

- Trace the glyph pixels from browser rasterization through font atlas placement and mipmap upload. Repeat the full comparison after isolating the difference.
- Replace generated JavaScript substitutions with source-level interfaces as more subsystems move to Blood.
- Integrate the remaining map, stats, language and rules functions. Port the remaining game simulation, UI widgets, saves, networking and platform backends.
- Extend identical-state testing to the remaining views, animations, locales, resolutions and platforms. Matching selected hybrid screens cannot establish full game parity.
