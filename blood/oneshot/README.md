<!-- Original: web/BUILDING.md -->
# Continuous Kotlin to Blood translation

For a fresh benchmark run `pwsh -File blood/oneshot/start.ps1 -Pilot` from the blood worktree. Use the local JDK 21, Gradle cache with the jars listed in plan.py, Python, Bun, Pi, psmux, Windows Terminal and the Ubuntu-24.04 Blood installation used by blood/run.ps1. The worker uses the local model endpoint configured in worker.ts. Each request inherits its model's reasoning defaults.

The launcher audits references, extracts the pinned Kotlin tree and creates a conservative PSI dependency plan. It opens two visible terminals. Each slot tries the same ten fixtures before working on its half of the first batch of up to 50 eligible sources. The comparison runs independently per slot. An initial draft gets the source and ABI only. Muse can attempt one repair using scoped reads and up to three compiler or VM calls. A tool check can expose pass or failure, so a repaired result is separate from first-pass performance.

Inspect `web/build/oneshot/0e86d086/bench/<model>/summary.json` and `pilot/slot-0.json`, `pilot/slot-1.json`. Queue files list reasons for deferral. Answers are cached locally by request and rechecked on restart. To resume in an idle pilot terminal, run `bun blood/oneshot/pipeline.ts 0` or use 1 in the other terminal. A hard kill may leave a pipeline lock directory under the output root. Confirm the slot is stopped before removing its empty lock directory.

The pilot stops for review after the first batch. Cycles, flagged external APIs and internal dependencies remain deferred. Type checks alone cannot establish behavior. Review exact candidate hashes against Kotlin, integrate tests and implementations, and run `pwsh -File blood/run.ps1 -Verify` before advancing. The hybrid browser suite exercises integrated code only. Generated files never count as completed ports.

Run `bun test blood/oneshot` and `python -B blood/oneshot/plan_test.py` for workflow tests.

## Continuous mode after benchmarking

Run ./blood/oneshot/start.ps1 after both benchmark summaries exist. This builds test-inputs.json and opens both native Pi sessions in a split Windows Terminal. The Muse configuration matches the local 1,048,576-token context window. Each request has a separate 32,768-token output budget and a 30-minute timeout. No reasoning override is used.

Check ./blood/pi-status.ps1 and web/build/oneshot/0e86d086/tested/muse-glimmer-1.5-30b/verified.json. The old continuous directory supplies prior drafts for rechecking only. Every candidate needs a runnable contract registered in contracts.ts. The test manifest links Kotlin suites by PSI dependencies and filenames. These are hints. A link alone does not establish execution. Both workers receive the assertions and can read linked Kotlin and Blood files using read_input with part tests and a zero-based page number. The shared compiler tools operate in isolated directories.

The native command uses five options. The agent directory holds the local model config, the model selects the provider and model ID, session saving is disabled, built-in tools are disabled and one extension supplies the translation tools and response handoff. The extension loads skills/unciv-kt-to-blood/SKILL.md for each translation and repair, appends its body to Pi's system prompt and records its SHA-256 alongside the response. A changed skill invalidates cached native answers. The tool-free comparison still uses its own prompt.

MultiFilter has an explicit package adapter for its original JUnit ports. Other registered candidates use source-derived checks unless a dedicated suite is detected, in which case a missing adapter blocks assignment. Consumer coverage remains incomplete. Unregistered files are listed in needs-coverage.json. Add tests and adapters before dispatching more work. Reload idle slots after changing the registry.

On failures the worker repairs the same source. After three unsuccessful repairs or a blocked response it waits for investigation. Inspect the .failure file, correct the problem, and signal another attempt by creating the adjacent .failure.retry file. The worker never promotes a compiler-only result. Cyclic dependencies require integration work before they can run. The scheduler rechecks passing candidates and runs the full integrated verification after each 50 passes. The browser suite covers the hybrid build. Candidate passes are distinct from reviewed standalone integrations.
