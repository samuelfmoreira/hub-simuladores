@echo off
chcp 65001 >nul
cd /d "%~dp0"
title CLP de teste (Modbus TCP na porta 5020)
echo CLP de teste: no simulador, aba Rede, IP 127.0.0.1 e porta 5020, depois Conectar.
node tools\clp-teste.js 5020
pause
