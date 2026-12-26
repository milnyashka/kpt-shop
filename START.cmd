@echo off
setlocal
pushd "%~dp0"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" %*
set "SERVER_EXIT=%ERRORLEVEL%"
popd
if not "%SERVER_EXIT%"=="0" pause
exit /b %SERVER_EXIT%
