# Libera no Firewall do Windows as portas deste simulador:
#   3490 = tela do simulador (HTTP)
#   8490 = realidade virtual no celular (HTTPS, porta da tela + 5000)
#   44818 (TCP e UDP) e 2222 (UDP) = EtherNet/IP do inversor CFW500
# Precisa ser executado como administrador (o INSTALAR.bat pede a elevacao).
$nome = 'HUB Planta piloto PID (tela e realidade virtual)'
netsh advfirewall firewall delete rule name="$nome" | Out-Null
netsh advfirewall firewall add rule name="$nome" dir=in action=allow protocol=TCP localport=3490,8490,44818 profile=private,domain
$nome2 = 'HUB Planta piloto PID (EtherNet/IP UDP)'
netsh advfirewall firewall delete rule name="$nome2" | Out-Null
netsh advfirewall firewall add rule name="$nome2" dir=in action=allow protocol=UDP localport=44818,2222 profile=private,domain
Write-Host ''
Write-Host 'Portas 3490 (tela), 8490 (realidade virtual), 44818 e 2222 (EtherNet/IP) liberadas nas redes particulares e de dominio.'
Write-Host 'Se o Wi-Fi estiver marcado como rede PUBLICA no Windows, mude para Particular ou o celular nao vai abrir o endereco.'
Read-Host 'Pressione Enter para fechar'
