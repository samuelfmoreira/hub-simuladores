# Libera as portas 3310 (tela) e 8310 (realidade virtual no celular, HTTPS) no firewall do Windows (entrada TCP). Pede permissao de administrador.
$cmd = 'netsh advfirewall firewall delete rule name="Robo Yaskawa GP25 - solda MAG (porta 3310)" >nul 2>&1 & netsh advfirewall firewall delete rule name="Robo Yaskawa GP25 - solda MAG" >nul 2>&1 & netsh advfirewall firewall add rule name="Robo Yaskawa GP25 - solda MAG" dir=in action=allow protocol=TCP localport=3310,8310'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3310 e 8310 liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
