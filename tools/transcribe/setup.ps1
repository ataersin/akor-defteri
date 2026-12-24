# Desifre aracini kurar (bir kez calistir). Python gerekmez, kendi indirir. ~2-3 GB disk ve internet ister.
# Ekran karti gerekmez (CPU surumu torch). Yarida kalirsa yeniden calistir: kaldigi yerden surer.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Invoke-Step([string]$Title, [scriptblock]$Body) {
  Write-Host ""
  Write-Host "== $Title"
  & $Body
  if ($LASTEXITCODE -ne 0) { throw "$Title basarisiz oldu (kod $LASTEXITCODE)" }
}

if (-not [Environment]::Is64BitOperatingSystem) { throw '64 bit Windows gerekli.' }
$free = [math]::Round((Get-Item $PSScriptRoot).PSDrive.Free / 1GB, 1)
if ($free -lt 4) { throw "Diskte en az 4 GB bos yer gerekli (su an $free GB)." }

# uv: Python'u ve paketleri kuran kucuk arac; yalniz bu klasore iner, bilgisayarin ayarlarina dokunmaz
$uvDir = Join-Path $PSScriptRoot '.uv'
$uv = Join-Path $uvDir 'uv.exe'
if (-not (Test-Path $uv)) {
  Write-Host '== Kurulum araci indiriliyor'
  $env:UV_UNMANAGED_INSTALL = $uvDir
  Invoke-RestMethod https://astral.sh/uv/install.ps1 | Invoke-Expression
  if (-not (Test-Path $uv)) { throw 'Kurulum araci indirilemedi. Internet baglantisini kontrol et.' }
}

$venvPy = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
# Python bu klasore iner. Tam surum sart: "3.11" denirse uv, .venv'i silinebilen bir klasor kisayoluna baglar.
$env:UV_PYTHON_INSTALL_DIR = Join-Path $uvDir 'python'
$ok = $false
if (Test-Path $venvPy) {
  try { & $venvPy -c "pass" 2>$null; $ok = ($LASTEXITCODE -eq 0) } catch { $ok = $false }
}
if (-not $ok) {
  Invoke-Step 'Python hazirlaniyor' { & $uv venv --clear --managed-python --python 3.11.18 .venv }
}
Invoke-Step 'Ses ayirma motoru (en buyuk indirme)' { & $uv pip install --python $venvPy torch==2.5.1 torchaudio==2.5.1 --index-url https://download.pytorch.org/whl/cpu }
Invoke-Step 'Muzik analiz paketleri' { & $uv pip install --python $venvPy -r requirements.txt -c constraints.txt }
# basic-pitch'i TensorFlow olmadan kur (ONNX modeliyle calisir)
Invoke-Step 'Nota tanima modeli' { & $uv pip install --python $venvPy --no-deps basic-pitch==0.4.0 }
try {
  Invoke-Step 'Kurulum deneniyor' { & $venvPy -c "import torch, torchaudio, demucs, librosa, basic_pitch.inference, onnxruntime" }
} catch {
  Write-Host 'Programlar acilamadi. Cogu zaman eksik olan Microsoft paketidir:'
  Write-Host '  https://aka.ms/vs/17/release/vc_redist.x64.exe  -> kur, sonra kur.cmd dosyasini yeniden calistir.'
  throw
}
Invoke-Step 'Kanal ayirma modeli indiriliyor' { & $venvPy -c "from demucs.pretrained import get_model; get_model('htdemucs_6s')" }
# Hazir gelen sarkilar: yalniz yoksa eklenir (duzeltilmis hali ezilmez)
if (Test-Path ornek) {
  New-Item -ItemType Directory -Force out, uploads | Out-Null
  foreach ($f in Get-ChildItem ornek -File) {
    $dir = if ($f.Name -like '*.akor.json') { 'out' } else { 'uploads' }
    if (-not (Test-Path (Join-Path $dir $f.Name))) { Copy-Item $f.FullName -Destination $dir }
  }
}
try { & (Join-Path $PSScriptRoot '..\kisayol.ps1') } catch { Write-Host "Masaustu kisayolu yapilamadi ($_). baslat.cmd ile acabilirsin." }
Write-Host ""
Write-Host 'Kurulum tamam.'
