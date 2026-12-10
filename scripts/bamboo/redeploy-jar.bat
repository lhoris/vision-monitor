@echo off
rem 한글 주석과 메시지를 UTF-8로 표시하기 위한 Windows 코드페이지 설정
chcp 65001 >nul
setlocal EnableExtensions EnableDelayedExpansion

rem ================================================================
rem Vision Monitor 백엔드 JAR 재배포 스크립트
rem
rem 실행 전제:
rem   1. 프로젝트 루트의 backend\target에 vision-monitor.jar가 있어야 합니다.
rem   2. Java가 JAVA_HOME 또는 PATH에 등록되어 있어야 합니다.
rem   3. 기본 배포 루트는 scripts\bamboo의 두 단계 상위 폴더입니다.
rem
rem 다른 경로를 사용할 경우 Bamboo 환경변수로 지정할 수 있습니다.
rem   VISION_MONITOR_PROJECT_ROOT=C:\vision-monitor
rem ================================================================

rem 스크립트 위치(scripts\bamboo)를 기준으로 프로젝트 루트를 계산합니다.
rem 실행 시 실제 절대 경로로 해석되지만, 특정 서버 경로를 코드에 고정하지는 않습니다.
for %%I in ("%~dp0..\..") do set "PROJECT_ROOT=%%~fI"
if defined VISION_MONITOR_PROJECT_ROOT (
  set "PROJECT_ROOT=%VISION_MONITOR_PROJECT_ROOT%"
)

rem backend\target 아래의 새 JAR, 실제 실행할 JAR, 재배포 로그 경로
set "BACKEND_TARGET_DIR=%PROJECT_ROOT%\backend\target"
set "SOURCE_JAR=%BACKEND_TARGET_DIR%\vision-monitor.jar"
set "TARGET_JAR=%BACKEND_TARGET_DIR%\vision-monitor-0.0.1-SNAPSHOT.jar"
set "BACKEND_DIR=%PROJECT_ROOT%\backend"
set "LOG_DIR=%BACKEND_DIR%\logs"
set "LOG_FILE=%LOG_DIR%\backend-redeploy.log"
set "BACKUP_RETENTION_COUNT=10"
if not defined MANAGEMENT_PORT set "MANAGEMENT_PORT=18080"
set "JAVA_EXE="

rem JAVA_HOME을 우선 사용하고, 없으면 PATH에서 java.exe 검색
rem Java 경로 우선순위: 유효한 JAVA_HOME -> 서버 기본 JDK 경로 -> PATH의 java.exe
rem 다른 사용자의 환경변수 설정에 의존하지 않도록 기본 JDK 경로를 자동으로 보정합니다.
if defined JAVA_HOME if not exist "%JAVA_HOME%\bin\java.exe" set "JAVA_HOME="
if not defined JAVA_HOME if exist "C:\JDK\jdk-21.0.2\bin\java.exe" set "JAVA_HOME=C:\JDK\jdk-21.0.2"
if defined JAVA_HOME (
  set "PATH=%JAVA_HOME%\bin;%PATH%"
  set "JAVA_EXE=%JAVA_HOME%\bin\java.exe"
)
if not defined JAVA_EXE for /f "delims=" %%J in ('where java 2^>nul') do if not defined JAVA_EXE set "JAVA_EXE=%%J"

echo ==========================================
echo Vision Monitor - JAR Redeploy
echo ==========================================
echo 프로젝트 루트: %PROJECT_ROOT%
echo.

rem Java와 새 배포 파일을 먼저 확인합니다. 사전 검증 실패 시 기존 서비스는 건드리지 않습니다.
if not defined JAVA_EXE (
  echo [오류] Java 실행 파일을 찾지 못했습니다. JAVA_HOME 또는 PATH를 확인하세요.
  goto :fail
)
if not exist "%SOURCE_JAR%" (
  echo [오류] 새 배포 JAR를 찾지 못했습니다: %SOURCE_JAR%
  goto :fail
)
if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"

rem 실행 중인 vision-monitor*.jar 프로세스를 찾아 정상 종료를 요청합니다.
rem Windows의 taskkill을 /F 없이 실행하면 먼저 정상 종료를 요청합니다.
rem 정상 종료하지 않는 경우 최대 60초 동안 기다린 후 강제 종료합니다.
rem Actuator shutdown은 127.0.0.1에서만 접근 가능한 로컬 관리 포트로 먼저 호출합니다.
echo Spring Boot graceful shutdown 요청 중...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference = 'Stop'; try { $response = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:%MANAGEMENT_PORT%/actuator/shutdown' -Method Post -TimeoutSec 10; Write-Output ('Actuator shutdown 응답: HTTP ' + [int]$response.StatusCode); exit 0 } catch { Write-Output ('Actuator shutdown을 호출하지 못했습니다. PID 종료 절차로 계속합니다: ' + $_.Exception.Message); exit 0 }"

echo 실행 중인 Vision Monitor 프로세스를 종료하는 중...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference = 'Stop'; $pattern = '(?i)vision-monitor[^ ]*\.jar'; $processes = @(Get-CimInstance Win32_Process | Where-Object { ($_.Name -eq 'java.exe' -or $_.Name -eq 'javaw.exe') -and $_.CommandLine -match $pattern }); if ($processes.Count -eq 0) { Write-Output '실행 중인 Vision Monitor JAR가 없습니다.'; exit 0 }; foreach ($process in $processes) { $pidValue = [int]$process.ProcessId; Write-Output ('PID ' + $pidValue + ' 정상 종료 요청...'); Start-Process -FilePath 'taskkill.exe' -ArgumentList @('/PID', $pidValue) -Wait -NoNewWindow; $deadline = (Get-Date).AddSeconds(60); while ((Get-Date) -lt $deadline -and (Get-Process -Id $pidValue -ErrorAction SilentlyContinue)) { Start-Sleep -Seconds 1 }; if (Get-Process -Id $pidValue -ErrorAction SilentlyContinue) { Write-Output ('PID ' + $pidValue + '가 60초 안에 종료되지 않아 강제 종료합니다.'); Stop-Process -Id $pidValue -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 1 }; if (Get-Process -Id $pidValue -ErrorAction SilentlyContinue) { Start-Process -FilePath 'taskkill.exe' -ArgumentList @('/F', '/PID', $pidValue) -Wait -NoNewWindow; Start-Sleep -Seconds 1 }; if (Get-Process -Id $pidValue -ErrorAction SilentlyContinue) { throw ('PID ' + $pidValue + '를 종료하지 못했습니다. 관리자 권한으로 실행해 주세요.') } }; Write-Output '기존 Vision Monitor 프로세스 종료 완료.'"
if errorlevel 1 (
  echo [오류] 기존 백엔드 종료에 실패했습니다. 배포를 중단합니다.
  goto :fail
)

rem 기존 실행 JAR가 있으면 시각을 붙인 백업 파일명으로 변경합니다.
if exist "%TARGET_JAR%" (
  for /f "delims=" %%T in ('powershell.exe -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "BACKUP_SUFFIX=%%T"
  set "BACKUP_JAR=%TARGET_JAR%.!BACKUP_SUFFIX!.bak"
  echo 기존 JAR 백업: !BACKUP_JAR!
  move /y "%TARGET_JAR%" "!BACKUP_JAR!" >nul
  if errorlevel 1 (
    echo [오류] 기존 JAR 백업에 실패했습니다. 배포를 중단합니다.
    goto :fail
  )
)

rem 백업 파일은 최신 10개만 보관하고, 오래된 백업은 삭제합니다.
rem 파일명 패턴이 정확히 일치하는 JAR 백업만 정리합니다.
echo 오래된 JAR 백업 정리 중... 최근 %BACKUP_RETENTION_COUNT%개 보관
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command ^
  "$backupDirectory = '%BACKEND_TARGET_DIR%'; $backups = @(Get-ChildItem -LiteralPath $backupDirectory -Filter 'vision-monitor-0.0.1-SNAPSHOT.jar.*.bak' -File | Sort-Object LastWriteTime -Descending); if ($backups.Count -gt %BACKUP_RETENTION_COUNT%) { $backups | Select-Object -Skip %BACKUP_RETENTION_COUNT% | Remove-Item -Force }; Write-Output ('보관 중인 JAR 백업: ' + [Math]::Min($backups.Count, %BACKUP_RETENTION_COUNT%) + '개')"
if errorlevel 1 (
  echo [오류] 오래된 JAR 백업 정리에 실패했습니다. 배포를 중단합니다.
  goto :fail
)

rem 새 파일명을 실제 실행 파일명으로 변경합니다.
echo 새 JAR 설치: %TARGET_JAR%
move /y "%SOURCE_JAR%" "%TARGET_JAR%" >nul
if errorlevel 1 (
  echo [오류] vision-monitor.jar 이름 변경에 실패했습니다.
  goto :fail
)

rem 백그라운드로 Java 애플리케이션을 실행하고 표준 출력을 로그 파일에 기록합니다.
echo 백엔드 시작 중...
rem 작업 디렉터리를 backend로 고정하여 application.yml의 상대 로그 경로를 backend\logs로 연결합니다.
rem Start-Process로 콘솔과 분리하여 이 배치 창이 Java 프로세스 때문에 계속 열려 있지 않도록 합니다.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference = 'Stop'; $process = Start-Process -FilePath '%JAVA_EXE%' -ArgumentList @('-jar', '%TARGET_JAR%') -WorkingDirectory '%BACKEND_DIR%' -WindowStyle Hidden -RedirectStandardOutput '%LOG_DIR%\backend-console.log' -RedirectStandardError '%LOG_DIR%\backend-console-error.log' -PassThru; Start-Sleep -Milliseconds 500; $process.Refresh(); if ($process.HasExited) { throw ('백엔드가 즉시 종료되었습니다. 종료 코드: ' + $process.ExitCode) }"
if errorlevel 1 (
  echo [오류] 백엔드 실행에 실패했습니다. 로그를 확인하세요: %LOG_FILE%
  goto :fail
)

rem 프로세스가 실제로 올라왔는지 간단히 확인합니다.
timeout /t 2 /nobreak >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command ^
  "$pattern = '(?i)vision-monitor[^ ]*\.jar'; if (@(Get-CimInstance Win32_Process | Where-Object { ($_.Name -eq 'java.exe' -or $_.Name -eq 'javaw.exe') -and $_.CommandLine -match $pattern }).Count -eq 0) { exit 1 }"
if errorlevel 1 (
  echo [오류] 시작 후 백엔드 프로세스를 찾지 못했습니다. 로그를 확인하세요: %LOG_FILE%
  goto :fail
)

echo.
echo 백엔드 JAR 재배포가 완료되었습니다.
echo 실행 파일: %TARGET_JAR%
echo 로그 파일: %LOG_FILE%
endlocal
exit /b 0

:fail
echo.
echo 오류 내용을 확인한 뒤 아무 키나 누르면 창이 닫힙니다.
pause >nul
endlocal
exit /b 1
