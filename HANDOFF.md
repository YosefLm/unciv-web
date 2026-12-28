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

- Dec 28 2026 10:33 UTC. Full verification web/build/hour12full.log exited 0 with 621 native checks across 35 suites and 19 byte-identical hybrid browser PNGs. Standalone game parity remains open. The 945 mapped originals include 429 active and 516 pending, with 14 marked ignored across those groups (2 active and 12 pending). Exclude commented EventBusTest annotations.
- VM replay web/build/hour12vm2.log passed 42 distinct original methods. MultiFilter and FixedPointMovement account for 21 across 40 stored packages. UncivSound, Counter serialization, CivilopediaHistory and LongPriorityQueue account for 21 across four standalone adapters. Four adapter mutation tests passed with 28 assertions in web/build/hour12tests.log.
- All CityStateTypeStartBiasTests now active. The final coastal case rejected an Ocean substitution. Placement context supports turn conditions and missing-game fallback, with other conditions still incomplete. Added queue membership, offer, removal and retention including the Kotlin root removal bug. Two source-derived tests passed and rejected a membership guard. Queue still needs custom comparators, fail-fast iteration, collection overloads and stream integration. Keep the dependency held.
- Both Muse sessions attached on MapGenTileData coverage and Randomness implementation. Check actual outputs and retry leases. Revised platform eligibility and watchdog lookup timeout take effect on controller restarts. Preserve in-flight work. Extended Log replay in web/build/log-review-extended.log timed out after 1200 seconds without a Nemo verdict. Keep it held. Next investigate splitting review by function with complete source and test coverage and a final integration review before acceptance. Avoid repeating unchanged timeouts.
- Group 81 contains a 607-file dependency cycle. External blockers at initial audit were Log (65 members), Randomness (9), LongPriorityQueue (1) and ModConstants (1). Separate external dependencies from mutual interfaces and validate linked groups before releasing dependents. Prioritize pending originals covering those dependencies. Check held repairs under tested/muse*/ and diagnostics under coding/. Keep the full gate at 50 passing candidates.
