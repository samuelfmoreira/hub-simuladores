@echo off
chcp 65001 >nul
title CLP de teste da celula robotica
cd /d %~dp0
echo Este programa faz o papel do CLP: servidor Modbus TCP para a celula 3D
echo e scanner EtherNet/IP para o simulador CV-X480.
echo.
echo Antes: abra a celula e o CV-X480 (programa 048, modo Run).
echo Feche o CODESYS Control se ele estiver usando a porta 502.
echo.
set "IPCAM=127.0.0.1"
set /p "IPCAM=IP do CV-X480 (Enter = 127.0.0.1): "
set "PORTA=502"
set /p "PORTA=Porta Modbus deste CLP de teste (Enter = 502): "
set "OPC="
set /p "SEM=Rodar SEM a correcao do Sistema de Visao, para ver as pecas tortas? (s/N): "
if /i "%SEM%"=="s" set "OPC=--sem-correcao"
echo.
echo Na celula: modo "CLP real", IP 127.0.0.1, porta %PORTA%, Conectar. Depois aperte LIGA.
echo.
node clp_teste.js %IPCAM% %PORTA% %OPC%
pause
