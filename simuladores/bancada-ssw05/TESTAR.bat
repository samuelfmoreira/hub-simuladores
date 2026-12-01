@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Testes - Bancada Soft-Starter SSW05
where node >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
echo  Rodando os testes automaticos do simulador...
echo.
node tests\run.js
echo.
echo  Se a ultima linha diz "Todos os exercicios passaram nas duas redes", a instalacao esta boa.
pause
