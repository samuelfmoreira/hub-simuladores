@echo off
cd /d "%~dp0"
title Teste - Planta piloto de controle PID
node tools\teste.js
node tools\teste-rede.js
pause
