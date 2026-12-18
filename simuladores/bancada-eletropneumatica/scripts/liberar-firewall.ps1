# Libera as portas 3420 (tela do simulador) e 8420 (realidade virtual no celular, HTTPS) no firewall do Windows. Entrada TCP. Pede permissao de administrador.
$cmd = 'netsh advfirewall firewall delete rule name="Bancada de eletropneumatica (porta 3420)" >nul 2>&1 & netsh advfirewall firewall delete rule name="Bancada de eletropneumatica (portas 3420 e 8420)" >nul 2>&1 & netsh advfirewall firewall add rule name="Bancada de eletropneumatica (portas 3420 e 8420)" dir=in action=allow protocol=TCP localport=3420,8420'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3420 e 8420 liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC; a realidade virtual no celular precisa da porta 8420 liberada).' -ForegroundColor Yellow
}
