"""Akor Defteri deşifre aracı.

Bir ses kaydından:
  1. demucs (htdemucs_6s) ile gitar, bas, davul... kanallarını ayırır,
  2. basic-pitch ile gitar kanalındaki notaları çıkarır (solo çizgisi),
  3. librosa ile vuruşları bulur ve her vuruşa bir akor atar (bas notası ayrıca izlenir),
  4. sonucu uygulamanın şarkı formatına (ev: [{i, r, q}], solo: [{t, d, m}]) yazar.

Kullanım:
  .venv/Scripts/python transcribe.py kayit.mp3                  # kayit.akor.json üretir
  .venv/Scripts/python transcribe.py kayit.mp3 -o sarki.json --title "Benim kaydım"
  .venv/Scripts/python transcribe.py kayit.mp3 --start 30 --end 95   # sadece 0:30–1:35
  .venv/Scripts/python transcribe.py kayit.mp3 --no-separate         # hızlı deneme, ayırmadan

Çıktıdaki zaman birimleri: `ev[].i` vuruş (ölçü × 4 + vuruş), `solo[].t/d` 16'lık.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
CACHE = HERE / "cache"
SR = 44100

NOTE_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]

# Uygulamadaki Q[...] anahtarları → aralıklar ve ağırlıklar (kök, 3, 5, 7).
# 5'li çoğu kayıtta zayıf/ortak olduğundan ağırlığı düşük.
CHORD_TYPES: dict[str, list[tuple[int, float]]] = {
    "maj": [(0, 1.0), (4, 1.0), (7, 0.7)],
    "m": [(0, 1.0), (3, 1.0), (7, 0.7)],
    "7": [(0, 1.0), (4, 1.0), (7, 0.6), (10, 0.9)],
    "maj7": [(0, 1.0), (4, 1.0), (7, 0.6), (11, 0.9)],
    "m7": [(0, 1.0), (3, 1.0), (7, 0.6), (10, 0.9)],
    "6": [(0, 1.0), (4, 1.0), (7, 0.6), (9, 0.8)],
    "m6": [(0, 1.0), (3, 1.0), (7, 0.6), (9, 0.8)],
    "m7b5": [(0, 1.0), (3, 1.0), (6, 0.9), (10, 0.9)],
    "dim7": [(0, 1.0), (3, 1.0), (6, 0.9), (9, 0.9)],
    "7sus4": [(0, 1.0), (5, 1.0), (7, 0.6), (10, 0.9)],
}
# Basit üçlüler biraz daha kolay "kazanır"; 4 sesli akor ancak 7'li gerçekten duyuluyorsa seçilsin.
TYPE_PRIOR = {"maj": 0.0, "m": 0.0, "dim7": -0.04, "7sus4": -0.05, "6": -0.01, "m6": -0.01}

# Krumhansl–Kessler ton profilleri
KK_MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
KK_MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])

GUITAR_LO, GUITAR_HI = 40, 83  # E2 .. B5 (uygulamada 19. perdeye kadar)


# Sunucu (server.py) ilerlemeyi göstermek için buraya kanca ekler: hook(mesaj, oran|None)
HOOKS: list = []


def log(msg: str, frac: float | None = None) -> None:
    if not frac:  # 0 ya da None: aşama başı, konsola yaz
        line = f"[{time.strftime('%H:%M:%S')}] {msg}"
        try:
            print(line, flush=True)
        except UnicodeEncodeError:  # Windows konsolu (cp1254) "≈" gibi işaretleri yazamıyor: deşifreyi durdurma
            enc = getattr(sys.stdout, "encoding", None) or "ascii"
            print(line.encode(enc, "replace").decode(enc), flush=True)
    for h in HOOKS:
        h(msg, frac)


# ---------------------------------------------------------------- ses yükleme / ayırma

def load_audio(path: Path, start: float | None, end: float | None) -> np.ndarray:
    import librosa

    dur = None if end is None else max(0.1, end - (start or 0))
    y, _ = librosa.load(str(path), sr=SR, mono=False, offset=start or 0.0, duration=dur)
    if y.ndim == 1:
        y = np.stack([y, y])
    return y.astype(np.float32)


def separate(y: np.ndarray, key: str) -> dict[str, np.ndarray]:
    """demucs htdemucs_6s → {'drums','bass','other','vocals','guitar','piano'} (stereo, SR)."""
    import soundfile as sf

    names = ["drums", "bass", "other", "vocals", "guitar", "piano"]
    import sep_rofo
    if sep_rofo.available() and os.environ.get("AKOR_SEP") == "rofo":
        # BS-RoFormer SW: gitarı/piyanoyu demucs'tan çok daha temiz ayırır. Yalnızca AKOR_SEP=rofo ile: bu bilgisayarda
        # (2 çekirdek Pentium, 3.8 GB RAM) kaydın her saniyesi ~25 sn sürüyor (6 dk şarkı ≈ 3-5 saat). Güçlü makinede açılabilir.
        out_dir = CACHE / key / "rofo"
        if all((out_dir / f"{n}.wav").exists() for n in names):
            log("Ayrılmış kanallar önbellekten okunuyor")
            return {n: sf.read(out_dir / f"{n}.wav", dtype="float32")[0].T for n in names}
        log(f"Kanallar ayrılıyor — yeni model (CPU'da uzun sürer: kayıt {y.shape[1] / SR:.0f} sn)", 0.0)
        stems = sep_rofo.separate(y, lambda f: log("Kanallar ayrılıyor (yeni model)", f))
        out_dir.mkdir(parents=True, exist_ok=True)
        for name, a in stems.items():
            sf.write(out_dir / f"{name}.wav", a.T, SR)
        return stems

    out_dir = CACHE / key
    if all((out_dir / f"{n}.wav").exists() for n in names):
        log("Ayrılmış kanallar önbellekten okunuyor")
        return {n: sf.read(out_dir / f"{n}.wav", dtype="float32")[0].T for n in names}

    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    log("demucs modeli yükleniyor (ilk seferde ~50 MB indirilir)")
    model = get_model("htdemucs_6s")
    model.eval()
    wav = torch.from_numpy(y)
    ref = wav.mean(0)
    wav = (wav - ref.mean()) / (ref.std() + 1e-8)
    log(f"Kanallar ayrılıyor (CPU'da birkaç dakika sürebilir, kayıt {y.shape[1] / SR:.0f} sn)")
    import types

    import demucs.apply as DA

    def prog(it, **_kw):  # demucs'un tqdm ilerlemesini kancalara aktar
        items = list(it)
        for i, x in enumerate(items):
            log("Kanallar ayrılıyor", i / max(1, len(items)))
            yield x

    orig = DA.tqdm
    DA.tqdm = types.SimpleNamespace(tqdm=prog)
    try:
        with torch.no_grad():
            src = apply_model(model, wav[None], device="cpu", split=True, overlap=0.25, progress=True)[0]
    finally:
        DA.tqdm = orig
    src.mul_(ref.std() + 1e-8).add_(ref.mean())  # yerinde: 5 dk kayıtta 6 kanal ≈ 600 MB, kopya bu makinede (3.8 GB) yetmiyordu
    sources = list(model.sources)
    del model, wav
    import gc
    gc.collect()
    out_dir.mkdir(parents=True, exist_ok=True)
    stems = {}
    for name, s in zip(sources, src):
        a = s.numpy()  # kopyasız (float32)
        stems[name] = a
        tmp = out_dir / f"{name}.tmp.wav"
        # parça parça yaz: a.T'nin tamamı için ayrıca bitişik kopya gerekmesin (eskiden "LibsndfileError: System error")
        with sf.SoundFile(tmp, "w", samplerate=SR, channels=a.shape[0], subtype="FLOAT") as f:
            for i in range(0, a.shape[1], SR * 10):
                f.write(np.ascontiguousarray(a[:, i:i + SR * 10].T))
        os.replace(tmp, out_dir / f"{name}.wav")  # yarım dosya önbellekte "tamam" sayılmasın
    return stems


# ---------------------------------------------------------------- vuruşlar

def track_beats(y_mono: np.ndarray, sr: int) -> tuple[np.ndarray, float]:
    import librosa

    onset = librosa.onset.onset_strength(y=y_mono, sr=sr, hop_length=512, aggregate=np.median)
    tempo, frames = librosa.beat.beat_track(onset_envelope=onset, sr=sr, hop_length=512, start_bpm=110, trim=False)
    beats = librosa.frames_to_time(frames, sr=sr, hop_length=512)
    if len(beats) < 8:
        raise SystemExit("Vuruş bulunamadı: kayıt çok kısa ya da ritimsiz olabilir. --bpm ile tempo verebilirsin.")
    bpm = 60.0 / float(np.median(np.diff(beats)))
    return beats, bpm


def fixed_grid(bpm: float, first: float, length: float) -> np.ndarray:
    step = 60.0 / bpm
    return np.arange(first, length, step)


# ---------------------------------------------------------------- akorlar

def chord_templates():
    labels, T, prior = [], [], []
    for q, ivs in CHORD_TYPES.items():
        for r in range(12):
            v = np.zeros(12)
            for iv, w in ivs:
                v[(r + iv) % 12] = w
            T.append(v / np.linalg.norm(v))
            labels.append((r, q))
            prior.append(TYPE_PRIOR.get(q, 0.0))
    return labels, np.array(T), np.array(prior)


def beat_chroma(y_mono: np.ndarray, sr: int, beats: np.ndarray, bass: bool = False) -> np.ndarray:
    import librosa

    hop = 512
    if bass:
        C = librosa.feature.chroma_cqt(y=y_mono, sr=sr, hop_length=hop, fmin=librosa.note_to_hz("E1"), n_octaves=3)
    else:
        C = librosa.feature.chroma_cqt(y=y_mono, sr=sr, hop_length=hop, fmin=librosa.note_to_hz("C2"), n_octaves=6,
                                       norm=None)
    bf = librosa.time_to_frames(beats, sr=sr, hop_length=hop)
    bf = np.clip(bf, 0, C.shape[1] - 1)
    # pad=False: k. sütun = k. vuruştan bir sonrakine kadar (pad=True başa fazladan bir dilim ekler)
    return librosa.util.sync(C, list(bf) + [C.shape[1]], aggregate=np.median, pad=False)[:, : len(beats)]


def viterbi(E: np.ndarray, change_cost: np.ndarray) -> np.ndarray:
    """E: (n_beats, n_states) emisyon puanı. change_cost[k]: k. vuruşta akor değiştirmenin bedeli."""
    n, S = E.shape
    score = E[0].copy()
    back = np.zeros((n, S), dtype=np.int32)
    for k in range(1, n):
        best = int(np.argmax(score))
        stay = score
        switch = score[best] - change_cost[k]
        take_switch = switch > stay
        back[k] = np.where(take_switch, best, np.arange(S))
        score = np.where(take_switch, switch, stay) + E[k]
    path = np.zeros(n, dtype=np.int32)
    path[-1] = int(np.argmax(score))
    for k in range(n - 1, 0, -1):
        path[k - 1] = back[k, path[k]]
    return path


def chords_per_beat(chroma: np.ndarray, bass: np.ndarray | None, phase: int | None):
    labels, T, prior = chord_templates()
    n = chroma.shape[1]
    energy = chroma.sum(0)
    quiet = energy < 0.08 * (np.median(energy) + 1e-9)
    # Karekök sıkıştırma: tek bir yüksek nota (solo, melodi) akorun öteki seslerini bastırmasın.
    Cc = np.sqrt(chroma / (chroma.max(0, keepdims=True) + 1e-9))
    Cn = Cc / (np.linalg.norm(Cc, axis=0, keepdims=True) + 1e-9)
    E = (T @ Cn).T + prior  # (n, states)
    if bass is not None:
        Bn = bass / (bass.sum(0, keepdims=True) + 1e-9)
        roots = np.array([r for r, _ in labels])
        E += 0.25 * Bn[roots, :].T  # bas notası kökse bonus
    # "akor yok" durumu
    nc = np.where(quiet, 1.5, 0.0)[:, None]
    E = np.concatenate([E, nc], axis=1)
    cost = np.full(n, 0.45)
    if phase is not None:
        pos = (np.arange(n) - phase) % 4
        cost = np.where(pos == 0, 0.25, np.where(pos == 2, 0.35, 0.7))
    path = viterbi(E, cost)
    out = [None if s == len(labels) else labels[s] for s in path]
    # Akor tipi tek vuruşta zor duyulur (7'li çoğu zaman üçlüye benzer): aynı akorun sürdüğü
    # bütün vuruşların kromasını toplayıp kökü koruyarak tipi yeniden seç.
    k = 0
    while k < n:
        j = k
        while j + 1 < n and out[j + 1] == out[k]:
            j += 1
        if out[k] is not None:
            r = out[k][0]
            v = Cn[:, k : j + 1].sum(1)
            v = v / (np.linalg.norm(v) + 1e-9)
            cand = [(float(T[i] @ v) + prior[i], i) for i, (rr, _) in enumerate(labels) if rr == r]
            best = labels[max(cand)[1]]
            for q in range(k, j + 1):
                out[q] = best
        k = j + 1
    return out


def pick_downbeat(chords: list) -> int:
    """Akor değişimlerinin en çok ölçü başına düştüğü faz (0..3)."""
    ch = [k for k in range(1, len(chords)) if chords[k] != chords[k - 1]]
    best, bs = 0, -1.0
    for p in range(4):
        s = sum(1.0 if (k - p) % 4 == 0 else 0.4 if (k - p) % 4 == 2 else 0 for k in ch)
        if s > bs:
            best, bs = p, s
    return best


def estimate_key(chroma: np.ndarray) -> dict:
    prof = chroma.sum(1)
    prof = prof / (prof.sum() + 1e-9)
    best = (-2.0, 0, "maj")
    for t in range(12):
        for m, P in (("maj", KK_MAJ), ("min", KK_MIN)):
            c = float(np.corrcoef(prof, np.roll(P, t))[0, 1])
            if c > best[0]:
                best = (c, t, m)
    return {"t": best[1], "m": best[2]}


# ---------------------------------------------------------------- notalar / solo

def detect_notes(stem_mono: np.ndarray, sr: int, tmp: Path, fmin: float = 75.0, fmax: float = 1400.0,
                 msg: str = "Solo notaları çıkarılıyor", min_ms: float = 70, raw: bool = False):
    import soundfile as sf
    from basic_pitch import ICASSP_2022_MODEL_PATH
    from basic_pitch.inference import predict

    tmp.parent.mkdir(parents=True, exist_ok=True)
    pc = tmp.with_suffix(f".bp{int(fmin)}_{int(fmax)}_{int(min_ms)}_{len(stem_mono)}.pkl")
    if pc.exists():  # aynı kanal aynı ayarla daha önce işlendiyse (kod değişikliğinden sonra yeniden deşifre hızlansın)
        import pickle
        log(msg + " (önbellek)", 1.0)
        ev, mo = pickle.load(open(pc, "rb"))
        return (ev, realign_model_output(mo)) if raw else ev
    sf.write(tmp, stem_mono, sr)
    log(msg, 0.0)
    mo, _, events = predict(
        str(tmp),
        ICASSP_2022_MODEL_PATH,
        onset_threshold=0.55,
        frame_threshold=0.3,
        minimum_note_length=min_ms,
        minimum_frequency=fmin,
        maximum_frequency=fmax,
        melodia_trick=True,
    )
    ev = [(float(s), float(e), int(p), float(a)) for s, e, p, a, *_ in events]
    try:
        import pickle
        pickle.dump((ev, {k: np.asarray(v, dtype=np.float32) for k, v in mo.items()}), open(pc, "wb"))
    except Exception:  # noqa: BLE001
        pass
    if raw:
        mo = realign_model_output(mo)
    return (ev, mo) if raw else ev


def bass_events(y: np.ndarray, sr: int, lo: int = 28, hi: int = 64) -> list[tuple]:
    """tv:11 bas çizgisi — basic-pitch yerine bas kanalının kendi spektrumundan (kullanıcı: Yiğidim 3. ölçü
    "üst tel 3, bir alt tel 1 2 3" = G1 Bb1 B1 C2; basic-pitch Bb1'i kaçırıyor, G1/C2'yi ikiye bölüyor, G'yi oktav
    yukarı yazıyordu). Kare perdesi: CQT temel + 2./3. armonik desteği; alt oktavın kendi enerjisi ≥ yarısıysa pes
    oktav (bas temel sesi), üstü 4× güçlüyse tiz oktav. Nota sınırı: vuruş (onset) ya da ≥4 kare kararlı perde değişimi
    (bağlı/çekiş). Aynı perdenin vuruşsuz tekrarları ve kısa oktav titremeleri birleştirilir. Çıktı (s, e, m, güç)."""
    import librosa
    from scipy.ndimage import median_filter

    hop, m0 = 256, 24
    cq = np.abs(librosa.cqt(y.astype(np.float32), sr=sr, hop_length=hop, fmin=librosa.midi_to_hz(m0), n_bins=60))
    n = cq.shape[1]
    E = cq / (np.percentile(cq.sum(0), 95) / 6 + 1e-9)
    ms = np.arange(lo, hi + 1)
    k = ms - m0
    sal = E[k] + 0.5 * E[np.minimum(k + 12, 59)] + 0.3 * E[np.minimum(k + 19, 59)]
    best = sal.argmax(0)
    for f in range(n):
        b = best[f]
        if b + 12 < len(ms) and E[k[b] + 12, f] > 4 * E[k[b], f]:
            b += 12
        while b >= 12 and E[k[b] - 12, f] >= 0.5 * E[k[b], f]:
            b -= 12
        best[f] = b
    level = sal.max(0)
    on = level > max(0.15, float(np.percentile(level, 30)) * 0.5)
    pitch = median_filter(np.where(on, ms[best], 0), 5)
    env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop, fmax=1200, n_mels=64)
    ons = librosa.onset.onset_detect(onset_envelope=env, sr=sr, hop_length=hop, backtrack=False, delta=0.25, wait=4)
    bounds = set(int(o) for o in ons)
    for f in range(1, n - 4):
        if pitch[f] and pitch[f] != pitch[f - 1] and np.all(pitch[f:f + 4] == pitch[f]):
            if not any(abs(f - b) <= 4 for b in bounds):
                bounds.add(f)
    bl = sorted(bounds)
    ev = []
    for i, b in enumerate(bl):
        e = bl[i + 1] if i + 1 < len(bl) else n
        seg = pitch[b + 1:min(e, b + 21)]
        seg = seg[seg > 0]
        if len(seg) < 3:
            continue
        vals, cnt = np.unique(seg, return_counts=True)
        p = int(vals[cnt.argmax()])
        lv = E[p - m0, b:e]
        ee = b + int(np.argmax(lv[:12])) + 1
        while ee < e and lv[ee - b] > 0.25 * lv.max():
            ee += 1
        ev.append([b * hop / sr, ee * hop / sr, p, float(level[b:min(e, b + 20)].max()), float(env[min(b, len(env) - 1)])])
    out: list[list] = []
    for i, x in enumerate(ev):
        short = x[1] - x[0] < 0.12
        if short and x[4] < 1.5 and x[1] - x[0] < 0.08:
            continue
        if (out and x[4] < 1.5 and x[1] - x[0] < 0.15 and x[0] - out[-1][1] < 0.1
                and (x[3] < 0.6 * out[-1][3] or abs(x[2] - out[-1][2]) <= 1)):
            pass  # uzun notanın sönerken kayan kuyruğu (Yiğidim 4. ölçü Bb2 → hayalet A2) ayrı nota değil; uzatma yok (kuyruk kayıttaki yankı)
            continue
        nx = ev[i + 1] if i + 1 < len(ev) else None
        if short and nx is not None and nx[0] - x[0] < 0.2 and nx[2] % 12 == x[2] % 12 and nx[2] != x[2]:
            nx[0] = x[0]  # vuruştaki oktav titremesi: sonraki (oturan) perdeye kat
            nx[4] = max(nx[4], x[4])
            continue
        if out and out[-1][2] == x[2] and x[4] < 2.0:  # aynı perde, yeniden çekiş yok → tutulan ses
            out[-1][1] = x[1]
            out[-1][3] = max(out[-1][3], x[3])
            continue
        out.append(x)
    return [(s, e, p, a) for s, e, p, a, _ in out]


def bass_grid(ev: list[tuple], grid: np.ndarray, nb: int) -> list[dict]:
    """tv:11 bas notaları: portede 16'lık ızgara (`t`, `d`), çalmada kayıttaki gerçek an (kullanıcı: "notalar doğru ama
    ne zaman basıldığı, tuşeler başka duyuluyor"). `o` = gerçek başlangıcın 16'lık ızgaradan sapması, `l` = gerçek uzunluk
    (16'lık), `v` = çekiş gücü 0..1 (kayıttaki bas enerjisi). Elle kaydırılan/uzatılan notada `o`/`l` silinir (JS)."""
    if not ev:
        return []
    st = to_sixteenths(np.array([x[0] for x in ev]), grid)
    en = to_sixteenths(np.array([x[1] for x in ev]), grid)
    amax = float(np.percentile([x[3] for x in ev], 95)) or 1.0
    slots: dict[int, dict] = {}
    for (s, e, p, a), q0, q1 in zip(ev, st, en):
        t = int(round(q0))
        if t < 0 or (t >> 4) >= nb:
            continue
        v = float(np.clip(a / amax, 0.15, 1.0))
        cur = slots.get(t)
        if cur is not None and cur["v"] >= v:
            continue
        slots[t] = {"t": t, "m": int(p), "o": round(float(q0 - t), 2), "l": round(float(max(0.3, q1 - q0)), 2), "v": round(v, 2)}
    out = [slots[t] for t in sorted(slots)]
    for i, n in enumerate(out):
        nxt = out[i + 1]["t"] if i + 1 < len(out) else n["t"] + 16
        n["d"] = int(max(1, min(16, round(n["o"] + n["l"]), nxt - n["t"])))
    return out


def realign_model_output(mo: dict) -> dict:
    """basic-pitch sesi 2 sn'lik pencerelerle işler; çıktı kareleri pencere başına ~10 ms kayar (kendi nota zamanlarını
    `model_frames_to_time` ile düzeltir, ham haritalar düzeltilmez). Düzeltilmezse perde/vuruş haritaları gerçek
    zamandan giderek geri kalır: 1. dk'da ~0.3 sn, 6. dk'da ~1.8 sn — melodi notaları şarkı ilerledikçe geç yazılıyordu
    (tv:8'e kadar; "30'larda çok sıkıntı", "sololarda karşılaştırınca sıçıyor"). Haritaları eşit aralıklı gerçek zamana taşı."""
    from basic_pitch.note_creation import model_frames_to_time

    out = dict(mo)
    for k in ("contour", "note", "onset"):
        a = mo.get(k)
        if a is None or len(a) < 2:
            continue
        n = len(a)
        tm = model_frames_to_time(n)
        tm = np.maximum.accumulate(tm) + np.arange(n) * 1e-9  # pencere sınırındaki küçük geri sıçramalar
        tg = np.arange(n) * 256 / 22050
        idx = np.clip(np.rint(np.interp(tg, tm, np.arange(n))).astype(int), 0, n - 1)
        out[k] = a[idx]
    return out


def to_sixteenths(t: np.ndarray, grid: np.ndarray) -> np.ndarray:
    """Saniye → 16'lık (grid = ölçü başından itibaren vuruş zamanları; vuruş arası doğrusal)."""
    idx = np.arange(len(grid), dtype=float)
    step = float(np.median(np.diff(grid)))
    before = (t - grid[0]) / step
    after = (len(grid) - 1) + (t - grid[-1]) / step
    pos = np.where(t < grid[0], before, np.where(t > grid[-1], after, np.interp(t, grid, idx)))
    return pos * 4


def solo_line(notes, grid: np.ndarray, min_amp: float, lowest: bool = False, fold: bool = True) -> list[dict]:
    """Polifonik nota listesinden tek sesli çizgi: her 16'lıkta en tiz (bas için en pes), yeterince güçlü nota."""
    if not notes:
        return []
    amps = np.array([a for *_, a in notes])
    thr = max(min_amp, float(np.percentile(amps, 25)) * 0.8)
    st = to_sixteenths(np.array([n[0] for n in notes]), grid)
    en = to_sixteenths(np.array([n[1] for n in notes]), grid)
    slots: dict[int, tuple[int, int, float]] = {}
    for (s, e, p, a), q0, q1 in zip(notes, st, en):
        if a < thr:
            continue
        t = int(round(q0))
        if t < 0:
            continue
        while fold and p > GUITAR_HI:
            p -= 12
        while fold and p < GUITAR_LO:
            p += 12
        d = max(1, int(round(q1 - q0)))
        cur = slots.get(t)
        if cur is None or (p < cur[0] if lowest else p > cur[0]):
            slots[t] = (p, d, a)
    out = []
    ts = sorted(slots)
    for k, t in enumerate(ts):
        p, d, a = slots[t]
        if k + 1 < len(ts):
            d = min(d, ts[k + 1] - t)
        out.append({"t": t, "d": int(max(1, min(16, d))), "m": int(p)})
    # aynı perdede art arda tekrar eden çok kısa parçaları birleştir (basic-pitch bazen bölüyor)
    merged: list[dict] = []
    for n in out:
        if merged and merged[-1]["m"] == n["m"] and merged[-1]["t"] + merged[-1]["d"] == n["t"] and n["d"] <= 1:
            merged[-1]["d"] = min(16, merged[-1]["d"] + n["d"])
        else:
            merged.append(n)
    return merged


# ---------------------------------------------------------------- melodi

FPS = 22050 / 256  # basic-pitch kare hızı


def frame_pitch(con: np.ndarray, mx: np.ndarray) -> np.ndarray:
    """Kare başına melodi perdesi (MIDI, kesirli; 0 = yok). con: [kare × 154] (MIDI 40..91, 1/3 yarım ses).
    En güçlünün yarısını geçen tepeler arasında en tizi alınır; ama o tepe daha alçak güçlü bir sesin
    oktavı / 12'lisi / iki oktavıysa (piyano ve gitarın armonikleri) alçak ses seçilir."""
    hi = np.zeros(len(con))
    for f in np.nonzero(mx > 0.25)[0]:
        c = con[f]
        pk = [k for k in range(len(c)) if c[k] >= 0.5 * mx[f] and (k == 0 or c[k] >= c[k - 1]) and (k + 1 == len(c) or c[k] >= c[k + 1])]
        if not pk:
            continue
        k = pk[-1]
        moved = True
        while moved:
            moved = False
            for iv, th in ((36, 1.1), (57, 0.45), (72, 0.6)):  # oktav (yalnızca alttaki belirgin güçlüyse: oktav çalımı olabilir), 12'li, iki oktav
                lo = [p for p in pk if abs(p - (k - iv)) <= 2 and c[p] >= th * c[k]]
                if lo:
                    k = lo[0]
                    moved = True
                    break
        hi[f] = 40 + k / 3
    return hi


def swing_ratio(t0s) -> float:
    """Swing oranı: vuruş başında nota olan ve arada tek nota bulunan vuruşlarda o notanın vuruş içindeki yeri (medyan).
    0.5 = düz sekizlik, 0.667 = tam triyole swing. Az örnek ya da ~düzse 0.5."""
    by: dict[int, list] = {}
    for t in t0s:
        b = int(np.floor(t + 0.08))
        by.setdefault(b, []).append(t - b)
    xs = []
    for b, fr in by.items():
        on = [x for x in fr if x < 0.12]
        mid = [x for x in fr if 0.35 <= x <= 0.85]
        if on and len(mid) == 1 and len(fr) == len(on) + 1:
            xs.append(mid[0])
    if len(xs) < 24:
        return 0.5
    sw = float(np.median(xs))
    return 0.5 if sw < 0.54 else round(min(sw, 0.7), 3)


def unswing(t: float, sw: float) -> float:
    """Swing'li zamanı düz zamana çevir (vuruş birimi): vuruşun [0, sw) kısmı ilk sekizlik, [sw, 1) ikinci sekizlik."""
    if sw <= 0.5:
        return t
    b = np.floor(t)
    x = t - b
    return float(b + (0.5 * x / sw if x < sw else 0.5 + 0.5 * (x - sw) / (1 - sw)))


DBG: dict = {}


def _tr(stage, notes):  # hata ayıklama: DBG["win"]=(f0,f1) verilirse o aralıktaki notaları kaydet
    w = DBG.get("win")
    if w:
        DBG.setdefault("tr", []).append((stage, [(e["f0"], e["f1"], e["m"], e["src"][:3], round(e.get("ev", -1), 2)) for e in notes if e["f1"] > w[0] and e["f0"] < w[1]]))


def repeat_pairs(S: dict, src_bar: list[str], bt: np.ndarray, nb: int, H: int = 2) -> dict[int, list[int]]:
    """tv:9 — şarkıda tekrar eden yerler (tema her nakaratta, sonda yeniden). Melodi kanalının perde haritasından
    yarım vuruşluk dilimler; bir ölçülük pencerelerin perde DEĞİŞİMİ (sabit tutulan sesler sayılmaz) karşılaştırılır.
    Döner: yarım vuruş → o yerin tekrarlarına uzaklıklar (yarım vuruş; ölçü çizgisine oturmak zorunda değil)."""
    nh = nb * 4 * H
    hb = np.interp(np.arange(nh + 1) / H, np.arange(len(bt)), bt)
    F = np.zeros((nh, 37))  # MIDI 52..88 (melodi bölgesi)
    for i in range(nh):
        s = src_bar[i // (4 * H)]
        if not s:
            continue
        a, z = int(hb[i] * FPS), int(hb[i + 1] * FPS)
        seg = S[s]["note"][a:max(z, a + 1), 31:68]
        if len(seg):
            F[i] = seg.mean(0)
    nrm = np.linalg.norm(F, axis=1)
    G = F / (nrm[:, None] + 1e-6)
    K = 4 * H
    n = nh - K
    if n < 8 * K:
        return {}
    Sh = np.zeros((n, K * 37), dtype=np.float32)
    ok = np.zeros(n, bool)
    for i in range(n):
        x = G[i:i + K] - G[i:i + K].mean(0)
        v = float(np.linalg.norm(x))
        ok[i] = (nrm[i:i + K] > 0.4).sum() >= K - 2 and v > 0.8
        Sh[i] = (x / (v + 1e-6)).ravel()
    SS = Sh @ Sh.T
    SS[~ok] = 0
    SS[:, ~ok] = 0
    out: dict[int, list[int]] = {}
    MIN = 8 * K  # en az 4 ölçü öte (yakındaki benzer figürler tekrar sayılmaz)
    for i in range(n):
        if not ok[i]:
            continue
        row = SS[i]
        cand = []
        for j in np.argsort(-row)[:12]:
            j = int(j)
            v = float(row[j])
            if v < 0.75 or abs(j - i) < MIN:
                continue
            if (j > 0 and row[j - 1] > v) or (j + 1 < n and row[j + 1] > v):
                continue
            if any(abs(j - c) <= 2 for c in cand):
                continue
            cand.append(j)
            if len(cand) >= 4:
                break
        if cand:
            for c in range(i, i + K):  # pencerenin kapsadığı yarım vuruşlar
                L = out.setdefault(c, [])
                for j in cand:
                    if not any(abs((j - i) - x) <= 1 for x in L):
                        L.append(j - i)
    return out


VOTE: list = []  # hata ayıklama: oylamanın değiştirdiği notalar
VOTE_ST: dict = {}  # hata ayıklama: kaç tekrar bulundu → nota sayısı
STATS: dict = {}  # son melody_line çağrısının sayaçları (hızlı pasajdan eklenen, oylamayla değişen…)


def repeat_vote(notes: list[dict], S: dict, src_bar: list[str], bt: np.ndarray, nb: int, beat_pos, H: int = 2) -> list[dict]:
    """tv:9 — tekrarlardan oylama. Bir notanın kayıttaki kanıtı kararsızsa, aynı yerin şarkıdaki tekrarlarına bakılır
    (tema nakaratta ve sonda yeniden çalınır; çalan her seferinde biraz farklı çalsa da çoğu nota aynı).
    Yalnızca KANITI ZAYIF olan değişir: kendi kaydında net duyulan nota (bilerek çalınmış dış nota da) korunur.
      - perde: tekrarların çoğu yarım/tam ses ya da oktav komşusunu açıkça daha güçlü duyuyor, bu kayıtta da o
        komşu en azından duyuluyorsa ona geçilir;
      - aynı perdenin yeniden basılışı: tekrarların hiçbirinde orada yeniden vuruş yoksa ve buradaki vuruş da
        belirsizse önceki notanın devamı sayılır (akor vuruşları melodi notasını bölüyordu: “çok tekrar ediyor”)."""
    VOTE.clear()
    VOTE_ST.clear()
    try:
        RP = repeat_pairs(S, src_bar, bt, nb, H)
    except Exception as ex:  # oylama yardımcı bir adım: hata deşifreyi durdurmasın
        log(f"tekrar arama atlandı: {ex}")
        return notes
    if not RP:
        return notes
    ib = np.arange(len(bt))

    def frame_of(b):
        return int(round(float(np.interp(b, ib, bt)) * FPS))

    def chan(f):
        k = int(beat_pos(f / FPS) // 4)
        return src_bar[k] if 0 <= k < nb and src_bar[k] else None

    def win(s, a, z, lo=31, hi=68):
        X = S[s]["note"]
        a, z = max(0, a), min(len(X), z)
        return X[a:z, lo:hi] if z > a else None

    def sibs_of(e):
        s, f0, f1 = e["src"], e["f0"], e["f1"]
        b0 = beat_pos(f0 / FPS)
        lags = RP.get(int(b0 * H))
        if not lags:
            return []
        A = win(s, f0 - 16, f1 + 16)
        if A is None or A.shape[0] < f1 - f0 + 32:
            return []
        an = float(np.linalg.norm(A)) + 1e-6
        res = []
        for L in lags:
            g = frame_of(b0 + L / H)
            s2 = chan(g)
            if not s2:
                continue
            best, bv = None, 0.6  # pencereler en az bu kadar benzemeli (aynı ezgi)
            for d in range(-10, 11):
                Bw = win(s2, g - 16 + d, g + (f1 - f0) + 16 + d)
                if Bw is None or Bw.shape != A.shape:
                    continue
                v = float((A * Bw).sum()) / (an * (float(np.linalg.norm(Bw)) + 1e-6))
                if v > bv:
                    best, bv = g + d, v
            if best is not None and not any(abs(best - x[1]) < 8 for x in res):
                res.append((s2, best))
        return res

    out: list[dict] = []
    for e in notes:
        s, f0, f1, m = e["src"], e["f0"], e["f1"], e["m"]
        if not 40 <= m <= 91:
            out.append(e)
            continue
        sib = sibs_of(e)
        VOTE_ST[len(sib)] = VOTE_ST.get(len(sib), 0) + 1
        if len(sib) < 2:
            out.append(e)
            continue
        dur = max(4, min(50, int(0.75 * (f1 - f0))))
        own = S[s]["note"][f0:f0 + dur].mean(0)
        acts = [S[s2]["note"][g:g + dur].mean(0) for s2, g in sib]
        sm = np.mean(acts, axis=0)
        p = out[-1] if out else None
        # 1) perde oylaması
        if own[m - 21] < 0.6:
            best = None
            for c in (m - 1, m + 1, m - 2, m + 2, m - 12, m + 12):
                if not 40 <= c <= 91:
                    continue
                agree = sum(1 for a in acts if a[c - 21] > a[m - 21] + 0.1)
                if sm[c - 21] >= 0.45 and sm[c - 21] >= 2 * sm[m - 21] + 0.05 and own[c - 21] >= 0.2 \
                        and own[c - 21] >= 0.5 * own[m - 21] and agree >= max(2, 0.66 * len(acts)) \
                        and (best is None or sm[c - 21] > sm[best - 21]):
                    best = c
            if best is not None:
                VOTE.append(("perde", round(beat_pos(f0 / FPS) / 4 + 1, 2), m, best, len(acts)))
                e["m"], e["ev"] = best, float(own[best - 21])
                e.pop("a", None)
                e.pop("alt", None)
                m = best
        # 2) yeniden basış oylaması
        O = S[s]["onp"]
        if p is not None and p["m"] == m and p["src"] == s and f0 - p["f1"] <= 12 and O is not None:
            mine = float(O[max(0, f0 - 3):f0 + 4, m - 21].max(initial=0))
            sa = []
            for s2, g in sib:
                O2 = S[s2]["onp"]
                held = float(S[s2]["note"][max(0, g - 8):max(1, g - 2), m - 21].mean()) if g > 8 else 0.0
                if O2 is None or held < 0.3:  # o tekrarda da aynı perde önceden çalıyor olmalı (aynı bağlam)
                    continue
                sa.append(float(O2[max(0, g - 4):g + 5, m - 21].max(initial=0)))
            VOTE_ST.setdefault("re", []).append((round(beat_pos(f0 / FPS) / 4 + 1, 2), m, round(mine, 2), [round(x, 2) for x in sa], len(sib)))
            if len(sa) >= 2 and float(np.median(sa)) < 0.25 and max(sa) < 0.5 and mine < 0.7:
                VOTE.append(("birleş", round(beat_pos(f0 / FPS) / 4 + 1, 2), m, round(mine, 2), [round(x, 2) for x in sa]))
                p["f1"] = e["f1"]
                continue
        out.append(e)
    return out


HARM = [int(round(12 * np.log2(h))) for h in range(1, 13)]  # 0,12,19,24,28,31,34,36,38,40,42,43 yarım ses
CHECK: dict = {}  # hata ayıklama: öğrenilen ses rengi, değişen/şüpheli notalar


def synth_check(mel: list[dict], cqs: dict, src_bar: list[str], beats, nb: int, sw: float = 0.5, evs: dict | None = None, nts: dict | None = None) -> list[dict]:
    """tv:10 — çalıp karşılaştırma (analysis by synthesis). Kayıttaki melodi kanalının ses rengi (temel sesin üstündeki
    armoniklerin gücü) kayıttaki net notalardan öğrenilir; bu "kayıttaki gitar sesiyle" spektrum yeniden kurulur
    (her perde bir şablon, kayıt = şablonların toplamı). Böylece bir notanın armoniği başka bir nota sanılmaz,
    aynı anda çalan sesler birbirinden ayrılır. Sonra her deşifre notası kontrol edilir:
    - perdesi kayıtta komşu perdeden (yarım/tam ses, oktav) çok zayıfsa düzeltilir (eski hali öneri olarak kalır);
    - belirgin zayıfsa şüpheli işaretlenir, kayıtta daha güçlü duyulan perde önerilir;
    - kayıtta yeni basılmış belirgin bir ses deşifrede yoksa "eksik olabilir" önerisi.
    Döner: öneri listesi [{t, m, k}] (k: 'p' bu perde olabilir, 'e' eksik nota olabilir, 'z' bu nota duyulmuyor olabilir,
    'd' düzelttim — m eski perde). mel yerinde değiştirilir."""
    CHECK.clear()
    if not mel or not cqs:
        return []
    idx = np.arange(nb * 4 + 1, dtype=float)
    grid = np.asarray(beats, dtype=float)
    step = float(np.median(np.diff(grid)))
    bt = np.where(idx < len(grid), np.interp(idx, np.arange(len(grid)), grid), grid[-1] + (idx - len(grid) + 1) * step)

    def reswing(b):
        if sw <= 0.5:
            return b
        k = np.floor(b)
        x = b - k
        return k + (2 * x * sw if x < 0.5 else sw + (x - 0.5) * 2 * (1 - sw))

    def fr(t16):  # 16'lık → CQT karesi
        return int(round(float(np.interp(reswing(t16 / 4), idx, bt)) * FPS))

    P = 65  # şablon perdeleri: MIDI 36..100
    out = []
    H = {}
    LV = {}
    for s, V in cqs.items():
        V = np.asarray(V, dtype=np.float32)
        # 1) ses rengini öğren: bu kanalın net, tek sesli, uzunca notalarının ortasındaki karelerde armonik / temel oranı
        rat = {k: [] for k in HARM}
        for n in mel:
            b = int(n["t"] // 16)
            if b >= len(src_bar) or src_bar[b] != s or n.get("ch") or n["d"] < 3 or n.get("v", 1) < 0.4:
                continue
            m = n["m"]
            f0, f1 = fr(n["t"]) + 3, min(fr(n["t"] + n["d"]) - 2, fr(n["t"]) + 25)
            for f in range(f0, min(f1, V.shape[1])):
                col = V[:, f]
                ref = float(col[m - 36]) if 0 <= m - 36 < 72 else 0.0
                if ref <= 0 or ref < 0.3 * float(col.max()):
                    continue
                for k in HARM:
                    if m - 36 + k < 72:
                        rat[k].append(float(col[m - 36 + k]) / ref)
        nsamp = len(rat[0])
        prof = np.array([min(1.5, float(np.median(rat[k]))) if len(rat[k]) >= 30 else 0.6 ** i for i, k in enumerate(HARM)])
        prof[0] = 1.0
        W = np.zeros((72, P), dtype=np.float32)
        for p in range(P):
            for k, a in zip(HARM, prof):
                if p + k < 72:
                    W[p + k, p] += a
        W /= np.linalg.norm(W, axis=0, keepdims=True) + 1e-9
        # 2) kaydı bu sesle yeniden kur: V ≈ W·A (A ≥ 0, seyrek) — çarpımsal güncelleme
        A = np.full((P, V.shape[1]), 0.1, dtype=np.float32)
        WtV = W.T @ V
        WtW = W.T @ W
        lam = 0.05 * float(WtV.mean())
        for _ in range(60):
            A *= WtV / (WtW @ A + lam + 1e-9)
        H[s] = A
        LV[s] = float(np.percentile(A.max(0), 95)) + 1e-9
        CHECK.setdefault("prof", {})[s] = (nsamp, [round(float(x), 2) for x in prof])

    def chan(n):
        b = int(n["t"] // 16)
        s = src_bar[b] if 0 <= b < len(src_bar) else None
        return s if s in H else None

    def bpn(s, p, a, z):  # basic-pitch nota haritası (ikinci, bağımsız kanıt); yoksa None
        N = (nts or {}).get(s)
        if N is None or not 21 <= p < 109 or z <= a:
            return None
        return float(N[a:z, p - 21].mean()) if a < len(N) else None

    def act(s, p, a, z):
        if not 36 <= p <= 100 or z <= a:
            return 0.0
        return float(H[s][p - 36, a:z].mean())

    sugg = []
    nchg = 0
    for i, n in enumerate(mel):
        s = chan(n)
        if s is None:
            continue
        m = n["m"]
        a, z = fr(n["t"]) + 2, fr(n["t"] + n["d"]) - 1
        if z - a < 3:
            z = a + 3
        core = a + max(3, int(0.7 * (z - a)))
        mid = (a + core) // 2
        L = LV[s]
        hm, hm2 = act(s, m, a, core), act(s, m, mid, core)
        ch = set(n.get("ch") or [])
        # komşu notanın perdesi çınlamaya devam eder (süsleme, triller: D-C-D-C) → o perde kanıt sayılmaz
        ring = {mel[k]["m"] for k in (i - 1, i + 1) if 0 <= k < len(mel)}
        best, bh = None, 0.0
        for c in (m - 1, m + 1, m - 2, m + 2):  # oktav yok: tek ses rengi şablonu ikinci armoniği tutturamıyor, oktav üstü sanıyordu
            if c in ch or c in ring or not 40 <= c <= 96:
                continue
            hc = act(s, c, a, core)
            if hc > bh:
                best, bh = c, hc
        if best is None:
            continue
        hb2 = act(s, best, mid, core)
        # iki kanıt da (yeniden kurulan spektrum + basic-pitch) aynı şeyi demeli: tek başına spektrum eşlik akorunun
        # sesini melodi sanabiliyor (36 önerinin yalnız 7'sinde basic-pitch de aynı fikirdeydi)
        bo, bn = bpn(s, m, a, core), bpn(s, best, a, core)
        both = bo is None or bn >= 0.8 * bo or bn >= 0.4
        need = 2.2
        if n["d"] >= 1.5 and bh >= need * hm and hb2 >= 0.8 * need * hm2 and bh >= 0.2 * L and (bo is None or bn >= bo + 0.1 and bn >= 0.4):
            CHECK.setdefault("chg", []).append((n["t"], m, best, round(hm / L, 2), round(bh / L, 2)))
            sugg.append({"t": n["t"], "m": m, "k": "d"})
            n["m"] = best
            if n.get("ch"):
                n["ch"] = [x for x in n["ch"] if x < best] or None
                if not n["ch"]:
                    n.pop("ch")
            nchg += 1
        elif bh >= 1.3 * hm and bh >= 0.15 * L and both:
            sugg.append({"t": n["t"], "m": best, "k": "p"})
        elif hm < 0.06 * L and n.get("v", 1) < 0.5 and not ch and (bo is None or bo < 0.3):
            sugg.append({"t": n["t"], "m": m, "k": "z"})

    # 3) eksik notalar: kayıtta yeni basılmış belirgin ses deşifrede yoksa. Eşlik akorları da aynı kanalda olabilir →
    # yalnız tek başına basılan (akor vuruşu değil), o anın en tiz belirgin sesi olan ve melodinin yakınındaki sesler.
    mt = np.array([n["t"] for n in mel])
    for s, A in H.items():
        L = LV[s]
        F = A.shape[1]
        cs = np.concatenate([np.zeros((P, 1), np.float32), np.cumsum(A, 1)], 1)
        f = np.arange(6, F - 7)
        pre = (cs[:, f - 1] - cs[:, f - 5]) / 4
        post = (cs[:, f + 6] - cs[:, f]) / 6
        mn = np.minimum.reduce([A[:, f + k] for k in range(1, 6)])
        O = (post >= 0.4 * L) & (post >= 3.0 * pre + 0.05 * L) & (mn >= 0.25 * L)
        O[:16] = False  # MIDI <52
        O[56:] = False  # MIDI >91
        pk, fk = np.nonzero(O)
        last = {}
        for p, g in zip(pk, fk):
            g = int(f[g])
            if last.get(p, -99) > g - 8:
                continue
            last[p] = g
            m = p + 36
            b = int(np.searchsorted(bt, g / FPS, side="right")) - 1
            bar = b // 4
            if not 0 <= bar < len(src_bar) or src_bar[bar] != s:
                continue
            # aynı anda başka sesler de basıldıysa akor vuruşu
            col_on = O[:, max(0, g - f[0] - 2):g - f[0] + 3].any(1)
            if int(col_on.sum()) > 2 or col_on[max(0, p - 1)] and p >= 1 or p + 1 < P and col_on[p + 1]:
                continue  # akor vuruşu ya da yarım ses komşusuyla birlikte (perde kayması, vibrato)
            # ikinci kanıt: basic-pitch de bu perdede o anda nota başı görmüş olmalı
            if evs is not None and not any(int(e[2]) == m and abs(float(e[0]) - g / FPS) <= 0.08 and float(e[3]) >= 0.3 for e in evs.get(s, ())):
                continue
            # o anın en tiz belirgin sesi mi
            post_col = (cs[:, g + 6] - cs[:, g]) / 6
            if np.any(post_col[p + 1:] >= 0.6 * post_col[p]):
                continue
            # melodiye yakın mı (±1 ölçü içindeki notaların ortancası ±9 yarım ses)
            t16 = None
            for q in sorted(set(np.arange(b * 4 - 1, b * 4 + 5, 1.0)) | {round(b * 4 + k * 4 / 3, 3) for k in range(-1, 4)}):
                if abs(fr(q) - g) <= 3 and (t16 is None or abs(fr(q) - g) < abs(fr(t16) - g)):
                    t16 = float(q)
            if t16 is None:
                continue
            nb_ = [n["m"] for n in mel if abs(n["t"] - t16) <= 16]
            if not nb_ or abs(m - float(np.median(nb_))) > 9:
                continue
            if any(abs(fr(n["t"]) - g) <= 6 and (n["m"] == m or m in (n.get("ch") or ())) for n in mel[max(0, int(np.searchsorted(mt, t16 - 8))):int(np.searchsorted(mt, t16 + 8))]):
                continue
            # çalan deşifre notası bu sesten belirgin güçlüyse (o notanın armoniği / eşlik) atla
            j = int(np.searchsorted(mt, t16, side="right")) - 1
            if j >= 0 and mel[j]["t"] + mel[j]["d"] > t16:
                cur = mel[j]["m"]
                if abs(cur - m) <= 2 and fr(mel[j]["t"]) > g - 25 or 36 <= cur <= 100 and float(A[cur - 36, g:g + 6].mean()) >= 1.5 * float(post_col[p]):
                    continue
            sugg.append({"t": round(t16, 3), "m": int(m), "k": "e"})
            CHECK.setdefault("miss", []).append((t16, int(m), round(float(post_col[p]) / L, 2)))
    sugg.sort(key=lambda x: (x["t"], x["m"]))
    ded = []
    for x in sugg:
        if ded and ded[-1]["t"] == x["t"] and ded[-1]["m"] == x["m"]:
            continue
        ded.append(x)
    CHECK["n"] = {k: sum(1 for x in ded if x["k"] == k) for k in "dpze"}
    return ded


def theory_pick(mel: list[dict], chords: list, K: dict) -> int:
    """tv:9 — kayıt iki komşu perde arasında kararsızsa (n["alt"]) akora, o da yoksa tona uyanı seç.
    Yalnız kararsız notalar: kayıtta net duyulan dış nota (bilerek çalınmış gerilim, kromatik geçiş) değişmez.
    Kısa geçiş notası (vuruş arası, 16'lık ya da daha kısa) akor dışı olabilir: ona yalnız ton bakımından bakılır."""
    scale = {(K["t"] + i) % 12 for i in ((0, 2, 4, 5, 7, 9, 11) if K.get("m") == "maj" else (0, 2, 3, 5, 7, 8, 10, 11))}
    nch = 0
    for n in mel:
        alt = n.pop("alt", None)
        if alt is None or n.get("ch"):
            continue
        j = min(int(n["t"] // 4), len(chords) - 1)
        c = None
        while j >= 0 and c is None:
            c = chords[j]
            j -= 1
        tones = {(c[0] + iv) % 12 for iv, _w in CHORD_TYPES.get(c[1], [])} if c else set()
        strong = n["d"] >= 2 and abs(n["t"] / 2 - round(n["t"] / 2)) < 1e-6  # 8'lik ya da uzun, 8'lik zamanında

        def sc(m):
            return (2 if strong and m % 12 in tones else 0) + (1 if m % 12 in scale else 0)
        if sc(alt) > sc(n["m"]):
            n["m"] = alt
            n.pop("a", None)
            nch += 1
    return nch


ONSET_LINE = os.environ.get("AKOR_ONSET_LINE", "1") != "0"


def onset_line(notes: list, S: dict, src_bar: list, q: np.ndarray, nb: int, ot: float = 0.7, nt: float = 0.5,
               lo: int = 52, win: int = 6, ratio: float = 0.8) -> list:
    """tv:12 — melodiyi basic-pitch'in güçlü nota başlarından kur (her an en tiz ses). Lead sheet ölçümü (bench/):
    perde takibi + ayıklama zinciri hızlı pasajlarda modelin net duyduğu notaları atıyordu (Affirmation'da kaçan 130
    notanın 46'sı modelde güçlüydü). Bu çizgi Affirmation melodi F1 %74.5 → %81, Kessel %57 → %61. Ölçünün kanalında
    hiç güçlü nota başı yoksa o ölçünün eski notaları kalır. Eski notadaki h/p/s işareti aynı yerdeki aynı perdeye geçer."""
    from scipy.signal import find_peaks

    EV: dict = {}

    def events(c):
        if c not in EV:
            V = S[c]
            O, N = V["onp"], V["note"]
            ev = []
            for pi in range(max(0, lo - 21), N.shape[1]):
                pk, _ = find_peaks(O[:, pi], height=ot, distance=4)
                for f in pk:
                    if float(N[f:f + 5, pi].max(initial=0)) >= nt:
                        ev.append((int(f), pi + 21, float(O[f, pi])))
            ev.sort()
            groups = []
            for e in ev:  # aynı anda (≈70 ms) başlayan notalar bir grup
                if groups and e[0] - groups[-1][0][0] < win:
                    groups[-1].append(e)
                else:
                    groups.append([e])
            # grubun melodisi: belirgin vurulanların (en güçlünün ≥%80'i) en tizi — hafif üst eşlik sesi melodi sanılmasın
            top = []
            for g in groups:
                mo = max(x[2] for x in g)
                top.append(max((x for x in g if x[2] >= ratio * mo), key=lambda x: x[1]))
            EV[c] = top
        return EV[c]

    out = []
    for b in range(nb):
        F0, F1 = int(q[b * 16] * FPS), int(q[b * 16 + 16] * FPS)
        old = [e for e in notes if F0 <= e["f0"] < F1]
        c = src_bar[b] if b < len(src_bar) else ""
        if not c or c not in S or S[c]["onp"] is None:
            out += old
            continue
        line = [e for e in events(c) if F0 <= e[0] < F1]
        if not line:
            out += old
            continue
        N = S[c]["note"]
        for f, m, o in line:
            f1 = f + 3
            while f1 < len(N) and N[f1, m - 21] >= 0.3:
                f1 += 1
            n = {"f0": f, "f1": max(f + 3, f1), "m": m, "src": c, "picked": True, "ev": float(N[f:f + 5, m - 21].mean())}
            prev = next((x for x in old if x["m"] == m and abs(x["f0"] - f) <= 4 and x.get("a")), None)
            if prev:
                n["a"] = prev["a"]
            out.append(n)
    out.sort(key=lambda e: e["f0"])
    for a, b in zip(out, out[1:]):
        if a["f1"] > b["f0"]:
            a["f1"] = max(a["f0"] + 1, b["f0"])
    return out


def melody_line(srcs: dict, grid: np.ndarray, nb: int, bass: list[dict] | None = None) -> tuple[list[dict], list[str]]:
    """Ana melodi (tv:6). Her ölçüde melodiyi taşıyan kanal seçilir (ses gücü × perde netliği, akor basan kanal cezalı).
    Notalar VURUŞLARDAN (tuşe: pena / tuş vuruşu = ses renginde ani değişim ya da basic-pitch nota başı) başlar;
    iki vuruş arasında en uzun duyulan perde notadır. Vuruşsuz perde değişimi ancak ≥ ~90 ms kararlıysa ayrı nota
    olur (bağlı: h/p, arada ara perdeler duyulduysa slide). Kısa perde titremeleri, armonikler nota sayılmaz.
    Nota: {t,d,m, v: tuşe gücü 0–1, a?: 'h'|'p'|'s', ch?: [melodiyle aynı anda basılan alt sesler]}.
    srcs: ad → (contour [kare×264], note [kare×88], olaylar, rms [kare], öncelik, flux [kare])."""
    import librosa

    idx = np.arange(nb * 4 + 1, dtype=float)
    step = float(np.median(np.diff(grid)))
    bt = np.where(idx < len(grid), np.interp(idx, np.arange(len(grid)), grid), grid[-1] + (idx - len(grid) + 1) * step)
    w = DBG.get("win")
    DBG.clear()
    if w:
        DBG["win"] = w
    q = np.concatenate([np.linspace(bt[i], bt[i + 1], 5)[:-1] for i in range(nb * 4)] + [[bt[-1]]])
    S = {}
    for name, val in srcs.items():
        con, note, ev, rms, prio, flux = val[:6]
        onp = val[6] if len(val) > 6 else None  # basic-pitch perde başına "yeniden basıldı" olasılığı
        cq = val[7] if len(val) > 7 else None  # CQT büyüklüğü [72 × kare], MIDI 36'dan yarım ses
        con = con[:, 57:211]  # MIDI 40..91
        n = min(len(con), len(rms), len(flux))
        mx = con[:n].max(1)
        fl = np.asarray(flux[:n], dtype=float)
        on = set(int(x) for x in librosa.onset.onset_detect(onset_envelope=fl, sr=22050, hop_length=256, units="frames", delta=0.06, wait=3))
        bp = {}  # basic-pitch nota başları: kare → perdeler
        for a0, _e, p, _a in ev:
            bp.setdefault(int(round(a0 * FPS)), set()).add(int(p))
        S[name] = dict(hi=frame_pitch(con[:n], mx), conf=mx, poly=(note[:n] > 0.35).sum(1), rms=rms[:n], ev=ev, prio=prio,
                       note=note[:n], fl=fl / (float(np.percentile(fl, 95)) + 1e-9), on=on, bp=bp,
                       onp=None if onp is None else onp[:n], cq=cq,
                       r90=float(np.percentile(rms[:n], 90)) + 1e-9)
    loud = float(np.percentile(np.concatenate([v["rms"] for v in S.values()]), 90))
    src_bar = []
    SC: dict = {}
    for b in range(nb):
        f0, f1 = int(q[b * 16] * FPS), int(q[b * 16 + 16] * FPS)
        best, bs = None, 0.0
        for name, v in S.items():
            if f1 > len(v["rms"]) or f1 <= f0:
                continue
            r, c, pl = v["rms"][f0:f1], v["conf"][f0:f1], v["poly"][f0:f1]
            if float(np.mean(r)) < 0.12 * loud:
                continue
            sc = v["prio"] * float(np.mean(r * c)) / (1 + 0.25 * max(0.0, float(np.median(pl)) - 1))
            DBG.setdefault(b, {})[name] = (round(sc * 1000, 1), round(float(np.mean(r)) * 100, 2), float(np.median(pl)))
            if np.isfinite(sc):
                SC.setdefault(b, {})[name] = sc
            if np.isfinite(sc) and sc > bs:
                best, bs = name, sc
        src_bar.append(best or "")
    # tv:8 — melodi bir ölçülüğüne enstrüman değiştirmez: ölçü ölçü en güçlü kanal yerine bütün şarkı boyunca en iyi yol
    # (Viterbi, kanal değişimi bedelli). MVSEP'te klavyenin eşlik akorları 13, 15-16, 21, 23, 29. ölçülerde gitar
    # melodisinden yüksek çıkıp melodi klavyeden okunuyordu. Uzun ve açık bir başka kanal (ör. klavye solosu) yine seçilir.
    names = list(S)
    SW = 0.45  # kanal değiştirme bedeli (ölçünün en iyi puanına oranla)
    if len(names) > 1 and nb > 1:
        def cost(b, k):
            d = SC.get(b, {})
            if not d:
                return 0.0
            top = max(d.values()) or 1e-9
            return 1.0 - d.get(names[k], 0.0) / top
        acc = [cost(0, k) for k in range(len(names))]
        back = []
        for b in range(1, nb):
            nxt, bp = [], []
            for k in range(len(names)):
                cands = [acc[j] + (0 if j == k else SW) for j in range(len(names))]
                j = int(np.argmin(cands))
                nxt.append(cands[j] + cost(b, k))
                bp.append(j)
            acc = nxt
            back.append(bp)
        k = int(np.argmin(acc))
        path = [k]
        for bp in reversed(back):
            k = bp[k]
            path.append(k)
        path.reverse()
        src_bar = [names[path[b]] if src_bar[b] and names[path[b]] in SC.get(b, {}) else src_bar[b] for b in range(nb)]

    nF = int(q[-1] * FPS) + 2
    P = np.full(nF, -1, dtype=int)
    OWN = [""] * nF
    for b in range(nb):
        s = src_bar[b]
        if not s:
            continue
        v = S[s]
        a, z = int(q[b * 16] * FPS), min(int(q[b * 16 + 16] * FPS), len(v["hi"]))
        for f in range(a, z):
            OWN[f] = s
            if v["conf"][f] > 0.35 and v["hi"][f] > 0:
                P[f] = int(round(v["hi"][f]))
    # tv:8 — kanal değişen ölçü sınırı: bir sonraki ölçünün kanalı, ölçü çizgisine kadar kesintisiz süren bir sesle
    # son vuruşta giriyorsa (anacrusis / giriş notası) o kısım onundur. MVSEP'te 9. ölçü "diğer" kanalındaydı ve
    # gitarın melodiye giriş notası G3 yerine eşlik akorunun üst sesi G4 yazılıyordu.
    for b in range(nb - 1):
        s, s2 = src_bar[b], src_bar[b + 1]
        if not s2 or s2 == s:
            continue
        v2 = S[s2]
        a2 = min(int(q[b * 16 + 16] * FPS), len(v2["hi"]))
        lim = int(q[b * 16 + 12] * FPS)
        f = a2 - 1
        while f >= lim and v2["conf"][f] > 0.35 and v2["hi"][f] > 0:
            f -= 1
        if a2 - 1 - f >= 6:  # en az ~70 ms
            for g in range(f + 1, a2):
                OWN[g] = s2
                P[g] = int(round(v2["hi"][g]))
    R = P.copy()  # 5 karelik medyan
    for f in range(2, nF - 2):
        w = P[f - 2:f + 3]
        w = w[w >= 0]
        if len(w) >= 3:
            R[f] = int(np.median(w))
        elif P[f] >= 0 and len(w) < 2:
            R[f] = -1

    def is_onset(s, f, m):
        v = S[s]
        if any(g in v["on"] for g in range(f - 2, f + 3)):
            return True
        return any(abs(p - m) <= 1 for g in range(f - 3, f + 4) for p in v["bp"].get(g, ()))

    # bölgeler: sessizlik ve vuruşlarla ayrılmış kare aralıkları
    LEG = 8  # vuruşsuz yeni nota için en az ~93 ms kararlı perde
    notes = []
    f = 0
    while f < nF:
        if R[f] < 0 or not OWN[f]:
            f += 1
            continue
        s = OWN[f]
        g = f + 1
        gap = 0
        while g < nF and OWN[g] == s and gap <= 2:
            gap = gap + 1 if R[g] < 0 else 0
            g += 1
        g -= gap  # sesli kısmın sonu
        # bu sesli parçadaki vuruşlar (başlangıç her zaman bir nota başı)
        cuts = [f] + [x for x in range(f + 3, g - 2) if x in S[s]["on"] or x in S[s]["bp"]]
        cuts2 = [cuts[0]]
        for x in cuts[1:]:
            if x - cuts2[-1] >= 4:
                cuts2.append(x)
        cuts2.append(g)
        for a, z in zip(cuts2[:-1], cuts2[1:]):
            seg = R[a:z]
            ok = seg[seg >= 0]
            if len(ok) < 4:
                continue
            runs = []  # (başlangıç, bitiş, perde)
            for x in range(a, z):
                if R[x] < 0:
                    continue
                if runs and runs[-1][2] == R[x] and x - runs[-1][1] <= 2:
                    runs[-1][1] = x + 1
                else:
                    runs.append([x, x + 1, int(R[x])])
            stable = [r for r in runs if r[1] - r[0] >= LEG]
            if not stable:
                vals, cnt = np.unique(ok, return_counts=True)
                stable = [[a, z, int(vals[np.argmax(cnt)])]]
            stable[0][0] = a
            for i, (r0, r1, m) in enumerate(stable):
                if i + 1 < len(stable):
                    r1 = stable[i + 1][0]
                e = {"f0": r0, "f1": max(r1, r0 + 1) if i + 1 < len(stable) else z, "m": m, "src": s,
                     "picked": i == 0 and (a == f or is_onset(s, a, m))}
                if i > 0:  # vuruşsuz perde değişimi: bağlı çalış
                    pm = stable[i - 1][2]
                    mid = [x for x in R[stable[i - 1][1]:r0 + 2] if x >= 0 and min(pm, m) < x < max(pm, m)]
                    if len(mid) >= 2:
                        e["a"] = "s"
                    elif 1 <= abs(m - pm) <= 2:
                        e["a"] = "h" if m > pm else "p"
                notes.append(e)
        f = g + 1

    _tr("built", notes)

    def attack(s, f, m):  # o perdenin gerçekten yeniden basılma olasılığı (basic-pitch onset haritası)
        O = S[s]["onp"]
        if O is None or not 21 <= m < 109:
            return 1.0 if is_onset(s, f, m) else 0.0
        return float(O[max(0, f - 3):f + 4, m - 21].max(initial=0))

    def reattack(s, f, m):  # aynı perde yeniden mi basıldı: perde onset'i ya da belirgin ses patlaması (akor vuruşu, chord melody)
        if attack(s, f, m) >= 0.45:
            return True
        cq = S[s]["cq"]
        if cq is None or not 0 <= m - 36 < cq.shape[0]:
            return False
        x = cq[m - 36] + (0.5 * cq[m - 24] if m - 24 < cq.shape[0] else 0)  # o perdenin (ve 2. armoniğinin) enerjisi
        lo = float(x[max(0, f - 6):f + 1].min(initial=0)) + 1e-6
        nt = S[s]["note"][f:f + 6]
        lowv = int((nt[:, max(0, m - 38):max(0, m - 23)].max(0, initial=0) >= 0.4).sum()) if len(nt) else 0
        strum = lowv >= 2 and any(g in S[s]["on"] for g in range(f - 2, f + 3))  # akorla birlikte vuruldu (chord melody)
        # tv:9: yalnız ses patlaması yetmez (alttaki akor vuruşu melodi notasını yeniden basılmış gösteriyordu: 269 aynı
        # perde tekrarının 101'inde o perdeye vuruş yoktu, kullanıcı "notaları çok tekrar ediyor" dedi) — chord melody'de
        # akorla birlikte yeniden basılan melodi notası perdesinde de bir vuruş izi bırakır
        return attack(s, f, m) >= 0.3 and strum and float(x[f:f + 5].max(initial=0)) >= 5.0 * lo

    def evid(s, f0, f1):  # notanın süresince perde başına ortalama etkinlik
        seg = S[s]["note"][f0:max(f1, f0 + 1)]
        return seg.mean(0) if len(seg) else np.zeros(88)

    # tv:6 — yanlış perde: seçilen perde kayıtta zayıf, yarım/tam ses ya da oktav komşusu belirgin güçlüyse ona geç
    for e in notes:
        act = evid(e["src"], e["f0"], e["f1"])
        m = e["m"]
        a = float(act[m - 21]) if 21 <= m < 109 else 0.0
        e["ev"] = a
        # tv:8: perde kayıtta duyuluyor olsa da yarım/tam ses komşusu açıkça daha güçlüyse (ör. 22. ölçüde önceki F4'ün
        # kuyruğu sürerken çalınan Eb4) komşuya geç
        if a >= 0.35 and not any(40 <= c <= 91 and act[c - 21] >= max(0.6, 1.5 * a) for c in (m - 2, m - 1, m + 1, m + 2)):
            continue
        best, bv = m, max(0.35, 1.6 * a) if a < 0.35 else max(0.6, 1.5 * a)
        for c in (m - 1, m + 1, m - 2, m + 2, m - 12, m + 12):
            if 40 <= c <= 91 and act[c - 21] > bv:
                best, bv = c, float(act[c - 21])
        if best != m:
            e["m"], e["ev"] = best, bv
            e.pop("a", None)
        if bv >= 0.35:
            continue
        # tv:8 — ölçünün kanalında perde hiç net değil (ör. kanal değişiminin sınırında, bir sonraki ölçünün girişi):
        # başka kanal aynı anda bu perdeyi / komşusunu / oktavını net çalıyorsa onu al (MVSEP'te ilk nota G3 yerine G4 çıkıyordu)
        for s2 in S:
            if s2 == e["src"]:
                continue
            act2 = evid(s2, e["f0"], e["f1"])
            for c in (best, m, m - 1, m + 1, m - 2, m + 2, m - 12, m + 12):
                if 40 <= c <= 91 and act2[c - 21] >= max(0.5, 1.6 * bv):
                    best, bv = c, float(act2[c - 21])
        if best != e["m"]:
            e["m"], e["ev"] = best, bv
            e.pop("a", None)

    # tv:9 — kararsız perde: seçilen perde kayıtta net değil ve yarım/tam ses komşusu neredeyse onun kadar duyuluyor.
    # Komşu not edilir; akorlar çıktıktan sonra akora / tona uyan seçilir (theory_pick). Net duyulan notaya dokunulmaz.
    for e in notes:
        act = evid(e["src"], e["f0"], e["f1"])
        m = e["m"]
        a = float(act[m - 21]) if 21 <= m < 109 else 0.0
        if a >= 0.6:
            continue
        alts = [c for c in (m - 1, m + 1, m - 2, m + 2) if 40 <= c <= 91 and act[c - 21] >= max(0.2, 0.75 * a)]
        if alts:
            e["alt"] = max(alts, key=lambda c: act[c - 21])

    _tr("corrected", notes)

    # aynı perdede devam: gerçekten yeniden basılmadıysa (onset olasılığı düşük) tek nota.
    # tv:5'te alttaki akor vuruşları uzun bir melodi notasını aynı perdede 3-4 parçaya bölüyordu (1359 notanın 441'i).
    out = []
    for e in notes:
        p = out[-1] if out else None
        if p and p["m"] == e["m"] and p["src"] == e["src"] and e["f0"] - p["f1"] <= 12 and \
                (not e["picked"] or not reattack(e["src"], e["f0"], e["m"])):
            p["f1"] = e["f1"]
        else:
            out.append(e)
    notes = out

    _tr("merged", notes)

    # kanıtı zayıf notalar: ne vuruşu ne perdesi kayıtta duyuluyor → öncekinin devamı say
    out = []
    for i, e in enumerate(notes):
        p = out[-1] if out else None
        weak = e["ev"] < 0.15 and attack(e["src"], e["f0"], e["m"]) < 0.3
        short = e["f1"] - e["f0"] < 12  # ~140 ms
        nx = notes[i + 1] if i + 1 < len(notes) else None
        spike = short and p and nx and abs(e["m"] - p["m"]) >= 7 and abs(e["m"] - nx["m"]) >= 7 and \
            (e["m"] - p["m"]) * (nx["m"] - e["m"]) < 0 and e["ev"] < 0.4 and attack(e["src"], e["f0"], e["m"]) < 0.5
        flick = e.get("a") and e["ev"] < 0.3 and short  # perde titremesi, gerçek hammer/pull değil
        V = S[e["src"]]
        loud = float(V["rms"][e["f0"]:min(e["f1"], e["f0"] + 10)].max(initial=0)) / V["r90"]
        ghost = short and loud < 0.25 and attack(e["src"], e["f0"], e["m"]) < 0.35  # duyulmayacak kadar hafif, kısa
        if weak or spike or flick or ghost:
            if p and p["src"] == e["src"] and e["f0"] - p["f1"] <= 4:
                p["f1"] = e["f1"]
            continue
        out.append(e)
    notes = out
    out = []  # silmeden sonra yan yana düşen aynı perdeleri yeniden birleştir
    for e in notes:
        p = out[-1] if out else None
        if p and p["m"] == e["m"] and p["src"] == e["src"] and e["f0"] - p["f1"] <= 12 and not reattack(e["src"], e["f0"], e["m"]):
            p["f1"] = e["f1"]
        else:
            out.append(e)
    notes = out

    _tr("filtered", notes)

    # tv:9 — hızlı pasajlar: uzun tutulan bir sesin (önceki notanın çınlaması ya da akorun üst sesi) içinde, perde takibi
    # o sesi gördüğü için hızlı bir koşu kayboluyordu (62. ölçüde F4 tutulurken çalınan Eb4-D4-Eb4-D4, 58. ölçüde B3).
    # basic-pitch bu kısa notaları ayrı ayrı duyuyor: notanın içinde TEK SES olarak (akor değil) art arda net basılmış
    # kısa notalar varsa melodi onlardır.
    out = []
    RUN = 0
    for e in notes:
        V = S[e["src"]]
        O = V["onp"]
        if O is None or e["f1"] - e["f0"] < 14:
            out.append(e)
            continue
        evs = sorted((a0 * FPS, (e1 - a0) * FPS, int(p), float(amp)) for a0, e1, p, amp in V["ev"]
                     if e["f0"] + 5 <= a0 * FPS < e["f1"] - 4 and p >= 48)
        groups = []
        for x in evs:
            if groups and x[0] - groups[-1][-1][0] <= 4:
                groups[-1].append(x)
            else:
                groups.append([x])
        cand = []
        for gr in groups:
            other = [x for x in gr if x[2] != e["m"] and abs(x[2] - e["m"]) != 12]
            if len(other) != 1:  # akor vuruşu ya da yalnız tutulan ses
                continue
            g, du, p, amp = other[0]
            g = int(round(g))
            if not (1 <= abs(p - e["m"]) <= 9 and amp >= 0.45 and du >= 5 and g + 5 < len(O)):
                continue
            if float(O[max(0, g - 3):g + 4, p - 21].max(initial=0)) < 0.5 or float(V["note"][g:g + 5, p - 21].mean()) < 0.4:
                continue
            cand.append((g, int(round(g + du)), p, amp))
        if not cand or len(cand) == 1 and not (cand[0][3] >= 0.6 and float(O[max(0, cand[0][0] - 3):cand[0][0] + 4, cand[0][2] - 21].max(initial=0)) >= 0.65):
            out.append(e)
            continue
        end = e["f1"]
        e["f1"] = cand[0][0]
        out.append(e)
        for k, (g, g1, p, _a) in enumerate(cand):
            if k + 1 < len(cand):
                f1 = cand[k + 1][0]
            else:  # son koşu notası: kendi süresi kadar (tutulan sese dönülüyorsa) ya da notanın sonuna kadar
                f1 = end if g1 >= end - 10 else min(end, max(g1, g + 8))
            out.append({"f0": g, "f1": max(g + 3, f1),
                        "m": p, "src": e["src"], "picked": True, "ev": float(V["note"][g:g + 5, p - 21].mean()), "run": 1})
            RUN += 1
        last = out[-1]
        if last["f1"] < end - 10 and float(V["note"][last["f1"]:end, e["m"] - 21].mean()) >= 0.4:  # koşudan sonra tutulan sese dönüş
            back = dict(e, f0=last["f1"], f1=end, picked=False)
            back.pop("a", None)
            out.append(back)
    notes = out
    STATS["runs"] = RUN
    _tr("runs", notes)

    def beat_pos(t):
        if t <= bt[0]:
            return (t - bt[0]) / step
        if t >= bt[-1]:
            return nb * 4 + (t - bt[-1]) / step
        return float(np.interp(t, bt, np.arange(len(bt))))

    # tv:7 — nota başını gerçek tuşe anına çek: perde takibi sesin oturmasını bekler (5 karelik medyan, basic-pitch
    # perde haritası gecikmesi) → nota başları 20-80 ms kayıyor, ızgarada rastgele yere düşüyordu (karşılaştırınca "sıçıyor").
    # Yakındaki vuruş (librosa onset ya da aynı perdenin basic-pitch nota başı) varsa nota oradan başlar.
    # tv:8 — perde takibi önceki notanın kuyruğu sürerken yeni notayı geç görebiliyor (22. ölçü: Eb4 iki 16'lık geç
    # yazılıyordu). Aynı perdenin belirgin vuruşu (basic-pitch onset ≥0.5, perdesi de duyuluyor) ~0.3 sn içinde
    # gerideyse nota oradan başlar.
    for i, e in enumerate(notes):
        if not i or notes[i - 1]["m"] == e["m"]:
            continue
        V = S[e["src"]]
        O, m = V["onp"], e["m"]
        if O is None or not 21 <= m < 109:
            continue
        p = notes[i - 1]
        best, bo = None, 0.5
        for g in range(max(p["f0"] + 6, e["f0"] - 26), e["f0"] - 8):
            o = float(O[g, m - 21])
            if o >= bo and float(V["note"][g:g + 6, m - 21].mean()) >= 0.4:
                best, bo = g, o
        if best is not None:
            p["f1"] = min(p["f1"], best)
            e["f0"] = best
            e.pop("a", None)
            e["picked"] = True

    for i, e in enumerate(notes):
        if e.get("a"):
            continue
        V = S[e["src"]]
        lo = max(notes[i - 1]["f0"] + 3 if i else 0, e["f0"] - 8)
        cand = [g for g in range(lo, e["f0"] + 4) if g in V["on"] or any(abs(p - e["m"]) <= 1 for p in V["bp"].get(g, ()))]
        if cand:
            g = min(cand, key=lambda g: abs(g - e["f0"]) * (0.7 if g < e["f0"] else 1.0))
            if i and notes[i - 1]["f1"] > g:
                notes[i - 1]["f1"] = max(notes[i - 1]["f0"] + 1, g)
            e["f0"] = g

    _tr("snapped", notes)
    notes = repeat_vote(notes, S, src_bar, bt, nb, beat_pos)
    _tr("voted", notes)
    if ONSET_LINE:
        notes = onset_line(notes, S, src_bar, q, nb)
        _tr("onsetline", notes)

    for i, e in enumerate(notes):
        s, f0, f1, m = e["src"], e["f0"], e["f1"], e["m"]
        V = S[s]
        e["t0"], e["t1"] = beat_pos(f0 / FPS), beat_pos(f1 / FPS)
        e["v"] = round(float(min(1.0, V["rms"][f0:min(f1, f0 + 10)].max(initial=0) / V["r90"])), 2)
        if not e["picked"]:
            continue
        # chord melody: aynı anda başlayan ya da o anda güçlenen alt sesler
        st = {int(p) for a0, _e, p, _a in V["ev"] if abs(a0 * FPS - f0) <= 4 and 48 <= p <= m - 2 and m - p <= 17}
        NT = V["note"]
        nt = NT[f0:min(f1, f0 + 8)]
        if len(nt):
            act = nt.mean(0)
            pre = NT[max(0, f0 - 8):max(1, f0 - 2)].mean(0) if f0 > 3 else np.zeros(88)
            top = float(act[m - 21]) if 0 <= m - 21 < 88 else 0.0
            st = {p for p in st if act[p - 21] >= max(0.35, 0.5 * top)}
            ring = {x["m"] for x in notes[max(0, i - 3):i]}
            for p in range(max(48, m - 17), m - 1):
                if act[p - 21] < max(0.45, 0.55 * top):
                    continue
                if act[p - 21] >= 1.15 * pre[p - 21] + 0.05 or p not in ring:
                    st.add(p)
            pick = []
            for p in sorted(st, key=lambda p: -act[p - 21]):
                if all(abs(p - x) > 1 for x in pick) and abs(p - m) > 1:
                    pick.append(p)
            st = set(pick)
        if len(st) == 1 and V["onp"] is not None:
            # iki sesli basış (double stop, 16. ölçüde B3+D4): alttaki ses de aynı anda belirgin vurulduysa
            (p1,) = st
            if 3 <= m - p1 <= 9 and float(V["onp"][max(0, f0 - 3):f0 + 4, p1 - 21].max(initial=0)) >= 0.5                     and float(V["onp"][max(0, f0 - 3):f0 + 4, m - 21].max(initial=0)) >= 0.5:
                e["ch"] = [p1]
        if len(st) >= 2:
            e["ch"] = sorted(st)[-4:]

    # tek başına uçan alçak sesler (bas sızıntısı)
    keep = []
    for i, e in enumerate(notes):
        nbh = [notes[k]["m"] for k in range(max(0, i - 4), min(len(notes), i + 5)) if k != i and abs(notes[k]["t0"] - e["t0"]) < 4]
        if len(nbh) >= 2 and e["m"] < float(np.median(nbh)) - 12 and e["t1"] - e["t0"] < 1.5 and "ch" not in e:
            continue
        # pes ve hafif (bas / eşlik sızıntısı: ör. girişte melodi başlamadan kalın telde 6. perde Bb2) ya da hiç duyulmayan
        if "ch" not in e and (e["m"] < 52 and e["v"] < 0.4 or e["v"] <= 0.1 and e.get("ev", 0) < 0.5):
            continue
        # bas çizgisinin aynısı (aynı anda aynı perde sınıfı, pes): gitar kanalına sızan bas — ör. MVSEP gitar kanalında
        # girişteki G2-C3-Bb2 bas riffi melodi sanılıyordu (gitar 5-5 ile başlar)
        if "ch" not in e and bass and (e["m"] < 55 or e["m"] < 60 and e["v"] < 0.6) and any(
                b["m"] % 12 == e["m"] % 12 and abs(b["m"] - e["m"]) <= 12 and b["t"] / 4 - 0.5 < e["t0"] < (b["t"] + max(b["d"], 2)) / 4 + 0.25 for b in bass):
            continue
        keep.append(e)
    notes = keep
    keep = []
    for i, e in enumerate(notes):
        nx = notes[i + 1] if i + 1 < len(notes) else None
        if "ch" not in e:
            # yalnız başına, hafif nota (2 ölçü boyunca başka nota yok): eşlikten kalan kırıntı
            if e["v"] < 0.5 and not any(abs(x["t0"] - e["t0"]) < 8 for k, x in enumerate(notes) if k != i):
                continue
        # kanal değişiminden hemen önce başka kanalın hafif kırıntısı (eşlik akorunun üst sesi), asıl giriş notası onu izliyor
        if nx and nx["src"] != e["src"] and nx["t0"] - e["t0"] <= 0.5 and e["v"] < 0.5 and nx["v"] >= 2 * e["v"]:
            continue
        keep.append(e)
    notes = keep

    # swing: cazda sekizlikler uzun-kısa çalınır (vuruşun ikinci sekizliği ~%60-67'de). Ölçülen orana göre zaman
    # "düzleştirilir" → nota sade sekizlik yazılır (caz notası böyle yazılır), triyole/16'lık sanılmaz; çalarken swing geri eklenir.
    sw = swing_ratio([e["t0"] for e in notes])
    for e in notes:
        e["t0"], e["t1"] = unswing(e["t0"], sw), unswing(e["t1"], sw)

    # vuruş içinde ızgara: 8'lik, 16'lık, 8'lik triyole, 16'lık triyole, 32'lik (ince ızgara pahalı → koşturmaz)
    PEN = {2: 0.0, 4: 0.03, 3: 0.05, 6: 0.11, 8: 0.14}  # tv:6: triyole/32'lik ancak belirginse
    byb: dict[int, list] = {}
    for e in notes:
        byb.setdefault(int(np.floor(e["t0"] + 0.08)), []).append(e)
    for b, es in byb.items():
        fr = [min(max(e["t0"] - b, 0.0), 0.999) for e in es]
        best, bc = None, 1e9
        for sub, pen in PEN.items():
            qs = [round(x * sub) / sub for x in fr]
            dup = len(qs) - len(set(qs))
            c = float(np.mean([abs(x - y) for x, y in zip(fr, qs)])) + pen + dup * 0.2
            if c < bc:
                best, bc = sub, c
        for e, x in zip(es, fr):
            e["q"] = (b + round(x * best) / best) * 4
            e["sub"] = best
    notes = [e for e in notes if "q" in e and 0 <= e["q"] < nb * 16]
    notes.sort(key=lambda e: (e["q"], -(e["t1"] - e["t0"])))
    res = []
    for i, e in enumerate(notes):
        if res and abs(res[-1]["t"] - e["q"]) < 1e-6:  # aynı yere düşen ikinci (kısa) nota atılır
            continue
        unit = 4 / e["sub"]
        d = max(unit, round((e["t1"] - e["t0"]) * 4 / unit) * unit)
        nx = next((x["q"] for x in notes[i + 1:] if x["q"] > e["q"] + 1e-6), None)
        if nx is not None and (e["q"] + d > nx or nx - (e["q"] + d) < unit * 0.75):
            d = nx - e["q"]
        if d <= 0:
            continue
        n = {"t": round(e["q"], 3), "d": round(min(d, 16.0), 3), "m": e["m"], "v": e["v"]}
        if e.get("a"):
            n["a"] = e["a"]
        if e.get("ch"):
            n["ch"] = e["ch"]
        if e.get("alt"):
            n["alt"] = e["alt"]  # geçici: theory_pick kullanır ve siler
        res.append(n)
    out = []
    for i, n in enumerate(res):
        lone = (i == 0 or res[i - 1]["t"] + res[i - 1]["d"] < n["t"] - 4) and (i + 1 == len(res) or res[i + 1]["t"] > n["t"] + n["d"] + 4)
        if lone and n["d"] < 1 and "ch" not in n:
            continue
        out.append(n)
    return out, src_bar, sw


def harmony_chroma(stems, rs, sr2, beats, mel, src_bar, mix):
    """Akor için eşlik kroması. Gitarın melodi çaldığı yerlerde (chord melody, gitar solosu) karışımın kroması aynen
    kullanılır. Soloyu başka bir kanal (klavye, piyano, vokal) çalıyorsa o ölçüde akor, solo kanalı kısılmış
    kanallardan (ör. gitarın comp'u) okunur ve solo notalarının perde sınıfları hafifçe bastırılır."""
    mono = lambda a: a.mean(0) if a.ndim == 2 else a  # noqa: E731
    n = mix.shape[1]
    fit = lambda C: np.pad(C[:, :n], ((0, 0), (0, max(0, n - C.shape[1]))))  # noqa: E731
    solo_bars = [b for b, s in enumerate(src_bar) if s and s != "guitar" and b * 4 < n]
    H = mix.copy()
    M = np.zeros((12, n))
    if not solo_bars:
        return H, None
    parts = {k: fit(beat_chroma(rs(mono(stems[k])), sr2, beats)) for k in ("guitar", "piano", "other", "vocals")}
    bass = fit(beat_chroma(rs(mono(stems["bass"])), sr2, beats))
    for b in solo_bars:
        j0, j1 = b * 4, min(n, b * 4 + 4)
        acc = 0.5 * bass[:, j0:j1]
        for k, C in parts.items():
            acc = acc + C[:, j0:j1] * (0.2 if k == src_bar[b] else 1.0)
        H[:, j0:j1] = acc
    solo_beats = {j for b in solo_bars for j in range(b * 4, min(n, b * 4 + 4))}
    for m in mel:
        a, z = m["t"] / 4, (m["t"] + m["d"]) / 4
        for j in range(int(a), min(n, int(np.ceil(z)))):
            if j in solo_beats:
                M[m["m"] % 12, j] += max(0.0, min(z, j + 1) - max(a, j))
    return H, np.clip(M, 0, 1)


def solo_mask(stems, beats, win: float = 8.0, thr: float = 0.06) -> np.ndarray:
    """Davulsuz (tek gitar / rubato) vuruşlar: davul kanalı armoni kanallarının yanında ~sessizse True.
    Kessel "Autumn Leaves" (tek gitar) her yerde ≤0.04, davullu kayıtlar ≥0.09 (Affirmation ~0.5)."""
    mono = lambda a: a.mean(0) if a.ndim == 2 else a  # noqa: E731
    hop = SR // 2
    rms = lambda x: np.sqrt(np.convolve(np.pad(x[: len(x) // hop * hop].reshape(-1, hop) ** 2, ((0, 0), (0, 0))).mean(1),  # noqa: E731
                                        np.ones(int(win * 2)) / int(win * 2), mode="same"))
    d = rms(mono(stems["drums"]))
    h = rms(mono(stems["guitar"])) + rms(mono(stems["other"])) + rms(mono(stems["piano"]))
    r = d / (h + 1e-9)
    idx = np.clip((np.asarray(beats) * 2).astype(int), 0, len(r) - 1)
    return r[idx] < thr


def note_chroma(note_maps: list, beats: np.ndarray, thr: float = 0.5) -> np.ndarray:
    """basic-pitch nota haritalarından (zamanı düzeltilmiş) vuruş başına kroma: armonikler değil çalınan notalar.
    Haritanın her perdede ~0.2-0.3 tabanı var; eşiğin altı atılır. Tek gitarda (chord melody) ses kromasından çok
    daha iyi: Kessel'de akor ailesi %29 → %55 (tab ile ölçüldü, bench/)."""
    fps = 22050 / 256
    L = min(len(m) for m in note_maps)
    N = np.maximum(np.clip(sum(m[:L] for m in note_maps), 0, 1) - thr, 0)
    f = np.clip(np.append((np.asarray(beats) * fps).astype(int), L), 0, L)
    C = np.zeros((12, len(beats)))
    pcs = (np.arange(N.shape[1]) + 21) % 12
    for k in range(len(beats)):
        seg = N[f[k]: max(f[k] + 1, f[k + 1])]
        if len(seg):
            np.add.at(C[:, k], pcs, seg.mean(0))
    return C


BANDS = [100, 200, 400, 800, 1600, 3200, 6400]


def band_db(y: np.ndarray, sr: int, mask=None) -> np.ndarray:
    """Oktav bantlarında ortalama güç (dB)."""
    import librosa

    S = np.abs(librosa.stft(y, n_fft=2048, hop_length=512)) ** 2
    if mask is not None:
        m = mask[: S.shape[1]]
        if m.sum() > 20:
            S = S[:, : len(m)][:, m]
    fr = librosa.fft_frequencies(sr=sr, n_fft=2048)
    P = S.mean(1)
    return np.array([10 * np.log10(P[(fr >= f / 1.414) & (fr < f * 1.414)].mean() + 1e-12) for f in BANDS])


def tone_match(guitar: np.ndarray, sr: int) -> dict | None:
    """Kayıttaki gitarın ses rengi: uygulamanın gitar örnekleriyle bant bant karşılaştırılıp EQ eğrisi çıkarılır
    (uygulama örnekleri bu eğriden geçirince kayıttaki gitara benzer). Dönen: {"eq": [[Hz, dB], ...]}."""
    import librosa

    smp = HERE.parent.parent / "samples" / "electric"
    files = sorted(smp.glob("*.mp3"))
    if not files:
        return None
    ref_f = CACHE / "sample_bands.npy"
    if ref_f.exists():
        ref = np.load(ref_f)
    else:
        acc = []
        for f in files:
            y, _ = librosa.load(str(f), sr=sr, duration=1.5)
            acc.append(10 ** (band_db(y, sr) / 10))
        ref = 10 * np.log10(np.mean(acc, 0))
        CACHE.mkdir(exist_ok=True)
        np.save(ref_f, ref)
    rms = librosa.feature.rms(y=guitar, frame_length=2048, hop_length=512)[0]
    if rms.max() < 1e-4:
        return None
    song = band_db(guitar, sr, rms > np.percentile(rms, 60))
    g = song - ref
    g -= g[2:5].mean()  # orta bantlar (400–1600 Hz) 0 dB
    g = np.clip(g, -12, 9)
    return {"eq": [[f, round(float(x), 1)] for f, x in zip(BANDS, g)]}


def merge_melody(vocal: list[dict], lead: list[dict], nbars: int) -> list[dict]:
    """Şarkı söylenen ölçülerde vokal melodisi, söylenmeyenlerde (ara sololar) solo enstrüman."""
    vb = {n["t"] >> 4 for n in vocal}
    out = [n for n in vocal] + [n for n in lead if (n["t"] >> 4) not in vb]
    out.sort(key=lambda n: n["t"])
    for k in range(len(out) - 1):
        if out[k]["t"] + out[k]["d"] > out[k + 1]["t"]:
            out[k]["d"] = max(1, out[k + 1]["t"] - out[k]["t"])
    return [n for n in out if (n["t"] >> 4) < nbars]


# ---------------------------------------------------------------- akorlar (yarım ölçü çözünürlükte)

def diatonic_bonus(labels, K) -> np.ndarray:
    """Tonun kendi akorlarına küçük bir öncelik (minörde V7 armonik minörden)."""
    t, m = K["t"], K["m"]
    fam = {"maj": "M", "6": "M", "maj7": "M", "7": "D", "7sus4": "D", "m": "m", "m7": "m", "m6": "m",
           "m7b5": "h", "dim7": "o"}
    dia = ([(0, "M"), (2, "m"), (4, "m"), (5, "M"), (7, "D"), (7, "M"), (9, "m"), (11, "h")] if m == "maj" else
           [(0, "m"), (2, "h"), (3, "M"), (5, "m"), (7, "D"), (7, "m"), (8, "M"), (10, "M"), (10, "D"), (11, "o")])
    ok = {((t + d) % 12, f) for d, f in dia}
    return np.array([0.06 if (r, fam[q]) in ok else 0.0 for r, q in labels])


def chords_halfbar(chroma: np.ndarray, bass_pc: np.ndarray, K: dict, mel_pc: np.ndarray | None, bw: float = 0.15, cm: float = 1.0, mid: float = 0.45, mid_bass: float | None = None):
    """Her yarım ölçüye (2 vuruş) bir akor. Değişim ölçü başında ucuz, ölçü ortasında pahalı.
    chroma: (12, n_beats) eşlik kromasi; bass_pc: (12, n_beats) bas notası süreleri; mel_pc: melodi notaları (bastırılır)."""
    labels, T, prior = chord_templates()
    n = chroma.shape[1]
    C = chroma.copy()
    if mel_pc is not None:  # melodi notası eşlikte de sızmışsa akoru o yöne çekmesin
        C = C * (1.0 - 0.5 * np.clip(mel_pc, 0, 1))
    Cc = np.sqrt(C / (C.max(0, keepdims=True) + 1e-9))
    H = (n + 1) // 2
    seg = np.zeros((12, H))
    bseg = np.zeros((12, H))
    for h in range(H):
        seg[:, h] = Cc[:, 2 * h: 2 * h + 2].sum(1)
        bseg[:, h] = bass_pc[:, 2 * h: 2 * h + 2].sum(1)
    energy = chroma.sum(0)
    quiet_beat = energy < 0.08 * (np.median(energy) + 1e-9)
    quiet = np.array([quiet_beat[2 * h: 2 * h + 2].all() for h in range(H)])
    Sn = seg / (np.linalg.norm(seg, axis=0, keepdims=True) + 1e-9)
    E = (T @ Sn).T + prior + diatonic_bonus(labels, K)
    roots = np.array([r for r, _ in labels])
    btot = bseg.sum(0, keepdims=True)
    Bn = np.where(btot > 0, bseg / (btot + 1e-9), 0)
    # bas kökü çalıyorsa güçlü oy — o yarım ölçünün en güçlü bas sesine göre (göreli). Mutlak oy (0.35·Bn) basın
    # kroması dağınık olan kayıtlarda (Affirmation, yumuşak elektrik bas) neredeyse hiç işlemiyordu: lead sheet ile
    # ölçünce 2. temada 124→140/168 vuruş doğru; Yiğidim'de tona aykırı akor çıkmadı (mutlak 0.6 Dmaj7 üretiyordu).
    E += bw * (Bn / (Bn.max(0, keepdims=True) + 1e-9))[roots, :].T
    E = np.concatenate([E, np.where(quiet, 2.0, 0.0)[:, None]], axis=1)
    cost = cm * np.where(np.arange(H) % 2 == 0, 0.22, mid)
    if mid_bass is not None:  # ölçü ortasında bas kökü belirgin değiştiyse (ii–V dönüşü) değişim ucuz
        top = bseg.argmax(0)
        strong = bseg.max(0) >= 0.5 * (np.median(bseg.max(0)) + 1e-9)
        chg = np.r_[False, (top[1:] != top[:-1]) & strong[1:] & strong[:-1]]
        cost = np.where((np.arange(H) % 2 == 1) & chg, cm * mid_bass, cost)
    path = viterbi(E, cost)
    out = [None if s == len(labels) else labels[s] for s in path]
    # akor tipini, akorun sürdüğü bütün parçaların toplamıyla yeniden seç (kök sabit)
    k = 0
    while k < H:
        j = k
        while j + 1 < H and out[j + 1] == out[k]:
            j += 1
        if out[k] is not None:
            r = out[k][0]
            v = Sn[:, k: j + 1].sum(1)
            v = v / (np.linalg.norm(v) + 1e-9)
            cand = [(float(T[i] @ v) + prior[i], i) for i, (rr, _) in enumerate(labels) if rr == r]
            best = labels[max(cand)[1]]
            for q in range(k, j + 1):
                out[q] = best
        k = j + 1
    beats = []
    for c in out:
        beats += [c, c]
    return beats[:n]


# ---------------------------------------------------------------- ana akış

def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Ses kaydını Akor Defteri şarkısına çevir")
    ap.add_argument("audio", type=Path)
    ap.add_argument("-o", "--out", type=Path)
    ap.add_argument("--title")
    ap.add_argument("--start", type=float, help="başlangıç (sn)")
    ap.add_argument("--end", type=float, help="bitiş (sn)")
    ap.add_argument("--no-separate", action="store_true", help="demucs'u atla (hızlı ama daha kirli)")
    ap.add_argument("--stem", default="guitar", choices=["guitar", "other", "piano", "vocals", "bass"],
                    help="solo hangi kanaldan çıkarılsın (varsayılan: guitar)")
    ap.add_argument("--bpm", type=float, help="tempo biliniyorsa sabit ızgara kullan")
    ap.add_argument("--min-amp", type=float, default=0.3, help="solo için en düşük nota gücü (0–1)")
    args = ap.parse_args(argv)
    if not args.audio.exists():
        print(f"Dosya yok: {args.audio}", file=sys.stderr)
        return 1
    t_start = time.time()
    doc = transcribe(args.audio, title=args.title, start=args.start, end=args.end, no_separate=args.no_separate,
                     stem=args.stem, bpm=args.bpm, min_amp=args.min_amp)
    if args.out:
        out = args.out
        out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    else:  # uygulamanın kayıt listesine ekle (npm run app → menü → Çözülmüş kayıtlar), kaydı dinlenebilir yap
        import shutil
        import uuid

        jid = uuid.uuid4().hex[:12]
        (HERE / "uploads").mkdir(exist_ok=True)
        shutil.copyfile(args.audio, HERE / "uploads" / f"{jid}{args.audio.suffix.lower()}")
        doc.setdefault("src", {}).update(id=jid, audio=f"/api/audio/{jid}")
        out = HERE / "out" / f"{jid}.akor.json"
        out.parent.mkdir(exist_ok=True)
        out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log(f"Yazıldı: {out}  ({time.time() - t_start:.0f} sn)")
    return 0


def transcribe(audio: Path, *, title: str | None = None, start: float | None = None, end: float | None = None,
               no_separate: bool = False, stem: str = "guitar", bpm: float | None = None, min_amp: float = 0.3,
               filename: str | None = None) -> dict:
    """Kaydı işler ve uygulamanın şarkı belgesini döndürür."""
    import argparse as _ap

    import librosa

    args = _ap.Namespace(audio=Path(audio), title=title, start=start, end=end, no_separate=no_separate, stem=stem,
                         bpm=bpm, min_amp=min_amp)
    log(f"Kayıt okunuyor: {filename or args.audio.name}")
    y = load_audio(args.audio, args.start, args.end)
    length = y.shape[1] / SR
    key = hashlib.sha1(args.audio.read_bytes()).hexdigest()[:12] + f"_{args.start or 0}_{args.end or 0}"

    mono = lambda a: a.mean(0) if a.ndim == 2 else a  # noqa: E731
    if args.no_separate:
        stems = None
        harm = mono(y)
        bass_sig = mono(y)
        rhythm = mono(y)
        lead = mono(y)
    else:
        stems = separate(y, key)
        harm = mono(stems["guitar"] + stems["piano"] + stems["other"] + 0.5 * stems["bass"])
        bass_sig = mono(stems["bass"])
        rhythm = mono(stems["drums"] + stems["bass"])
        lead = mono(stems[args.stem])
        if np.abs(lead).max() < 1e-3:
            log(f"Uyarı: '{args.stem}' kanalı neredeyse boş; solo için 'other' kullanılıyor")
            lead = mono(stems["other"])

    sr2 = 22050
    rs = lambda a: librosa.resample(a, orig_sr=SR, target_sr=sr2)  # noqa: E731
    harm2, bass2, rhythm2 = rs(harm), rs(bass_sig), rs(rhythm)

    log("Vuruşlar aranıyor", 0.0)
    if args.bpm:
        b0, _ = track_beats(rhythm2, sr2)
        beats, bpm = fixed_grid(args.bpm, float(b0[0]), length), args.bpm
    else:
        beats, bpm = track_beats(rhythm2, sr2)
    log(f"Tempo ≈ {bpm:.0f} bpm, {len(beats)} vuruş")

    log("Akorlar çıkarılıyor", 0.0)
    chroma = beat_chroma(harm2, sr2, beats)
    bchroma = beat_chroma(bass2, sr2, beats, bass=True)
    first = chords_per_beat(chroma, bchroma, None)
    phase = pick_downbeat(first)
    # Ölçü 1'in başı: ilk "1" vuruşu. Öncesinde vuruş varsa (anacrouse) bir ölçü geriye uzat.
    step = float(np.median(np.diff(beats)))
    if phase > 0:
        pre = beats[0] - step * np.arange(4 - phase, 0, -1)
        beats = np.concatenate([pre, beats])
        chroma = np.concatenate([np.zeros((12, 4 - phase)), chroma], axis=1)
        bchroma = np.concatenate([np.zeros((12, 4 - phase)), bchroma], axis=1)
    chords = chords_per_beat(chroma, bchroma, 0)
    # Baştaki tamamen boş (akorsuz) ölçüleri at
    while len(chords) > 8 and all(c is None for c in chords[:4]):
        chords, beats, chroma, bchroma = chords[4:], beats[4:], chroma[:, 4:], bchroma[:, 4:]
    n_beats = len(chords)
    nb = max(1, (n_beats + 3) // 4)
    K = estimate_key(chroma)

    # Bas çizgisi
    bass_notes: list[dict] = []
    if stems is not None:
        try:
            log("Bas çizgisi çıkarılıyor", 0.0)
            bn = bass_events(rs(bass_sig), sr2)
            if len(bn) >= 8:
                bass_notes = bass_grid(bn, beats, nb)
            else:  # bas kanalı neredeyse boş: eski yol
                bn = detect_notes(rs(bass_sig), sr2, CACHE / key / "bass_line.wav", 30.0, 400.0, "Bas çizgisi çıkarılıyor", 80)
                bass_notes = [n for n in solo_line(bn, beats, 0.0, lowest=True, fold=False) if (n["t"] >> 4) < nb]
            log(f"Bas: {len(bass_notes)} nota")
        except Exception as e:  # noqa: BLE001
            log(f"Bas çıkarılamadı ({e})")

    # Melodi: her ölçüde melodiyi taşıyan kanal (vokal öncelikli; yoksa gitar / diğer / piyano)
    mel: list[dict] = []
    src_bar: list[str] = []
    swing = 0.5
    chk_in = None
    if stems is not None:
        import librosa as _lr
        srcs = {}
        names = [("vocals", "vokal", 1.6), ("guitar", "gitar", 1.0), ("other", "diğer enstrümanlar", 1.0), ("piano", "piyano", 0.9)]
        for nm_, tr_, prio in names:
            sig = mono(stems[nm_])
            if np.sqrt(np.mean(sig ** 2)) < 0.003:
                continue
            try:
                x = rs(sig)
                ev_, mo = detect_notes(x, sr2, CACHE / key / f"mel_{nm_}.wav", 75.0, 1400.0, f"Melodi aranıyor: {tr_}", 70, raw=True)
                rms = _lr.feature.rms(y=x, frame_length=1024, hop_length=256, center=True)[0]
                flux = _lr.onset.onset_strength(y=x, sr=sr2, hop_length=256)  # pena vuruşu ↔ hammer/slide ayrımı
                cq = np.abs(_lr.cqt(x.astype(np.float32), sr=sr2, hop_length=256, fmin=_lr.midi_to_hz(36), n_bins=72, bins_per_octave=12))
                srcs[nm_] = (mo["contour"], mo["note"], ev_, rms, prio, flux, mo["onset"], cq)
            except Exception as e:  # noqa: BLE001
                log(f"{tr_} kanalı okunamadı ({e})")
        if srcs:
            mel, src_bar, swing = melody_line(srcs, beats, nb, bass_notes)
            chk_in = ({k: v[7] for k, v in srcs.items() if v[7] is not None}, {k: v[2] for k, v in srcs.items()}, {k: v[1] for k, v in srcs.items()})
            used = {k: src_bar.count(k) for k in srcs if src_bar.count(k)}
            log("Melodi: " + str(len(mel)) + " nota (" + str(sum(1 for n in mel if "ch" in n)) + " akorlu, " + str(sum(1 for n in mel if n.get("a"))) + " hammer/pull/slide) · " + ", ".join(f"{k} {v} ölçü" for k, v in used.items()))
    else:
        try:
            notes = detect_notes(rs(lead), sr2, CACHE / key / "lead_mix.wav")
            mel = merge_melody([], solo_line(notes, beats, args.min_amp), nb)
        except Exception as e:  # noqa: BLE001
            log(f"Melodi çıkarılamadı ({e})")

    tone = None
    if stems is not None:
        try:
            tone = tone_match(rs(mono(stems["guitar"])), sr2)
            if tone:
                log("Gitar ses rengi: " + " ".join(f"{f}Hz {g:+.0f}dB" for f, g in tone["eq"]))
        except Exception as e:  # noqa: BLE001
            log(f"Ses rengi ölçülemedi ({e})")

    log("Akorlar çıkarılıyor", 0.0)
    # Kök için bas kanalının ses rengi (kroma): yürüyen bas notalarından daha kararlı
    bass_pc = bchroma / (bchroma.sum(0, keepdims=True) + 1e-9)
    hchroma, mel_pc = chroma, None
    if stems is not None and mel:
        try:
            hchroma, mel_pc = harmony_chroma(stems, rs, sr2, beats, mel, src_bar, chroma)
        except Exception as e:  # noqa: BLE001
            log(f"Eşlik ayrılamadı, karışımdan akor çıkarılıyor ({e})")
    band_frac = 1.0
    if stems is not None and mel and srcs:
        try:  # davulsuz yerlerde (tek gitar, rubato giriş) akoru çalınan notalardan oku
            solo = solo_mask(stems, beats)[: hchroma.shape[1]]
            band_frac = 1.0 - float(solo.mean())
            if solo.any():
                nc = note_chroma([v[1] for k, v in srcs.items() if k in ("guitar", "other", "piano")], beats)
                hchroma = hchroma.copy()
                hchroma[:, solo] = nc[:, : hchroma.shape[1]][:, solo]
                log(f"Davulsuz {int(solo.sum())} vuruşta akor çalınan notalardan okundu")
        except Exception as e:  # noqa: BLE001
            log(f"Nota kroması kullanılamadı ({e})")
    # tv:12 — davullu (ritim gruplu) kayıtta akor yarım ölçüde sık değişir (ii–V dönüşleri); bas daha belirleyici.
    # Affirmation lead sheet ölçümü: akor %77.8 → %80 (11. ve 27. ölçü dönüşleri). Tek gitar kayıtta eski ayar.
    # Denendi, ELENDİ: davullu kayıtta bw=0.25, mid=0.2 Affirmation'da ~1 akor kazandırdı (%77.8 → %80) ama Yiğidim
    # Aslanım'da akor değişimini 62 → 130'a çıkarıp tona aykırı akorlar (Em6, F#m6) üretti. Bas kapılı ölçü ortası da öyle.
    kw: dict = {}
    chords = chords_halfbar(hchroma, bass_pc[:, :hchroma.shape[1]], K, mel_pc, **kw)
    if mel:
        k = theory_pick(mel, chords, K)
        if k:
            log(f"Kararsız {k} melodi notası akora/tona göre seçildi")
    chk = []
    if mel and chk_in:
        try:
            log("Deşifremi kayıttaki gitar sesiyle çalıp kayıtla karşılaştırıyorum")
            chk = synth_check(mel, chk_in[0], src_bar, beats, nb, swing, evs=chk_in[1], nts=chk_in[2])
            c = CHECK.get("n", {})
            log(f"Karşılaştırma: {c.get('d', 0)} nota düzeltildi, {c.get('p', 0) + c.get('z', 0) + c.get('e', 0)} şüpheli yer işaretlendi")
        except Exception as e:  # noqa: BLE001
            log(f"Karşılaştırma yapılamadı ({e})")

    ev, prev = [], None
    for i, c in enumerate(chords):
        if c != prev and c is not None:
            ev.append({"i": i, "r": c[0], "q": c[1]})
        prev = c
    # Solo sayfasındaki tab için gitar aralığına taşınmış melodi
    def fold(m: int) -> int:  # oktav kaydırarak gitar aralığına al
        while m > GUITAR_HI:
            m -= 12
        while m < GUITAR_LO:
            m += 12
        return m

    # Solo sayfası 16'lık tam sayılarla çalışır: kesirli (triyole/32'lik) başlar en yakın 16'lığa
    solo = []
    for n in mel:
        t = int(round(n["t"]))
        if solo and solo[-1]["t"] >= t:
            continue
        solo.append({"t": t, "d": max(1, int(round(n["d"]))), "m": fold(n["m"])})
    for k in range(len(solo) - 1):
        solo[k]["d"] = max(1, min(solo[k]["d"], solo[k + 1]["t"] - solo[k]["t"]))

    if len(ev) > 1600 or nb > 400:
        log("Uyarı: kayıt çok uzun, uygulama ilk 400 ölçüyü gösterir")

    title = args.title or Path(filename or args.audio.name).stem
    doc = {
        "v": 3,
        "tv": 11,
        "kind": "akor-defteri/transcription",
        "title": title[:80],
        "K": K,
        "bpm": round(bpm),
        "nb": nb,
        "ev": ev,
        "solo": solo,
        "mel": mel,
        **({"swing": swing} if swing > 0.5 else {}),
        **({"chk": chk} if chk else {}),
        "bass": bass_notes,
        **({"tone": tone} if tone else {}),
        "src": {
            "file": filename or args.audio.name,
            "start": args.start or 0,
            "t0": round(float(beats[0]) + (args.start or 0), 3),
            "beats": [round(float(b) + (args.start or 0), 3) for b in beats],
            "stem": "auto" if stems else "mix",
        },
        "updated": int(time.time() * 1000),
    }
    names = " ".join(f"{NOTE_NAMES[e['r']]}{'' if e['q'] == 'maj' else e['q']}" for e in ev[:16])
    log(f"Ton: {NOTE_NAMES[K['t']]} {'majör' if K['m'] == 'maj' else 'minör'} · {nb} ölçü · {len(ev)} akor değişimi")
    log(f"İlk akorlar: {names}{' …' if len(ev) > 16 else ''}")
    return doc


if __name__ == "__main__":
    sys.exit(main())
