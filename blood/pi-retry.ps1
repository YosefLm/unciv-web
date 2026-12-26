# Original: web/BUILDING.md
# Watch only a specific Pi session log. Never retry a completed text response.
param(
    [Parameter(Mandatory)][ValidateSet('a','b')][string]$Slot,
    [Parameter(Mandatory)][string]$Log,
    [switch]$Inspect
)
$ErrorActionPreference = 'Stop'
$session = "blood-pi-$Slot"
$Log = [IO.Path]::GetFullPath($Log)
$folder = Split-Path -Parent $Log
if ((Split-Path -Leaf $folder) -notlike "$session-*") { throw 'Slot mismatch' }
$deadline = (Get-Date).AddMinutes(30)
$sent = 0
while ((Get-Date) -lt $deadline) {
    if (!(Test-Path -LiteralPath $Log)) { Start-Sleep 2; continue }
    $line = Get-Content -LiteralPath $Log -Tail 1
    try { $record = $line | ConvertFrom-Json -ErrorAction Stop } catch { Start-Sleep 2; continue }
    $message = $record.message
    if ($message.role -ne 'assistant') {
        if ($Inspect) { return 'Pending' }
        Start-Sleep 2
        continue
    }
    $reply = @($message.content | Where-Object { $_.type -eq 'text' -and $_.text.Trim().Length -gt 0 })
    if ($reply.Count) { return 'Text received' }
    if ($Inspect) { return "Empty response ($($message.stopReason))" }
    if ($message.stopReason -notin @('stop','length') -or $sent -ge 2) { return 'Needs review' }
    Start-Sleep 2
    if ($line -ne (Get-Content -LiteralPath $Log -Tail 1)) { continue }
    $pane = psmux capture-pane -p -t $session
    if ($LASTEXITCODE -ne 0 -or $pane -match 'Working ─' -or !($pane -match 'muse-glimmer')) { return 'Pane unavailable' }
    $latest = Get-ChildItem -LiteralPath $folder -Filter '*.jsonl' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($latest.FullName -ne $Log) { return 'Session changed' }
    if ($message.stopReason -eq 'length') { $request = 'The previous response hit its output limit. Give a concise final answer now with exact refs.' }
    else { $request = 'Please return the requested final answer now, including exact original references.' }
    psmux send-keys -t $session $request Enter
    $sent++
    "Retry $sent at $(Get-Date -Format o)" | Add-Content (Join-Path $folder 'retries.log')
    do { Start-Sleep 2 } while ((Get-Date) -lt $deadline -and $line -eq (Get-Content -LiteralPath $Log -Tail 1))
}
