# Libera as portas 3053 (tela) e 8053 (realidade virtual no celular, HTTPS) no firewall do Windows: entrada TCP. Pede permissao de administrador.
$cmd = 'netsh advfirewall firewall delete rule name="Bancada CFW500 (porta 3053)" >nul 2>&1 & netsh advfirewall firewall delete rule name="Bancada CFW500 (portas 3053 e 8053)" >nul 2>&1 & netsh advfirewall firewall add rule name="Bancada CFW500 (portas 3053 e 8053)" dir=in action=allow protocol=TCP localport=3053,8053'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3053 e 8053 liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
