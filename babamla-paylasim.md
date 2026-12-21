# Akor Defteri'ni babamla paylaşmak (yalnız ikimiz)

Yol: **Tailscale** — ücretsiz, iki bilgisayarı özel bir ağda birleştirir. Uygulamayı yalnız ikiniz görürsünüz, internette herkese açık olmaz.

## Bir kez yapılacaklar
1. **Benim bilgisayarım:** https://tailscale.com/download → Windows sürümünü kur → Google hesabınla giriş yap.
2. **Babamın bilgisayarı/telefonu:** Tailscale'i kur → kendi hesabıyla giriş yap.
3. Benim bilgisayarımda Tailscale simgesi → **Share / Paylaş** (ya da https://login.tailscale.com/admin/machines → makine → *Share*) → babanın e-postasını yaz. Baban daveti kabul edince seninkini görür.
4. Tailscale'de bilgisayarının adını öğren (ör. `ata-laptop`).
5. İlk açılışta Windows "güvenlik duvarı izni" sorarsa **Özel ağlar** için izin ver.

## Her kullanımda
- Benim bilgisayarımda sunucu **dışarıya açık** çalışmalı (normal `baslat.cmd` yalnız bu bilgisayara açar). Proje klasöründe:
  `tools\transcribe\.venv\Scripts\python.exe tools\transcribe\server.py --lan`
  Bilgisayar uyku modunda olmamalı.
- Baban tarayıcıda şunu açar: `http://ata-laptop:3000` (adı kendi bilgisayarının adıyla değiştir).

## Not
- `--lan` aynı Wi-Fi'deki herkese de açar; evdeki ağ güvenliyse sorun değil.
- Bilgisayar kapalıyken açık kalması istenirse: uygulama ayrıca bir siteye (Netlify/GitHub Pages) konabilir, ama o zaman deşifre ve orijinal kaydı dinleme çalışmaz.
