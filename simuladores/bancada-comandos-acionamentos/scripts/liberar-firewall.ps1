# Libera as portas 3500 (tela) e 8500 (realidade virtual, HTTPS) no firewall do Windows: entrada TCP. Pede permissao de administrador.
$cmd = 'netsh advfirewall firewall delete rule name="Laboratorio de Comandos (porta 3500)" >nul 2>&1 & netsh advfirewall firewall add rule name="Laboratorio de Comandos (porta 3500)" dir=in action=allow protocol=TCP localport=3500 & netsh advfirewall firewall delete rule name="Laboratorio de Comandos VR (porta 8500)" >nul 2>&1 & netsh advfirewall firewall add rule name="Laboratorio de Comandos VR (porta 8500)" dir=in action=allow protocol=TCP localport=8500'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3500 e 8500 liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
