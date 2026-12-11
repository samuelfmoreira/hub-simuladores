@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Este simulador nao tem dependencias: so precisa do Node.js 18 ou mais novo.
where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Instale em https://nodejs.org e tente de novo.
) else (
  node -v
  echo Pronto. Execute INICIAR_SIMULADOR.bat
)
pause
