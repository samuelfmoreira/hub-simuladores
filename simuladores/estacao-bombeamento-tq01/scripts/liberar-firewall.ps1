# Libera as portas 3050 (tela) e 8050 (realidade virtual no celular, HTTPS) no firewall do Windows. Entrada TCP. Pede permissao de administrador.
$cmd = 'netsh advfirewall firewall delete rule name="Simulador Estacao TQ-01 (porta 3050)" >nul 2>&1 & netsh advfirewall firewall delete rule name="Simulador Estacao TQ-01 (portas 3050 e 8050)" >nul 2>&1 & netsh advfirewall firewall add rule name="Simulador Estacao TQ-01 (portas 3050 e 8050)" dir=in action=allow protocol=TCP localport=3050,8050'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3050 e 8050 liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
