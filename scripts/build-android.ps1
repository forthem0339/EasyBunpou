param(
  [string]$SdkPath = "$env:LOCALAPPDATA\Android\Sdk"
)

$ErrorActionPreference = "Stop"
$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$AndroidDir = Join-Path $RootDir "android"
$AssetsMediaDir = Join-Path $AndroidDir "app\src\main\assets\public\media"
$SourceMediaDir = Join-Path $RootDir "data\media"

if (-not (Test-Path -LiteralPath $SdkPath)) {
  throw "Android SDK not found at $SdkPath"
}

$env:ANDROID_HOME = $SdkPath
$env:ANDROID_SDK_ROOT = $SdkPath

Push-Location $RootDir
try {
  Write-Output "1/4 Building web bundle..."
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) { throw "Web build failed with code $LASTEXITCODE" }

  Write-Output "2/4 Syncing Capacitor Android project..."
  & npx.cmd cap sync android
  if ($LASTEXITCODE -ne 0) { throw "cap sync android failed with code $LASTEXITCODE" }

  # Ensure local.properties points to local Android SDK
  $escapedSdk = $SdkPath.Replace('\', '\\').Replace(':', '\:')
  Set-Content -Path (Join-Path $AndroidDir "local.properties") -Value "sdk.dir=$escapedSdk" -Encoding ASCII

  Write-Output "3/4 Copying offline media assets into Android APK assets..."
  New-Item -ItemType Directory -Force -Path $AssetsMediaDir | Out-Null
  & robocopy $SourceMediaDir $AssetsMediaDir /MIR /MT:16 /NFL /NDL /NJH /NJS /NC /NS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy failed with code $LASTEXITCODE" }

  Write-Output "4/4 Assembling Android Debug APK..."
  Push-Location $AndroidDir
  try {
    & .\gradlew.bat assembleDebug --no-daemon
    if ($LASTEXITCODE -ne 0) { throw "Gradle assembleDebug failed with code $LASTEXITCODE" }
  }
  finally {
    Pop-Location
  }

  $apkPath = Join-Path $AndroidDir "app\build\outputs\apk\debug\app-debug.apk"
  if (Test-Path -LiteralPath $apkPath) {
    $sizeMb = [math]::Round((Get-Item -LiteralPath $apkPath).Length / 1MB, 1)
    Write-Output "APK ready: $apkPath ($sizeMb MB)"
  } else {
    throw "Expected APK not found at $apkPath"
  }
}
finally {
  Pop-Location
}
