@echo off
title Simulador UR5e - liberar a realidade virtual no firewall
rem Libera no Firewall do Windows a porta da realidade virtual (HTTPS 8010) e a da tela (3010),
rem para o celular conseguir abrir o endereco do QR Code. Precisa ser executado como administrador.
net session >nul 2>&1
if errorlevel 1 (
  echo.
  echo  Este arquivo precisa de permissao de administrador.
  echo  Clique nele com o botao direito e escolha "Executar como administrador".
  echo.
  pause
  exit /b 1
)
netsh advfirewall firewall delete rule name="Simulador UR5e - realidade virtual" >nul 2>&1
netsh advfirewall firewall add rule name="Simulador UR5e - realidade virtual" dir=in action=allow protocol=TCP localport=3010,8010 profile=private,domain
echo.
echo  Pronto: portas 3010 (tela) e 8010 (realidade virtual no celular) liberadas nas redes particulares.
echo  Se o Wi-Fi do PC estiver marcado como "rede publica" no Windows, mude para "rede particular".
echo.
pause
