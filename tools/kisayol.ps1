# Masaustune "Akor Defteri" kisayolu koyar (baslat.cmd'yi acar). Tekrar calistirmak zararsiz: kisayolu yeniler.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$desk = [Environment]::GetFolderPath('Desktop')
$sh = New-Object -ComObject WScript.Shell
$lnk = $sh.CreateShortcut((Join-Path $desk 'Akor Defteri.lnk'))
$lnk.TargetPath = Join-Path $root 'baslat.cmd'
$lnk.WorkingDirectory = $root
$lnk.IconLocation = (Join-Path $root 'img\akor.ico') + ',0'
$lnk.Description = 'Akor Defteri: caz gitar calisma ve sarki desifresi'
$lnk.WindowStyle = 7  # siyah pencere gorev cubugunda kucuk acilir
$lnk.Save()
Write-Host "Masaustune 'Akor Defteri' kisayolu kondu."
