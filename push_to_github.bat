@echo off
title AquaSmart AI - Push to GitHub
cd /d "%~dp0"

if exist "%~dp0backend\.venv\Scripts\python.exe" (
    "%~dp0backend\.venv\Scripts\python.exe" "%~dp0push_to_github.py"
) else (
    python "%~dp0push_to_github.py"
)

echo.
pause
