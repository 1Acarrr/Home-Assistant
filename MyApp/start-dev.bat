@echo off
REM React Native Development Startup Script (Batch wrapper)
chcp 65001 >nul

cd /d %~dp0

REM Check if PowerShell is available
where powershell >nul 2>&1
if %errorlevel% neq 0 (
    echo Error: PowerShell is required to run this script.
    echo Please install PowerShell or use start-all.bat instead.
    pause
    exit /b 1
)

REM Run the PowerShell script
powershell.exe -ExecutionPolicy Bypass -File "%~dp0start-dev.ps1"

if %errorlevel% neq 0 (
    echo.
    echo Script completed with errors.
    pause
)

