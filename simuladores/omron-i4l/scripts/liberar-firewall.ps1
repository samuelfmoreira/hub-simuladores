# Libera as portas 3480 (tela) e 8480 (realidade virtual no celular, HTTPS) - entrada TCP - no firewall do Windows. Pede permissao de administrador.
$cmd = 'netsh advfirewall firewall delete rule name="Robo SCARA Omron i4L (porta 3480)" >nul 2>&1 & netsh advfirewall firewall delete rule name="Robo SCARA Omron i4L (portas 3480 e 8480)" >nul 2>&1 & netsh advfirewall firewall add rule name="Robo SCARA Omron i4L (portas 3480 e 8480)" dir=in action=allow protocol=TCP localport=3480,8480'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3480 (tela) e 8480 (realidade virtual no celular) liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
