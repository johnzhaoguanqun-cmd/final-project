@echo off
setlocal
cd /d "%~dp0"

echo Starting local server for Driving Boundary Lab...
echo (Keep this window open while playing.)
echo.

node tools\serve.js

echo.
echo Server stopped. Press any key to close.
pause >nul

