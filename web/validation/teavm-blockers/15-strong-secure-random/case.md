# SecureRandom.getInstanceStrong

## Expected behavior

A strong SecureRandom instance supplies bytes.

## Why Unciv needs it

Ktor obtains strong randomness for nonce generation.

Observed in `web/build/extension.log` at `io.ktor.util.NonceKt.lookupSecureRandom(Nonce.kt:137)`.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case15.java](Case15.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 15**  `Method java.security.SecureRandom.getInstanceStrong()Ljava/security/SecureRandom; was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 15
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case15` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
