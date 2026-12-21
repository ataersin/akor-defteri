"""Gitar modelinin (hf guitar-fl) notalarından deşifreye öneri: model bir sesi duyuyor ama deşifrede yoksa doc.chk'e k='g' eklenir.
Deşifreye dokunulmaz; kullanıcı büyüteçte dinleyip kabul eder.
Kullanım: python hf_suggest.py <doc_id> <cache_key> [kanal,kanal]  (kanal verilirse yalnız onun önerileri EKLENİR, eskiler — kullanıcının yoksaydıkları dahil — korunur)   (cache/<key>/hfg_<kanal>.npz + mel_mv.json içindeki ölçü kanalları sb)
Ayıklama: aynı perde aynı yerde zaten var / deşifredeki notanın akor sesi (ch) / deşifrede de duyulan üst sesin altındaki iç ses (eşlik) /
uzun tutulan aynı perdenin içindeki yeniden basış (tekrar şikâyeti) / çok kısa (<50 ms) notalar."""
import sys, json, numpy as np
from pathlib import Path

doc_id, key = sys.argv[1], sys.argv[2]
ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None
d = Path('cache') / key
f = Path('out') / f'{doc_id}.akor.json'
doc = json.loads(f.read_text(encoding='utf-8'))
sb = json.loads((d / 'mel_mv.json').read_text(encoding='utf-8'))['sb']
B = np.array(doc['src']['beats']); idx = np.arange(len(B)); nb = doc['nb']
t16 = lambda s: float(np.interp(s, B, idx)) * 4
mel = doc['mel']
H = {}
for s in (ONLY or ('guitar', 'other')):
    p = d / f'hfg_{s}.npz'
    if p.exists(): H[s] = np.load(p)['ev']

def sounding(q):
    return [n for n in mel if n['t'] - 0.25 <= q < n['t'] + n['d']]

out = []
for s, E in H.items():
    for a, o, p, v in E:
        p = int(p); q = t16(a); b = int(q // 16)
        if b < 0 or b >= nb or sb[b] != s or o - a < 0.05: continue
        if any(n['m'] == p and abs(n['t'] - q) <= 0.75 for n in mel): continue          # zaten var
        snd = sounding(q)
        if any(p in (n.get('ch') or []) for n in snd): continue                          # akor sesi
        top = [n for n in snd if any(int(e[2]) == n['m'] and abs(t16(e[0]) - n['t']) <= 0.75 for e in E)]
        if any(p < n['m'] for n in top): continue                                        # ortak duyulan melodinin altında: eşlik
        if any(n['m'] == p and n['t'] < q < n['t'] + n['d'] for n in snd): continue      # tutulan sesin yeniden basılışı
        out.append({'t': round(q * 3) / 3 if abs(q * 3 - round(q * 3)) < 0.15 and abs(q - round(q)) > 0.2 else round(q * 2) / 2, 'm': p, 'k': 'g'})
# aynı yere iki öneri olmasın
seen, res = set(), []
for x in sorted(out, key=lambda x: x['t']):
    k = (round(x['t'], 2), x['m'])
    if k not in seen: seen.add(k); res.append(x)
old = [x for x in doc.get('chk', []) if ONLY or x.get('k') != 'g']
doc['chk'] = sorted(old + res, key=lambda x: x['t'])
f.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('kanallar', list(H), 'öneri', len(res), 'vuruş', len({int(x['t'] // 4) for x in res}), 'toplam chk', len(doc['chk']))
