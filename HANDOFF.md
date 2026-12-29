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

## Five-minute work cycle

The goal applies independently to each remote NemoChonk worker. Each must finish at least one correct whole file every five minutes, 12 per hour each. Codex manages. Codex subagents investigate bottlenecks, improve tooling and independently test the two workers. Do not substitute Codex translations. Check web/build/oneshot/0e86d086/worker-pace.json and worker-pace.jsonl per slot. The old combined pace.json is retired. Count only first accepted whole-file receipts attributable to the worker that produced the result. Separate tested candidate acceptance from runtime integration and source-derived checks from original methods.

On a miss inspect actual request duration, tool rounds, compiler output and review failures. Assign a scoped diagnostic or workflow fix to subagents and verify on real files. Tune the bottleneck without weakening acceptance checks. Use compact reports, preserve work in progress, keep both worker sessions running, and avoid duplicate gate runs. The manager heartbeat runs every five minutes. Run the broader checks below once per hour and after relevant changes.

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
bun test ./blood/oneshot/turns.test.ts ./blood/oneshot/file-coverage.test.ts ./blood/oneshot/pace.test.ts ./blood/oneshot/surface.test.ts ./blood/oneshot/continuous.test.ts ./blood/oneshot/code-job.test.ts ./blood/oneshot/platform-queue.test.ts ./blood/oneshot/watchdog.test.ts ./blood/oneshot/original-suites.test.ts
~~~

The historical muse directory stores leases and receipts only. The .failure files record suite repairs. Whole-file drafts and VM trial logs are under $b/coding, suite jobs under $b/tested-drafts. To reload a controller at the next boundary write the current slot-N.lock/pid value to slot-N.reload. If the watchdog is missing, verify PID and sessions before running psmux new-session -d -s blood-watchdog -c "$PWD" bun blood/oneshot/watchdog.ts. Refresh production status with python blood/check_sources.py --index --require-all and python -B blood/oneshot/plan.py before a planned reload.

## Checkpoint and next actions

### 2026-12-29 11:57 UTC

- The user clarified that each NemoChonk agent must meet the target individually. Separated worker attribution, removed credit for combined production additions and switched both sessions to bounded tool rounds. An old Log job used 50 document reads and 1,703 seconds. Both older requests were interrupted to deploy the changes. PIDs 33712 and 4480 resumed Log.kt and AndroidImagePacker.kt at 11:54 UTC. No new pass claimed.
- Prior Log answers passed isolated VM and mutation replay after allowing the specific string clone callback. They still missed caller selection. The new guard holds them for repair. Code-job can ask the same model for a narrow append-only repair. Keep the prior queue failure quarantined. The 45 published receipts revalidated, 25 production files were previously reviewed. Direct Codex work begun before the clarification is preserved separately in local stash c5fbde9f and excluded from the worker inventory.

### 2026-12-29 12:01 UTC worker verification

Both attached NemoChonk workers missed the first measured five-minute window (0 each). Log.kt and AndroidImagePacker.kt remain open. Shared dev1 switched backends between tool calls. Compact mode now sends the supplied context in one request with host-side checks. Diagnostic and baseline allow one tool round. New settings apply on the next request. The watchdog reloaded with receipt validation. All 31 workflow tests passed including four standalone suites replaying 21 original methods. These are prior ports and give neither worker new credit. Check worker-pace.jsonl and the per-request .turns.json files on the next cycle. The next full checkpoint remains 50 stored candidates.

12:02 UTC. Both slots still at zero new receipts. Independent dev1 check confirmed both final requests admitted at 12:01:18 and 12:01:24 after a backend switch. Fixed stale Pi instructions advertising more lookup rounds than the provider allows. Prompt and tool exposure now share the same limit on next launch. Four focused tests and native extension build passed. Leave both in-flight generations intact.
