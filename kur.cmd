@echo off
rem Akor Defteri: ilk kurulum (bir kez cift tikla).
cd /d "%~dp0"
echo Akor Defteri kuruluyor. Internet hizina gore 10-40 dakika surebilir, pencereyi kapatma.
powershell -NoProfile -ExecutionPolicy Bypass -File "tools\transcribe\setup.ps1"
if errorlevel 1 (
  echo.
  echo KURULUM TAMAMLANMADI. Yukaridaki yaziyi Ata'ya gonder ya da kur.cmd'yi yeniden calistir.
  if not defined AKOR_TEST pause
  exit /b 1
)
echo.
echo Artik masaustundeki "Akor Defteri" simgesine cift tiklayarak acabilirsin.
if not defined AKOR_TEST pause
