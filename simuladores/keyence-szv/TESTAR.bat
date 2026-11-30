@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Testes - Scanner Keyence SZ-V
where node >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
echo  Rodando os testes automaticos do simulador...
echo.
node tools\teste.js && node tools\teste-programa.js
echo.
echo  Se a ultima linha diz "0 falha(s)", a instalacao esta boa.
pause
