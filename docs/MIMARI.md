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
