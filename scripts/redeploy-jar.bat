@echo off
setlocal EnableExtensions EnableDelayedExpansion

rem Windows backend redeployment helper.
rem By default, the JAR files live one directory above this script.
rem Set VISION_MONITOR_APP_DIR when the server uses another application directory.
for %%I in ("%~dp0..") do set "DEFAULT_APP_DIR=%%~fI"
if defined VISION_MONITOR_APP_DIR (
  set "APP_DIR=%VISION_MONITOR_APP_DIR%"
) else (
  set "APP_DIR=%DEFAULT_APP_DIR%"
)

set "SOURCE_JAR=%APP_DIR%\vision-monitor.jar"
set "TARGET_JAR=%APP_DIR%\vision-monitor-0.0.1-SNAPSHOT.jar"
set "LOG_DIR=%APP_DIR%\logs"
set "LOG_FILE=%LOG_DIR%\backend-redeploy.log"
set "JAVA_EXE="

if defined JAVA_HOME if exist "%JAVA_HOME%\bin\java.exe" set "JAVA_EXE=%JAVA_HOME%\bin\java.exe"
if not defined JAVA_EXE for /f "delims=" %%J in ('where java 2^>nul') do if not defined JAVA_EXE set "JAVA_EXE=%%J"

echo ==========================================
echo Vision Monitor - JAR Redeploy
echo ==========================================
echo Application directory: %APP_DIR%
echo.

if not defined JAVA_EXE (
  echo Java executable was not found. Set JAVA_HOME or add java.exe to PATH.
  exit /b 1
)
if not exist "%SOURCE_JAR%" (
  echo New deployment JAR was not found: %SOURCE_JAR%
  exit /b 1
)
if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"

echo Stopping running vision-monitor JAR processes...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference = 'Stop'; $pattern = '(?i)vision-monitor[^ ]*\.jar'; $processes = @(Get-CimInstance Win32_Process | Where-Object { ($_.Name -eq 'java.exe' -or $_.Name -eq 'javaw.exe') -and $_.CommandLine -match $pattern }); if ($processes.Count -eq 0) { Write-Output 'No running vision-monitor JAR process found.'; exit 0 }; foreach ($process in $processes) { $pidValue = [int]$process.ProcessId; Write-Output ('Gracefully stopping PID ' + $pidValue + '...'); & taskkill.exe /PID $pidValue /T; $deadline = (Get-Date).AddSeconds(60); while ((Get-Date) -lt $deadline -and (Get-Process -Id $pidValue -ErrorAction SilentlyContinue)) { Start-Sleep -Seconds 1 }; if (Get-Process -Id $pidValue -ErrorAction SilentlyContinue) { Write-Output ('PID ' + $pidValue + ' did not stop within 60 seconds. Forcing termination...'); & taskkill.exe /F /PID $pidValue /T; Start-Sleep -Seconds 1 }; if (Get-Process -Id $pidValue -ErrorAction SilentlyContinue) { throw ('Could not terminate PID ' + $pidValue + '.') } }; Write-Output 'All vision-monitor JAR processes stopped.'"
if errorlevel 1 (
  echo Failed to stop the existing backend. Deployment cancelled.
  exit /b 1
)

if exist "%TARGET_JAR%" (
  for /f "delims=" %%T in ('powershell.exe -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "BACKUP_SUFFIX=%%T"
  set "BACKUP_JAR=%TARGET_JAR%.!BACKUP_SUFFIX!.bak"
  echo Backing up existing JAR to !BACKUP_JAR!...
  move /y "%TARGET_JAR%" "!BACKUP_JAR!" >nul
  if errorlevel 1 (
    echo Failed to back up the existing JAR. Deployment cancelled.
    exit /b 1
  )
)

echo Installing new JAR as %TARGET_JAR%...
move /y "%SOURCE_JAR%" "%TARGET_JAR%" >nul
if errorlevel 1 (
  echo Failed to rename %SOURCE_JAR% to %TARGET_JAR%.
  exit /b 1
)

echo Starting backend...
start "Vision Monitor" /b "%JAVA_EXE%" -jar "%TARGET_JAR%" >> "%LOG_FILE%" 2>&1
if errorlevel 1 (
  echo Failed to launch the backend. Check %LOG_FILE%.
  exit /b 1
)

timeout /t 2 /nobreak >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command ^
  "$pattern = '(?i)vision-monitor[^ ]*\.jar'; if (@(Get-CimInstance Win32_Process | Where-Object { ($_.Name -eq 'java.exe' -or $_.Name -eq 'javaw.exe') -and $_.CommandLine -match $pattern }).Count -eq 0) { exit 1 }"
if errorlevel 1 (
  echo Backend process was not found after launch. Check %LOG_FILE%.
  exit /b 1
)

echo Backend redeployment completed successfully.
echo Backend JAR: %TARGET_JAR%
echo Log file: %LOG_FILE%
endlocal
exit /b 0
