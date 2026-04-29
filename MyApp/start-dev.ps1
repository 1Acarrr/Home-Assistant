# React Native Development Startup Script
# Handles Metro bundler, Android emulator, and connection setup

$ErrorActionPreference = "Continue"
$script:ProjectRoot = $PSScriptRoot
$script:MetroPort = 8081
$script:MetroStarted = $false

function Write-Step {
    param([string]$Message, [string]$Color = "Cyan")
    Write-Host "`n[$Message]" -ForegroundColor $Color
}

function Write-Success {
    param([string]$Message)
    Write-Host "✓ $Message" -ForegroundColor Green
}

function Write-Error {
    param([string]$Message)
    Write-Host "✗ $Message" -ForegroundColor Red
}

function Write-Info {
    param([string]$Message)
    Write-Host "  $Message" -ForegroundColor Gray
}

function Test-Port {
    param([int]$Port)
    $connection = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue
    return $null -ne $connection
}

function Start-MetroBundler {
    Write-Step "1/5" "Checking Metro Bundler..."
    
    if (Test-Port -Port $script:MetroPort) {
        Write-Success "Metro Bundler already running on port $script:MetroPort"
        Write-Info "Reusing existing Metro instance"
        $script:MetroStarted = $false
        return $true
    }
    
    Write-Info "Starting Metro Bundler on port $script:MetroPort..."
    
    # Change to project root
    Push-Location $script:ProjectRoot
    
    # Start Metro in a new window
    $metroProcess = Start-Process -FilePath "cmd" -ArgumentList "/k", "npx react-native start --port $script:MetroPort --host 0.0.0.0" -WindowStyle Normal -PassThru
    
    # Wait for Metro to start
    $maxWait = 30
    $waited = 0
    while ($waited -lt $maxWait) {
        Start-Sleep -Seconds 1
        if (Test-Port -Port $script:MetroPort) {
            Write-Success "Metro Bundler started successfully"
            $script:MetroStarted = $true
            Pop-Location
            return $true
        }
        $waited++
    }
    
    Pop-Location
    Write-Error "Metro Bundler failed to start within $maxWait seconds"
    return $false
}

function Start-AndroidEmulator {
    Write-Step "2/5" "Checking Android Emulator..."
    
    # Check if emulator is already running
    $devices = adb devices | Select-String "emulator.*device$"
    if ($devices) {
        Write-Success "Android emulator already running"
        return $true
    }
    
    Write-Info "No emulator detected, attempting to start..."
    
    # Find Android SDK path
    $sdkPath = $env:ANDROID_HOME
    if (-not $sdkPath) {
        $sdkPath = "$env:LOCALAPPDATA\Android\Sdk"
    }
    
    if (-not (Test-Path $sdkPath)) {
        Write-Error "Android SDK not found. Please set ANDROID_HOME or install Android SDK"
        Write-Info "Expected location: $sdkPath"
        return $false
    }
    
    $emulatorPath = Join-Path $sdkPath "emulator\emulator.exe"
    if (-not (Test-Path $emulatorPath)) {
        Write-Error "Android emulator not found at: $emulatorPath"
        Write-Info "Please start emulator manually from Android Studio"
        return $false
    }
    
    # List available AVDs
    $avds = & $emulatorPath -list-avds 2>$null
    if (-not $avds -or $avds.Count -eq 0) {
        Write-Error "No Android Virtual Devices (AVD) found"
        Write-Info "Please create an AVD in Android Studio"
        return $false
    }
    
    # Use first available AVD
    $firstAvd = ($avds -split "`n")[0].Trim()
    Write-Info "Starting emulator: $firstAvd"
    
    # Start emulator
    Start-Process -FilePath $emulatorPath -ArgumentList "-avd", $firstAvd -WindowStyle Normal
    
    # Wait for emulator to boot
    Write-Info "Waiting for emulator to boot (this may take 1-2 minutes)..."
    $maxWait = 120
    $waited = 0
    
    while ($waited -lt $maxWait) {
        Start-Sleep -Seconds 2
        $devices = adb devices | Select-String "emulator.*device$"
        if ($devices) {
            Write-Success "Android emulator is ready"
            return $true
        }
        
        if ($waited % 10 -eq 0 -and $waited -gt 0) {
            $waitMsg = "Still waiting... " + $waited + "/" + $maxWait + " seconds"
            Write-Info $waitMsg
        }
        $waited += 2
    }
    
    $errorMsg = "Emulator did not become ready within " + $maxWait + " seconds"
    Write-Error $errorMsg
    Write-Info "You may need to start it manually from Android Studio"
    return $false
}

function Setup-ADBReverse {
    Write-Step "3/5" "Setting up ADB reverse port forwarding..."
    
    # Restart ADB server to ensure clean state
    adb kill-server | Out-Null
    Start-Sleep -Seconds 1
    adb start-server | Out-Null
    Start-Sleep -Seconds 2
    
    # Remove existing reverse rules
    adb reverse --remove-all | Out-Null
    
    # Set up reverse port forwarding
    # 10.0.2.2 is the special IP that Android emulator uses to access host machine
    adb reverse tcp:$script:MetroPort tcp:$script:MetroPort | Out-Null
    
    # Verify reverse forwarding
    $reverseList = adb reverse --list
    if ($reverseList -match "tcp:$script:MetroPort") {
        Write-Success "ADB reverse port forwarding configured"
        Write-Info "Emulator can now access Metro at 10.0.2.2:$script:MetroPort"
        return $true
    }
    
    Write-Error "Failed to configure ADB reverse port forwarding"
    return $false
}

function Test-MetroConnection {
    Write-Step "4/5" "Testing Metro connection from emulator..."
    
    # Test if Metro is accessible
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:$script:MetroPort/status" -TimeoutSec 5 -UseBasicParsing -ErrorAction Stop
        Write-Success "Metro connection test passed"
        return $true
    } catch {
        Write-Info "Metro status endpoint not available (this is normal)"
        # Try to check if port is listening
        if (Test-Port -Port $script:MetroPort) {
            Write-Success "Metro is running on port $script:MetroPort"
            return $true
        }
        Write-Error "Metro connection test failed"
        return $false
    }
}

function Run-ReactNativeApp {
    Write-Step "5/5" "Building and running React Native app..."
    
    Push-Location $script:ProjectRoot
    
    Write-Info "Running: npx react-native run-android"
    Write-Info "This may take a few minutes on first run..."
    
    # Run the app (--no-packager since Metro is already running)
    $runProcess = Start-Process -FilePath "npx" -ArgumentList "react-native", "run-android", "--no-packager" -NoNewWindow -Wait -PassThru
    
    Pop-Location
    
    if ($runProcess.ExitCode -eq 0) {
        Write-Success "App installed and launched successfully"
        return $true
    } else {
        Write-Error "App installation failed with exit code $($runProcess.ExitCode)"
        return $false
    }
}

# Main execution
Clear-Host
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "React Native Development Environment" -ForegroundColor Yellow
Write-Host "========================================`n" -ForegroundColor Cyan

# Verify we're in the project root
if (-not (Test-Path (Join-Path $script:ProjectRoot "package.json"))) {
    Write-Error "package.json not found. Please run this script from the project root."
    exit 1
}

# Check prerequisites
Write-Info "Checking prerequisites..."
if (-not (Get-Command "adb" -ErrorAction SilentlyContinue)) {
    Write-Error "ADB not found. Please install Android SDK Platform Tools"
    exit 1
}

if (-not (Get-Command "npx" -ErrorAction SilentlyContinue)) {
    Write-Error "npx not found. Please install Node.js"
    exit 1
}

Write-Success "Prerequisites check passed"

# Execute steps
$steps = @(
    { Start-MetroBundler },
    { Start-AndroidEmulator },
    { Setup-ADBReverse },
    { Test-MetroConnection },
    { Run-ReactNativeApp }
)

$allSuccess = $true
foreach ($step in $steps) {
    if (-not (& $step)) {
        $allSuccess = $false
        Write-Error "Step failed. Please check the errors above."
        break
    }
}

# Summary
Write-Host "`n========================================" -ForegroundColor Cyan
if ($allSuccess) {
    Write-Host "✓ ALL STEPS COMPLETED SUCCESSFULLY" -ForegroundColor Green
    Write-Host "`nYour app should now be running on the emulator!" -ForegroundColor White
    Write-Host "`nMetro Bundler: http://localhost:$script:MetroPort" -ForegroundColor Gray
    Write-Host "Emulator connects via: 10.0.2.2:$script:MetroPort" -ForegroundColor Gray
} else {
    Write-Host "✗ SOME STEPS FAILED" -ForegroundColor Red
    Write-Host "`nPlease review the errors above and try again." -ForegroundColor Yellow
}
Write-Host "========================================`n" -ForegroundColor Cyan

if (-not $allSuccess) {
    exit 1
}

