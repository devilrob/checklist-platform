@echo off
rem Double-click to install. It asks for administrator rights, then asks a few questions.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install.ps1" %*
pause
