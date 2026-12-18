@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Bancada de eletropneumatica (com realidade virtual)

rem Inicia o simulador pelo servidor (Node.js). So assim existe a realidade virtual no celular (porta 8420, HTTPS).
rem Sem a realidade virtual, o INICIAR_SIMULADOR.bat abre o mesmo simulador direto no navegador, sem Node.
where node >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if errorlevel 1 goto semnode
echo.
echo  Bancada de eletropneumatica, com realidade virtual no celular.
echo  O navegador vai abrir em http://localhost:3420
echo  Deixe esta janela aberta enquanto usa o simulador. Para encerrar, feche-a.
echo.
set OPEN_BROWSER=1
node server.js
echo.
echo  O simulador parou. Se apareceu "porta ja esta em uso", ele ja esta aberto (pelo HUB ou por outra janela destas).
pause
exit /b 0

:semnode
echo.
echo  O Node.js nao foi encontrado neste computador.
echo  Rode o INSTALAR.bat primeiro. Sem o Node, o simulador abre pelo INICIAR_SIMULADOR.bat,
echo  mas sem a realidade virtual.
echo.
pause
exit /b 1
