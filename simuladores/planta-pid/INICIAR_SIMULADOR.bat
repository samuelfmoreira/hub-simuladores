@echo off
cd /d "%~dp0"
title Planta piloto de controle PID
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao encontrado. Instale em https://nodejs.org e abra este arquivo de novo.
  pause
  exit /b 1
)
start "" http://localhost:3490
node server.js
pause
