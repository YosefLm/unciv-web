# SecureRandom across the Web Crypto quota

**Expected behavior**

Each fill completes and the byte beyond 65,536 changes from zero at least once.

**Relevance**

A browser implementation must handle buffers exceeding one Web Crypto request.

**Caveats**

Requires a random provider. Eight zero tails have probability 2^-64 for independent uniform bytes. This does not assess entropy quality.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case31.java](Case31.java) | Pass | Fail | Pass | Fail | Pass |

- **Stock 31**  `QuotaExceededError: The requested length exceeds 65,536 bytes`
- **Chrome 159, stock 31**  `QuotaExceededError: Failed to execute 'getRandomValues' on 'Crypto': The ArrayBufferView's byte length (65537) exceeds the number of bytes of entropy available via this API (65536).`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 31
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case31` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
