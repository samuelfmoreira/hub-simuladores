@echo off
chcp 65001 >nul
title Celula robotica 3D - Inicializacao
cd /d %~dp0

if not exist node_modules (
    echo [ERRO] Dependencias nao instaladas. Rode primeiro o INSTALAR.bat
    pause
    exit /b 1
)

REM Encerra apenas o simulador que estiver preso na porta 3062
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":3062 " ^| findstr "LISTENING"') do (
    echo Encerrando simulador pendente - PID %%p
    taskkill /F /PID %%p >nul 2>&1
)

start "Celula robotica 3D - Modbus TCP" /min cmd /k node server.js

timeout /t 2 /nobreak >nul
start "" http://localhost:3062
