# Libera as portas 3240 (tela) e 8240 (realidade virtual no celular, HTTPS) no firewall do Windows (entrada TCP). Pede permissao de administrador.
$cmd = 'netsh advfirewall firewall delete rule name="Scanner Keyence SZ-V (porta 3240)" >nul 2>&1 & netsh advfirewall firewall delete rule name="Scanner Keyence SZ-V (portas 3240 e 8240)" >nul 2>&1 & netsh advfirewall firewall add rule name="Scanner Keyence SZ-V (portas 3240 e 8240)" dir=in action=allow protocol=TCP localport=3240,8240'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3240 e 8240 liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
