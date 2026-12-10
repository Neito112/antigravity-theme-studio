@echo off
setlocal
cd /d "%~dp0"
echo === Antigravity Custom Theme Studio Uninstaller ===
node "%~dp0scripts\uninstall.js" %*
set EXITCODE=%ERRORLEVEL%
echo.
if %EXITCODE% EQU 0 (
  echo [DONE] Da go cai dat va khoi phuc shortcut Antigravity goc.
) else (
  echo [ERROR] Go cai dat gap loi (exit code %EXITCODE%).
)
pause
exit /b %EXITCODE%
