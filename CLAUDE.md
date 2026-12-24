# Akor Defteri — proje notları (Claude için)

Ata'nın caz gitar çalışma ve beste uygulaması. Arayüz dili **Türkçe**; kullanıcıyla Türkçe konuş.
Kullanıcı telefondan ve bilgisayardan kullanıyor: her değişiklik 380 px genişlikte de düzgün görünmeli.

## Çalıştırma
- **`baslat.cmd`** (çift tıkla) ya da `npm.cmd run app` → http://localhost:3000 — Python sunucusu (`tools/transcribe/server.py`): uygulamayı sunar + Transkript sayfasından yüklenen şarkıyı deşifre eder, orijinal kaydı çalar (`/api/audio/<id>`), transkriptleri listeler/kaydeder (`/api/songs`). Önce bir kez `tools/transcribe/setup.ps1`.
  Kullanıcının PowerShell’i `npm run …` (npm.ps1) betiğini engelliyor; yürütme ilkesini değiştirme, `baslat.cmd` / `npm.cmd` kullan.
- `npm run dev` → yalnızca statik sunucu (deşifre ve kayıt dinleme yok).
- Dosyayı çift tıklayarak açmak yetmez (`fetch` ile ses örnekleri yükleniyor).
- **Başkasına vermek** (ör. babası, kendi bilgisayarında): `py -3 tools/paketle.py` → `paket/AkorDefteri.zip` (yalnız program + `ORNEK` şarkılar). Karşı taraf `kur.cmd` (bir kez), sonra `baslat.cmd`; anlatımı `KURULUM.md`. Program değişince zip yeniden üretilmeli. Herkese açık GitHub (https://github.com/ataersin/akor-defteri, `gh` kurulu): `py -3 tools/paketle.py --acik` (telifli şarkı yok) → yeni sürüm `gh release create vX paket/AkorDefteri-acik.zip`; Yiğidim'li zip yalnız Drive ile babasına.
- Derleme adımı yok: düz HTML + CSS + klasik `<script>` dosyaları.

## Mimari
Tüm JS dosyaları sırayla yüklenen klasik scriptler; aynı global kapsamı paylaşırlar. **Yükleme sırası önemli** (index.html’deki sıra):
| Dosya | İçerik |
|---|---|
| `js/data.js` | Notalar, akor tipleri `Q` (aralıklar, gitar şekilleri E/A/D telinden, dizi), 20 caz standardı `STD`, `parseChart`, voicing üretimi, derece (`roman`), fonksiyon (`func`) |
| `js/audio.js` | Ses motoru: ton ön ayarları `TP`, efekt zinciri, Karplus-Strong sentez, gerçek gitar örnekleri (`samples/`), `makeIR` oda yankısı (ilk yansımalar + tizi önce sönen kuyruk; `IRF` gerçek oda kaydı yüklenirse o) |
| `js/band.js` | İfadeli nota çalma `note` (tuşe → ses rengi, `humT`, `sampleRR`), `strum`, kontrbas `bassNote`/`bassBuf`/`bassSus`, ritim grubu `band` — ayrıntı: skill `arayuz-ayrintilari` |
| `js/core.js` | Şarkı modeli (`song().B` = ölçüler × 4 vuruş), porte çizimi, Akorlar sayfası, öneriler (`sug`, `approach`, `subs`), kayıt (localStorage + claude.ai db) |
| `js/ai.js` | “Claude’a sor” (yalnızca claude.ai içinde çalışır, `window.claude`) |
| `js/solo.js` | Solo sayfası: sap görseli, tarzlar (`genMix`, `genBenson`, `genMiles`, `genAcid`, `genBlues`), parmaklama, artikülasyon, ritimli tab |
| `js/notation.js` | `scoreRow`: bas/melodi için nota (sol/fa anahtarı, bir oktav yukarı yazım, orantılı yerleşim, sap+bayrak) + tab (gitar 6 tel `finger`, bas 4 tel `fingerBass`) |
| `js/layers.js` | Katmanlar: `walkBass`, `guideLine`, `chordGrid`, `scorePH`, sentez çalar `synthPlay`/`synthStop` (`SY`, `melNote`, kayıttaki `beats`, `rate`, `swing`), `follow` — ayrıntı: skill `arayuz-ayrintilari` |
| `js/transcription.js` | Transkript sayfası: kırmızı çizgi `TR.now`, `trSyn`/`trOrig`/`trCompare`, büyüteç `#trzoom` (`trZoom`, `zmAct`, `trNe` → `POST /api/songs/<id>`), akor düzeltme `#tred`, şüpheli yerler `chk`, PDF `trPDF` — ayrıntı: skill `arayuz-ayrintilari` |
| `js/transport.js` | **Ortak çalma çubuğu** `#tbar`/`#tbar2` (kaynak, kanal `#tstem`, katmanlar, Tempo/Hız/Swing), bağdaştırıcılar `tbPage`/`tbPos`/`tbPlay`/`tbStopAll`/`tbSeek`/`tbSync`, döngü `TB.loop` — ayrıntı: skill `arayuz-ayrintilari` |
| `js/pianoview.js` | Büyüteçte piyano-tutorial görünümü (`PK`, `#pkc`, `#pkn`, `pkLoop`) — ayrıntı: skill `arayuz-ayrintilari` |
| `js/fretboard-input.js` | Sapa basarak akor girme ve akor tanıma (`identify`) |
| `js/guide.js` | Kılavuz: armoni analizi (`analyze`: ii–V–I, subV, backdoor, ton merkezleri), nota kağıdı görünümü |
| `js/guide-map.js` | Kılavuz’un renkli yol haritası ve “adım adım” kartları |
| `js/keys.js` | Boşluk: çalan her şeyi durdur / kaldığı yerden devam (`RESUME`); hızlı çift boşluk: baştan (döngü varsa döngü başından) çal (`restartAny`); çift tık: ölçü/nota/akor üstündeyse oradan çal — hepsi `tbPlay`/`tbStopAll` ile, ▶ ile aynı davranış |
| `js/config.js` | Supabase adresi + anon anahtar (boşsa yalnızca localStorage) |
| `js/cloud.js` | Supabase: e-posta bağlantısıyla giriş, `supaDB` adaptörü (claude.ai db arayüzünün aynısı) |
| `js/init.js` | Başlangıç, `cloudSync` (bulut ↔ cihaz eşitleme, silme işaretleri `deleted:true`) |

Sayfalar hash ile: `#akorlar`, `#solo`, `#kilavuz`, `#transkript` (`route()` solo.js’te). Menü (`#drawer`) 1000 px’ten genişte solda sabit, dar ekranda ☰ ile açılır; üst sekmeler gizli (`.tabs{display:none}`). Menü grupları: Şarkılarım, Deşifreler, Standartlar (dokun → Kılavuz; kendi kopyası Kılavuz’daki tek “Şarkılarıma al →” düğmesiyle `stdOpenCopy`, aynı kopyayı yeniden açar; menüde “+ Şarkılarıma” düğmeleri yok, Şarkılarım’da olanlar “✓”).
Gece modu: menüde “Görünüm” (`#theme`, `localStorage.akorTema`, `html[data-theme]`; renkler `light-dark()` ile app.css’te). Gitar sesi yalnız menüde (`#tone3`). Yazı tipi her yerde Times New Roman (kullanıcı el yazısı fontu istemedi).
**Arayüz kuralları** (kullanıcı: “farklı tuşların aynı işlevi olmasın, ekran çok kalabalık, daha mouse ile akan kontroller”): her sayfada tek çalma çubuğu (transport.js) — sayfalara ayrı ▶/■ düğmesi ekleme; uzun açıklama metinleri `.help` (yalnız “?” ile görünür); fareyle sürükleme/tekerlek tercih edilir, dokunmatikte de çalışmalı (pointer olayları; `#move` “Taşı” yalnız dokunmatikte). Telefonda yapışkan kısım tek satır (~57 px), ayarlar altında kayar.
Akorlar’da ▶ yalnızca gitar akorlarını çalar + başta 4 “tak” sayım (kullanıcı bas/davul istemedi; `band(...,{bass:false,drums:false})`, bas+davul yalnızca Solo sayfasında); konum `APOS` (çubuktaki sürgü), ölçüye çift tık oradan çalar. Solo’da ▶ seçili fikri (yoksa ilkini) çalar; kartlardaki ▶ çalanda ■ olur (`renderPHQ`, `soloPlaying`). Kılavuz’da “▶ Bu kısmı çal” `gplay(i0,{to})` ile, çubuktan durdurulur. Transkript’te ▶ çubukta seçili kaynağı çalar: Deşifre (çıkarılan akor/bas/melodi sentezle), Orijinal (kayıt ya da seçili kanalı), ⇄ Karşılaştır. **PDF**: Transkript’te `#trpdf` (Lead sheet = akor adları + melodi notası, tab kırpılır; Melodi nota+tab; Bas nota+tab) → `trPDF` gizli iframe’de A4 sayfa + yazdırma penceresi (“PDF olarak kaydet”), açık renkler. Kılavuz’da Akorlar/Bas/Melodi bölümleri: bas ve melodi üretilir (yürüyen bas, kılavuz sesler) — standartların bestelenmiş melodileri telifli, uygulamaya yazılmaz.
“Çal” uzun şarkıda tüm şarkıyı birden kurunca sayfa donuyordu: `band(CHB,t0,bd,{from,to,st})` ile 4’er vuruş, ~2 sn önden kurulur.

Şarkı belgesi (`toDoc`): `{id,title,K:{t,m},ev:[{i,r,q,f?}],nb,updated,v:3}` + isteğe bağlı `solo:[{t,d,m}]` (16’lık tam sayı, şarkı başından; gitar aralığında), `mel`, `bass` (aynı biçim, gerçek perdede; `mel`de t/d kesirli olabilir — triyole 0.667, 32’lik 0.5 — ve nota `a:'h'|'p'|'s'` (hammer/pull/slide) ile `ch:[alt sesler]` (gitaristin melodiyle bastığı akor; melodide gösterilir, akor sesiyle çalar) taşıyabilir), `bpm`, `src:{file,stem,id,audio,beats}` (`beats`: her vuruşun kayıttaki saniyesi).
Kayıtlar diskte: `tools/transcribe/out/<id>.akor.json` + `tools/transcribe/uploads/<id>.mp3`.

## Deşifre aracı (`tools/transcribe/`)
Python 3.11 venv (`setup.ps1`), CPU torch. demucs htdemucs_6s → librosa vuruş → basic-pitch + kendi perde takibi → `*.akor.json` (`tv:10`/`tv:11`). Ayrıntılı geçmiş, kararlar ve kullanıcı şikâyetleri: **skill `desifre`** (deşifre koduna dokunmadan önce oku) ve `tools/transcribe/README.md`. Makine zayıf (2 çekirdek, 3.8 GB RAM): bellek tasarrufuna dikkat.

## Bilinen sınırlar / yapılacaklar
1. **Bulut kayıt** Supabase ile hazır (`supabase/schema.sql`, `js/config.js`); proje açılıp anahtarlar girilmeli. Telefondan girmek için uygulamanın bir adreste yayınlanması da gerekir (ör. GitHub Pages/Netlify); Supabase’te Auth → URL Configuration’a o adres eklenmeli.
   **“Claude’a sor”** hâlâ yalnızca claude.ai içinde çalışır; burada küçük bir backend (Anthropic API anahtarı sunucuda) gerekir.
2. **Deşifre**: akorlar 10 tipte, 4/4 varsayımı, melodi/bas tek sesli; ölçü başı bazen kayabilir (ilk akor 3. vuruşta çıkabiliyor). Geliştirme fikirleri: akorları 9/11/13’e zenginleştirme, kayıtla senkron çalma (`src.t0`), aksak usuller.
3. Mikrofon: akort aleti, çalınan akoru tanıma (artifact’te yasaktı, burada mümkün).
4. Ses: archtop + kontrbas katmanlı örnekleri eklendi; piyano (ör. Salamander) henüz yok.

## Ses örnekleri (`samples/`)
- `archtop/` Karoryfer Shinyguitar (CC0), manyetik kanal, `<midi>_v<1-4>_r<1-2>.mp3` (17 nota, 3 yarım seste bir); `kontrbas/` Karoryfer Meatbass pizzicato (CC0), 14 nota A0–C4. Dosyalar aynı RMS’e getirildi: güç uygulamadan (`LAYG`, `BLAYG` band.js), renk katmandan (`sampleLay`: vel≈vn·80 → ≤32/≤64/≤96/üstü). `SML` (audio.js) not listesi + çözme hızı (32/22 kHz, bellek için). Varsayılan ton `sarch` (archtop); `akorTon3` (eski `akorTon2`=swes → sarch). Kontrbas ilk bas notasında/çalmada yüklenir, gelene kadar KS bas.
- `ir/ruby-room.wav` Voxengo (dosya değiştirilmeden, lisans `ir/voxengo-license.txt` yanında tutulmalı).
- `electric/`, `nylon/` tonejs-instruments (MIT), tek katman.

## Kurallar
- Sıfır bağımlılık tercih ediliyor; kütüphane eklenecekse CDN’den sabit sürümle veya npm + basit bir bundler ile.
- Müzik teorisi doğruluğu önemli: yeni akor şekli eklerken her basışın gerçekten o akorun notalarını verdiğini test et (data.js’deki `Q[...].E/A/D` ofsetleri, kök telinin perdesine göre).
- Kullanıcıya teknik jargon yerine müzikal sonucu anlat.
