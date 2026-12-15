@echo off
chcp 65001 >nul
title Celula robotica 3D - Instalacao
cd /d %~dp0

where node >nul 2>&1
if errorlevel 1 (
    echo [ERRO] Node.js nao encontrado. Instale em https://nodejs.org e tente de novo.
    pause
    exit /b 1
)

echo Instalando dependencias...
call npm install
if errorlevel 1 (
    echo [ERRO] Falha no npm install. Verifique a conexao com a internet.
    pause
    exit /b 1
)
echo.
echo Dependencias instaladas com sucesso.
echo.
echo Portas deste simulador:
echo   3062  tela do simulador, neste computador
echo   8062  realidade virtual: o celular (no mesmo Wi-Fi) entra por ela, pelo QR Code
echo.
echo Se o celular nao abrir o endereco do QR Code, rode o arquivo
echo LIBERAR_FIREWALL_VR.bat (como administrador) para liberar a porta 8062.
pause
