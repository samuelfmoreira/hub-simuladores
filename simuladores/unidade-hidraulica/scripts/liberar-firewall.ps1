# Libera as portas 3430 (tela) e 8430 (realidade virtual no celular) no firewall do Windows. Pede permissao de administrador.
$nome = 'Unidade hidraulica (portas 3430 e 8430)'
$cmd = 'netsh advfirewall firewall delete rule name="' + $nome + '" >nul 2>&1 & netsh advfirewall firewall add rule name="' + $nome + '" dir=in action=allow protocol=TCP localport=3430,8430'
try {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $cmd) -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -eq 0) { Write-Host '       Portas 3430 e 8430 liberadas no firewall.' -ForegroundColor Green }
    else { Write-Host "       O firewall retornou o codigo $($p.ExitCode)." -ForegroundColor Yellow }
}
catch {
    Write-Host '       Permissao negada. A regra do firewall nao foi criada (o simulador funciona normalmente neste PC; so o celular nao alcanca).' -ForegroundColor Yellow
}
