"""Akor Defteri yerel sunucusu: uygulamayı sunar + uygulamadan yüklenen ses kaydını deşifre eder.

  npm run app            → http://localhost:3000
  (ya da) tools/transcribe/.venv/Scripts/python tools/transcribe/server.py [--port 3000] [--lan]

API:
  POST /api/transcribe?name=<dosya adı>   gövde: ham ses baytları   → {"id": ...}
  GET  /api/jobs/<id>                                              → {"status","stage","frac","elapsed","stage_elapsed","doc"?,"error"?}
  GET  /api/songs                                                  → bu bilgisayarda çözülmüş kayıtlar
  GET  /api/songs/<id>                                             → şarkı belgesi
  POST /api/songs/<id>   gövde: JSON {ev,title,K,nb,bpm}           → transkriptteki düzeltmeleri kaydet
  GET  /api/stem/<id>/<kanal>                                       → ayrılmış kanal (bas, gitar…; kulakla kontrol)
  GET  /api/audio/<id>                                             → orijinal kayıt (Range destekli)
  GET  /api/health                                                 → {"ok": true}
İşler sırayla (tek tek) çalışır; ağır iş olduğu için aynı anda ikisi çalıştırılmaz.
"""
from __future__ import annotations

import argparse
import functools
import hashlib
import json
import queue
import re
import sys
import threading
import time
import traceback
import uuid
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
UPLOADS = HERE / "uploads"
OUT = HERE / "out"
MAX_BYTES = 200 * 1024 * 1024
AUDIO_EXT = {".mp3", ".wav", ".m4a", ".flac", ".ogg", ".aac", ".aiff", ".aif", ".wma", ".opus"}

sys.path.insert(0, str(HERE))
import transcribe as T  # noqa: E402

JOBS: dict[str, dict] = {}
LOCK = threading.Lock()
Q: "queue.Queue[str]" = queue.Queue()


def worker() -> None:
    while True:
        jid = Q.get()
        job = JOBS[jid]

        def hook(msg: str, frac: float | None, job=job) -> None:
            with LOCK:
                if msg != job["stage"]:
                    job["stage_t"] = time.time()
                job["stage"], job["frac"] = msg, (frac or 0.0)

        T.HOOKS[:] = [hook]
        with LOCK:
            job.update(status="running", stage="Kayıt yükleniyor", frac=0.0, stage_t=time.time(), started=time.time())
        try:
            doc = T.transcribe(job["path"], filename=job["name"])
            save_doc(jid, doc)
            with LOCK:
                job.update(status="done", stage="Bitti", frac=1.0, doc=doc, finished=time.time())
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            with LOCK:
                job.update(status="error", error=str(e) or e.__class__.__name__, finished=time.time())
        finally:
            T.HOOKS[:] = []


def save_doc(jid: str, doc: dict) -> None:
    doc.setdefault("src", {}).update(id=jid, audio=f"/api/audio/{jid}")
    OUT.mkdir(exist_ok=True)
    (OUT / f"{jid}.akor.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def audio_path(jid: str) -> Path | None:
    for f in UPLOADS.glob(f"{jid}.*"):
        if f.suffix.lower() in AUDIO_EXT:
            return f
    return None


_KEYS: dict[str, str] = {}


def stem_path(jid: str, name: str) -> Path | None:
    """Deşifrenin ayrılmış kanalı (cache/<anahtar>/[mvsep/]<ad>.wav) — kulakla kontrol için (ör. yalnız bas)."""
    a = audio_path(jid)
    if a is None:
        return None
    if jid not in _KEYS:
        _KEYS[jid] = hashlib.sha1(a.read_bytes()).hexdigest()[:12]
    try:
        d = json.loads((OUT / f"{jid}.akor.json").read_text(encoding="utf-8"))
        st = (d.get("src") or {}).get("stem")
        s0 = int((d.get("src") or {}).get("start") or 0)
    except Exception:  # noqa: BLE001
        st, s0 = None, 0
    for k in (f"{_KEYS[jid]}_{s0}_0", f"{_KEYS[jid]}_0_0"):
        base = HERE / "cache" / k
        for f in ([base / "mvsep" / f"{name}.wav"] if st == "mvsep" else []) + [base / f"{name}.wav"]:
            if f.exists():
                return f
    return None


AUDIO_TYPES = {".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".aac": "audio/aac", ".flac": "audio/flac",
               ".ogg": "audio/ogg", ".opus": "audio/ogg", ".aiff": "audio/aiff", ".aif": "audio/aiff", ".wma": "audio/x-ms-wma"}



def clean_notes(a):
    """Elle düzeltilen nota listesini doğrula: {t,d,m[,v,a,ch]}."""
    if not isinstance(a, list) or len(a) > 20000:
        return None
    out = []
    for e in a:
        if not isinstance(e, dict):
            return None
        try:
            t, d, m = round(float(e["t"]), 3), round(float(e["d"]), 3), int(e["m"])
        except (KeyError, TypeError, ValueError):
            return None
        if not (0 <= t < 6400 and 0.25 <= d <= 64 and 16 <= m <= 108):
            return None
        n = {"t": t, "d": d, "m": m}
        if isinstance(e.get("v"), (int, float)) and 0 <= e["v"] <= 1:
            n["v"] = round(float(e["v"]), 2)
        if e.get("a") in ("h", "p", "s"):
            n["a"] = e["a"]
        if isinstance(e.get("ch"), list):
            ch = [int(x) for x in e["ch"][:4] if isinstance(x, (int, float)) and 16 <= x < m]
            if ch:
                n["ch"] = ch
        out.append(n)
    return sorted(out, key=lambda n: n["t"])

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):  # yalnızca API isteklerini yaz
        if "/api/" in (self.path or "") and "/api/jobs/" not in self.path:
            super().log_message(fmt, *args)

    def _json(self, code: int, obj) -> None:
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/api/health":
            return self._json(200, {"ok": True})
        if u.path == "/api/songs":
            out = []
            for f in sorted(OUT.glob("*.akor.json"), key=lambda p: p.stat().st_mtime, reverse=True):
                try:
                    d = json.loads(f.read_text(encoding="utf-8"))
                except Exception:  # noqa: BLE001
                    continue
                jid = f.name.split(".")[0]
                out.append({"id": jid, "title": d.get("title"), "K": d.get("K"), "nb": d.get("nb"),
                            "file": (d.get("src") or {}).get("file"), "audio": audio_path(jid) is not None,
                            "tv": d.get("tv", 1), "mel": len(d.get("mel") or d.get("solo") or []), "bass": len(d.get("bass") or []),
                            "chords": len(d.get("ev") or []), "updated": d.get("updated")})
            return self._json(200, out)
        m = re.fullmatch(r"/api/songs/([0-9a-f]{12})", u.path)
        if m:
            f = OUT / f"{m.group(1)}.akor.json"
            if not f.exists():
                return self._json(404, {"error": "yok"})
            return self._json(200, json.loads(f.read_text(encoding="utf-8")))
        m = re.fullmatch(r"/api/audio/([0-9a-f]{12})", u.path)
        if m:
            return self._audio(m.group(1))
        m = re.fullmatch(r"/api/stem/([0-9a-f]{12})/(bass|guitar|other|piano|vocals|drums)", u.path)
        if m:
            return self._audio(m.group(1), stem_path(m.group(1), m.group(2)))
        m = re.fullmatch(r"/api/jobs/([0-9a-f]{12})", u.path)
        if m:
            jid = m.group(1)
            with LOCK:
                job = JOBS.get(jid)
                if job is None:
                    f = OUT / f"{jid}.akor.json"
                    if f.exists():  # sunucu yeniden başladıysa sonuç diskte
                        return self._json(200, {"status": "done", "doc": json.loads(f.read_text(encoding="utf-8"))})
                    return self._json(404, {"status": "missing", "error": "Bu iş bulunamadı (sunucu yeniden başlamış olabilir)."})
                now = time.time()
                out = {k: job.get(k) for k in ("status", "stage", "frac", "error", "name")}
                out["elapsed"] = round(now - job.get("started", now))
                out["stage_elapsed"] = round(now - job.get("stage_t", now))
                out["ahead"] = sum(1 for j in JOBS.values() if j["status"] == "queued" and j["t"] < job["t"])
                if job["status"] == "done":
                    out["doc"] = job["doc"]
            return self._json(200, out)
        if u.path.startswith("/api/"):
            return self._json(404, {"error": "yok"})
        return super().do_GET()

    def _audio(self, jid: str, f: Path | None = None):
        f = f if f is not None else audio_path(jid)
        if f is None:
            return self._json(404, {"error": "Kayıt bu bilgisayarda yok."})
        size = f.stat().st_size
        a, b = 0, size - 1
        rng = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", "") or "")
        if rng and (rng.group(1) or rng.group(2)):
            if rng.group(1):
                a = int(rng.group(1))
                b = int(rng.group(2)) if rng.group(2) else size - 1
            else:
                a = max(0, size - int(rng.group(2)))
            b = min(b, size - 1)
            if a > b:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.end_headers()
                return
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {a}-{b}/{size}")
        else:
            self.send_response(200)
        self.send_header("Content-Type", AUDIO_TYPES.get(f.suffix.lower(), "application/octet-stream"))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(b - a + 1))
        self.end_headers()
        with open(f, "rb") as fh:
            fh.seek(a)
            left = b - a + 1
            try:
                while left > 0:
                    chunk = fh.read(min(1 << 16, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
            except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
                pass

    def _save_song(self, jid: str):
        """Transkriptte elle yapılan düzeltmeleri (akorlar, ad, ton) diske yazar; kayıt bilgisi (src) korunur."""
        f = OUT / f"{jid}.akor.json"
        if not f.exists():
            return self._json(404, {"error": "yok"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            n = 0
        if n <= 0 or n > 8 * 1024 * 1024:
            return self._json(400, {"error": "geçersiz boyut"})
        try:
            new = json.loads(self.rfile.read(n).decode("utf-8"))
        except Exception:  # noqa: BLE001
            return self._json(400, {"error": "JSON okunamadı"})
        if not isinstance(new, dict) or not any(isinstance(new.get(k), list) for k in ("ev", "mel", "bass", "chk")):
            return self._json(400, {"error": "şarkı belgesi değil"})
        old = json.loads(f.read_text(encoding="utf-8"))
        for k in ("ev", "title", "K", "nb", "bpm", "edited"):
            if k in new:
                old[k] = new[k]
        for k in ("mel", "bass"):  # elle düzeltilmiş notalar
            if k in new:
                notes = clean_notes(new[k])
                if notes is None:
                    return self._json(400, {"error": f"{k} notaları geçersiz"})
                old[k] = notes
                old["edited_" + k] = True
        if isinstance(new.get("chk"), list):  # kontrol önerileri (kullanıcı uyguladıkça/yoksaydıkça azalır)
            old["chk"] = [{"t": float(x["t"]), "m": int(x["m"]), "k": str(x["k"])[:1]} for x in new["chk"][:2000]
                          if isinstance(x, dict) and isinstance(x.get("t"), (int, float)) and isinstance(x.get("m"), int)
                          and 0 <= x["t"] < 100000 and 0 <= x["m"] < 128 and x.get("k") in ("p", "e", "z", "d", "g")]
        old["updated"] = int(time.time() * 1000)
        f.write_text(json.dumps(old, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        return self._json(200, {"ok": True, "updated": old["updated"]})

    def do_POST(self):
        u = urlparse(self.path)
        m = re.fullmatch(r"/api/songs/([0-9a-f]{12})", u.path)
        if m:
            return self._save_song(m.group(1))
        if u.path != "/api/transcribe":
            return self._json(404, {"error": "yok"})
        name = unquote(parse_qs(u.query).get("name", ["kayit.mp3"])[0])[:120]
        name = re.sub(r'[\\/:*?"<>|\x00-\x1f]', "_", name) or "kayit.mp3"
        ext = Path(name).suffix.lower()
        if ext not in AUDIO_EXT:
            return self._json(400, {"error": "Bu bir ses dosyası değil (mp3, wav, m4a, flac, ogg…)."})
        try:
            n = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            n = 0
        if n <= 0:
            return self._json(400, {"error": "Dosya boş."})
        if n > MAX_BYTES:
            return self._json(413, {"error": "Dosya çok büyük (en fazla 200 MB)."})
        jid = uuid.uuid4().hex[:12]
        UPLOADS.mkdir(exist_ok=True)
        path = UPLOADS / f"{jid}{ext}"
        left = n
        with open(path, "wb") as f:
            while left > 0:
                chunk = self.rfile.read(min(1 << 20, left))
                if not chunk:
                    break
                f.write(chunk)
                left -= len(chunk)
        if left:
            path.unlink(missing_ok=True)
            return self._json(400, {"error": "Yükleme yarıda kesildi."})
        with LOCK:
            JOBS[jid] = {"status": "queued", "stage": "Sırada", "frac": 0.0, "name": name, "path": path,
                         "t": time.time(), "log": []}
        Q.put(jid)
        print(f"[{time.strftime('%H:%M:%S')}] Yeni kayıt: {name} ({n / 1e6:.1f} MB) → iş {jid}", flush=True)
        return self._json(200, {"id": jid})


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=3000)
    ap.add_argument("--lan", action="store_true", help="aynı Wi-Fi'deki telefondan erişime aç (0.0.0.0)")
    ap.add_argument("--ac", action="store_true", help="sunucu hazır olunca tarayıcıda aç (baslat.cmd)")
    a = ap.parse_args()
    OUT.mkdir(exist_ok=True)
    threading.Thread(target=worker, daemon=True).start()
    host = "0.0.0.0" if a.lan else "127.0.0.1"
    srv = ThreadingHTTPServer((host, a.port), functools.partial(Handler, directory=str(ROOT)))
    print(f"Akor Defteri: http://localhost:{a.port}  (kayıt deşifresi açık)", flush=True)
    if a.lan:
        print("Uyarı: aynı ağdaki herkes bu sunucuya erişebilir.", flush=True)
    if a.ac:  # tarayıcı ancak sunucu dinlemeye başlayınca açılır (yavaş bilgisayarda sayfa boş/erişilemez açılmasın)
        import webbrowser
        threading.Timer(0.3, webbrowser.open, (f"http://localhost:{a.port}",)).start()
    srv.serve_forever()


if __name__ == "__main__":
    main()
