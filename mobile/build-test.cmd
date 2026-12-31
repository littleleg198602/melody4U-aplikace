@echo off
setlocal
cd /d "%~dp0"
set "M4U_PREVIEW=1"
set "EXPO_NO_TELEMETRY=1"
call npm.cmd ci --no-fund --no-audit || exit /b 1
call npm.cmd run typecheck || exit /b 1
call npm.cmd test || exit /b 1
if exist android (
 echo Existing native Android directory. Extract this release into a new folder for a clean test build.
 exit /b 1
)
call node_modules\.bin\expo.cmd prebuild --no-install --platform android || exit /b 1
set "NODE_ENV=production"
pushd android
call gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86,x86_64 -PnewArchEnabled=false
if errorlevel 1 exit /b 1
popd
node verify-apk.cjs "android\app\build\outputs\apk\release\app-release.apk" || exit /b 1
copy /y "android\app\build\outputs\apk\release\app-release.apk" "Melody4U-Test.apk"
