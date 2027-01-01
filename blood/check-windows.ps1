# Original: web/build.gradle.kts
# Windows-only targeted test pass. Keep the staged browser build untouched.
[CmdletBinding()]
param(
    [string]$Compiler = "$PSScriptRoot/../web/build/blood-win/bin/blood.exe",
    [string]$LlvmBin = "$PSScriptRoot/../web/build/llvm-win/bin"
)
$ErrorActionPreference = 'Stop'
$compilerPath = (Resolve-Path -LiteralPath $Compiler).Path
$oldCC = $env:BLOOD_CC
$oldLD = $env:BLOOD_WASM_LD
$oldCache = $env:BLOOD_NO_VERDICT_CACHE
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    $env:BLOOD_CC = (Resolve-Path "$LlvmBin/clang.exe").Path
    $env:BLOOD_WASM_LD = (Resolve-Path "$LlvmBin/wasm-ld.exe").Path
    $env:BLOOD_NO_VERDICT_CACHE = '1'
    foreach ($pkg in 'rules','language','translation_entry','console_response') {
        Push-Location "blood/$pkg"
        try {
            $expected = @(Select-String -Path *.blood -Pattern '^test "').Count
            $result = & $compilerPath test -k "$pkg." 2>&1
            $code = $LASTEXITCODE
            Write-Output "$pkg $result"
            if ($code -or !$expected -or "$result" -notlike "*picked=$expected executed=$expected passed=$expected failed=0 skipped=0 refused=0*") {
                throw "Incomplete native tests for $pkg"
            }
            if ($pkg -eq 'language') {
                & $compilerPath build --target wasm32-unknown-unknown --emit cdylib -o ../../web/build/language-native.wasm
                if ($LASTEXITCODE) { throw 'Language WASM build failed' }
            }
        } finally { Pop-Location }
    }
    & node blood/language-native.mjs
    if ($LASTEXITCODE) { throw 'Language WASM parity failed' }
} finally {
    $env:BLOOD_CC = $oldCC
    $env:BLOOD_WASM_LD = $oldLD
    $env:BLOOD_NO_VERDICT_CACHE = $oldCache
    Pop-Location
}

