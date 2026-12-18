@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Testes - KUKA KMP 600P
where node >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
echo  Rodando os testes automaticos do simulador...
echo.
node tools\teste.js
echo.
echo  Testando a realidade virtual pela rede (portas de teste 3479 e 8479)...
echo.
node tools\teste-rede.js
echo.
echo  Se os dois blocos terminam com "0 falha(s)", a instalacao esta boa.
pause
