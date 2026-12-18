# Libera as portas 3460 (tela) e 8460 (realidade virtual no celular) no firewall do Windows. Pede permissao de administrador.
$cmd = 'netsh advfirewall firewall delete rule name="KUKA KMP 600P (porta 3460)" >nul 2>&1 & netsh advfirewall firewall delete rule name="KUKA KMP 600P (portas 3460 e 8460)" >nul 2>&1 & netsh advfirewall firewall add rule name="KUKA KMP 600P (portas 3460 e 8460)" dir=in action=allow protocol=TCP localport=3460,8460 profile=private,domain'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3460 (tela) e 8460 (realidade virtual) liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
