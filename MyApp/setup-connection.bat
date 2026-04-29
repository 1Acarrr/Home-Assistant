@echo off
echo ========================================
echo ESP32-React Native Baglanti Kurulumu
echo ========================================
echo.

echo [1/4] ADB reverse ayarlaniyor...
adb reverse --remove-all
adb reverse tcp:8080 tcp:8080
adb reverse tcp:8081 tcp:8081
adb reverse --list
echo.

echo [2/4] Emulator kontrol ediliyor...
adb devices
echo.

echo [3/4] Proxy server baslatiliyor...
start "Proxy Server" cmd /k "cd /d %~dp0 && node esp32-proxy.js"
timeout /t 2 /nobreak >nul
echo.

echo [4/4] Metro bundler baslatiliyor...
start "Metro Bundler" cmd /k "cd /d %~dp0 && npx react-native start"
timeout /t 2 /nobreak >nul
echo.

echo ========================================
echo ✅ Kurulum tamamlandi!
echo ========================================
echo.
echo 📋 Yapilanlar:
echo    ✅ ADB reverse ayarlandi (8080, 8081)
echo    ✅ Proxy server baslatildi
echo    ✅ Metro bundler baslatildi
echo.
echo 📱 Simdi yap:
echo    1. Emulator'u baslat (Android Studio'dan)
echo    2. Uygulamayi ac
echo    3. HOME ASSISTANT butonuna bas
echo    4. Aydinlatma kartinda AC butonuna bas
echo.
pause

