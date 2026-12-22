@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Testes - Simulador de Processo com Sistema de Visao 3D
if not exist "node_modules" (
  echo [ERRO] Dependencias nao instaladas. Execute instalar_dependencias.bat primeiro.
  pause
  exit /b 1
)
echo Teste de rede e realidade virtual (nao precisa de CLP e nao grava nada)
node tools\teste-rede.js
pause
