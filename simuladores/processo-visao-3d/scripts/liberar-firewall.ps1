# Libera no Firewall do Windows as duas portas deste simulador:
#   3000 = tela do simulador (HTTP)
#   8000 = realidade virtual no celular (HTTPS, porta da tela + 5000)
# Precisa ser executado como administrador (o instalar_dependencias.bat pede a elevacao).
$nome = 'HUB Simulador Processo com Sistema de Visao 3D (tela e realidade virtual)'
netsh advfirewall firewall delete rule name="$nome" | Out-Null
netsh advfirewall firewall add rule name="$nome" dir=in action=allow protocol=TCP localport=3000,8000 profile=private,domain
Write-Host ''
Write-Host 'Portas 3000 (tela) e 8000 (realidade virtual no celular) liberadas nas redes particulares e de dominio.'
Write-Host 'Se o Wi-Fi estiver marcado como rede PUBLICA no Windows, mude para Particular ou o celular nao vai abrir o endereco.'
Read-Host 'Pressione Enter para fechar'
