"""Baskasina verilecek zip: yalniz program. ORNEK disindaki kayitlar ve desifreler, onbellek, test tablari (telifli) girmez."""
import sys, zipfile
from pathlib import Path
R = Path(__file__).resolve().parent.parent
FILES = ["index.html", "package.json", "README.md", "KURULUM.md", "kur.cmd", "baslat.cmd"]
DIRS = ["css", "js", "samples", "img"]
TR = ["README.md", "constraints.txt", "requirements.txt", "setup.ps1", "server.py", "transcribe.py", "rebass.py", "hf_suggest.py", "sep_rofo.py"]
fs = [R / f for f in FILES] + [p for d in DIRS for p in sorted((R / d).rglob("*")) if p.is_file()] + [R / "tools/kisayol.ps1"] + [R / "tools/transcribe" / f for f in TR]
# Hazir gelen sarkilar (desifre + kayit): setup.ps1 bunlari listede yoksa ekler, duzeltilmis hali ezmez
ACIK = "--acik" in sys.argv  # herkese acik yayin (GitHub): telifli sarki eklenmez
ORNEK = [] if ACIK else ["bbc9877500a9"]  # Yigidim Aslanim
out = R / "paket" / ("AkorDefteri-acik.zip" if ACIK else "AkorDefteri.zip")
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for p in fs:
        z.write(p, "AkorDefteri/" + p.relative_to(R).as_posix())
    for j in ORNEK:
        z.write(R / f"tools/transcribe/out/{j}.akor.json", f"AkorDefteri/tools/transcribe/ornek/{j}.akor.json")
        for a in (R / "tools/transcribe/uploads").glob(f"{j}.*"):
            z.write(a, f"AkorDefteri/tools/transcribe/ornek/{a.name}")
print(f"{out}  {len(fs)} dosya, {out.stat().st_size / 1e6:.1f} MB")
