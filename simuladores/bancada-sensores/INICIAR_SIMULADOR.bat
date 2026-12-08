@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Bancada de sensores industriais

rem O simulador inteiro esta no arquivo bancada-sensores.html: abre no navegador, sem Node e sem instalar nada.
if not exist "bancada-sensores.html" goto falta
start "" "%~dp0bancada-sensores.html"
exit /b 0

:falta
echo.
echo  Nao encontrei o arquivo bancada-sensores.html nesta pasta.
echo  Baixe o pacote do simulador de novo.
echo.
pause
exit /b 1
