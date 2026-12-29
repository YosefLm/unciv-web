# Original: web/BUILDING.md
# Inspect only the two Unciv workers. Never print the contents of model messages.
[CmdletBinding()]
param([switch]$Legacy)
$ErrorActionPreference = 'Stop'
$pilot = Join-Path $PSScriptRoot '../web/build/oneshot/0e86d086'
if (!$Legacy -and (Test-Path "$pilot/tested/*/verified.json")) {
    if (Test-Path "$pilot/watchdog.json") {
        $watch = Get-Content "$pilot/watchdog.json" -Raw | ConvertFrom-Json
        $age = [int]([DateTimeOffset]::UtcNow - [DateTimeOffset]$watch.time).TotalSeconds
        Write-Host "Local watchdog last check $age seconds ago | $($watch.states -join ', ')"
    }
    if ($watch.idleSeconds) { Write-Host "Unchanged pane seconds by slot $($watch.idleSeconds -join ', ')" }
    if (Test-Path "$pilot/manager/latest.json") {
        $manager=Get-Content "$pilot/manager/latest.json" -Raw | ConvertFrom-Json
        Write-Host "$($manager.manager) last successful response $(([DateTimeOffset]$manager.at).LocalDateTime) for $($manager.source)"
    }
    if (Test-Path "$pilot/worker-pace.json") {
        $pace=Get-Content "$pilot/worker-pace.json" -Raw | ConvertFrom-Json
        Write-Host "Target per NemoChonk worker is one new verified whole file every five minutes"
        foreach ($slot in 0,1) {
            $meter=$pace.slots[$slot]
            $window=$meter.history | Select-Object -Last 1
            $hits=if($window){$window.files.Count}else{'pending'}
            Write-Host "Worker $slot last window $hits | next strategy $($meter.mode)"
        }
    }
    $sourceCount=@(Get-Content "$pilot/plan.json" -Raw | ConvertFrom-Json).Count
    $index=Join-Path $pilot '../../blood/test-index.csv'
    if(Test-Path $index){
        $tests=Import-Csv $index
        $active=@($tests | Where-Object { $_.'Package status' -eq 'active' })
        $ignored=@($active | Where-Object { $_.'JUnit ignored' -eq 'True' })
        Write-Host "Native test inventory $($active.Count) of $($tests.Count) original methods active, including $($ignored.Count) marked ignored. VM coverage overlaps."
    }
    if (Test-Path "$pilot/last-vm-replay.json") {
        $vm=Get-Content "$pilot/last-vm-replay.json" -Raw | ConvertFrom-Json
        Write-Host "Last complete VM replay $(([DateTimeOffset]$vm.at).LocalDateTime) | $($vm.originalMethods) distinct original methods ($($vm.storedMethods) across $($vm.packages) stored packages + $($vm.standaloneMethods) across $($vm.standalone) standalone suites)"
    }
    foreach ($ledger in Get-ChildItem "$pilot/tested/*/verified.json") {
        $dir=$ledger.Directory.FullName
        $rows=@(Get-Content $ledger.FullName -Raw | ConvertFrom-Json)
        $original=@($rows | Where-Object { $_.methods.Count -gt 0 })
        $methods=@($original | ForEach-Object { $_.methods } | Sort-Object -Unique)
        $missing=@(Get-Content "$dir/needs-coverage.json" -Raw | ConvertFrom-Json)
        Write-Host "Standalone candidate checks $($rows.Count) of $sourceCount Kotlin files (runtime integration unverified) | $($original.Count) files with $($methods.Count) original methods in ledger | source checks only $($rows.Count-$original.Count) | deferred inputs $($missing.Count)"
        $gate=50*([Math]::Floor($rows.Count/50)+1)
        if ($rows.Count -gt 0 -and $rows.Count % 50 -eq 0 -and !(Test-Path "$dir/gate-$($rows.Count).json")) { $gate=$rows.Count }
        Write-Host "Next full verification at $gate passing candidates"
        foreach ($slot in 0,1) {
            $state="$dir/active-$slot.txt"
            $task=if(Test-Path $state){(Get-Content $state -Raw).Trim()}else{'Waiting for whole file'}
            $pane=psmux capture-pane -t "blood-pilot-$slot" -p 2>$null
            $live=$pane | Where-Object { $_ -match "^(?:NemoChonk|Muse) $slot \| (Translate|Repair|Implement) " } | Select-Object -Last 1
            if ($live) { $task=($live -split '\|')[1].Trim() }
            $retry=Get-ChildItem $dir -Filter '*.whole-retry' | ForEach-Object { Get-Content $_.FullName -Raw | ConvertFrom-Json } | Where-Object { $_.slot -eq $slot -and $task.EndsWith($_.source) } | Select-Object -First 1
            [pscustomobject]@{Slot=$slot;LastAssignment=$task;VisibleTask=[bool]$live;FailedAttempts=if($retry){$retry.count}else{0}}
        }
    }
    return
}
if (!$Legacy -and (Test-Path "$pilot/bench")) {
    foreach ($summary in Get-ChildItem "$pilot/bench/*/summary.json") {
        $rows = @(Get-Content -LiteralPath $summary.FullName -Raw | ConvertFrom-Json)
        [pscustomobject]@{
            Model = $summary.Directory.Name
            Assessed = $rows.Count
            Passed = @($rows | Where-Object status -eq 'contract-pass').Count
            Latest = $summary.LastWriteTime
        }
    }
    foreach ($result in Get-ChildItem "$pilot/pilot/slot-*.json" -ErrorAction SilentlyContinue) {
        $rows = @(Get-Content -LiteralPath $result.FullName -Raw | ConvertFrom-Json)
        [pscustomobject]@{
            Model = $result.BaseName
            Assessed = $rows.Count
            Passed = @($rows | Where-Object final -eq 'contract-pass').Count
            Latest = $result.LastWriteTime
        }
    }
    return
}
$root = Join-Path (Split-Path -Parent $PSScriptRoot) 'web/build/pi-blood'
$sessions = @(psmux list-sessions 2>$null)
foreach ($slot in 'a','b') {
    $name = "blood-pi-$slot"
    $session = $sessions | Where-Object { $_.StartsWith($name + ':') }
    $folder = Get-ChildItem -Path $root -Directory -Filter "$name-*" | Sort-Object Name -Descending | Select-Object -First 1
    $log = if ($folder) { Get-ChildItem -LiteralPath $folder.FullName -Filter '*.jsonl' | Sort-Object LastWriteTime -Descending | Select-Object -First 1 }
    $state = 'No session log'
    $length = 0
    if ($log) {
        $last = Get-Content -LiteralPath $log.FullName -Tail 1 | ConvertFrom-Json
        $state = 'Pending'
        if ($last.message.role -eq 'assistant') {
            foreach ($item in $last.message.content) {
                if ($item.type -eq 'text') { $length += $item.text.Trim().Length }
            }
            $state = if ($length -gt 0) { 'Text received' } else { "No text ($($last.message.stopReason))" }
        }
    }
    $pane = if ($session) { psmux capture-pane -p -t $name }
    $activity = if (!$session) { 'Closed' }
        elseif ($pane -match 'Working ─') { 'Working' }
        elseif ($pane -match 'muse-glimmer') { 'Idle' }
        else { 'Check terminal' }
    [pscustomobject]@{
        Worker = $name
        Attached = [bool]($session -match '\(attached\)')
        Activity = $activity
        LastResponse = $state
        Characters = $length
        Log = $log.Name
    }
}
