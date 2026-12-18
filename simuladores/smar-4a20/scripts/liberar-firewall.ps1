# Libera no Firewall do Windows as duas portas deste simulador:
#   3470 = tela do simulador (HTTP)
#   8470 = realidade virtual no celular (HTTPS, porta da tela + 5000)
# Precisa ser executado como administrador (o INSTALAR.bat pede a elevacao).
$nome = 'HUB Simulador Smar 4-20 mA (tela e realidade virtual)'
netsh advfirewall firewall delete rule name="$nome" | Out-Null
netsh advfirewall firewall add rule name="$nome" dir=in action=allow protocol=TCP localport=3470,8470 profile=private,domain
Write-Host ''
Write-Host 'Portas 3470 (tela) e 8470 (realidade virtual no celular) liberadas nas redes particulares e de dominio.'
Write-Host 'Se o Wi-Fi estiver marcado como rede PUBLICA no Windows, mude para Particular ou o celular nao vai abrir o endereco.'
Read-Host 'Pressione Enter para fechar'
