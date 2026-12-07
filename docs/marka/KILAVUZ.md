# Doğançay Mobilya – logo kullanım kılavuzu

## Sembol: "Gönye D"

D harfi, köşeleri 45° pahlı bir panel profili olarak çizilir. Her yerde aynı et kalınlığı vardır (19 birim, 100 birimlik ızgarada).
Sol köşelerdeki iki ince boşluk, iki parçanın 45° gönye ile birleşmesini anlatır. Bu, ölçülü ve hassas üretimin işaretidir.
Hazır ikon, dolap resmi, alet ya da çatı kullanılmaz.

## Renkler

| Ad | Kod | Kullanım |
|---|---|---|
| Koyu antrasit | `#202326` | Ana renk: sembol ve DOĞANÇAY |
| Kırık beyaz | `#F5F4F0` | Zemin, koyu zeminde logo |
| Şampanya altını | `#B49A70` | Yalnız ince vurgu: gönye çizgisi ve MOBİLYA önündeki kısa çizgi |
| Gri | `#5C6066` | MOBİLYA (açık zemin) |

Altın hiçbir zaman büyük alan, gölge, parlak metalik ya da gradyan olarak kullanılmaz.

## Yazı

- DOĞANÇAY ve MOBİLYA Outfit yazı tipinden vektör yola çevrilmiştir; logoyu kullanmak için yazı tipi gerekmez. Lisans: SIL OFL, `scripts/marka/fonts/OFL.txt`.
- Ğ, Ç ve İ özgün glif olarak doğru çizilir.
- Logodaki yazı yeniden yazılmaz, sıkıştırılmaz, eğilmez.

## Dosyalar (`assets/marka/`)

| Dosya | Ne zaman |
|---|---|
| `logo-yatay.svg` / `.png` | **Ana logo.** Web üst menüsü, açık zemin, belgeler. |
| `logo-yatay-beyaz.svg` / `.png` | Koyu zemin (antrasit, fotoğraf üstü) |
| `logo-yatay-siyah.svg` / `.png` | Tek renk siyah: faks, damga, lazer kazıma, tek renk baskı |
| `logo-yatay-tek-beyaz.svg` | Tek renk beyaz: koyu zeminde tek renk baskı, folyo |
| `logo-dikey.svg` / `.png`, `logo-dikey-beyaz.*`, `logo-dikey-siyah.svg` | Sosyal medya profili, tabela, katalog kapağı |
| `sembol.svg` / `.png`, `sembol-siyah.svg`, `sembol-beyaz.svg` | Yalnız sembol: filigran, damga, küçük alan |
| `favicon.svg`, `/favicon.ico`, `favicon-16/32/48.png` | Tarayıcı sekmesi. Küçük boyda gönye boşlukları kapatılmıştır. |
| `ikon.svg`, `ikon-maskable.svg` → `assets/icon-180/192/512.png`, `icon-maskable-512.png` | Telefon ana ekranı (PWA), Apple dokunmatik ikonu |
| `sosyal-paylasim.svg` / `.png` (1200×630) | WhatsApp, Facebook ve LinkedIn bağlantı önizlemesi |

## Kurallar

- **Boşluk:** Logonun çevresinde en az sembol genişliğinin yarısı kadar boş alan bırakın.
- **En küçük boy:** Yatay logo ekranda 28 px, baskıda 25 mm yükseklikten küçük kullanılmaz. Daha küçük alanlarda yalnız sembol kullanılır.
- **Zemin:** Açık zeminde antrasit logo, koyu zeminde beyaz logo kullanılır. Karışık fotoğraf üstünde, logonun altına düz antrasit bir şerit konur.
- **Yasak:**
  - Renk değiştirmek.
  - Gölge, kontur ya da 3B efekt eklemek.
  - Sembolü yazıdan büyütmek ya da küçültmek; kilitlenmiş oranlar korunur.
  - Eski logo dosyalarını (`assets/logo*.jpg`) yeni işlerde kullanmak.

## Yeniden üretme

```
pip install fonttools
python3 scripts/marka/logo-uret.py      # SVG
node scripts/marka/png-uret.js          # PNG, PWA ikonları (playwright gerekir)
python3 scripts/marka/ico-uret.py       # favicon.ico
```
