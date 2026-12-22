@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Instalador - Sensor ultrassonico de nivel LT-01 (Modbus TCP)
echo.
echo  ==============================================================
echo    Sensor ultrassonico de nivel LT-01 - Modbus TCP
echo    Instalacao do Node.js e configuracao
echo  ==============================================================
echo.

call :findnode
if defined NODEOK goto hasnode

echo  [1/4] Node.js nao encontrado. Instalando a versao LTS...
where winget >nul 2>nul
if errorlevel 1 goto msi
echo        Tentando pelo winget, o instalador de apps do Windows...
winget install -e --id OpenJS.NodeJS.LTS --silent --accept-package-agreements --accept-source-agreements
call :findnode
if defined NODEOK goto hasnode

:msi
echo        Baixando o instalador oficial em nodejs.org...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\instalar-node.ps1"
call :findnode
if defined NODEOK goto hasnode

echo.
echo  [ERRO] Nao foi possivel instalar o Node.js automaticamente.
echo         1. Abra https://nodejs.org e baixe a versao LTS para Windows.
echo         2. Instale com as opcoes padrao.
echo         3. Rode este INSTALAR.bat de novo.
echo.
pause
exit /b 1

:hasnode
for /f "delims=" %%v in ('node -v') do set "NODEVER=%%v"
echo  [1/4] Node.js encontrado: %NODEVER%
node -e "process.exit(parseInt(process.versions.node,10)>=18?0:1)"
if errorlevel 1 goto oldnode

echo  [2/4] Conferindo os arquivos e baixando as dependencias...
if not exist "data" mkdir "data"
node --check server.js
if errorlevel 1 goto broken
node -e "const p=require('./package.json');process.exit(Object.keys(p.dependencies||{}).length?0:1)"
if errorlevel 1 goto semdeps
call npm install --omit=dev --no-audit --no-fund
if errorlevel 1 goto npmfalhou
:semdeps
echo        Arquivos OK.

echo  [3/4] Criando atalho "Sensor ultrassonico de nivel LT-01" na area de trabalho...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\criar-atalho.ps1" -Pasta "%~dp0."

echo  [4/4] Acesso por outros PCs da rede
echo        Necessario so se alunos/outros PCs forem abrir o simulador pelo navegador,
echo        ou se um celular for entrar na realidade virtual (oculos tipo VR Box).
choice /c SN /n /m "        Liberar as portas 3320 (tela) e 8320 (realidade virtual) no firewall do Windows? [S/N] "
if errorlevel 2 goto done
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\liberar-firewall.ps1"

:done
echo.
echo  ==============================================================
echo    Instalacao concluida.
echo    Para usar: clique duas vezes em INICIAR_SIMULADOR.bat
echo    ou no atalho "Sensor ultrassonico de nivel LT-01" da area de trabalho.
echo  ==============================================================
echo.
pause
exit /b 0

:oldnode
echo.
echo  [ERRO] A versao do Node.js e muito antiga. E necessario 18 ou superior.
echo         Desinstale o Node.js atual pelo Painel de Controle e rode este instalador de novo.
pause
exit /b 1

:npmfalhou
echo.
echo  [ERRO] Nao foi possivel baixar as dependencias (npm install).
echo         Confira a internet do PC e rode este INSTALAR.bat de novo.
pause
exit /b 1

:broken
echo.
echo  [ERRO] O arquivo server.js esta com problema. Extraia o .zip novamente.
pause
exit /b 1

:findnode
set "NODEOK="
where node >nul 2>nul
if not errorlevel 1 (
  set "NODEOK=1"
  goto :eof
)
if exist "%ProgramFiles%\nodejs\node.exe" (
  set "PATH=%ProgramFiles%\nodejs;%PATH%"
  set "NODEOK=1"
)
goto :eof
