"""Var olan deşifrenin bas çizgisini önbellekteki bas kanalından yeniden çıkarır (tv:11 `bass_events`).
Melodi ve akorlar değişmez; eski bas `bass_old` olarak saklanır. Kullanım: python rebass.py <id> [<id> ...]"""
import json
import sys
from pathlib import Path

import librosa
import numpy as np

import transcribe as T
from server import stem_path

OUT = Path(__file__).parent / "out"

for jid in sys.argv[1:]:
    p = OUT / f"{jid}.akor.json"
    d = json.loads(p.read_text(encoding="utf8"))
    wav = stem_path(jid, "bass")
    if not wav or not Path(wav).exists():
        print(jid, "bas kanalı yok")
        continue
    y, sr = librosa.load(str(wav), sr=22050)
    beats = np.array(d["src"]["beats"], dtype=float)
    ev = T.bass_events(y, sr)
    bass = T.bass_grid(ev, beats, d["nb"])
    if "bass_old" not in d:
        d["bass_old"] = d.get("bass")
    d["bass"] = bass
    d["tv"] = 11
    d["src"]["tv"] = 11
    p.write_text(json.dumps(d, ensure_ascii=False), encoding="utf8")
    print(jid, wav, len(d["bass_old"] or []), "->", len(bass))
