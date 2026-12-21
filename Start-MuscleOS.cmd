@echo off
cd /d "%~dp0"
node local-build\launch.mjs
if errorlevel 1 pause
