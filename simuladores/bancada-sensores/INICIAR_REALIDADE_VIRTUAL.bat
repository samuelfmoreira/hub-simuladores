@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Bancada de sensores industriais - realidade virtual (deixe esta janela aberta)

rem A realidade virtual precisa do servidor do simulador (Node.js): e ele que entrega a bancada ao celular, por HTTPS.
rem Sem realidade virtual, use o INICIAR_SIMULADOR.bat, que abre o arquivo direto e nao precisa de Node.
where node >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if errorlevel 1 goto semnode
if not exist "server.js" goto falta
if not exist "data" mkdir "data"

echo.
echo  ==============================================================
echo    Bancada de sensores industriais - com realidade virtual
echo  ==============================================================
echo.
echo   1. O navegador abre sozinho em http://localhost:3360
echo   2. Na tela, clique em "Realidade virtual" e aponte o celular
echo      para o QR Code (celular no mesmo Wi-Fi deste PC).
echo   3. DEIXE ESTA JANELA ABERTA enquanto usa. Para encerrar, feche-a.
echo.
echo   Se o celular nao abrir o endereco, rode o INSTALAR.bat e
echo   responda S para liberar as portas 3360 e 8360 no firewall.
echo.
start "" /min cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:3360/"
node server.js
echo.
echo  O simulador parou. Se apareceu "porta em uso", ele ja esta aberto
echo  em outra janela (ou pelo HUB): use aquela.
pause
exit /b 0

:semnode
echo.
echo  A realidade virtual precisa do Node.js, que nao esta instalado neste PC.
echo  Rode o INSTALAR.bat uma vez e depois abra este arquivo de novo.
echo.
pause
exit /b 1

:falta
echo.
echo  Nao encontrei o arquivo server.js nesta pasta.
echo  Extraia o pacote do simulador de novo.
echo.
pause
exit /b 1
