@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Este simulador nao tem dependencias: so precisa do Node.js 18 ou mais novo.
where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Instale em https://nodejs.org e tente de novo.
  pause
  exit /b 1
)
node -v
echo.
echo Para usar a realidade virtual no celular, o Windows precisa deixar o celular
echo chegar a este PC pelas portas 3470 (tela) e 8470 (realidade virtual, HTTPS).
set /p FW=Liberar essas duas portas no firewall agora? Pede permissao de administrador. [S/N] 
if /i "%FW%"=="S" powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File \"%~dp0scripts\liberar-firewall.ps1\"'"
echo.
echo Pronto. Execute INICIAR_SIMULADOR.bat
pause
