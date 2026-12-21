@echo off
rem Akor Defteri: cift tikla. Uygulamayi acar (sarki desifresi ve kayit dinleme dahil).
cd /d "%~dp0"
if not exist "tools\transcribe\.venv\Scripts\python.exe" (
  echo Once bir kez kurulum gerekli:
  echo   kur.cmd dosyasina cift tikla.
  pause
  exit /b 1
)
start "" cmd /c "timeout /t 2 >nul & start http://localhost:3000"
"tools\transcribe\.venv\Scripts\python.exe" tools\transcribe\server.py
pause
