// ============================================================
// DOĞANÇAY MOBİLYA – SİTE AYARLARI
// Ana sayfadaki iletişim bilgileri ve proje galerisi buradan yönetilir.
// Bu dosyada GİZLİ bilgi (şifre, anahtar) tutulmaz; buradaki her şey herkese açıktır.
// ============================================================
window.SITE_AYARLARI = {
    // WhatsApp ve telefon: ülke koduyla, boşluksuz yazın. Örnek: "905321234567"
    // Boş bırakılırsa WhatsApp butonu, numara seçilerek gönderilecek hazır bir mesaj açar.
    whatsapp: "",
    telefon: "",            // Ekranda görünecek hali, örnek: "0532 123 45 67"
    eposta: "",
    adres: "Bursa",
    instagram: "",          // Örnek: "https://instagram.com/dogancaymobilya"
    haritaLinki: "",        // Google Haritalar paylaşım linki

    // Tamamlanan projeler. Fotoğrafları "assets/projeler/" klasörüne yükleyip buraya ekleyin.
    // "once" alanı doluysa proje kartında öncesi / sonrası karşılaştırması görünür.
    // Örnek:
    // { baslik: "Nilüfer – Lake mutfak", kategori: "Mutfak Dolabı", sonra: "assets/projeler/mutfak1.jpg", once: "assets/projeler/mutfak1-once.jpg" }
    projeler: []
};
