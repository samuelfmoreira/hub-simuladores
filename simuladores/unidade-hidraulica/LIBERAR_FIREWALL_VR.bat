@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Unidade hidraulica - liberar a realidade virtual no firewall

rem Libera no firewall do Windows as portas que o celular usa para a realidade virtual.
rem So precisa rodar uma vez neste PC. Pede permissao de administrador.
echo.
echo  Realidade virtual no celular
echo  O celular abre o simulador pela porta 8430 (HTTPS). A tela usa a 3430.
echo  Se o celular nao abrir o endereco do QR Code, libere as duas portas aqui.
echo.
echo  Se voce mudou a porta da tela no HUB, a da realidade virtual e a da tela + 5000:
echo  nesse caso libere no firewall do Windows a porta da tela e a da tela + 5000.
echo.
choice /c SN /n /m "  Liberar as portas 3430 e 8430 no firewall do Windows? [S/N] "
if errorlevel 2 goto fim
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\liberar-firewall.ps1"

:fim
echo.
pause
exit /b 0
