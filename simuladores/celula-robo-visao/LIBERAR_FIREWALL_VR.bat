@echo off
chcp 65001 >nul
title Celula robotica 3D - Firewall da realidade virtual
cd /d %~dp0

REM Libera no Firewall do Windows a porta 8062 (TCP, entrada), usada so pelo celular da realidade virtual.
REM A tela do simulador (porta 3062) e usada neste computador e nao precisa de regra.

net session >nul 2>&1
if errorlevel 1 (
    echo Este arquivo precisa rodar como administrador.
    echo Clique nele com o botao direito e escolha "Executar como administrador".
    pause
    exit /b 1
)

netsh advfirewall firewall delete rule name="Celula robotica 3D - realidade virtual" >nul 2>&1
netsh advfirewall firewall add rule name="Celula robotica 3D - realidade virtual" dir=in action=allow protocol=TCP localport=8062
if errorlevel 1 (
    echo [ERRO] Nao foi possivel criar a regra no firewall.
    pause
    exit /b 1
)
echo.
echo Porta 8062 liberada: o celular no mesmo Wi-Fi ja pode abrir o QR Code da realidade virtual.
pause
