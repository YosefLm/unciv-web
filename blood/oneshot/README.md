<!-- Original: web/BUILDING.md -->
# Continuous Kotlin to Blood translation

For a fresh benchmark run `pwsh -File blood/oneshot/start.ps1 -Pilot` from the blood worktree. Use the local JDK 21, Gradle cache with the jars listed in plan.py, Python, Bun, Pi, psmux, Windows Terminal and the Ubuntu-24.04 Blood installation used by blood/run.ps1. The worker uses the local model endpoint configured in worker.ts. Each request inherits its model's reasoning defaults.

The launcher audits references, extracts the pinned Kotlin tree and creates a conservative PSI dependency plan. It opens two visible terminals. Each slot tries the same ten fixtures before working on its half of the first batch of up to 50 eligible sources. The comparison runs independently per slot. An initial draft gets the source and ABI only. Muse can attempt one repair using scoped reads and up to three compiler or VM calls. A tool check can expose pass or failure, so a repaired result is separate from first-pass performance.

Inspect `web/build/oneshot/0e86d086/bench/<model>/summary.json` and `pilot/slot-0.json`, `pilot/slot-1.json`. Queue files list reasons for deferral. Answers are cached locally by request and rechecked on restart. To resume in an idle pilot terminal, run `bun blood/oneshot/pipeline.ts 0` or use 1 in the other terminal. A hard kill may leave a pipeline lock directory under the output root. Confirm the slot is stopped before removing its empty lock directory.

The pilot stops for review after the first batch. Cycles, flagged external APIs and internal dependencies remain deferred. Type checks alone cannot establish behavior. Review exact candidate hashes against Kotlin, integrate tests and implementations, and run `pwsh -File blood/run.ps1 -Verify` before advancing. The hybrid browser suite exercises integrated code only. Generated files never count as completed ports.

Run `bun test blood/oneshot` and `python -B blood/oneshot/plan_test.py` for workflow tests.

## Continuous mode after benchmarking

Use ./blood/oneshot/start.ps1 for new sessions after both benchmark summaries exist. In existing idle psmux terminals run bun blood/oneshot/continuous.ts 0 and bun blood/oneshot/continuous.ts 1 respectively. Both select the same winner. Completed assessments are saved under web/build/oneshot/0e86d086/continuous. A worker crash can leave a .lock directory. Verify its pid is gone before clearing that specific lock.

Workers use the pinned plan in dependency order. A cycle uses provisional Kotlin declarations within the group. Failed dependencies remain unresolved for integration, but downstream drafts may use Kotlin signatures. Each assessment is recorded in progress.md. Every 50 files and at the end, the queue rechecks successful drafts and runs integrated native tests and hybrid browser verification before continuing. Failures in verification retry after five minutes. Review unresolved outputs separately. Only reviewed integrations change the standalone port count.
