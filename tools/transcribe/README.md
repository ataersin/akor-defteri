# Deşifre aracı

Bir şarkıyı Akor Defteri transkriptine çevirir: **akorlar**, **ana melodi** (söylenen yerler + sololar) ve **bas çizgisi**.

1. **demucs** (`htdemucs_6s`) kaydı gitar, bas, davul, piyano, vokal ve diğerleri olarak ayırır.
2. **librosa** vuruşları ve tonu bulur.
3. **basic-pitch** bas kanalından bas çizgisini (her 16'lıkta en pes nota), vokal kanalından (şarkı sözlüyse) ve
   gitar kanalından melodiyi (en tiz nota) çıkarır. Söylenen ölçülerde vokal, söylenmeyenlerde (sololar) gitar kullanılır.
4. Akorlar **yarım ölçü** çözünürlükte seçilir: armoni kanallarının kroması + bas kanalının kroması (kök), Viterbi ile
   ölçü başında değişim tercih edilir, tonun kendi akorlarına küçük bir öncelik verilir. Böylece melodideki geçiş
   notaları akoru oynatmaz.
5. Çıktı `*.akor.json`: uygulamada **Transkript** sayfasında görünür; yanlış akorlar orada düzeltilir,
   **Şarkılarıma kaydet** ile Akorlar/Solo sayfalarına geçer (melodi Solo’da tab olarak çıkar).

## Kurulum (bir kez)
```powershell
powershell -ExecutionPolicy Bypass -File tools\transcribe\setup.ps1
```

## Kullanım
En kolayı uygulamadan: proje klasöründeki **`baslat.cmd`**’ye çift tıkla (ya da `npm.cmd run app`) → **Transkript** → **Şarkı yükle**.
İlerleme üstte görünür; bitince Transkriptlerim’de açılır. **▶ Kaydı dinle** orijinal kaydı çalar ve çalınan vuruşu işaretler,
**Akorları da çal** işaretliyse akorlar da kayıtla birlikte çalar (yanlışları kulakla bulmak için).

Komut satırından:
```powershell
npm run transcribe -- "kayit.mp3"
```
`-o` verilmezse sonuç uygulamanın kayıt listesine eklenir (`out/<id>.akor.json`, kaydın kopyası `uploads/`).
Seçenekler: `-o cikti.json`, `--title "Ad"`, `--start 30 --end 95` (yalnızca bir bölüm, saniye),
`--stem other` (solo gitar kanalına düşmediyse; bağlama, saz, piyano solosu için `other`/`piano`),
`--bpm 120` (tempo biliniyorsa), `--no-separate` (ayırmadan hızlı deneme), `--min-amp 0.4` (soloda daha az, daha emin nota).

İlk çalıştırmada demucs modeli (~80 MB) indirilir. Ayrılmış kanallar `cache/` içinde saklanır; aynı kayıt ikinci kez çok daha hızlı işlenir.
CPU'da ses ayırma uzun sürer (bu bilgisayarda 6 dakikalık şarkı ~10–50 dk); ayrılmış kanallar varsa geri kalanı ~2–3 dk.

## Sınırlar
- Akorlar 10 tipten seçilir (majör/minör üçlü, 7, maj7, m7, 6, m6, m7b5, dim7, 7sus4); 9/11/13 gibi renkler kulakla eklenmeli.
- Ölçü başı (1. vuruş) akor değişimlerinden tahmin edilir; 3/4 veya aksak usuller (9/8 vb.) için 4/4 varsayılır.
- Melodi ve bas tek seslidir; akor çalınan yerlerde melodiye en üst ses girer. `--start/--end` ile sadece solo bölümünü almak daha temiz sonuç verir.
