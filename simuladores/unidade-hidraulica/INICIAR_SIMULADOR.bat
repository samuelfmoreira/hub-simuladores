@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Unidade hidraulica com painel de comando

rem O simulador inteiro esta no arquivo unidade-hidraulica.html: abre no navegador, sem Node, sem internet e sem instalar nada.
if not exist "unidade-hidraulica.html" goto falta
start "" "%~dp0unidade-hidraulica.html"
exit /b 0

:falta
echo.
echo  Nao encontrei o arquivo unidade-hidraulica.html nesta pasta.
echo  Baixe o pacote do simulador de novo.
echo.
pause
exit /b 1
