@echo off
echo ========================================
echo ESP32 Proxy Server Baslatiliyor...
echo ========================================
echo.
cd /d %~dp0
node esp32-proxy.js
pause

