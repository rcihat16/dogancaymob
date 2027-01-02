# Doğançay Mobilya – Sistem Mimarisi ve Geliştirme Yol Haritası

## Bugünkü yapı (v9)

| Dosya | Görevi |
|---|---|
| `index.html` | Kurumsal ana sayfa (hizmetler, projeler, süreç, hakkımızda, yorumlar, iletişim, sipariş takip kutusu). |
| `panel.html` | Mevcut ERP uygulaması: yetkili girişi, teklif hesaplama (gardırop, mutfak, U dolap, vestiyer, banyo, özel), sipariş havuzu, ödemeler, muhasebe/kasa, malzeme fiyatları, plaka kesim optimizasyonu, müşteri takip ekranı, "Kendin Tasarla" 2B/3B tasarım aracı. |
| `site-ayarlar.js` | Ana sayfanın telefon, WhatsApp, adres ve proje galerisi ayarları. |
| `assets/` | Logo ve görseller. |
| `docs/firestore.rules.taslak` | Firebase Authentication'a geçişte kullanılacak güvenlik kuralları taslağı. |

Veriler Google Firebase **Cloud Firestore** üzerinde tutulur:

| Koleksiyon | İçerik |
|---|---|
| `ortak_teklifler` | Her teklif/sipariş: müşteri, telefon, durum, tutarlar, ödemeler dizisi (`odemeler`), teklif formunun tam hâli (`inputState`), tasarım bilgisi. |
| `giderler` | Gider kayıtları (tür, tutar, açıklama, tarih). |
| `ayarlar/malzeme_fiyatlari` | Teklif hesaplamasında kullanılan birim fiyatlar. |
| `reviews` | Müşteri değerlendirmeleri (sipariş kimliğiyle). |

Eski linkler korunur: `…/dogancaymob/?takip=KOD` adresi otomatik olarak `panel.html?takip=KOD` adresine yönlenir.

## Sipariş aşamaları

Panelde 13 aşama kullanılır. Eski kayıtlardaki 4 durum metni ("Teklif Verildi", "Onaylandı / İmalatta", "Montaj Aşamasında", "Tamamlandı") bu listenin içinde aynen yer aldığı için mevcut veriler dönüştürülmeden çalışır.

1 Yeni Müşteri · 2 Keşif Bekliyor · 3 Ölçü Alındı · 4 Tasarım Hazırlanıyor · 5 Teklif Verildi · 6 Müşteri Onayı Bekleniyor · 7 Kaparo Alındı · 8 Üretim Planlandı · 9 Onaylandı / İmalatta · 10 Montaja Hazır · 11 Sevkiyatta · 12 Montaj Aşamasında · 13 Tamamlandı

Kasa raporunda yalnızca 7. aşama ve sonrasındaki siparişlerin fiilen alınmış ödemeleri "tahsil edilen" sayılır.

## Hedef mimari

GitHub Pages yalnızca statik dosya sunar; şifre kontrolü, yetki ve gizli hesaplamalar burada güvenli yapılamaz. Önerilen yapı, mevcut Firebase projesini büyütmektir (veri taşıma gerektirmez):

1. **Firebase Authentication** (e-posta/şifre): her çalışana ayrı hesap. Roller custom claim olarak: `yonetici`, `ortak`, `personel`, `atolye`, `izleyici`.
2. **Firestore Security Rules**: `docs/firestore.rules.taslak` – rol bazlı okuma/yazma.
3. **Cloud Functions** (sunucu tarafı): müşteri takip sorgusu, yorum ekleme, PDF üretimi, rol atama, günlük yedek.
4. **Cloud Storage**: sipariş fotoğrafları ve belgeler.
5. **Günlük otomatik yedek**: Firestore export → Cloud Storage (Blaze planı gerekir).
6. Ön yüz GitHub Pages'te kalabilir.

## Aşamalı geçiş planı (veri kaybı olmadan)

1. Firestore'un tam yedeğini al (Console → Firestore → Import/Export).
2. Firebase Authentication'ı aç, kullanıcıları ve rollerini oluştur.
3. Panel girişini Firebase Authentication'a geçir; bir süre eski ve yeni giriş birlikte çalışsın.
4. Müşteri takip ekranı için `takip_ozet` koleksiyonunu oluşturan fonksiyonu yaz, mevcut siparişler için bir kez çalıştır.
5. Güvenlik kurallarını yayına al, eski girişi kaldır.
6. CRM (müşteri profili), üretim emri, stok, gelişmiş finans modüllerini bu güvenli altyapı üzerine ekle.

## V2 modül yapısı (Aralık 2026)

Yeni ekranlar `panel.html` içine gömülmez; her biri `assets/js/v2-*.js` dosyasında `DM.modul({...})` ile kaydolur (menü düğmesi, bölüm, rol izni otomatik).

| Dosya | Ekran | Koleksiyonlar | Roller |
|---|---|---|---|
| v2-guvenlik.js | Denetim kaydı, elle yedek | denetim_kaydi | yönetici |
| v2-cekirdek.js | Ortak yardımcılar (DM) | – | – |
| v2-kontrol.js | Kontrol Merkezi | (okuma) | yönetici, ortak |
| v2-satis.js | Satış Hunisi | adaylar | yönetici, ortak, personel |
| v2-uretim-plan.js | Üretim Planı | ayarlar_ic/uretim, sipariş.uretimPlan | ekip |
| v2-montaj.js | Montaj ve Teslimat | montajlar, kalite | saha |
| v2-tedarik.js | Tedarik ve Satın Alma | tedarikciler, satin_alma, tedarikci_odemeleri | yönetici, ortak |
| v2-karlilik.js | Gerçek Maliyet / Kârlılık | gercek_maliyet | yönetici, ortak |
| v2-servis.js | Kalite, Garanti, Servis | servis_kayitlari | ekip |
| v2-siparis-dosyasi.js | Sipariş dosyası, Proje Arşivi, QR, tasarım onayı | proje_dosyalari, tasarim_onaylari | ekip / müşteri (yalnız onay) |

Yetki asıl olarak `docs/firestore.rules` ile sağlanır; menüde gizlemek yalnız kolaylıktır. Testler: `tests/firestore-kurallar.test.js` (kurallar) ve `tests/e2e/` (5 rolle gerçek tarayıcı). Kurulum adımları: `docs/GUVENLIK-KURULUM.md`.

## Branch ve yedek stratejisi

- `main`: GitHub Pages'te yayında olan sürüm.
- `yedek-2026-12-06-v8`: Geliştirme başlamadan önceki sürümün birebir yedeği. Geri dönmek için bu branch'teki `index.html` main'e geri alınabilir.
- Her geliştirme ayrı branch'te yapılır, test edilir, sonra main'e alınır.

## V3 – İşletme verimliliği ve müşteri kazanımı (Aralık 2026)

| Dosya | Ekran / işlev | Koleksiyon |
|---|---|---|
| assets/js/site-ortak.js + assets/css/site.css | Herkese açık sayfalar: teklif formu, kaynak takibi (utm/gclid/referrer), çerez onaylı GA4, mobil alt bar | talepler (yalnız create) |
| *-bursa.html (6 sayfa), sitemap.xml | SEO kategori sayfaları (scripts/seo-sayfalari.py ile üretilir) | – |
| v3-talepler.js | Web taleplerini otomatik CRM adayına çevirir, sayfa bazlı dönüşüm | talepler, adaylar |
| v3-kesif.js | Dijital keşif formu (mutfak/gardırop/banyo/TV), eksik ölçü uyarısı | kesifler |
| v3-teklif-takip.js | 2/5/10 gün takip planı, WhatsApp mesajları, dönüşüm oranları | teklif_takip |
| v3-bom.js | Parça şablonları, formüllü BOM, kesim ve üretim emrine aktarım | parca_sablonlari, bom |
| v3-ek-is.js | Tasarım kilidi, revizyon izni, ek iş + müşteri onayı | ek_isler, ek_is_maliyet (gizli), ek_is_onaylari |
| v3-uretim-kontrol.js | 7 kontrol noktası (kesim → sevkiyat) | uretim_kontrol |
| v3-fiyat-gecmisi.js | Malzeme fiyat geçmişi; yeni teklif güncel fiyat, eski teklif kendi maliyetini korur | fiyat_gecmisi |
| v3-memnuniyet.js | Teşekkür/Google yorum mesajı, fotoğraf izni, referans takibi | memnuniyet |
| v3-uretim-dosyasi.js | Tek tıkla fiyatsız kapsamlı üretim dosyası (PDF) | – |
| v3-haftalik.js | Haftalık yönetici raporu (panel + PDF) | – (okuma) |

Uzantı noktaları: `DM.sdEkSekmeler` (sipariş dosyası sekmeleri), `DM.kontrolEkGorevler` (kontrol merkezi görevleri), `durumVerisi()` (durumGecmisi kaydı).
Testler: kurallar 119 test, tests/e2e/v3.test.js 43 kontrol.

## V4 – Ticari büyüme ve üretim verimliliği (Aralık 2026)

Ortak saf hesap katmanı: `assets/js/v4-hesap.js` (tarayıcıda `window.DMH`, Node'da `require`). Birim testleri: `tests/unit/v4-hesap.test.js`.

| Dosya | Ekran / işlev | Koleksiyon | Roller |
|---|---|---|---|
| v4-is-ortaklari.js (+ site-ortak.js `?ref=`) | İş ortakları, referans kodu, katalog linki, performans | is_ortaklari | ofis |
| v4-hizli-donus.js | Yeni talebe dönüş süresi, renkli uyarı, WhatsApp şablonları | adaylar (ilkIletisim), ayarlar_ic/donus | ofis |
| randevu.html + site-randevu.js, v4-randevu.js | Keşif randevusu talebi; yalnız yönetici/ortak onaylar | randevular | herkese açık talep / ofis |
| projeler.html, proje.html, site-projeler.js, v4-projeler.js | Proje referans sayfaları (izin şartlı yayın) | projeler, projeler_ic | herkese açık okuma / ofis |
| v4-modul-kutuphanesi.js | 11 hazır modül, ölçüden parça + donanım, BOM'a aktarım | modul_kayitlari, bom | saha |
| v4-is-sureleri.js | Başlat/durdur süre ölçümü (sunucu saati, kişi başı tek açık iş) | is_sureleri, sure_kilit, ayarlar_gizli/iscilik | saha / rapor patron |
| v4-hatalar.js | Hata/fire kaydı, aylık analiz, kârlılığa fire | uretim_hatalari, hata_maliyet (gizli) | saha / maliyet patron |
| v4-parca-qr.js | Parça kodu + QR etiket, parça aşama takibi | parca_takip | ekip okur, saha yazar |
| v4-olcu-onay.js | Ölçü/kapsam özeti, değiştirilemez sürüm, müşteri onayı | olcu_surumleri, olcu_onaylari | ofis / müşteri (yalnız karar) |
| v4-muhasebe-aktarim.js | Muhasebeciye CSV / Excel CSV / PDF | ayarlar_gizli/muhasebe | yönetici, ortak |
| v4-efatura-arayuz.js | e-Fatura adaptör arayüzü taslağı (yüklenmez) | – | – |

Testler: kurallar 119 + V4 133, birim 87, `tests/e2e/v4.test.js` 139 kontrol. Hepsi Spark (ücretsiz) planında çalışır.

## Kurumsal kimlik (logo)

"Gönye D" logosu tek kaynaktan üretilir: `python3 scripts/marka/logo-uret.py` (SVG) → `node scripts/marka/png-uret.js` (PNG, PWA ikonları) → `python3 scripts/marka/ico-uret.py` (favicon.ico).
Dosyalar `assets/marka/`; kullanım kuralları `docs/marka/KILAVUZ.md`. Renkler: antrasit #202326, kırık beyaz #F5F4F0, şampanya altını #B49A70 (yalnız ince vurgu).

## V5 – Kâr koruma, saha ve planlama (Aralık 2026)

Saf hesaplar `assets/js/v5-hesap.js` (window.DMH5, Node testinde require). Ortak arayüz yardımcıları `assets/js/v5-ortak.js` (çift tıklama kilidi, bildirim, çevrimdışı şeridi, kaydedilmemiş form uyarısı). Ayrıntılı plan: `docs/V5-PLAN.md`.

| Dosya | Ekran / işlev | Koleksiyon | Roller |
|---|---|---|---|
| v5-fiyat.js | Fiyat kuralı (sürümlü), minimum satış fiyatı, yetkili onay + gerekçe, teklif rozeti | ayarlar_gizli/fiyat_kurali, fiyat_kurali_gecmis, fiyat_onaylari, fiyat_onay_maliyet, fiyat_onay_gecmisi | kural/onay patron; kesinleşme kapısı kurallarda |
| v5-alternatif.js, teklif-sunum.html | Ekonomik/Standart/Premium paketler, karşılaştırma, maliyetsiz müşteri sunumu, siparişe dönüştürme, sürüm | teklif_alternatifleri, alternatif_maliyet (gizli), teklif_surumleri, teklif_sunumlari, sunum_secimleri | ofis / müşteri yalnız seçim |
| v4-hatalar.js (V5 genişletme) | 9 hata türü, kök neden, aşama, fire / yeniden işleme maliyeti, 6 aylık eğilim | uretim_hatalari, hata_maliyet | saha / maliyet patron |
| v5-secim.js, secim.html | Malzeme kataloğu, sipariş seçimleri, yönetici onayı, müşteri görüntüleme, üretim dosyasına aktarım | malzeme_katalogu, malzeme_secimleri, secim_gecmisi, secim_sayfalari | ofis; onay patron |
| v5-saha.js | Montaj saha iş emri: ürün/oda, parça yükleme, aksesuar, montaj sırası, 8 kontrol, eksik/hasar, teslim bilgisi, yazdırma | saha_is_emirleri, saha_bildirimleri | saha; geri alma patron |
| v4-parca-qr.js (V5) | 9 aşama, istasyon okutma, kamera + elle giriş, okutma kaydı, yanlış sipariş uyarısı | parca_takip, parca_hareketleri | saha okutur; toplu/geri patron |
| v5-kapasite.js | 7 istasyon, günlük kapasite, haftalık takvim, aşım, gecikme/bloke riski, gün taşıma | ayarlar_ic/kapasite, kapasite_plan | ofis; süre tahmini patron |
| v2-servis.js (V5), servis.html | WhatsApp'tan gelen servis talebi, öncelik, atanan, ilk dönüş / çözüm süresi | servis_kayitlari | saha; müşteri yazamaz |
| v4-projeler.js, scripts/proje-sayfalari.py, scripts/seo-kontrol.py | Statik proje sayfaları (bölge, alt metin, OG), SEO denetimi | projeler | ofis |
| v5-nakit.js | 13 haftalık nakit tahmini (gerçek finanstan ayrı), senaryolar, vadesi geçmiş alacak, iptal işareti | ayarlar_gizli/nakit, nakit_plan | patron |

Uzantı kancası: `DM.uretimDosyasiEk` (üretim dosyasına bölüm ekler). Testler: `tests/firestore-kurallar-v5.test.js`, `tests/unit/v5-hesap.test.js`, `tests/e2e/v5.test.js` (MODUL=1..10), `python3 tests/seo-test.py`.

## V6 – Hızlı teklif sihirbazı

| Dosya | Ekran / işlev | Koleksiyon | Roller |
|---|---|---|---|
| v6-hizli-hesap.js (saf, `window.DMH6`) | Ölçüden (cm) modül yerleşimi (DMH.MODULLER), parça/donanım, liste fiyatı (ayarlar/malzeme_fiyatlari), maliyet (ayarlar_gizli/maliyet.kalemler; eksik kalemde oran) → V5 `fiyatHesapla` ile min/hedef fiyat | — | — |
| v6-hizli-teklif.js | 5 adımlı telefon ekranı (tür → ölçü → malzeme → fiyat → müşteri), hedef fiyatı uygula, malzeme karşılaştırma, kayıt sonrası fiyat onayı kısayolu; sihirbazla kaydedilen teklif `teklifDuzenle` ile sihirbazda açılır | ortak_teklifler (maliyetsiz, `inputState.hizli`), teklif_maliyet (yalnız patron kaydında), bom (`kaynak: hizli_teklif`; elle girilmiş BOM düzenlemede ezilmez) | ofis; maliyet/min/hedef yalnız patron |

Yeni koleksiyon ve güvenlik kuralı değişikliği yoktur. Testler: `node tests/unit/v6-hizli.test.js`, `tests/e2e/v6.test.js`.

## V7 – Atölye tablet ekranı

| Dosya | Ekran / işlev | Koleksiyon | Roller |
|---|---|---|---|
| v7-atolye-hesap.js (saf, `window.DMH7`) | Parça teslim → Montaj → Paketleme istasyonları, günün işleri, okutma kararı, ebat listesi | — | — |
| v7-ebat.js | Kesim ve bantlama dışarıda: "Ölçü Listesi" ekranı ve sipariş dosyası sekmesi (dolap + parça seçerek elle ölçü girişi, listeden etiket; ölçü listesi PDF / CSV, gönderim ve beklenen gün, eksik mesajı), gecikme görevi | bom (`dolap` alanı, `kaynak: elle`), parca_takip (`ebat`, `sonNo`) | saha listeyi yazar; gönderim ve etiket güncelleme yönetici, ortak |
| v7-siparis.js | "Elle Sipariş Yaz": çizimi ve hesabı Adeko'da yapılan işi ölçü hesabı olmadan açar (müşteri, açıklama, aşama, toplam, kaparo, teslim), kayıttan ölçü listesine geçer; `inputState.elle` kayıtları `teklifDuzenle` ile bu formda açılır | ortak_teklifler | yönetici, ortak, personel (kesin aşama yalnız yönetici, ortak) |
| v7-atolye-tablet.js | Tam ekran, büyük düğmeli ekran: okuyucu / kamera / tuş takımıyla okutma, "hepsi geldi" toplu teslimi, eksik ve hasar bildirimi | okur: kapasite_plan, parca_takip; yazar: parca_takip + parca_hareketleri (`DM.parcaAsama`), saha_bildirimleri | yönetici, ortak, personel, atölye |

`ayarlar_ic/kapasite.disKesim` (varsayılan açık): kesim, bantlama ve delik iç kapasiteye katılmaz; montaj, parçaların beklendiği günden önceye planlanmaz.

Açılış: menü, `panel.html#atolye` ya da uygulama kısayolu. Yeni koleksiyon ve güvenlik kuralı değişikliği yoktur. `DM.qrKameraAc` ortak kameradır; BarcodeDetector olmayan tarayıcıda (iPad) `vendor/jsqr.js` yüklenir. Testler: `node tests/unit/v7-atolye.test.js`, `tests/e2e/v7.test.js`.

## V8 – Günlük Kasa

| Dosya | Ekran / işlev | Koleksiyon | Roller |
|---|---|---|---|
| v8-kasa.js | Günün giren ve çıkan parası (ödeme yöntemine göre), kasada olması gereken nakit, gün sonu sayımı, hızlı gider | okur: ortak_teklifler (ödemeler), giderler; yazar: giderler, ayarlar_gizli/kasa (`acilis`, `acilisTarihi`, `sayimlar`) | yönetici, ortak |

Ayrı kasa defteri yoktur; hareketler sipariş ödemelerinden ve giderlerden okunur. Ertesi günün devri, son sayımda sayılan tutardır. Ödeme, gider ve tedarikçi ödemesinde yöntem zorunludur; tutarlar `DMH7.paraOku` ile okunur (12.500 = on iki bin beş yüz). Güvenlik kuralı değişikliği yoktur. Açılış provası testi: `tests/e2e/v8-acilis.test.js`.

## V9 – Dolap Sihirbazı (dolap.html)
- Ayrı, hafif sayfa: Firebase, dış yazı tipi ve kütüphane yüklemez. İşler, birim fiyatlar ve ayarlar yalnız tarayıcıda (`localStorage`: `dolap_isler`, `dolap_fiyat`, `dolap_ayar`, `dolap_3b`).
- `v9-dolap-hesap.js` saf hesap (parça, donanım, plaka, maliyet), `v9-dolap-ekran.js` ekran, `v9-dolap-3b.js` kütüphanesiz WebGL görünüm (isteğe bağlı), `kesim-hesap.js` panelle ortak giyotin planı.
- `v9-dolap.js` paneldeki "Dolap Sihirbazı" ekranı: aynı tarayıcıdaki işi `bom/{siparisId}` listesine ekler, alış fiyatlarını sihirbaza kopyalar. Kural ya da koleksiyon değişikliği yok.
- Testler: `node tests/unit/v9-dolap.test.js`, `tests/e2e/v9-dolap.test.js`.
