@echo off
title ArenaX Launcher
echo Starting ArenaX Backend (Port 5000) and Frontend (Port 3000)...
start "ArenaX Backend (Flask + PyTorch)" cmd /k "cd /d "%~dp0backend" && python app.py"
start "ArenaX Frontend (React)" cmd /k "cd /d "%~dp0frontend" && python -m http.server 3000 --bind 127.0.0.1"
echo Waiting 8 seconds for PyTorch & Flask to initialize...
timeout /t 8 /nobreak >nul
start "" "http://127.0.0.1:3000"
