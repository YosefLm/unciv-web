<!-- Original: web/BUILDING.md -->
<!-- Original: tests/build.gradle.kts -->
# Unciv Blood handoff

Use this as the sole handoff, including for subagents. Work in C:\gits\Unciv-blood on blood at YosefLm/unciv-web. Pinned Kotlin 0e86d0865585e269b1a9498ce88ea579792104a1. Blood 0.0.25 under WSL Ubuntu 24.04. Preserve other worktrees and local stash c5fbde9f.

Finish the 945 original tests and port 850 Kotlin files in dependency order. Keep Original and KotlinTest references. Preserve upstream behavior and record bugs in bugs.md. Completion requires standalone Blood without Kotlin or TeaVM, full E2E, identical PNG bytes and pixels, and an independent Pi yes/no review.

## Resume

At 13:05 UTC on Dec 29, 25 production files and 45 isolated packages. Both workers scored zero in fourteen consecutive five-minute windows. Log.kt failed manager review on typed formatting. JDK 21 evidence added to retries. Each worker may request two targeted syntax or ownership repairs on its own draft before full regeneration. Recheck the whole file. Slot 1 needs AndroidImagePacker.kt packing behavior. Check dev1 backend switches, actual strategy.json and .turns.json before tuning. Verify .turns.json budget against final usage. Both budgets confirmed. EnumLookup teaches typed vectors. Keep tests straight-line. Same-draft retries use compact mode with grouped diagnostics.

- Keep both Pi nemochonk-mtp sessions visible in psmux blood-pilot-0 and blood-pilot-1 via http://10.1.0.9:4000/v1. Keep repo tool restrictions and skills. Leave converters, proposals and old 30-minute timer off.
- Every five minutes check worker-pace.jsonl for one new verified whole file per worker. Use Codex subagents to diagnose, optimize and verify misses only. Never credit duplicate, cached or Codex work.
- continuous.ts reserves distinct ready sources. Require satisfied dependencies. Repair failures on the same file. Add missing adapters for deferred suites. Run mapped originals on candidates. Otherwise require VM baseline, compiling mutant failing an assertion and local review. Keep original coverage, source checks and production counts separate.
- integrate.ts validates receipts. Every 50 packages gate.ts pauses both slots for replay and blood/run.ps1 -Verify. Fix failures before resuming. Avoid overlapping gates.
- Hourly check branch, watchdog, retries, ledger and production changes. Review before promotion. Run affected tests, verify runtime changes, update this checkpoint and progress.md concisely, commit and push origin blood.

~~~powershell
git status -sb
pwsh -NoProfile -File blood/pi-status.ps1
$b='web/build/oneshot/0e86d086'
$d="$b/tested/muse-glimmer-1.5-30b"
Get-Content "$b/worker-pace.jsonl" -Tail 2
Get-Content "$b/watchdog.json","$d/active-*.txt"
Get-ChildItem "$d/*.whole-retry"
~~~

Inspect verified.json and .failure files in $d, drafts in $b/coding and $b/tested-drafts. Reload at a boundary by copying slot-N.lock/pid to slot-N.reload in $d. Before a planned production refresh run python blood/check_sources.py --index --require-all then python -B blood/oneshot/plan.py. If watchdog is absent verify PID and sessions first, then run psmux new-session -d -s blood-watchdog -c "$PWD" bun blood/oneshot/watchdog.ts.

NemoChonk whole-file prompts use one VM-checked Kotlin/Blood pair plus short skill rules. Verify exampleHash in native-*.skill.json. Rerun bun test ./blood/oneshot/example.test.ts before changing pinned examples.
