@echo off
rem Libera no firewall as portas da tela e da realidade virtual do TBEN-L-SIM (8081 e 13081).
rem Clique com o botao direito neste arquivo e escolha "Executar como administrador".
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\liberar-firewall.ps1"
pause
