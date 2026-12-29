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
