@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Testes do simulador
echo 1) Nucleo (instrumentos, planta, logica)
node tools\teste.js
node tools\teste-clpv.js
echo.
echo 2) Rede e realidade virtual (sobe um servidor de teste nas portas 3479 e 8479)
node tools\teste-rede.js
echo.
echo Para o CLP de teste na porta 5020: node tools\clp-teste.js 5020
pause
