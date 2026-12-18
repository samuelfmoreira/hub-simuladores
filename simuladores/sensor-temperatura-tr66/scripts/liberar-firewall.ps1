# Libera as portas 3410 (tela) e 8410 (realidade virtual no celular, HTTPS) no firewall do Windows. Entrada TCP. Pede permissao de administrador.
$cmd = 'netsh advfirewall firewall delete rule name="Sensor de temperatura PT100 TR66 (porta 3410)" >nul 2>&1 & netsh advfirewall firewall delete rule name="Sensor de temperatura PT100 TR66 (portas 3410 e 8410)" >nul 2>&1 & netsh advfirewall firewall add rule name="Sensor de temperatura PT100 TR66 (portas 3410 e 8410)" dir=in action=allow protocol=TCP localport=3410,8410'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3410 e 8410 liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
