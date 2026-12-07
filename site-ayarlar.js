// ============================================================
// DOĞANÇAY MOBİLYA – SİTE AYARLARI
// Ana sayfadaki iletişim bilgileri ve proje galerisi buradan yönetilir.
// Bu dosyada GİZLİ bilgi (şifre, anahtar) tutulmaz; buradaki her şey herkese açıktır.
// ============================================================
window.SITE_AYARLARI = {
    // WhatsApp ve telefon: ülke koduyla, boşluksuz yazın. Örnek: "905321234567"
    // Boş bırakılırsa WhatsApp butonu, numara seçilerek gönderilecek hazır bir mesaj açar.
    whatsapp: "905421181666",
    telefon: "0542 118 16 66",   // Ekranda görünecek hali, örnek: "0532 123 45 67"
    telefon2: "0553 160 81 66",  // İkinci numara (boş bırakılabilir)
    eposta: "",
    adres: "Akçalar, Belediye Sk. No:20, 16250 Nilüfer/Bursa",
    instagram: "",          // Örnek: "https://instagram.com/dogancaymobilya"
    // Google Analytics 4 ölçüm kimliği (örnek: "G-ABC123XYZ"). Boşsa istatistik kodu yüklenmez.
    // Doluysa ziyaretçiye çerez onayı sorulur; yalnız "Kabul et" diyenlerde çalışır.
    ga4Id: "",
    // Google yorum bağlantısı (Google İşletme Profili > "Yorum iste" bağlantısı). Boşsa harita bağlantısı kullanılır.
    googleYorumLinki: "",
    haritaLinki: "https://www.google.com/maps/search/?api=1&query=Do%C4%9Fan%C3%A7ay+Mobilya+Dekorasyon+Ak%C3%A7alar+Nil%C3%BCfer+Bursa",      // Google Haritalar paylaşım linki

    // Tamamlanan projeler. Fotoğrafları "assets/projeler/" klasörüne yükleyip buraya ekleyin.
    // "once" alanı doluysa proje kartında öncesi / sonrası karşılaştırması görünür.
    // Örnek:
    // { baslik: "Nilüfer – Lake mutfak", kategori: "Mutfak Dolabı", sonra: "assets/projeler/mutfak1.jpg", once: "assets/projeler/mutfak1-once.jpg" }
    // "kapak": true olan ilk fotoğraf ana sayfanın en üstünde büyük görünür.
    // "tasarim": true, fotoğrafın 3D çizim (render) olduğunu kartta belirtir.
    projeler: [
        { baslik: "Kemerli kahve köşesi", kategori: "Kahve Köşesi", sonra: "assets/projeler/kahve-kosesi-kemerli.jpg", kapak: true },
        { baslik: "Cam vitrinli kahve köşesi", kategori: "Kahve Köşesi", sonra: "assets/projeler/kahve-kosesi-vitrin.jpg" },
        { baslik: "Gardırop ve çalışma masası", kategori: "Oda", sonra: "assets/projeler/gardirop-calisma-masasi.jpg" },
        { baslik: "Aydınlatmalı vitrin dolabı", kategori: "Mutfak", sonra: "assets/projeler/mutfak-vitrin-dolabi.jpg" },
        { baslik: "Aynalı antre konsolu", kategori: "Antre", sonra: "assets/projeler/antre-aynali-konsol.jpg" },
        { baslik: "Şömineli TV ünitesi", kategori: "TV Ünitesi", sonra: "assets/projeler/tv-unitesi-somine.jpg" },
        { baslik: "Şifonyer ve makyaj masası", kategori: "Yatak Odası", sonra: "assets/projeler/yatak-odasi-sifonyer.jpg" },
        { baslik: "Klasik kapaklı mutfak", kategori: "Mutfak", sonra: "assets/projeler/mutfak-klasik.jpg" },
        { baslik: "Genç odası gardırobu", kategori: "Oda", sonra: "assets/projeler/genc-odasi-gardirop.jpg" },
        { baslik: "Çalışma köşesi ve raflar", kategori: "Oda", sonra: "assets/projeler/calisma-kosesi.jpg" },
        { baslik: "Banyo dolabı ve makine kabini", kategori: "Banyo", sonra: "assets/projeler/banyo-makine-kabini.jpg" },
        { baslik: "Çamaşır makinesi dolabı", kategori: "Banyo", sonra: "assets/projeler/camasir-dolabi.jpg" },
        { baslik: "Asma banyo dolabı", kategori: "Banyo", sonra: "assets/projeler/banyo-dolabi.jpg" },
        { baslik: "Açılır masalı kahve köşesi", kategori: "Kahve Köşesi", sonra: "assets/projeler/kahve-kosesi-acilir-masa.jpg" },
        { baslik: "Modern beyaz mutfak", kategori: "Mutfak", sonra: "assets/projeler/mutfak-modern-tasarim.jpg", tasarim: true },
        { baslik: "Kemerli kahve köşesi", kategori: "Kahve Köşesi", sonra: "assets/projeler/kahve-kosesi-kemerli-tasarim.jpg", tasarim: true }
    ]
};
