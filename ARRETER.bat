@echo off
title AgriVision Maroc
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "infra\lancer.ps1" -Arreter
pause
