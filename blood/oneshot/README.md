<!-- Original: web/BUILDING.md -->
# Isolated Kotlin to Blood pilot

Run `pwsh -File blood/oneshot/start.ps1` from the blood worktree. Use the local JDK 21, Gradle cache with the jars listed in plan.py, Python, Bun, Pi, psmux, Windows Terminal and the Ubuntu-24.04 Blood installation used by blood/run.ps1. The worker uses the local model endpoint configured in worker.ts. Each request inherits its model's reasoning defaults.

The launcher audits references, extracts the pinned Kotlin tree and creates a conservative PSI dependency plan. It opens two visible terminals. Each slot tries the same ten fixtures before working on its half of the first batch of up to 50 eligible sources. The comparison runs independently per slot. An initial draft gets the source and ABI only. Muse can attempt one repair using scoped reads and up to three compiler or VM calls. A tool check can expose pass or failure, so a repaired result is separate from first-pass performance.

Inspect `web/build/oneshot/0e86d086/bench/<model>/summary.json` and `pilot/slot-0.json`, `pilot/slot-1.json`. Queue files list reasons for deferral. Answers are cached locally by request and rechecked on restart. To resume in an idle pilot terminal, run `bun blood/oneshot/pipeline.ts 0` or use 1 in the other terminal. A hard kill may leave a pipeline lock directory under the output root. Confirm the slot is stopped before removing its empty lock directory.

The pilot stops for review after the first batch. Cycles, flagged external APIs and internal dependencies remain deferred. Type checks alone cannot establish behavior. Review exact candidate hashes against Kotlin, integrate tests and implementations, and run `pwsh -File blood/run.ps1 -Verify` before advancing. The hybrid browser suite exercises integrated code only. Generated files never count as completed ports.

Run `bun test blood/oneshot` and `python -B blood/oneshot/plan_test.py` for workflow tests.
