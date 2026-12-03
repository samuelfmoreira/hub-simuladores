@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Robo colaborativo UR5e (Modbus TCP e EtherNet-IP)

where node >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if errorlevel 1 goto semnode
if not exist "node_modules\express\package.json" goto semdeps

echo.
echo  Iniciando o simulador... o navegador abre sozinho em instantes.
echo  Mantenha esta janela aberta enquanto usar o simulador.
start "" /min cmd /c "timeout /t 2 /nobreak >nul & start "" http://localhost:3010"
node server.js
echo.
echo  O simulador foi encerrado.
pause
exit /b 0

:semnode
echo.
echo  Node.js nao encontrado neste PC.
echo  Rode primeiro o INSTALAR.bat que esta nesta mesma pasta.
echo.
pause
exit /b 1

:semdeps
echo.
echo  As dependencias do simulador ainda nao foram baixadas.
echo  Rode primeiro o INSTALAR.bat que esta nesta mesma pasta.
echo.
pause
exit /b 1
