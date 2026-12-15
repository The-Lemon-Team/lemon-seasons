param(
  [switch]$Release,
  [switch]$SkipInstall
)

$ErrorActionPreference = 'Stop'

$jdk = (Get-ChildItem "C:\Program Files\Microsoft\jdk*" | Sort-Object Name -Descending | Select-Object -First 1).FullName
if (-not $jdk) { throw "Microsoft JDK 17 not found under C:\Program Files\Microsoft\jdk*" }

$env:JAVA_HOME = $jdk
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:NDK_HOME = (Get-ChildItem "$env:ANDROID_HOME\ndk" | Sort-Object Name -Descending | Select-Object -First 1).FullName
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:PATH"

$appDir = Split-Path -Parent $PSScriptRoot
Set-Location $appDir

$buildArgs = @('exec', 'tauri', 'android', 'build', '--apk', '--target', 'aarch64')
if (-not $Release) {
  $buildArgs += '--debug'
}

Write-Host "Building Lemon Watchers Android APK..." -ForegroundColor Cyan
& pnpm @buildArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$apkPath = if ($Release) {
  Join-Path $appDir "src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release-unsigned.apk"
} else {
  Join-Path $appDir "src-tauri\gen\android\app\build\outputs\apk\universal\debug\app-universal-debug.apk"
}

Write-Host "APK ready: $apkPath" -ForegroundColor Green

if (-not $SkipInstall -and -not $Release) {
  $adb = Join-Path $env:ANDROID_HOME "platform-tools\adb.exe"
  Write-Host "Installing APK to connected Android device..." -ForegroundColor Cyan
  & $adb install -r $apkPath
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  & $adb shell am start -n stack.lemon.watchers.mobile/.MainActivity
  Write-Host "Launched Lemon Watchers on device!" -ForegroundColor Green
}
