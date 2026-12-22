# Libera as portas 3320 (tela) e 8320 (realidade virtual no celular, HTTPS) - entrada TCP - no firewall do Windows. Pede permissao de administrador.
$cmd = 'netsh advfirewall firewall delete rule name="Sensor ultrassonico de nivel LT-01 (porta 3320)" >nul 2>&1 & netsh advfirewall firewall delete rule name="Sensor ultrassonico VEGA (portas 3320 e 8320)" >nul 2>&1 & netsh advfirewall firewall add rule name="Sensor ultrassonico VEGA (portas 3320 e 8320)" dir=in action=allow protocol=TCP localport=3320,8320'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3320 (tela) e 8320 (realidade virtual no celular) liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
