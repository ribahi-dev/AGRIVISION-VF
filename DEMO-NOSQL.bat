@echo off
title AgriVision Maroc - demonstration NoSQL
cd /d "%~dp0"
if not exist "infra\lancer.ps1" (
  echo.
  echo   Faites d abord un clic droit sur le fichier ZIP, puis "Extraire tout".
  echo   Ouvrez ensuite le dossier extrait et relancez DEMO-NOSQL.bat.
  echo.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "infra\lancer.ps1" -NoSQL %*
pause
