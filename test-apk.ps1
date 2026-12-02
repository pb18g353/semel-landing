# test-apk.ps1 - Installs the Semel APK on the connected emulator and streams app logs.
# Usage:  powershell -ExecutionPolicy Bypass -File .\test-apk.ps1
# Stop log streaming with Ctrl+C.

$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
$apk = "$env:USERPROFILE\Downloads\application-df3dcd9d-d05d-4b8b-9c39-5966e8194e35.apk"
$pkg = "com.enaff.oneapp"

if (-not (Test-Path $apk)) {
    Write-Host "APK not found: $apk" -ForegroundColor Red
    exit 1
}

Write-Host "Waiting for a device/emulator to connect..." -ForegroundColor Cyan
& $adb wait-for-device
$devices = & $adb devices
Write-Host "Connected devices:" -ForegroundColor Cyan
Write-Host $devices

Write-Host "`nInstalling APK (this takes a minute)..." -ForegroundColor Cyan
& $adb install -r $apk
if ($LASTEXITCODE -ne 0) {
    Write-Host "Install failed." -ForegroundColor Red
    exit 1
}
Write-Host "Install OK." -ForegroundColor Green

Write-Host "`nStarting app..." -ForegroundColor Cyan
& $adb shell monkey -p $pkg -c android.intent.category.LAUNCHER 1 | Out-Null

Write-Host "`nStreaming app logs (ReactNativeJS / Expo / Supabase). Press Ctrl+C to stop." -ForegroundColor Cyan
& $adb logcat -v time | Select-String -Pattern "ReactNativeJS|Expo|Supabase|com\.enaff\.oneapp"
