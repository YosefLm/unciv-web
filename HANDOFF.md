<!-- Original: web/BUILDING.md -->
<!-- Original: tests/build.gradle.kts -->
# Unciv Blood port

Use this file as the sole project handoff. Start each run here, including subagents. Use source files, live processes, test results and logs as evidence. Keep the current state and next actions here. Append measured results to progress.md and original bug references to bugs.md. The file blood/oneshot/handoff.md is a machine prompt for individual translations only.

## Goal and working directory

Work in C:\gits\Unciv-blood on branch blood, origin https://github.com/YosefLm/unciv-web. Pinned Kotlin revision 0e86d0865585e269b1a9498ce88ea579792104a1. Preserve the other worktree and in-flight changes. Use Blood 0.0.25. Retain an Original reference on every ported file and KotlinTest references to individual original methods. Preserve upstream behavior, recording existing bugs without fixing them unless required to compile or run.

Run the 945 original test cases against their real implementations first. Convert the entire project in dependency order. Replace the TeaVM runtime and remaining Kotlin dependencies. Completion requires the standalone Blood game, original behavior, end-to-end tests and byte-identical screens. Hybrid parity and isolated VM tests alone cannot establish completion.

## Continuous whole-file workflow

The user switched both remote NemoChonk workers from converter rules to complete Kotlin files. Keep the two Pi sessions visible side by side in Windows Terminal through psmux. Use nemochonk-mtp at http://10.1.0.9:4000/v1. The Bun watchdog keeps blood-pilot-0 and blood-pilot-1 alive. The local manager reviews candidates. Keep converter-worker.ts, proposal generation and the old 30 minute timer off. Preserve skills and repository-scoped tools.

blood/oneshot/continuous.ts loads the pinned 850-source plan and reserves distinct ready files under a shared lock. Each dependency needs a standalone translation or a passing per-source receipt. An original suite with a runnable adapter gets priority among ready jobs. Test sources, empty files and dedicated suites without an adapter are deferred. The graph contains cycles. Inspect those groups and implement missing production interfaces and original suite adapters before treating dependencies as satisfied.

For each assignment preserve the entire source, API, Original header and behavior. Run the mapped original suite on the actual candidate through contracts.ts and original-suites.ts when available. Fix failures on that file before advancing. For files without a runnable original suite, code-job.ts checks the baseline, requires a compiling mutant that fails an assertion and requests local review. Keep source-derived checks distinct from original methods. A linked test excerpt is only context. Never claim test coverage or runtime integration based on a draft, review or inventory entry.

integrate.ts rechecks candidates and their original methods before publishing isolated regression packages. The ledger is separate from the standalone production count. Both workers must pause at each multiple of 50 passing candidates while gate.ts replays the batch and runs blood/run.ps1 -Verify including PNG byte and decoded pixel comparisons. A failure keeps the gate closed. Repair it and allow the next retry. Avoid overlapping full gates. Continue immediately after success without waiting for a heartbeat.

## Five-minute throughput target

Aim for at least one newly verified complete production file every five minutes across both workers. The watchdog samples the standalone source inventory and the hash-checked candidate ledger separately. Inspect web/build/oneshot/0e86d086/pace.json and pace.jsonl. The controller tunes ready-file selection and prompting between baseline, compact and diagnostic strategies. Production rate is primary, candidate rate only breaks ties. A strategy change takes effect on the next job or repair. Preserve dependency readiness, original tests, review, mutation checks and batch gates. Do not count a candidate as a production translation. The source index depends on reviewed production changes and refreshes, so verify the timestamps and gate evidence independently.

If the target is missed, diagnose the specific blocker, implement and test an improvement, then compare the next windows. Keep improving until sustained throughput reaches the target. Prioritize production promotion of complete files with tested behavior. No credit for incomplete APIs even when all available original tests pass.

## Hourly checks

1. Use subagents with separate verification and implementation scopes. Check branch, git changes, both live Pi tasks, watchdog timestamps, ledger changes and latest failed attempts. Use the commands below. Read only final outputs and test logs. Keep the worker restrictions intact.
2. If progress stalls, identify the actual blocker. Improve the failing file, test adapter or dependency implementation, run original tests and negative mutations, and continue. Prioritize completed production files and pending original methods. Never replace a failed original with a generated test. Review both worker outputs before promoting candidates to production.
3. Run affected tests on changes. Full verification runs every 50 files via the controller. Verify runtime edits before publishing. Update this checkpoint and progress.md with measured results and original bug references in bugs.md. Commit and push verified changes to origin blood. Ask Pi for an independent yes/no assessment before declaring completion.

~~~powershell
Set-Location C:\gits\Unciv-blood
git status --short --branch
$b = 'web/build/oneshot/0e86d086'
$d = "$b/tested/muse-glimmer-1.5-30b"
Get-Content "$b/watchdog.json"
Get-Content "$d/active-*.txt"
Get-Content "$d/verified.json" -Raw | ConvertFrom-Json | Measure-Object
Get-ChildItem $d -Filter '*.whole-retry'
pwsh -NoProfile -File blood/pi-status.ps1
bun test ./blood/oneshot/pace.test.ts ./blood/oneshot/surface.test.ts ./blood/oneshot/continuous.test.ts ./blood/oneshot/code-job.test.ts ./blood/oneshot/platform-queue.test.ts ./blood/oneshot/watchdog.test.ts ./blood/oneshot/original-suites.test.ts
~~~

The historical muse directory stores leases and receipts only. The .failure files record suite repairs. Whole-file drafts and VM trial logs are under $b/coding, suite jobs under $b/tested-drafts. To reload a controller at the next boundary write the current slot-N.lock/pid value to slot-N.reload. If the watchdog is missing, verify PID and sessions before running psmux new-session -d -s blood-watchdog -c "$PWD" bun blood/oneshot/watchdog.ts. Refresh production status with python blood/check_sources.py --index --require-all and python -B blood/oneshot/plan.py before a planned reload.

## Checkpoint and next actions

### 2026-12-29 11:00 UTC

- Standalone production inventory rose from 22 to 25 of 850. Completed RoadStatus through typed improvement lookup by enum name, ServerFeatureSet including defaults and data class behavior, and TimeExtensions through strict seconds and nanoseconds comparisons. Native package checks passed for terrain (6), multiplayer_config (2) and saves (26). VM checks passed and wrong lookup key, hash multiplier and equality mutations all failed. See web/build/h36road and h36verify. These checks are source-derived. Original method inventory remains 454 active and 491 pending. No browser change or full gate this hour.
- Fixed the queue guard and prompt to require duplicate for Kotlin clone because Blood reserves clone and copy. web/build/h36workflow.log passed 21 tests and 114 assertions. Source index and dependency plan refreshed. Both Pi controllers remained on Log and AndroidImagePacker with boundary reloads pending. The ledger remains at 45 with the next full gate at 50.
- Watchdog observed three production additions in 314 seconds following zero in 327 seconds. These came from the hourly work and subagent, not the still-running Pi requests. This is one passing interval, with no evidence yet of sustained worker throughput.
- Next verify both controller reloads, inspect actual failure logs and repair blocked jobs. Keep the incomplete LongPriorityQueue quarantined until all public APIs and original methods pass. Separate agent throughput from hourly production additions in pace scoring. Review DurationSerializer and Conf for missing typed duration behavior. Continue with complete files and original tests.
