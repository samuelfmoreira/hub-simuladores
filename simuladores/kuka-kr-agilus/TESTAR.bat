@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Testes - Robo KUKA KR AGILUS + smartPAD
where node >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
echo  Rodando os testes automaticos do simulador...
echo.
node tools\teste.js
echo.
echo  Agora o teste da rede (Modbus TCP e EtherNet/IP), leva cerca de 1 minuto...
node tools\teste-rede.js
echo.
echo  Se as duas listas terminam com "0 falha(s)", a instalacao esta boa.
pause
