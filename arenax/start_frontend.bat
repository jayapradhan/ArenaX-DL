@echo off
echo Starting ArenaX React Frontend on http://127.0.0.1:3000 ...
cd /d "%~dp0frontend"
python -m http.server 3000 --bind 127.0.0.1
