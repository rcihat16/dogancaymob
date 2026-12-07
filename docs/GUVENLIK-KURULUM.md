# Güvenlik ve yedekleme kurulumu (bilgisayardan, bir kez)

## 1. Firestore kurallarını yayınla (ÖNCELİKLİ)
Bu adım yapılana kadar veritabanı herkese açıktır.

1. Önce panelde **Kullanıcılar ve Yetkiler** ekranından babanı, ortağını ve çalışanlarını kendi e-postalarıyla ekle. Eski `patron` / `ortak` şifreli giriş artık yok.
2. Firebase Console > Firestore Database > **Rules** sekmesini aç.
3. `docs/firestore.rules` dosyasının tamamını yapıştırıp **Publish**'e bas.
4. Panele gir; siparişlerin göründüğünü kontrol et. Sorun olursa eski kurallar `firestore-eski-kurallar` yedeğindedir.

Kurallar Firebase emülatöründe 79 testle denendi (`tests/firestore-kurallar.test.js`): müşteri ve personel maliyet/kâr/gider göremez, kimse kendi rolünü değiştiremez, denetim kaydı silinemez, müşteri yalnız kodunu bildiği siparişi görür.

## 2. Otomatik günlük yedek (isteğe bağlı, önerilir)
1. Firebase Console > Proje ayarları > **Hizmet hesapları** > "Yeni özel anahtar oluştur" → bir JSON dosyası iner.
2. GitHub > depo > Settings > Secrets and variables > **Actions** > "New repository secret":
   - `FIREBASE_SERVICE_ACCOUNT`: inen JSON dosyasının tamamı
   - `YEDEK_SIFRESI`: uzun bir parola (bir yere not et)
3. Actions > "Günlük yedek" > **Run workflow** ile bir kez dene. Yedek, her gece 03:00'te alınır ve 30 gün saklanır.
   Depo herkese açık olduğu için yedek şifreli yüklenir. Açmak için: `openssl enc -d -aes-256-cbc -pbkdf2 -in yedek.json.enc -out yedek.json`

Bunu kurmasan da panelde **Kullanıcılar > Tüm Verileri Yedek Olarak İndir** ile elle yedek alabilirsin.

## 3. Firebase App Check (değerlendirme)
App Check, veritabanına yalnız senin sitenden gelen isteklerin ulaşmasını sağlar (bot ve kopya uygulamalara karşı).
- Ücretsiz plan (Spark) ile kullanılabilir; reCAPTCHA v3 site anahtarı gerekir (Google hesabıyla alınır).
- Kurulum: Firebase Console > App Check > Web uygulaması > reCAPTCHA v3 > site anahtarını bana ver; koda eklerim, önce "izleme" modunda bir hafta çalıştırırız, sorun yoksa "zorunlu" yaparız.
- Not: App Check kuralların yerine geçmez; asıl koruma 1. adımdaki kurallardır.

## 4. Fotoğraf ve dosya yükleme (Firebase Storage)
Doğrudan dosya yükleme için Firebase **Blaze** (kullandıkça öde) planı gerekir. Küçük bir atölye için aylık maliyet genellikle çok düşüktür ama kart bilgisi ister.
Açıldığında `docs/storage.rules` yayınlanır ve panelde yükleme düğmesi eklenir. O zamana kadar Proje Arşivi ve montaj fotoğrafları Google Drive bağlantısıyla çalışır; eski sürümler silinmez.

## 5. Denetim kaydı hakkında dürüst not
Panelden yapılan her kayıt, değişiklik ve silme işlemi `denetim_kaydi` koleksiyonuna sunucu saatiyle yazılır ve kurallar gereği kimse silemez.
Ancak kaydı tarayıcı yazdığı için, kurallar dışında doğrudan veritabanına erişen biri kayıt bırakmayabilir. Tam kurcalanamaz kayıt, Blaze planında sunucu fonksiyonu (Cloud Functions) gerektirir.

## V3 kurulum adımları

1. **Kuralları yayınla:** docs/firestore.rules dosyasını Firebase Console → Firestore → Rules'a yapıştırıp Publish edin (V3 koleksiyonları dahil). Yayınlanmazsa yeni koleksiyonlar test modundaki açık kurala tabi kalır.
2. **Google Analytics 4:** analytics.google.com'da mülk açın, `G-XXXX` ölçüm kimliğini site-ayarlar.js içindeki `ga4Id` alanına yazın. GA yalnız ziyaretçi çerezi onaylarsa yüklenir.
3. **Search Console:** URL ön eki mülkü olarak `https://rcihat16.github.io/dogancaymob/` ekleyin, HTML etiketi doğrulamasını seçip verilen kodu bize iletin; ardından `sitemap.xml` gönderin. (github.io proje sayfasında alan kökünde robots.txt olamaz.)
4. **Google yorum linki:** site-ayarlar.js `googleYorumLinki` alanına işletme profilinizin "yorum yaz" linkini yazın.
5. **Spam koruması:** Teklif formunda gizli alan (honeypot), alan/boyut sınırları ve sunucu saati kontrolü var; ancak sunucu tarafı hız sınırı yoktur. Gerekirse Firebase App Check (reCAPTCHA v3, ücretsiz) açılmalıdır.

## V4 kurulum adımları

1. **Kuralları yayınla:** docs/firestore.rules (başlık "v4") Firebase Console → Firestore → Rules'a yapıştırılıp Publish edilmeli. Yayınlanmadan V4 ekranları (randevu onayı, ölçü onayı, süre kilidi, gizli maliyet belgeleri) sunucu tarafında korunmaz.
2. **Muhasebe ayarı:** Panel → Muhasebe Aktarımı → "Vergi alanları": KDV oranı ve muhasebecinin istediği ek sütunlar muhasebeciyle birlikte girilir.
3. **İşçilik saat ücreti:** Panel → Süre ekranı ayarları (ayarlar_gizli/iscilik). Girilmezse fire zararı yalnız malzeme üzerinden hesaplanır.
4. **Proje sayfaları:** müşteri yazılı izin vermeden proje yayınlanamaz (kural da engeller). Google'ın görmesi için yayından sonra `python3 scripts/proje-sayfalari.py` ile statik sayfalar üretilir.
5. **Randevu formu spam koruması:** teklif formu ile aynı (honeypot, alan sınırları, sunucu saati). Sunucu tarafı hız sınırı yoktur; gerekirse App Check (ücretsiz) açılır.
6. **e-Fatura:** sistem fatura kesmez. Plan: docs/E-FATURA-ENTEGRASYON.md (sunucu ve büyük olasılıkla Blaze gerektirir, onayınız olmadan başlatılmaz).
