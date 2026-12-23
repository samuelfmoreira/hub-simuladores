# Libera as portas 3400 (tela) e 8400 (realidade virtual no celular), entrada TCP, no firewall do Windows. Pede permissao de administrador.
$cmd = 'netsh advfirewall firewall delete rule name="Bancada Soft-Starter SSW05 (porta 3400)" >nul 2>&1 & netsh advfirewall firewall add rule name="Bancada Soft-Starter SSW05 (porta 3400)" dir=in action=allow protocol=TCP localport=3400,8400'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3400 e 8400 liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
