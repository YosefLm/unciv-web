<!-- Original: web/BUILDING.md -->
<!-- Original: tests/build.gradle.kts -->
# Unciv Blood port

Use this file as the sole project handoff. Start each run here, including subagents. Use source files, live processes, test results and logs as evidence. Keep the current state and next actions here. Append measured results to progress.md and original bug references to bugs.md. The file blood/oneshot/handoff.md is a machine prompt for individual translations only.

## Goal and working directory

Work in C:\gits\Unciv-blood on branch blood, origin https://github.com/YosefLm/unciv-web. Pinned Kotlin revision 0e86d0865585e269b1a9498ce88ea579792104a1. Preserve the other worktree and in-flight changes. Use Blood 0.0.25. Retain an Original reference on every ported file and KotlinTest references to individual original methods. Preserve upstream behavior, recording existing bugs without fixing them unless required to compile or run.

Run the 945 original test cases against their real implementations first. Convert the entire project in dependency order. Replace the TeaVM runtime and remaining Kotlin dependencies. Completion requires the standalone Blood game, original behavior, end-to-end tests and byte-identical screens. Hybrid parity and isolated VM tests alone cannot establish completion.

## Every hourly run

1. Check the branch, git status, live ledger and latest logs. Use subagents with separate scopes for independent verification and actual implementation or repairs. Avoid duplicate jobs. Keep both Muse sessions visible in Windows Terminal via psmux. Use the existing watchdog and keep worker tools scoped to the repository and assigned files. Preserve the skills.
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

Muse uses 10.1.0.9:4000 via LiteLLM and oMLX on dev1. The full minified benchmark reused 249856 of 251405 tokens and the 42K fallback was skipped. New Muse jobs use the full profile. NemoChonk on localhost:8090 reviews repairs. After three failures the coding workflow sends Nemo's brief, cached references, errors and draft to Codex once per source per day. Preserve backups and verify all repairs. For a corrected or temporarily unreviewed saved Codex draft run bun blood/oneshot/repair.ts --replay followed by the exact Kotlin path. Check for a live lease before replaying. This reuses the saved response.

## Checkpoint and next actions

- Dec 28 2026 14:43 UTC. Full verification web/build/hour16full.log exited 0 with 642 native checks and 19 byte-identical hybrid PNGs. Of 945 mapped originals 446 are active and 499 pending. 14 marked ignored (2 active and 12 pending). No new game runtime integration verified. Standalone game parity remains open.
- GoldenAgeManagerTest added ten native originals. Calendar passed 18/18. Omitting earned age increment broke the cost test. City counts and unconditional unique strings are fixture inputs. Notifications, triggers, city updates and conditional matching remain open. ViewPurityTest needs Kotlin reflection and annotation metadata.
- web/build/hour16vm.log passed 42 distinct original methods. MultiFilter and FixedPointMovement account for 21 across 41 stored packages. Four standalone adapters cover 21 more. Adapter tests passed 4/4 with 28 assertions. Separate files from tests. Only 41 of 850 Kotlin files have stored candidate passes. These overlap native work and do not count as game integration.
- Refreshed stale test links and warmed 850 packets with 829 hits. check_sources.py --require-all now refreshes the test input manifest when the plan exists. MinorCivPlacer can retry with the new start bias paths. Five workflow tests passed with 37 assertions. The watchdog restarted both Muse controllers after their coverage jobs finished. Both visible and implementing AwtClipboard and UiElementDocsWriter. Web sources take priority within equal dependency groups. For future code reloads put the current slot PID from slot-N.lock/pid in slot-N.reload in the same tested model directory. Controller exits after its job and watchdog restarts it.
- Minimize tokens. User asked about direct conversion. Investigate using Kotlin PSI in blood/oneshot/Index.java for deterministic supported cases with compiler and behavioral validation. Prioritize replacing an actual browser runtime path, such as WebFontRasterizer. Verify the old path is disabled for the feature. Log held after review timeouts, live backend queries missing. Group 81 has 607 mutually dependent files with Log, ModConstants and LongPriorityQueue among external blockers. Validate linked groups before releasing dependents. Keep full gate at 50 passing candidates.
