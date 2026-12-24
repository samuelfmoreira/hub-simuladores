@echo off
cd /d "%~dp0"
title Valvula de controle com posicionador
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao encontrado. Instale em https://nodejs.org e abra este arquivo de novo.
  pause
  exit /b 1
)
start "" http://localhost:3440
node server.js
pause
