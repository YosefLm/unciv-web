<!-- Original: web/BUILDING.md -->
<!-- Original: tests/build.gradle.kts -->
# Unciv Blood port

Use this file as the sole project handoff. Start each run here, including subagents. Use source files, live processes, test results and logs as evidence. Keep the current state and next actions here. Append measured results to progress.md and original bug references to bugs.md. The file blood/oneshot/handoff.md is a machine prompt for individual translations only.

## Goal and working directory

Work in C:\gits\Unciv-blood on branch blood, origin https://github.com/YosefLm/unciv-web. Pinned Kotlin revision 0e86d0865585e269b1a9498ce88ea579792104a1. Preserve the other worktree and in-flight changes. Use Blood 0.0.25. Retain an Original reference on every ported file and KotlinTest references to individual original methods. Preserve upstream behavior, recording existing bugs without fixing them unless required to compile or run.

Run the 945 original test cases against their real implementations first. Convert the entire project in dependency order. Replace the TeaVM runtime and remaining Kotlin dependencies. Completion requires the standalone Blood game, original behavior, end-to-end tests and byte-identical screens. Hybrid parity and isolated VM tests alone cannot establish completion.

## Every hourly run

1. Check the branch, git status, live ledger and latest logs. Use subagents with separate scopes for independent verification and actual implementation or repairs. Avoid duplicate jobs. Keep both remote NemoChonk Pi sessions visible in Windows Terminal via psmux. Use the existing watchdog and keep worker tools scoped to the repository and assigned files. Preserve the skills.
2. Run the commands below. Compare results with the previous checkpoint. Distinguish executable original methods, tests derived from source, VM candidates and actual runtime integration. Record completed results only. An inventory entry, draft, proposal, active process or passing type check is insufficient.
3. Prioritize a pending original suite, its dependencies and failures. Execute real assertions against the candidate, reject a deliberately broken implementation, and run affected tests after edits. Do not unlock dependents on failure. If no job is eligible, inspect the blocking dependency graph and implement the missing dependency or a tested interface. Continue work in the same run. Do not just report.
4. Keep the existing full gate every 50 passing candidates. Run full verification after runtime changes. Check PNG bytes and decoded pixels. Update this file, append results to progress.md and commit and push verified changes to origin blood. Keep status updates short. Ask Pi for an independent yes/no completion assessment before declaring completion.

## Verification in PowerShell

~~~powershell
Set-Location C:\gits\Unciv-blood
git status --short --branch
$b = 'web/build/oneshot/0e86d086'
Get-Content "$b/watchdog.json"
Get-Content "$b/tested/muse*/verified.json" -Raw | ConvertFrom-Json | Measure-Object
pwsh -NoProfile -File blood/pi-status.ps1
python blood/check_sources.py --index --require-all
bun blood/oneshot/integrate.ts
bun test ./blood/oneshot/original-suites.test.ts
pwsh -NoProfile -File blood/run.ps1 -Verify
~~~

Check exit codes. The final command is the full native and hybrid browser gate. Avoid overlapping full runs. web/build/blood/test-index.csv maps individual JUnit methods. Keep disabled and ignored methods distinct. Never add suite totals together if they cover the same original methods.

## Live workflow

Bun continuous.ts slots 0 and 1 drive Pi in blood-pilot-0 and blood-pilot-1. The local blood-watchdog session handles restarts, stale leases and model warm-up. For live work inspect the Pi status line, not stale active-file markers or private reasoning. The hourly Codex heartbeat is separate from this watchdog. Keep the former 30-minute Codex timer disabled.

Both live Pi translators use nemochonk-mtp at http://10.1.0.9:4000/v1 with a 262144-token context and shared Blood documentation prefix. Local NemoChonk-Nano-95B-A7B-Preview on localhost:8090 remains the reviewer. The historical tested/muse-glimmer-1.5-30b directory identifies the existing ledger, not the live provider. Check native-0 and native-1 models.json, recent skill receipts and Pi connections. To reload at a job boundary put the current slot PID from slot-N.lock/pid in slot-N.reload in the tested model directory. Avoid duplicate leases. After three failures preserve the existing escalation path. Replay a corrected saved draft with bun blood/oneshot/repair.ts --replay followed by the exact Kotlin path after checking leases.

## Checkpoint and next actions

- Dec 28 2026 17:10 UTC. Full verification web/build/hour18full.log exited 0. 644 native tests passed and all 19 hybrid screenshots matched byte for byte. 448 active and 497 pending of 945 mapped originals including 14 marked ignored. VM replay passed 42 distinct original methods across 43 stored packages (21 methods) and four standalone adapters (21 more). Four adapter mutation probes passed with 28 assertions. AwtClipboard and FetchHttpClientEngine passed candidate checks only. Their host integrations are unverified.
- WebFont.getCharPixmap now uses Blood Wasm for header, dimensions and signed 64-bit RGBA payload checks at all four emitted sites. Browser usage in web/build/validation/blood/parity-oe48ybro/port/blood-usage.json shows 342 calls each. A three-channel mutant failed. Drawing and pixel transfer still depend on the browser and TeaVM. Avoid per-pixel Wasm crossings. Native nestedBatchRestoresOuterTextureBindings passed and rejected inverted version checking. GL integration, texture eviction and mipmap updates remain pending. Next inspect blood/pending/widgets/bitmap_tests.blood for shared mipmap batching.
- Both remote translators were connected at startup. WebFontRasterizer.kt saved repair held after unavailable review, see progress.md. Check live leases and saved errors before replaying. SystemUtils failed the straight-line test format check twice. Inspect these rejections before spending further inference.
- Direct Kotlin PSI extraction now generates HexMath.getLatitude and getLongitude with python -B blood/oneshot/direct.py --write. The normal run verifies source freshness. Staging replaces both arithmetic bodies with Blood Wasm and preserves TeaVM null and suspension handling. Browser counters in web/build/validation/blood/parity-ha1mbhll/port/blood-usage.json recorded 7920 latitude and 5772 longitude calls. Changing subtraction to addition failed original cloneIsIndependent in web/build/coord-mut.log. Two live methods replaced, no entire file retired. Standalone game remains open.
- Keep token use low. Prioritize actual runtime replacements and pending original tests. Extend the deterministic subset only with typed semantics and reject unsupported expressions. The font path needs explicit Canvas host bindings for embedded JSBody. GoldenAgeManager tests use fixture city counts and unconditional unique strings. Live triggers, notifications and conditional matching remain open. Log review timeouts and group 81 cycle persist. Keep full gate at 50 passing candidates and after runtime changes.
