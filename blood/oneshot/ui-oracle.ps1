# Original: core/src/com/unciv/ui/images/ImageWithCustomSize.kt
# Original: core/src/com/unciv/ui/components/NonTransformGroup.kt
# Original: core/src/com/unciv/ui/components/input/ClickableCircle.kt
# Original: core/src/com/unciv/ui/images/ClippingImage.kt
$ErrorActionPreference='Stop'
Push-Location "$PSScriptRoot/../.."
try {
 $cache="$HOME/.gradle/caches/modules-2/files-2.1"
 $g=(Get-ChildItem "$cache/com.badlogicgames.gdx/gdx" -Recurse -Filter 'gdx-1.14.2.jar' | Select-Object -First 1).FullName
 $k=(Get-ChildItem "$cache/org.jetbrains.kotlin/kotlin-stdlib" -Recurse -Filter 'kotlin-stdlib-2.4.20.jar'|Select-Object -First 1).FullName
 $lines=java -cp "core/build/classes/kotlin/main;$g;$k" blood/oneshot/UiOracle.java
 if ($LASTEXITCODE -or $lines.Count -ne 95){throw 'Compile the Kotlin core and verify the LibGDX classpath before regenerating UI observations.'}
 $refs=Get-Content "$PSScriptRoot/UiOracle.java" -First 4
 [IO.File]::WriteAllText("$PSScriptRoot/ui-observations.ts",(($refs -join "`n")+"`nexport const observations = "+(ConvertTo-Json -InputObject $lines -Compress)+"`n"))
} finally {Pop-Location}
