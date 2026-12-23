# Libera no Firewall do Windows as portas do TBEN-L-SIM para a realidade virtual no celular
# (porta da tela e porta HTTPS = tela + 5000). Rode como administrador.
# Uso: powershell -ExecutionPolicy Bypass -File scripts\liberar-firewall.ps1 [-Porta 8081]
param([int]$Porta = 8081)
$PortaVR = $Porta + 5000
$nome = "TBEN-L-SIM (tela $Porta e realidade virtual $PortaVR)"
netsh advfirewall firewall delete rule name="$nome" | Out-Null
netsh advfirewall firewall add rule name="$nome" dir=in action=allow protocol=TCP localport="$Porta,$PortaVR" profile=private,domain
if ($LASTEXITCODE -eq 0) { Write-Host "Portas $Porta e $PortaVR liberadas (redes particular e de dominio)." } else { Write-Host "Nao foi possivel criar a regra. Abra o PowerShell como administrador e rode de novo." }
