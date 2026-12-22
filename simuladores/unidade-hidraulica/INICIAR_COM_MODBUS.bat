@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Unidade hidraulica com painel de comando - Modbus TCP

rem Inicia o servidor do simulador (tela + mestre Modbus TCP). Precisa do Node.js.
rem Dentro do HUB nao use este arquivo: o HUB inicia o simulador.
where node >nul 2>nul
if errorlevel 1 goto semnode
set OPEN_BROWSER=1
echo.
echo  Tela:    http://localhost:3430
echo  Modbus:  a unidade e o mestre. Informe o IP e a porta do CLP na aba CLP da tela.
echo  Oculos:  botao Realidade virtual na tela. O celular usa a porta 8430 (HTTPS).
echo  Deixe esta janela aberta. Feche para encerrar.
echo.
node server.js
pause
exit /b 0

:semnode
echo.
echo  Nao encontrei o Node.js neste PC.
echo  Abra o simulador pelo HUB de Simuladores, ou instale o Node.js (nodejs.org) e tente de novo.
echo  Sem o Node, o arquivo INICIAR_SIMULADOR.bat abre a tela, mas sem Modbus.
echo.
pause
exit /b 1
