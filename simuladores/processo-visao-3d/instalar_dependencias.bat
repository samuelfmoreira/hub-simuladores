@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Instalar dependencias - Simulador de Processo com Sistema de Visao 3D
echo ==========================================
echo  Instalando dependencias (npm install)...
echo ==========================================
where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Instale em https://nodejs.org e tente novamente.
  pause
  exit /b 1
)
call npm install
if errorlevel 1 (
  echo [ERRO] Falha na instalacao.
) else (
  echo.
  echo Dependencias instaladas. Execute iniciar_simulador.bat
)
echo.
echo Para usar a realidade virtual no celular, o Windows precisa deixar o celular
echo chegar a este PC pelas portas 3000 (tela) e 8000 (realidade virtual, HTTPS).
set /p FW=Liberar essas duas portas no firewall agora? Pede permissao de administrador. [S/N] 
if /i "%FW%"=="S" powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File \"%~dp0scripts\liberar-firewall.ps1\"'"
pause
