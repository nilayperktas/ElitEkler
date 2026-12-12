@echo off
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0SourceCode\database\start-presentation.ps1" %*
set "STARTUP_STATUS=%errorlevel%"
if not "%STARTUP_STATUS%"=="0" if /i not "%~1"=="-Check" pause
exit /b %STARTUP_STATUS%
