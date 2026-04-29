@echo off
chcp 65001 >nul
echo.
echo ========================================
echo REACT NATIVE GELİŞTİRME ORTAMI
echo ========================================
echo.

echo [1/4] Eski process'ler temizleniyor...
taskkill /F /IM node.exe >nul 2>&1
timeout /t 2 /nobreak >nul
echo ✓ Temizlendi
echo.

echo [2/4] ADB başlatılıyor...
adb kill-server
timeout /t 1 /nobreak >nul
adb start-server
timeout /t 2 /nobreak >nul
echo ✓ ADB hazır
echo.

echo [3/4] Metro Bundler başlatılıyor...
start "Metro Bundler" cmd /k "cd /d %~dp0 && npx react-native start --reset-cache --host 0.0.0.0"
timeout /t 5 /nobreak >nul
echo ✓ Metro Bundler başlatıldı (yeni pencerede)
echo.

echo [4/4] Emulator kontrol ediliyor...
adb devices | findstr "emulator" >nul
if %errorlevel% equ 0 (
    echo ✓ Emulator zaten çalışıyor
    echo.
    echo ADB reverse ayarlanıyor...
    adb reverse --remove-all
    adb reverse tcp:8081 tcp:8081
    adb reverse tcp:8080 tcp:8080
    echo ✓ ADB reverse ayarlandı
    echo.
    echo Uygulama yükleniyor...
    npx react-native run-android --no-packager
) else (
    echo.
    echo ⚠ Emulator bulunamadı!
    echo.
    echo Lütfen Android Studio'dan emulator'ü başlatın.
    echo Emulator başladıktan sonra şu komutu çalıştırın:
    echo   start-emulator-connection.bat
    echo.
    echo VEYA
    echo.
    echo   npx react-native run-android --no-packager
    echo.
)

echo.
echo ========================================
echo HAZIR!
echo ========================================
echo.
pause

