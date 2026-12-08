@echo off
cd /d "%~dp0"
start "" http://localhost:8123/
python serve.py 8123
if errorlevel 1 py serve.py 8123
pause
