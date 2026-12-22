# Locale.forLanguageTag

## Expected behavior

The language and region are parsed from the tag.

## Why Unciv needs it

Translation selection converts language tags to locales.

Observed in `web/build/extension.log` at `com.unciv.models.metadata.LocaleCode.locale(LocaleCode.kt:84)`.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case05.java](Case05.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 05**  `Method java.util.Locale.forLanguageTag(Ljava/lang/String;)Ljava/util/Locale; was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 5
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case05` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
