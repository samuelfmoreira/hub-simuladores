@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Bancada de eletropneumatica

rem O simulador inteiro esta no arquivo bancada-eletropneumatica.html: abre no navegador, sem Node e sem instalar nada.
if not exist "bancada-eletropneumatica.html" goto falta
start "" "%~dp0bancada-eletropneumatica.html"
exit /b 0

:falta
echo.
echo  Nao encontrei o arquivo bancada-eletropneumatica.html nesta pasta.
echo  Baixe o pacote do simulador de novo.
echo.
pause
exit /b 1
