# Original: web/BUILDING.md
# Inspect only the two Unciv workers. Never print the contents of model messages.
[CmdletBinding()]
param([switch]$Legacy)
$ErrorActionPreference = 'Stop'
$pilot = Join-Path $PSScriptRoot '../web/build/oneshot/0e86d086'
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
