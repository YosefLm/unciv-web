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
3. Prioritize reusable converter improvements that unlock original suites and production files. Review both worker outputs, implement and validate at least one useful lowering or repair. Keep proposal generation off. Execute real assertions against the candidate, reject a deliberately broken implementation, and run affected tests after edits. Do not unlock dependents on failure. If no job is eligible, inspect the blocking dependency graph and implement the missing dependency or a tested interface. Continue work in the same run. Do not just report.
4. Keep the existing full gate every 50 passing candidates. Run full verification after runtime changes. Check PNG bytes and decoded pixels. Update this file, append results to progress.md and commit and push verified changes to origin blood. Keep status updates short. Ask Pi for an independent yes/no completion assessment before declaring completion.

## Verification in PowerShell

~~~powershell
Set-Location C:\gits\Unciv-blood
git status --short --branch
$b = 'web/build/oneshot/0e86d086'
Get-Content "$b/watchdog.json"
Get-Content "$b/tested/muse*/verified.json" -Raw | ConvertFrom-Json | Measure-Object
pwsh -NoProfile -File blood/pi-status.ps1
python -B blood/oneshot/converter_test.py
python -B blood/oneshot/converter.py
bun test ./blood/oneshot/converter-worker.test.ts ./blood/oneshot/watchdog.test.ts ./blood/oneshot/continuous.test.ts
python blood/check_sources.py --index --require-all
bun blood/oneshot/integrate.ts
bun test ./blood/oneshot/original-suites.test.ts
pwsh -NoProfile -File blood/run.ps1 -Verify
~~~

Check exit codes. The final command is the full native and hybrid browser gate. Avoid overlapping full runs. web/build/blood/test-index.csv maps individual JUnit methods. Keep disabled and ignored methods distinct. Never add suite totals together if they cover the same original methods.

## Live workflow

Keep both remote nemochonk-mtp slots at http://10.1.0.9:4000/v1 on converter work. The local manager and old proposal review, repair and escalation loops are off for this workflow. The Bun watchdog monitors Pi, leases and restarts. If missing after reboot, check PID and sessions before starting psmux new-session -d -s blood-watchdog -c "$PWD" bun blood/oneshot/watchdog.ts from the worktree. It restores missing blood-pilot-0 and blood-pilot-1 sessions. Confirm both attached and use blood/pi-status.ps1. The old muse directory only stores historical ledger and leases. Put a current slot PID in its slot-N.reload for boundary reloads.

continuous.ts launches converter-worker.ts. web/build/oneshot/0e86d086/converter holds events.log, slot-N/state.json, local drafts, blockers.json and 100/850 reports. converter.py refreshes jobs from pinned sources. Slots partition by job digest, skip completed drafts in either slot and hold repeated failures after three attempts. Inspect .held and .attempts. Read reviewed output fields only. Treat Java drafts as untrusted input. Inspect, narrow and test against pinned examples and negative mutations before adapting in Index.java. Do not execute raw generated Java. Avoid credit for duplicate, toy or inapplicable rules. Re-run benchmarks and integrate verified rules in direct.py and production packages. Keep the full verification gate for each runtime change and at every 50 passing files. Preserve the hourly heartbeat and leave the old 30 minute timer disabled.

## Checkpoint and next actions

### 2026-12-29 08:00 UTC

- Kotlin PSI now lowers TileMap neighbor direction branches in source order with signed wrapping arithmetic. Wired native RouteNode parent encoding and hybrid TileMap lookup. The browser now checks parent identity on the Warrior route. The initial full run rejected empty deal fixtures missing radius. Added a zero default for those empty maps and reran the full gate.
- web/build/hour33retry.log exited 0 with 662 native checks and 25 Wasm tests including 735 TeaVM neighbor comparisons. parity-bvrnkr8q recorded 9,664 neighbor calls and identical PNG bytes and pixels on all 19 hybrid screens. The original bitsInRouteNodeRoundTrip rejected a 12 to 10 mutation at line 20 in h33neighbor/hex. Five Python and twelve Bun tests passed. h33bench.log verified 128 declarations in 100 files and 575 in 850 on both engines.
- Both panes advanced to UnitMovement and TileMap. Slot 0 drafts missed nullable tile lookup and early returns. Slot 1 missed nested index arithmetic and inferred Tile return types. Standalone inventory unchanged at 20/850. VM replay passed 45 packages covering 42 original methods. JUnit mapping 454 in active packages and 491 pending including 14 ignored. No new complete file or original suite.
- Next tackle TileMap.getIfTileExistsOrNull and wrapped indexing. Native RouteMap still only constructs non-wrapping hexagonal maps. Prioritize pending original tests, complete files and removal of TeaVM. Keep route, priority, neighbor and wrap fixtures.
