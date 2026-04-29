@echo off
chcp 65001 >nul
echo.
echo ========================================
echo EMULATOR BAĞLANTI KURULUMU
echo ========================================
echo.

echo [1/3] ADB kontrol ediliyor...
adb kill-server
timeout /t 1 /nobreak >nul
adb start-server
timeout /t 2 /nobreak >nul
echo ✓ ADB başlatıldı
echo.

echo [2/3] Emulator bağlantısı bekleniyor...
set /a attempts=0
set /a maxAttempts=30

:wait_loop
adb devices | findstr "emulator" >nul
if %errorlevel% equ 0 (
    echo ✓ Emulator bağlandı!
    goto setup_reverse
)
set /a attempts+=1
if %attempts% geq %maxAttempts% (
    echo.
    echo ✗ Emulator bağlanamadı!
    echo.
    echo Lütfen Android Studio'dan emulator'ü başlatın ve tekrar deneyin.
    pause
    exit /b 1
)
echo Bekleniyor... (%attempts%/%maxAttempts%)
timeout /t 2 /nobreak >nul
goto wait_loop

:setup_reverse
echo.
echo [3/3] ADB reverse ayarlanıyor...
adb reverse --remove-all
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8080 tcp:8080
echo ✓ ADB reverse ayarlandı
echo.
adb reverse --list
echo.
echo ========================================
echo ✓ BAĞLANTI KURULDU!
echo ========================================
echo.
echo Metro Bundler: http://localhost:8081
echo ESP32 Proxy: http://localhost:8080
echo.
echo Uygulamayı yüklemek için:
echo   npx react-native run-android --no-packager
echo.
pause

