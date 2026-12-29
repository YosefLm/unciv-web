<!-- Original: README.md -->
# Unciv Blood progress

Updated 2026-12-29 12:07 UTC. **Incomplete.** The game still depends on Kotlin and TeaVM.

| Measure | Last verified |
|---|---|
| Production ports | 25 / 850 |
| Isolated candidates | 45, including 43 with source-derived checks only |
| Original VM methods | 42 distinct across 2 stored packages and 4 standalone suites |
| Native inventory | 454 / 945 listed, including 2 ignored. Overlaps VM coverage |
| Hybrid screens | 19 / 19 identical PNG bytes and pixels in hour33retry.log |
| Worker throughput | Both slots scored 0 in each of the first two five-minute windows |

Log.kt lacks verified caller selection. AndroidImagePacker.kt still needs the packing workflow. Shared dev1 switched models between tool calls. Bounded lookups and independent receipt checks are deployed. All 31 workflow tests passed, then 4 focused checks and the Pi extension build passed after prompt alignment. Next full gate at 50 candidates.

[Original Kotlin](https://github.com/YosefLm/unciv-web/tree/0e86d0865585e269b1a9498ce88ea579792104a1) · [Detailed history before compaction](https://github.com/YosefLm/unciv-web/blob/d5f3d1db7a2c7fb6bdcffe1ce95d57f5b172336e/progress.md)

2026-12-29T12:11:16.847Z ֲ· NemoChonk 1 repairing buildSrc/src/main/kotlin/AndroidImagePacker.kt after attempt 5. Error: Pi exit 0 error Connection error.: connect ECONNREFUSED 10.1.0.9:4000

2026-12-29T12:11:30.182Z ֲ· Local watchdog restarted slot 0 from its checkpoint.

2026-12-29T12:12:31.960Z ֲ· Local watchdog restarted slot 1 from its checkpoint.

12:13 UTC. Both example baselines passed and compiled mutants failed assertions. Slot 1 loaded TimeExtensions (2,767 system characters). Slot 0 still on prior request. Both missed the third window. No new port credited.

12:15 UTC. Fourth window 0 each. Fixed Pi transport errors overwriting compiler feedback. Seven tests passed. Prior Log draft passed baseline and mutation again but still lacks caller selection. Both controllers queued for boundary reload.

12:20 UTC. Fifth window 0 each. Both live requests used compact mode despite scheduled diagnostic. Narrowed Log caller repair input from 23,877 to 4,233 characters on the saved draft. Eight tests passed. Full merged checks remain mandatory.

2026-12-29T12:20:47.277Z ֲ· NemoChonk 0 repairing core/src/com/unciv/utils/Log.kt after attempt 5. Error: Log.kt incomplete. Add caller selection from host frames skipping class names containing "com.unciv.utils.Log", or an explicit first_non_log_fr

2026-12-29T12:21:47.743Z ֲ· Local watchdog restarted slot 0 from its checkpoint.

2026-12-29T12:23:50.736Z ֲ· Local watchdog restarted slot 1 from its checkpoint.

12:25 UTC. Sixth window 0 each. Both have now loaded verified examples. Packer exhausted its output budget. Both also returned invalid TOOL_CALLS. Preserved unmerged Log base by hash and queued compact retries. Nine workflow tests passed.

2026-12-29T12:26:24.842Z ֲ· Local watchdog restarted slot 1 from its checkpoint.

12:30 UTC. Seventh window 0 each. Next Nemo requests ask oMLX for 2,048 reasoning tokens (1,024 on incremental repairs), preserving the 16,384 completion ceiling. Four tests and a Pi hook simulation passed. Server enforcement unverified.

2026-12-29T12:34:39.168Z ֲ· Local watchdog restarted slot 0 from its checkpoint.

12:35 UTC. Eighth window 0 each. Log recovered its incremental base and requested a 1,024-token budget. Count long inference time toward retry spacing to avoid the observed extra 120s wait. Outage backoff retained. Seven workflow tests passed.

2026-12-29T12:37:43.661Z ֲ· Local watchdog restarted slot 1 from its checkpoint.

12:40 UTC. Ninth window 0 each. Live budgets worked (1,022 and 2,046 reasoning tokens). Both returned code. Log used invalid vector syntax and Packer used forbidden struct literals in tests. Added EnumLookup example and constructor guidance. All three examples passed VM and mutation checks.

2026-12-29T12:41:03.877Z ֲ· NemoChonk 0 repairing core/src/com/unciv/utils/Log.kt after attempt 10. Error: check-failed [load] rejected unbound_name: `$Companion` in a string interpolates `Companion`: write `$$` for a literal `$` (contract_tests.bloo

2026-12-29T12:43:16.813Z ֲ· NemoChonk 1 repairing buildSrc/src/main/kotlin/AndroidImagePacker.kt after attempt 10. Error: Use only straight-line lets and assertions

12:46 UTC. Tenth window 0 each. Latest Log VM baseline passed and mutant failed. No receipt yet. Packer repair feedback now retains the final assertions past 16k characters and explains constructor and vector constraints. Ten workflow tests passed.

2026-12-29T12:47:52.507Z ֲ· Local watchdog restarted slot 1 from its checkpoint.

2026-12-29T12:51:33.196Z ֲ· Local watchdog restarted slot 0 from its checkpoint.

12:51 UTC. Window 11 zero each. Manager rejected Log formatter. JDK 21 confirmed %04d accepts integer 7 and rejects string 7. Added this distinction to reviews and retained prior drafts on malformed tool replies. Packer reached compiler checks. Twelve tests passed.

2026-12-29T12:53:05.647Z ֲ· Local watchdog restarted slot 1 from its checkpoint.

2026-12-29T12:54:38.617Z ֲ· Local watchdog restarted slot 0 from its checkpoint.

12:56 UTC hourly check. Both workers 0/12 windows. Independent audit confirmed 45 receipts, 21 stored original methods and 25 production ports. All 42 workflow tests passed including the isolated Pi restart and four original suites. Single-line repair identified Log line 229. Thirteen targeted tests passed. Queued both controllers for reload.

2026-12-29T12:56:39.995Z ֲ· NemoChonk 1 repairing buildSrc/src/main/kotlin/AndroidImagePacker.kt after attempt 15. Error: check-failed [load] rejected syntax_error: `var` is `let`: write `let joined = ..` (candidate.blood) at candidate.blood:302:9 --> candidate.blo

2026-12-29T12:56:43.083Z ֲ· Local watchdog restarted slot 1 from its checkpoint.

2026-12-29T12:57:13.951Z ֲ· Local watchdog restarted slot 0 from its checkpoint.

2026-12-29T12:59:39.930Z ֲ· NemoChonk 0 repairing core/src/com/unciv/utils/Log.kt after attempt 15. Error: check-failed [check] rejected cannot_mutate_immutable_borrow: this argument is a read borrow, so it cannot be passed `mut`: declare that parame

13:00 UTC. Window 13 zero each. Added batched ownership repairs limited to compiler-identified lines. Replayed actual diagnostics and matched all four Log and six Packer locations. Fourteen workflow tests passed. No new candidate credit.

2026-12-29T13:01:20.377Z ֲ· Local watchdog restarted slot 1 from its checkpoint.

2026-12-29T13:01:51.047Z ֲ· Local watchdog restarted slot 0 from its checkpoint.

13:05 UTC. Window 14 zero each. Audit found malformed tool replies on 5/6 completed tool-enabled trials vs 0/12 compact. Use compact retries with full draft and grouped diagnostics. Fifteen workflow tests passed.
