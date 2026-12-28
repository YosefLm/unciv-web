# Original: web/BUILDING.md
param([switch]$Pilot)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/../..").Path
Push-Location $root
try {
 if (!(Test-Path -LiteralPath 'web/build/blood-docs-0.0.25.json')) {
    python -B blood/oneshot/docs.py
    if ($LASTEXITCODE) { throw 'Blood documentation indexing failed' }
 }
 if ($Pilot) {
    python blood/check_sources.py --index --require-all
    if ($LASTEXITCODE) { throw 'Source audit failed' }
    python -B blood/oneshot/plan.py
    if ($LASTEXITCODE) { throw 'Dependency plan failed' }
 }
 if (!$Pilot) {
    python -B blood/oneshot/test_inputs.py
    if ($LASTEXITCODE) { throw 'Test manifest failed' }
    python -B blood/oneshot/cache.py build
    if ($LASTEXITCODE) { throw 'Blood index refresh failed' }
    python -B blood/oneshot/cache.py warm
    if ($LASTEXITCODE) { throw 'Source packet cache failed' }
 }
 foreach ($slot in 0,1) {
    $name="blood-pilot-$slot"
    psmux has-session -t $name 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Already exists. Inspect using psmux attach-session -t $name"
        continue
    }
    psmux new-session -d -s $name -c $root pwsh -NoProfile
    if ($LASTEXITCODE) { throw "Unable to create $name" }
    $command="bun blood/oneshot/pipeline.ts $slot"
    if (!$Pilot) { $command="bun blood/oneshot/continuous.ts $slot" }
    psmux send-keys -t $name $command Enter

 }
 if (!$Pilot) {
    psmux has-session -t blood-watchdog 2>$null
    if ($LASTEXITCODE) { psmux new-session -d -s blood-watchdog -c $root bun blood/oneshot/watchdog.ts }
 }
 wt.exe -w new --maximized new-tab --title "NemoChonk 0 - Blood" --suppressApplicationTitle psmux attach-session -t blood-pilot-0 ';' split-pane -V --title "NemoChonk 1 - Blood" --suppressApplicationTitle psmux attach-session -t blood-pilot-1
} finally { Pop-Location }
