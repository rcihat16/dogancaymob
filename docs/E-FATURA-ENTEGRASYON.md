# e-Fatura / e-Arşiv entegrasyon mimarisi (hazırlık)

> Bu sistem bugün **fatura, e-Fatura veya e-Arşiv düzenlemez.** Panelde yalnız muhasebeciye verilen
> aktarım dosyası (CSV, Excel uyumlu CSV, PDF) vardır. Bu belge, ileride gerçek bir entegrasyon
> yapılmak istenirse izlenecek yolu ve neden bugün yapılmadığını anlatır.

## Neden şimdi yok?

1. **Gizli anahtar gerekir.** GİB'e bağlı özel entegratörler (ör. çeşitli e-dönüşüm firmaları) API
   kullanıcı adı/şifre ya da imzalı token ister. Bu bilgiler tarayıcıdaki JavaScript'e yazılamaz;
   GitHub Pages yalnız statik dosya sunar.
2. **Sunucu gerekir.** Anahtarı saklayıp entegratöre isteği sunucu atmalıdır. Firebase'de bu
   Cloud Functions demektir ve **Blaze (kullandıkça öde) planı** ister. Proje şu an Spark (ücretsiz)
   planında kalmalıdır.
3. **Yasal sorumluluk.** Fatura içeriği, vergi oranları, istisnalar ve seri numaraları muhasebecinin
   ve mükellefin sorumluluğundadır. Yanlış düzenlenen e-Fatura iptal/itiraz süreci gerektirir.

## Önerilen mimari (onay verilirse)

```
Panel (tarayıcı) ──► Firestore: fatura_talepleri/{id}  (durum: 'taslak' → 'gonderilecek')
                                   │  (yalnız yönetici/ortak yazar; kural ile)
                                   ▼
            Sunucu tarafı (seçeneklerden biri):
              A) Firebase Cloud Functions (Blaze gerekir, küçük hacimde genelde ücretsiz kota içinde)
              B) Muhasebecinin / entegratörün kendi paneli (CSV ile toplu yükleme) ← bugün mümkün
              C) Ayrı küçük bir sunucu (ör. ofis bilgisayarında zamanlanmış betik)
                                   │  entegratör API anahtarı yalnız burada, ortam değişkeninde
                                   ▼
            Özel entegratör API ──► GİB
                                   │
                                   ▼
            fatura_talepleri/{id}: { durum: 'kesildi' | 'hata', ettn, belgeNo, pdfLink }
```

- Panel hiçbir zaman entegratöre doğrudan istek atmaz; yalnız `fatura_talepleri` belgesi yazar.
- Sonuç alanlarını (`ettn`, `belgeNo`, `durum: 'kesildi'`) yalnız sunucu (Admin SDK) yazar; kurallar
  istemcinin bu alanları yazmasını engeller.
- Muhasebe aktarımındaki `belge` (belge referansı) sütunu, fatura kesildiğinde `belgeNo` ile dolar.

## Hazır olan parçalar

| Parça | Yer |
|---|---|
| Satır modeli (tarih, işlem türü, müşteri, tedarikçi, tutar, yöntem, sipariş no, belge ref., vergi alanları) | `assets/js/v4-hesap.js` → `muhasebeSatirlari`, `muhasebeSutunlari` |
| Muhasebeci vergi alanları ayarı | Firestore `ayarlar_gizli/muhasebe` (yalnız yönetici/ortak) |
| Entegratör adaptör arayüzü (boş, çalışmaz) | `assets/js/v4-efatura-arayuz.js` |

## Bugün kullanılabilecek yol (B)

Muhasebe Aktarımı ekranından aylık **Excel (CSV)** dosyası alınır ve muhasebeciye gönderilir.
Muhasebeci faturaları kendi entegratör panelinden keser; fatura numaralarını isterse
giderlere/ödemelere açıklama olarak yazarsınız.

## Geçiş için gerekenler (kullanıcı onayı olmadan başlatılmaz)

1. Muhasebeci ile entegratör seçimi ve vergi alanlarının netleşmesi.
2. Blaze planına geçiş kararı (ücretli olabilir) ya da C seçeneği.
3. Entegratörün **test ortamı** ile deneme; canlıya ancak muhasebeci onayıyla geçiş.
