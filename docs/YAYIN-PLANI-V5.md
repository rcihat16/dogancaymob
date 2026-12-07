# V5 güvenli yayın planı

**Branch:** `claude/project-thread-q6l5q0` (canlı main `e2710a9` üzerinden, modül modül commit). **Yedek:** `yedek-2026-12-07-v4` = şu anki canlı main (`e2710a9`).
Veri dönüşümü yok. V5 yeni koleksiyonlar ve mevcut belgelere isteğe bağlı alanlar ekler (`iptal`, `secilenAlternatif`, servis kaydında `oncelik`, `kaynak`, `ilkDonus`, `cozumTarihi`, projelerde `bolge`, `ogGorsel`, `fotoAltlar`). Eski sipariş, teklif ve finans kayıtları değişmez.

## Sıra

1. **Veri yedeği:** Panel → Güvenlik → "Elle yedek al". Yayından hemen önce bir kez.
2. **Kurallar önce:** `docs/firestore.rules` (V5) → Firebase Console → Firestore → Rules → Publish.
   - V4 kuralları henüz yayınlanmadı; V5 kuralları V4'ü de içerir, tek seferde yayınlanır.
   - Eski 119 kural testi ve 133 V4 testi geçiyor.
   - Davranış değişikliği: personel ve atölye, yönetici fiyat onayı olmadan teklifi "Kaparo Alındı" ve sonrasına geçiremez. Atölye parça aşamasını yalnız okutma ile, tek tek ve ileri yönde değiştirir.
3. **Kod:** bu branch → `main` hızlı ileri birleştirme (yalnız onayınızla). Service worker `dm-v19`; telefonlar bir kez yenileyince yeni sürümü alır.
4. **İlk gün ayarları (yönetici):**
   - Fiyat Onayı ekranında hedef ve minimum kâr oranını, fire ve beklenmeyen gider payını kaydedin.
   - Kapasite ekranında istasyonların günlük dakikasını girin.
   - Nakit ekranında bu haftanın başındaki kasa + banka bakiyesini girin.
   - Malzeme kataloğuna ilk ürünleri ekleyin.
5. **Telefondan kontrol (5 dakika):**
   - Menüde yeni ekranlar: Fiyat Onayı, Alternatifler, Malzeme Seçimi, Saha İş Emri, Kapasite, Nakit (yalnız yönetici/ortak).
   - `servis.html` açılıyor, WhatsApp'a mesaj hazırlıyor.
   - Parça QR ekranında "Okut" ve "Kamera" düğmeleri var.

## Geri alma

- **Kod:** `yedek-2026-12-07-v4` (`e2710a9`) yeniden main yapılır. Veri silinmez; V5'in yeni koleksiyonları kalır, eski kod onları okumaz.
- **Kurallar:** Firebase Console → Rules → History → önceki sürüm.
- Geri alındığında dikkat: eski kodda personel fiyat onayı kapısını görmez; kurallar V5'te kalırsa onaysız kesinleştirme yine sunucuda engellenir (eski ekran bir hata uyarısı gösterir).

## Maliyet

Spark (ücretsiz) planı yeterli. Cloud Functions, Storage ve ücretli API yok. Fotoğraflar Google Drive bağlantısı olarak tutulur.
- Kamera ile QR okuma tarayıcının kendi özelliğidir (BarcodeDetector). Desteklemeyen telefonda kodu elle yazma ya da telefonun kamera uygulaması kullanılır.
- Nakit ekranı verileri yalnız açıldığında bir kez okur (canlı dinleyici yok).
- Yeni canlı dinleyiciler küçük koleksiyonları izler ve yalnız ilgili ekran açılınca başlar.
