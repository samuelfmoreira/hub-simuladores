# Cria o atalho "Scanner Keyence SZ-V" na area de trabalho apontando para INICIAR_SIMULADOR.bat
param([string]$Pasta)
try {
    $Pasta = (Resolve-Path $Pasta).Path
    $desk = [Environment]::GetFolderPath('Desktop')
    $sh = New-Object -ComObject WScript.Shell
    $lnk = $sh.CreateShortcut((Join-Path $desk 'Scanner Keyence SZ-V.lnk'))
    $lnk.TargetPath = Join-Path $Pasta 'INICIAR_SIMULADOR.bat'
    $lnk.WorkingDirectory = $Pasta
    $ico = Join-Path $Pasta 'assets\simulador.ico'
    if (Test-Path $ico) { $lnk.IconLocation = "$ico,0" } else { $lnk.IconLocation = "$env:SystemRoot\System32\shell32.dll,13" }
    $lnk.Description = 'Scanner Keyence SZ-V (EtherNet-IP e Modbus TCP)'
    $lnk.Save()
    Write-Host '       Atalho criado.' -ForegroundColor Green
}
catch {
    Write-Host "       Nao foi possivel criar o atalho: $($_.Exception.Message)" -ForegroundColor Yellow
}
