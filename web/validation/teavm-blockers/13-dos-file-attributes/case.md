# DosFileAttributes

## Expected behavior

On a DOS-capable filesystem, Case13 retrieves the current directory's DOS
attributes and reads its read-only flag. The value depends on the directory.
Case13b creates a temporary file, sets its read-only flag through a DOS
attribute view, verifies the flag and removes the file.

## Why Unciv needs it

Save loading checks file attributes for read-only diagnostics. Unciv falls
back to false when the filesystem does not support this operation. The probe
deliberately reports an unsupported operation so it remains visible.

Observed in `web/build/extension.log` at `com.unciv.ui.screens.savescreens.LoadOrSaveScreen$Helpers.getLoadExceptionMessage$isReadOnly(LoadOrSaveScreen.kt:212)`.

The [fork filesystem provider](https://github.com/YosefLm/teavm/blob/ec9d39bd423da12314eb26493d5b9c901b98b2d7/classlib/src/main/java/org/teavm/classlib/java/nio/file/impl/TDefaultFileSystemProvider.java#L415-L419) accepts only basic attributes in this overload. It throws `UnsupportedOperationException` for DOS attributes.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case13.java](Case13.java) | Pass | Missing API | Fail | Compile blocked | Fail |
| [Case13b.java](Case13b.java) | Pass | Missing API | Missing API | Compile blocked | Compile blocked |

- **Stock 13**  `Class java.nio.file.attribute.DosFileAttributes was not found`
- **Fork 13**  `UnsupportedOperationException while reading DOS attributes`
- **Chrome 159, fork 13**  `Error: null`
- **Stock 13b**  `Class java.nio.file.attribute.DosFileAttributeView was not found`
- **Fork 13b**  `Class java.nio.file.attribute.DosFileAttributeView was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 13
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case13` marker (with a trailing `b` for the supplemental probe).
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
