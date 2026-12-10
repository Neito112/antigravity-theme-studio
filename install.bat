@echo off
setlocal
cd /d "%~dp0"
echo === Antigravity Custom Theme Studio Installer ===
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install-win.ps1" %*
set EXITCODE=%ERRORLEVEL%
echo.
if %EXITCODE% EQU 0 (
  echo [DONE] Cai dat hoan tat! Hay khoi dong lai Antigravity tu Start Menu neu chua thay theme.
) else (
  echo [ERROR] Cai dat gap loi (exit code %EXITCODE%). Kiem tra daemon.log hoac chay node scripts\doctor.js.
)
pause
exit /b %EXITCODE%
