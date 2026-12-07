# Doğançay Mobilya V5 – Teknik uygulama planı

**Başlangıç:** main = `e2710a9` (V4 + Gönye D logosu, canlı). **Yedek dal:** `yedek-2026-12-07-v4` (= `e2710a9`).
**Geliştirme dalı:** `claude/project-thread-q6l5q0` (V5). main'e ve canlı siteye dokunulmaz; GitHub Pages yalnız `main`'den yayınlar.

## 1. İncelenen mimari (özet)

- `panel.html`: tek dosya ERP (teklif hesaplama, sipariş havuzu, ödemeler, kasa, kesim, takip ekranı). Firebase compat SDK 10.8, e-posta girişi.
- Modüller `assets/js/v2-*.js`, `v3-*.js`, `v4-*.js`; her biri `DM.modul({...})` ile menüye ve rol listesine kaydolur. Saf hesaplar `v4-hesap.js` (`window.DMH`, Node'da `require`).
- Roller `kullanicilar/{e-posta}.rol`: yonetici, ortak, personel, atolye, izleyici. Kural kısaltmaları: `patronlar` (yönetici+ortak), `ofis` (+personel), `saha` (+atölye), `ekip` (+izleyici).
- Sipariş `ortak_teklifler/{otomatik id}`: müşteri takip bağlantısı bu tahmin edilemez kimlikle `get` eder; listeleme yalnız ekip.
- Gizli maliyet: `teklif_maliyet`, `gercek_maliyet`, `ayarlar_gizli/*`, `hata_maliyet`, `ek_is_maliyet` → yalnız yönetici/ortak okur.
- 13 aşama; 1–6 teklif evresi, 7 "Kaparo Alındı" ve sonrası kesin sipariş. Kasa yalnız 7+ siparişlerin fiilen alınan ödemelerini sayar.
- Testler: kurallar 119 (`tests/firestore-kurallar.test.js`) + V4 133, birim 87, e2e (Playwright + gerçek SDK + emülatör).

## 2. Spark planı sınırları ve yaklaşım

Cloud Functions ve Storage yok. Bu yüzden "sunucu tarafı" kontrol = **Firestore Security Rules**:
alan beyaz listeleri, sunucu saati (`request.time`), rol kontrolü, `get/getAfter` ile çapraz belge doğrulaması, oluştur-bir-kez (değiştirilemez) kayıtlar.
Müşteriye açılan her şey ayrı, **maliyetsiz kopya** belgede tutulur; maliyet belgeleri müşteri tarafından hiç okunamaz.

## 3. Modüller, koleksiyonlar, kurallar

| # | Modül | Dosya | Yeni koleksiyon / alan | Kural özü |
|---|---|---|---|---|
| 1 | Minimum kâr koruması | v5-fiyat.js | `ayarlar_gizli/fiyat_kurali`, `fiyat_kurali_gecmis`, `fiyat_onaylari/{sip}`, `fiyat_onay_maliyet/{sip}`, `fiyat_onay_gecmisi` | Onayı yalnız yönetici/ortak yazar, kendi adıyla, sunucu saatiyle; uygun onayda satış ≥ min. fiyat ve min. fiyat kâr kuralına uyar (kural belgesinden okunur); istisna gerekçe ister. Personel/atölye fiyat onayı olmadan teklifi kesin siparişe (7+) geçiremez. Geçmiş silinemez. |
| 2 | Alternatifli teklif | v5-alternatif.js, teklif-sunum.html | `teklif_alternatifleri`, `alternatif_maliyet` (gizli), `teklif_sunumlari/{anahtar}` (maliyetsiz kopya), `sunum_secimleri/{anahtar}`, `teklif_surumleri` | Sunum belgesi alan beyaz listeli (maliyet alanı yazılamaz), müşteri yalnız anahtarla tek belgeyi okur; seçim bir kez yazılır, yalnız sunumdaki paketlerden biri. |
| 3 | Fire ve yeniden işleme | v4-hatalar.js geliştirme | `uretim_hatalari.neden`, yeni kategoriler | Kategori/aşama/neden listesi kuralla; maliyet ayrı gizli belgede. Kişi bazlı sıralama yok. |
| 4 | Malzeme seçim panosu | v5-secim.js, secim.html | `malzeme_katalogu`, `malzeme_secimleri/{sip}`, `secim_gecmisi`, `secim_sayfalari/{anahtar}` | Katalog/seçim ekip okur, ofis yazar; onay yalnız yönetici/ortak; müşteri sayfası maliyetsiz kopya, yazma yok. |
| 5 | Montaj saha iş emri | v5-saha.js | `saha_is_emirleri/{sip}`, `saha_bildirimleri` | Saha yazar, izleyici okur; "tamamlandı" ancak 8 kontrol işaretliyse; bildirimler silinmez. |
| 6 | QR parça takibi | v4-parca-qr.js geliştirme | `parca_takip` (9 aşama + modül/kalınlık/damar), `parca_hareketleri/{kod}_{aşama}` | Okutma = tek sonraki aşama; hareket kaydı kimliği sabit olduğu için tekrar okutma ikinci kayıt açamaz; önceki/yeni aşama kuralla doğrulanır. |
| 7 | Kapasite ve gecikme riski | v5-kapasite.js | `ayarlar_ic/kapasite`, `kapasite_plan/{sip}` | Süre tahminini yalnız yönetici/ortak değiştirir; gün taşıma ofis. |
| 8 | Müşteri servis talebi | servis.html, v2-servis.js geliştirme | `servis_kayitlari` yeni alanlar | Anonim yazma **açılmaz**: müşteri WhatsApp ile başvurur, personel panelde kaydı açar. |
| 9 | Proje sayfaları ve SEO | scripts/proje-sayfalari.py, scripts/seo-kontrol.py | `projeler.bolge` | Statik HTML; canonical, OG, JSON-LD, alt metin; yinelenen başlık ve kırık bağlantı denetimi. |
| 10 | 13 haftalık nakit tahmini | v5-nakit.js | `ayarlar_gizli/nakit`, `nakit_plan` | Yalnız yönetici/ortak. Tahmin hiçbir rapora yazılmaz; gerçekleşen yalnız alınmış ödemeler. |

Ortak saf hesap katmanı: `assets/js/v5-hesap.js` (`window.DMH5`), birim testleri `tests/unit/v5-hesap.test.js`.

## 4. Geriye uyumluluk

- Veri dönüşümü yok. Eski siparişler, teklifler, `teklif_maliyet` ve finans geçmişi değiştirilmez.
- Eski parça aşama anahtarları korunur (`bekliyor, kesildi, bantlandi, delindi, kontrol, paket`); araya `bant_bekliyor, delik_bekliyor, montaj_bekliyor` eklenir.
- Eski hata kategorileri geçerli kalır; yeniler eklenir.

## 5. Test planı

Her modül için: normal kullanım, yanlış veri, yetki, mükerrer işlem, mobil (390 px yatay taşma yok), Firestore kural testi, eski modüllerle entegrasyon.
Dosyalar: `tests/firestore-kurallar-v5.test.js`, `tests/unit/v5-hesap.test.js`, `tests/e2e/v5.test.js`. Eski 119 test olduğu gibi korunur.

## 6. Yayın

Canlıya geçiş yalnız açık onayla: önce kurallar (Firebase Console → Publish), sonra dal → main.
