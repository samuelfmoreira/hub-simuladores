# Libera as portas 3070 a 3099 e 8070 a 8099 (entrada TCP) no firewall do Windows. Pede permissao de administrador.
# 3070-3099: a tela do simulador (abre na 3070; se estiver ocupada, usa a proxima livre).
# 8070-8099: a realidade virtual no celular (HTTPS, sempre a porta da tela + 5000).
$cmd = 'netsh advfirewall firewall delete rule name="Sistema de Incendio (porta 3001)" >nul 2>&1 & netsh advfirewall firewall delete rule name="Sistema de Incendio (portas 3070-3099)" >nul 2>&1 & netsh advfirewall firewall delete rule name="Sistema de Incendio (portas 3070-3099 e 8070-8099)" >nul 2>&1 & netsh advfirewall firewall add rule name="Sistema de Incendio (portas 3070-3099 e 8070-8099)" dir=in action=allow protocol=TCP localport=3070-3099,8070-8099'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3070 a 3099 (tela) e 8070 a 8099 (realidade virtual no celular) liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
