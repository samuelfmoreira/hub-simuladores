# Libera as portas 3300 (tela) e 8300 (realidade virtual no celular, HTTPS) no firewall do Windows: entrada TCP. Pede permissao de administrador.
$cmd = 'netsh advfirewall firewall delete rule name="Robo KUKA KR AGILUS + smartPAD (porta 3300)" >nul 2>&1 & netsh advfirewall firewall delete rule name="Robo KUKA KR AGILUS + smartPAD (portas 3300 e 8300)" >nul 2>&1 & netsh advfirewall firewall add rule name="Robo KUKA KR AGILUS + smartPAD (portas 3300 e 8300)" dir=in action=allow protocol=TCP localport=3300,8300'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3300 e 8300 liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
