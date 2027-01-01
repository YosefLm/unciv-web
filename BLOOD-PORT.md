# Blood port board and doctor

[blood-progress.csv](blood-progress.csv) lists all 850 Kotlin files in the pinned fork, including tests and platform code. Pick one file per worker. Start with Ready, then review external dependencies. Wave order puts prerequisites before their consumers. Within a wave, shared dependencies, small files and lower external risk take priority. Bytes measure source size only. The graph uses conservative Kotlin PSI references. A cycle needs joint planning, and its peer ranks are separate from outside prerequisites.

Standalone means the source has a reviewed translation. An isolated candidate or a test reference alone does not qualify. The screen column lists observed exports only when the implementing file references a single Kotlin source. Blank cells make no runtime claim. Even an observed function covers only the exercised paths.

## Windows checks

Run `./blood/check-windows.ps1` from PowerShell for the rules, language, translation entry and console response suites. This uses Windows Blood 0.0.25 and LLVM 21.1.8 from web/build/blood-win and web/build/llvm-win. Override -Compiler and -LlvmBin to use other local paths. Windows SDK, MSVC libraries, Node and the dependencies in tools/blood-abi are required. The script builds a separate language-native.wasm and checks the ABI and both exports against web/build/blood/language.wasm. It leaves the staged app unchanged.

## Verify the game

With the TeaVM distribution, WebAssembly modules and Playwright dependencies already built, run `python -B blood/parity/doctor.py` from Windows PowerShell. The older run.ps1 uses a Linux toolchain and is outside this Windows workflow.

The doctor checks BloodKit signatures and size budgets, stages the browser build, and runs a fixed-seed Chrome route at 1280 × 720. It compares two original runs and one hybrid run. Every decoded RGBA pixel, encoded PNG byte and the unit route must match. The fixtures fix game IDs, random seeds and the displayed FPS label. The original and port use the same controls.

The printed capture folder contains the three sets of images, screens.csv and runtime.csv. Screen calls include startup and the UI route. The separate post-screen column includes synthetic probes. Internal WASM calls are invisible to this counter. A zero count only means this route did not exercise the JavaScript export. Require a specific export to prevent an unused binding from passing. With the modules built and validation dependencies installed, run

```powershell
python -B blood/parity/doctor.py --require update_key_mix
```

## Refresh the board

```powershell
python -B blood/check_sources.py --index --require-all
python -B blood/oneshot/plan.py
python -B blood/oneshot/board.py --runtime <successful-capture-folder>/runtime.csv
```

Replace the last argument with the path printed by the doctor. Omit --runtime for a source-only board. Reuse the plan while the pinned Kotlin revision stays unchanged.

## Benchmark

```powershell
node blood/hex-bench.mjs
node blood/hex-bench.mjs --browser
```

The Edge benchmark loads the staged bootstrap only. It compares equal outputs before and after each timed run. The object case includes packing, and the packed case reuses input. Both include copying data into and out of WASM. Small calls stay scalar. The batch export is available for future bulk callers. No whole-game speedup has been measured.

## Recorded run

[Screen results](blood-screens.csv) and [runtime calls](blood-runtime.csv) record the fixed-seed Chrome 159.0.8154.113 run. The original was the existing TeaVM web distribution from the sibling Blood checkout. All 19 images matched both original runs. Of 77 JavaScript-facing exports, 44 ran during the screen route. Tile hashing recorded 44,193 calls. The battle and movement modules had no calls before route probes. The new hex batch function also had none. Its Edge microbenchmarks over 331 to 4,921 tiles measured 1.43–2.14× including packing and 3.50–5.19× with prepacked coordinates across two runs. Seven tiles were slower and 37 were near break-even with packing.

## GitHub references for the next ports

- [blood-i18n direction detection](https://github.com/FernandoX7/blood-i18n/blob/1bc364bb8ac85bc705f9261c4dd553ac90b092f9/pkg/i18n/locale/bidi.blood) and [plural rules](https://github.com/FernandoX7/blood-i18n/blob/1bc364bb8ac85bc705f9261c4dd553ac90b092f9/pkg/i18n/data/cldr_plurals.blood) provide test cases for mixed-script text and language selection. Keep Unciv placeholder expansion and mod overrides in the game.
- [Fletch WASM benchmark](https://github.com/jonathanperis/fletch/blob/04d43ac0600a2a53f12dfa762565516bbbb5c891/benchmarks/bench_wasm_cpu.mjs) demonstrates warmup and repeated frame timing. Compare whole map updates as well as isolated calls.
- [Hemoglobird](https://github.com/NikanZeyaei/hemoglobird/tree/4c31588987dbe8f95adedcdcde9480db34a370fc) separates shared simulation and scene logic from platform handling. Its build targets Blood 0.0.26. Review the web boundary before adopting any interfaces.

These are implementation references only. No third-party gameplay code or assets were imported.
