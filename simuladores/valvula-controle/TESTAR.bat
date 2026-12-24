@echo off
cd /d "%~dp0"
title Teste - Valvula de controle
node tools\teste.js
node tools\teste-clpv.js
node tools\teste-rede.js
pause
