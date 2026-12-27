<!-- Original: web/BUILDING.md -->
# Continuous Kotlin to Blood translation

For a fresh benchmark run `pwsh -File blood/oneshot/start.ps1 -Pilot` from the blood worktree. Use the local JDK 21, Gradle cache with the jars listed in plan.py, Python, Bun, Pi, psmux, Windows Terminal and the Ubuntu-24.04 Blood installation used by blood/run.ps1. The worker uses the local model endpoint configured in worker.ts. Each request inherits its model's reasoning defaults.

The launcher audits references, extracts the pinned Kotlin tree and creates a conservative PSI dependency plan. It opens two visible terminals. Each slot tries the same ten fixtures before working on its half of the first batch of up to 50 eligible sources. The comparison runs independently per slot. An initial draft gets the source and ABI only. Muse can attempt one repair using scoped reads and up to three compiler or VM calls. A tool check can expose pass or failure, so a repaired result is separate from first-pass performance.

Inspect `web/build/oneshot/0e86d086/bench/<model>/summary.json` and `pilot/slot-0.json`, `pilot/slot-1.json`. Queue files list reasons for deferral. Answers are cached locally by request and rechecked on restart. To resume in an idle pilot terminal, run `bun blood/oneshot/pipeline.ts 0` or use 1 in the other terminal. A hard kill may leave a pipeline lock directory under the output root. Confirm the slot is stopped before removing its empty lock directory.

The pilot stops for review after the first batch. Cycles, flagged external APIs and internal dependencies remain deferred. Type checks alone cannot establish behavior. Review exact candidate hashes against Kotlin, integrate tests and implementations, and run `pwsh -File blood/run.ps1 -Verify` before advancing. The hybrid browser suite exercises integrated code only. Generated files never count as completed ports.

Run `bun test blood/oneshot` and `python -B blood/oneshot/plan_test.py` for workflow tests.

## Continuous mode after benchmarking

Run ./blood/oneshot/start.ps1 after both benchmark summaries exist. This builds test-inputs.json and opens both native Pi sessions in a split Windows Terminal. The Muse configuration matches the local 1,048,576-token context window. Each request has a separate 32,768-token output budget and a 30-minute timeout. No reasoning override is used.

Check ./blood/pi-status.ps1 and web/build/oneshot/0e86d086/tested/muse-glimmer-1.5-30b/verified.json. The old continuous directory supplies prior drafts for rechecking only. Every candidate needs a runnable contract registered in contracts.ts. The test manifest links Kotlin suites by PSI dependencies and filenames. These are hints. A link alone does not establish execution. Both workers receive the assertions and can read linked Kotlin and Blood files using read_input with part tests and a zero-based page number. The shared compiler tools operate in isolated directories.

The native command uses five options. The agent directory holds the local model config, the model selects the provider and model ID, session saving is disabled, built-in tools are disabled and one extension supplies the translation tools and response handoff. The extension loads skills/unciv-kt-to-blood/SKILL.md for each translation and repair, appends its body to Pi's system prompt and records its SHA-256 alongside the response. A changed skill invalidates cached native answers. The tool-free comparison still uses its own prompt.

## Local supervision

The detached blood-watchdog psmux session runs Bun every 30 seconds. It inspects process ownership and queue locks, leaves a running worker alone, and resumes a missing one only at the expected PowerShell prompt. Stale single-writer locks become reclaimable after 15 seconds if their owner is dead. Pi requests time out after 30 minutes. The watchdog interrupts a lingering Pi after 35 minutes and terminates its scoped process tree after 37 minutes. State is written to web/build/oneshot/0e86d086/watchdog.json. Create watchdog.stop beside that file to stop supervision. Remove that marker before starting it again. This requires an awake computer with a running psmux server. After reboot run start.ps1.

Local NemoChonk on localhost:8090 supplies repair advice and reviews test proposals without command execution or promotion authority. Muse works on the same source until it passes, with automatic backoff after repeated failures. Slot 1 also proposes coverage between successful sources. Either slot can take coverage tasks when no translation is ready. Failed or unverified coverage is held separately in the coverage directory. A model opinion cannot promote code.

MultiFilter runs its linked suite. FixedPointMovement requires signed conversion vectors checked against base 30, the existing reference, an arithmetic mutant and all 12 original methods plus two regressions. Other model proposals require independent adapters. Source-derived contracts, passing original methods and reviewed integrations are separate counts. Cyclic dependencies still need integration work. After 50 passing files, fresh candidate checks and full hybrid verification must pass before the next batch.

Run bun test ./blood/oneshot/ to exercise the watchdog, real Pi against a loopback fixture, failed and successful VM checks and transfer to a dependent file. The isolated test uses its own temporary psmux session and ledger.

## Optional Codex escalation

When repeated failures persist, the watchdog asks the local manager if it needs outside help. Only an explicit ASK_CODEX decision can spend the rolling budget of two Codex CLI requests per 24 hours and one per source. An ephemeral read-only CLI session receives a limited diagnostic and candidate excerpt. The response is advisory for the next repair. It cannot approve code or change the acceptance gate. Create web/build/oneshot/0e86d086/no-codex to disable these requests without stopping local work.

## Local Blood reference

Run `python blood/oneshot/docs.py` before the first test run. The launcher builds this cache if missing. It indexes the pinned 0.0.25 repository under web/build. No archive paths are extracted. Both Pi roles can use `read_input` with `{"part":"docs","query":"window","prefix":"pkg/ui/"}` or `{"part":"docs","name":"std/os/net.blood","page":0}`. Search is literal and case insensitive. Use Code Mode to filter several lookups. Neither role has built-in filesystem or shell tools. Coverage has only Code Mode and read_input. Translation also has blood_check and blood_test. Native libraries still need separate integration and capability checks.

## Proposal validation and end-to-end tests

A coverage proposal is eligible for automatic translation only when an independent adapter supports the full declaration set and the file has no unhandled dedicated suite. For constant-only Kotlin files, validate.ts reads the pinned declarations and independently converts duration units. It requires a matching typed proposal and every direct equality. It generates its own Blood checks and runs them on a reference and a deliberate mutation. Model-provided code is never executed as a test. A surviving mutation keeps that file out of the translation queue.

Run `bun test ./blood/oneshot/` to exercise the isolated psmux test. It uses installed Pi and Blood, a local fixture provider and a simulated manager. It tests restart, failure, repair, dependent translation, proposal validation and automatic scheduling. The regular build separately runs the checked-in packages. The browser suite exercises only code wired into the hybrid application. Passing candidates in web/build still need review and application integration.

## Unattended checks

The watchdog audits coverage receipts every cycle and retries missing Nemo reviews one at a time. See `proposal-audit.json` under the current oneshot build directory, or run `bun blood/oneshot/audit.ts`. A review is advisory. A blocked or ungrounded proposal cannot unlock a translation. If the model is still streaming, the manager allows up to ten minutes total with a two-minute inactivity deadline. It records progress metadata in `manager/active.json`. A failed retry waits 30 minutes.

Run `pwsh -File blood/oneshot/ui-oracle.ps1` after compiling the pinned Kotlin core to refresh the 95 LibGDX observations. The headless probe covers size fallback, group forwarding, hit testing and a detached clip. The successful clipping path is source-derived. UI command records and packed colors need renderer integration before they can affect browser pixels.

Successful candidates are replayed with their source headers and checks before publication under `blood/candidate_suite`. Re-run the saved packages with `bun blood/oneshot/integrate.ts` or as part of `pwsh -File blood/run.ps1 -Verify`. The suite is intentionally isolated from application bindings. The first 20 entries were imported from the verified local ledger with `bun blood/oneshot/integrate.ts --import`. Each receipt pins the actual tested bytes. Retain LF line endings.

## Persistent local cache

The launcher refreshes the worktree-local SQLite index and precomputes source packets in `.blood-cache/`. Use `python blood/oneshot/cache.py build` after changing sources or references and `python blood/oneshot/cache.py warm` after updating the plan, skill or test links. The pinned Kotlin snapshot comes from the dependency plan. Each packet begins with identical Blood instructions, followed by the individual Kotlin source, direct dependency signatures and linked test excerpts. Use `python blood/oneshot/cache.py packet core/src/com/unciv/models/ImmutableColor.kt` to obtain a packet path. Use `python blood/oneshot/cache.py search clipBegin` to look up more references. Local hits do not certify a translation or measure provider-side token reuse.
