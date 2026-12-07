# V4 güvenli yayın planı

**Branch:** `v4` (main `ad247c3` üzerinden, 10 modül ayrı commit). **Yedek:** `yedek-2026-12-07-v3` = şu anki canlı main (`ad247c3`).
Veri dönüşümü yok: V4 yalnız yeni koleksiyonlar ve mevcut belgelere isteğe bağlı yeni alanlar ekler (`olcuOnay`, `yontem`, `isOrtagiId`, `ilkIletisim`, `donanim`). Eski kayıtlar olduğu gibi çalışır.

## Sıra

1. **Yedek (yapıldı):** `yedek-2026-12-07-v3` branch'i GitHub'da. Veri için: Panel → Güvenlik → "Elle yedek al" (JSON indirir). Yayından hemen önce bir kez alın.
2. **Kuralları önce yayınlayın:** `docs/firestore.rules` (v4) → Firebase Console → Firestore → Rules → Publish.
   - V4 kuralları eski ekranları bozmaz (119 eski kural testi aynen geçiyor). Bu yüzden kurallar kod yayınından önce gidebilir.
   - Kurallar yayınlanmadan V4 kodunu açmayın: randevu onayı, ölçü onayının değiştirilemezliği ve gizli maliyet belgeleri ancak kurallarla korunur.
3. **Kodu yayınlama:** `v4` → `main` hızlı ileri (fast-forward) birleştirme. GitHub Pages 1–2 dakikada yayınlar.
   - Service worker sürümü `dm-v17`'ye çıktı; telefonlar sayfayı bir kez yeniledikten sonra yeni sürümü alır.
4. **Telefondan kontrol (5 dakika):**
   - Panel açılıyor, Kontrol Merkezi görevleri görünüyor.
   - Menüde: İş ortakları, Dönüş, Randevular, Projeler, Modül kütüphanesi, Süre, Fire, Parça QR, Muhasebeci.
   - `randevu.html` ve `projeler.html` açılıyor.
   - Bir siparişin dosyasında "Ölçü onayı" sekmesi var.
5. **İlk hafta:** muhasebe ayarını muhasebeciyle girin. Saat ücretini girin. İlk ölçü onayını gerçek bir müşteriyle deneyin.

## Geri alma (sorun çıkarsa)

- **Kod:** main'i yedeğe döndürmek tek komuttur: `yedek-2026-12-07-v3` (`ad247c3`) yeniden yayınlanır. Veri silinmez.
  - V4'ün yazdığı yeni koleksiyonlar kalır, eski kod onları okumaz.
  - Eklenen alanlar eski ekranları etkilemez.
- **Kurallar:** Firebase Console → Rules → "History" bölümünden önceki sürüme tek tıkla dönülür.

## Maliyet

Spark (ücretsiz) planı yeterli. Cloud Functions, Storage veya ücretli API kullanılmıyor.

Okuma yükü:
- Yeni canlı dinleyiciler oturum açılınca, yalnız yetkili rollerde başlar ve küçük koleksiyonları izler (ör. ölçü onayları, randevular).
- Muhasebe aktarımı yalnız "Hazırla" ile, seçilen ayın aralığını bir kez okur.
- Küçük bir işletme hacminde günlük 50.000 okuma / 20.000 yazma ücretsiz kotasının çok altında kalması beklenir.
