# Original: web/BUILDING.md
# Original: web/build.gradle.kts
[CmdletBinding()]
param(
    [switch]$RebuildWeb,
    [switch]$Verify,
    [switch]$Serve,
    [int]$Port = 18083,
    [string]$Compiler = '/opt/unciv-tools/blood',
    [string]$Distribution = 'Ubuntu-24.04'
)

$ErrorActionPreference = 'Stop'
function Invoke-UncivBuildStep {
    param([string]$Executable, [string[]]$Arguments)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Executable exited with $LASTEXITCODE" }
}

Push-Location (Split-Path -Parent $PSScriptRoot)
$oldOptions = $env:BLOOD_OPTIONS
$oldWorld = $env:BLOOD_WORLD
try {
    if ($RebuildWeb -or !(Test-Path -LiteralPath 'web/build/dist/js/webapp/app.js')) {
        Invoke-UncivBuildStep '.\gradlew.bat' @('-Pweb', '-PwebCompilerInProcess=true',
            '-Dorg.gradle.jvmargs=-Xmx8192m -XX:MaxMetaspaceSize=1024m', ':web:gdx_teavm_web_js_build')
    }
    Invoke-UncivBuildStep python @('-B', 'blood/oneshot/direct.py')
    Invoke-UncivBuildStep python @('blood/check_sources.py', '--index', '--require-all')
    Invoke-UncivBuildStep wsl @('-d', $Distribution, '--', 'env', 'BLOOD_CC=clang-18',
        'BLOOD_WASM_LD=wasm-ld-18', "BLOOD=$Compiler", 'bash', 'blood/test.sh')
    Invoke-UncivBuildStep node @('--test', 'blood/wasm.test.mjs')
    if (!$Verify) { Invoke-UncivBuildStep node @('blood/stage.mjs') }
    if ($Verify) {
        Invoke-UncivBuildStep npm.cmd @('--prefix', 'tools/blood-abi', 'ci', '--ignore-scripts', '--no-audit', '--no-fund')
        Invoke-UncivBuildStep npm.cmd @('--prefix', 'tools/blood-abi', 'test')
        Invoke-UncivBuildStep bun @('blood/oneshot/integrate.ts')
        Invoke-UncivBuildStep npm.cmd @('install', '--prefix', 'web/build/validation/blood',
            '--ignore-scripts', '--no-audit', '--no-fund', 'playwright@1.55.1', 'pngjs@7.0.0')
        Invoke-UncivBuildStep node @('--test', 'blood/parity/run.test.cjs')
        $env:BLOOD_OPTIONS = '1'
        $env:BLOOD_WORLD = '1'
        Invoke-UncivBuildStep python @('-B', 'blood/parity/doctor.py')
    }
    if ($Serve) {
        Write-Host "Open http://127.0.0.1:$Port/ and press Ctrl+C here to stop."
        Invoke-UncivBuildStep python @('-m', 'http.server', "$Port", '--bind', '127.0.0.1',
            '--directory', 'web/build/blood/site')
    }
} finally {
    $env:BLOOD_OPTIONS = $oldOptions
    $env:BLOOD_WORLD = $oldWorld
    Pop-Location
}
