# Libera as portas 3360 (tela) e 8360 (realidade virtual no celular, HTTPS) no firewall do Windows. Pede permissao de administrador.
$nome = 'Bancada de sensores industriais (portas 3360 e 8360)'
$cmd = 'netsh advfirewall firewall delete rule name="Bancada de sensores industriais (porta 3360)" >nul 2>&1 & netsh advfirewall firewall delete rule name="' + $nome + '" >nul 2>&1 & netsh advfirewall firewall add rule name="' + $nome + '" dir=in action=allow protocol=TCP localport=3360,8360'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3360 e 8360 liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC).' -ForegroundColor Yellow
}
