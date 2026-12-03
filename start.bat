@echo off
title AquaSmart AI - Intelligent Irrigation Scheduler
cd /d "%~dp0"

if exist "%~dp0backend\.venv\Scripts\python.exe" (
    "%~dp0backend\.venv\Scripts\python.exe" "%~dp0start.py"
) else (
    python "%~dp0start.py"
)
