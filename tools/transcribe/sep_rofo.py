"""BS-RoFormer SW (6 kanal: bas, davul, diğer, vokal, gitar, piyano) ile kanal ayırma.
htdemucs_6s'ten belirgin daha temiz gitar/piyano (MVSEP ölçümü: gitar SDR ~9, piyano ~7.8). CPU'da yavaş.
Model: tools/transcribe/models/bsrofo/ (BS-Rofo-SW-Fixed.ckpt + .yaml; kod ZFTurbo/Music-Source-Separation-Training, MIT).
Ağırlıklar torch.load(weights_only=True) ile yüklenir: dosyadaki kod çalıştırılmaz."""
from __future__ import annotations

import hashlib
import os
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
MDIR = HERE / "models" / "bsrofo"
CKPT = MDIR / "BS-Rofo-SW-Fixed.ckpt"
CFG = MDIR / "BS-Rofo-SW-Fixed.yaml"
SHA256 = "24e7d35ee9c64415673d3fd33e06a67cac2c103c5df6267ba1576459c775916e"  # Hugging Face LFS özeti
NAMES = ["bass", "drums", "other", "vocals", "guitar", "piano"]
_MODEL = None


def available() -> bool:
    return CKPT.exists() and CFG.exists()


def _load():
    global _MODEL
    if _MODEL is not None:
        return _MODEL
    import torch
    import yaml

    class L(yaml.SafeLoader):
        pass
    L.add_constructor("tag:yaml.org,2002:python/tuple", lambda ld, node: tuple(ld.construct_sequence(node)))
    cfg = yaml.load(CFG.read_text(encoding="utf-8"), Loader=L)
    sys.path.insert(0, str(HERE / "models"))
    from bsrofo.bs_roformer import BSRoformer

    m = cfg["model"]
    model = BSRoformer(**{k: v for k, v in m.items()})
    sd = torch.load(CKPT, map_location="cpu", weights_only=True)
    if isinstance(sd, dict) and "state_dict" in sd:
        sd = sd["state_dict"]
    model.load_state_dict(sd)
    model.eval()
    torch.set_num_threads(max(1, os.cpu_count() or 1))
    _MODEL = (model, cfg)
    return _MODEL


def verify() -> bool:
    h = hashlib.sha256()
    with open(CKPT, "rb") as f:
        for b in iter(lambda: f.read(1 << 22), b""):
            h.update(b)
    return h.hexdigest() == SHA256


def separate(mix: np.ndarray, progress=None) -> dict[str, np.ndarray]:
    """mix: [2 × n] 44.1 kHz stereo → {ad: [2 × n]}. Örtüşen pencereler (yarım adım), kenarlarda yumuşak geçiş."""
    import torch

    model, cfg = _load()
    C = int(cfg["audio"]["chunk_size"])
    ov = int(cfg["inference"].get("num_overlap", 2))
    step = C // ov
    fade = C // 10
    win = np.ones(C, dtype=np.float32)
    win[:fade] = np.linspace(0, 1, fade)
    win[-fade:] = np.linspace(1, 0, fade)
    n = mix.shape[1]
    pad = C - step
    x = np.pad(mix, ((0, 0), (pad, pad)), mode="reflect" if n > pad + 1 else "constant").astype(np.float32)
    N = x.shape[1]
    out = np.zeros((len(NAMES), 2, N), dtype=np.float32)
    cnt = np.zeros(N, dtype=np.float32)
    starts = list(range(0, N, step))
    with torch.inference_mode():
        for k, i in enumerate(starts):
            part = x[:, i:i + C]
            L = part.shape[1]
            if L < C:
                part = np.pad(part, ((0, 0), (0, C - L)))
            y = model(torch.from_numpy(part)[None])[0].numpy()  # [6 × 2 × C]
            w = win.copy()
            if i == 0:
                w[:fade] = 1
            if i + C >= N:
                w[-fade:] = 1
            out[:, :, i:i + L] += y[:, :, :L] * w[:L]
            cnt[i:i + L] += w[:L]
            if progress:
                progress((k + 1) / len(starts))
    out /= np.maximum(cnt, 1e-6)
    out = out[:, :, pad:pad + n]
    return {nm: out[j] for j, nm in enumerate(NAMES)}
