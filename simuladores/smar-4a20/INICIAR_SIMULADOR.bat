@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Instrumentacao 4-20 mA Smar - http://localhost:3470
where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Execute INSTALAR.bat para ver como instalar.
  pause
  exit /b 1
)
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3470"
node server.js
pause
