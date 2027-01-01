// ============================================================================
// Doğançay Mobilya V5 – saf hesap işlevleri (DOM ve Firebase kullanmaz)
// Tarayıcıda window.DMH5, Node testlerinde require() ile kullanılır.
// tests/unit/v5-hesap.test.js bu dosyayı test eder.
// ============================================================================
(function (kok) {
  'use strict';
  const H = {};
  const yuv = (n, b = 0) => { let k = Math.pow(10, b); return Math.round((+n || 0) * k) / k; };
  const sayi = v => { let n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : +v; return isFinite(n) ? n : 0; };
  H.yuvarla = yuv;
  H.isoGun = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  H.tarihAl = function (t) {
    if (!t) return null;
    if (t instanceof Date) return new Date(t.getTime());
    if (typeof t.toDate === 'function') return t.toDate();
    if (typeof t.seconds === 'number') return new Date(t.seconds * 1000);
    if (typeof t === 'number') return new Date(t);
    let s = String(t), m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    let d = new Date(s); return isNaN(d) ? null : d;
  };
  const gunBas = d => { let x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const gunEkle = (d, n) => { let x = new Date(d); x.setDate(x.getDate() + n); return x; };

  // Tahmin edilmesi zor erişim anahtarı (müşteri sayfaları): 32 karakter, ~190 bit
  H.erisimAnahtari = function (uzunluk) {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    let n = uzunluk || 32, b = new Uint8Array(n);
    let c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto : require('crypto').webcrypto;
    c.getRandomValues(b);
    return Array.from(b, x => A[x % A.length]).join('');
  };
  H.anahtarGecerli = k => /^[A-Za-z0-9]{24,64}$/.test(String(k || ''));

  // ======================================================================== 1. akıllı fiyat ve minimum kâr
  H.MALIYET_BILESENLERI = [
    ['levha', 'Levha ve ahşap malzeme'], ['bant', 'Kenar bandı'], ['kesim', 'Kesim ve işleme'], ['menteseRay', 'Menteşe ve ray'],
    ['kulpAksesuar', 'Kulp ve aksesuarlar'], ['iscilik', 'İşçilik'], ['montaj', 'Montaj'], ['nakliye', 'Nakliye'],
    ['fire', 'Fire'], ['beklenmeyen', 'Beklenmeyen gider']];
  H.FIYAT_KURALI_VARSAYILAN = { hedefKar: 30, minKar: 15, fireYuzde: 5, beklenmeyenYuzde: 3 };
  // Kâr oranı satış fiyatı içindeki paydır (marj): satış = maliyet / (1 − kâr%)
  H.kuralDogrula = function (k) {
    let h = [];
    ['hedefKar', 'minKar', 'fireYuzde', 'beklenmeyenYuzde'].forEach(a => {
      let v = k ? k[a] : undefined;
      if (typeof v !== 'number' || !isFinite(v) || v < 0 || v >= 90) h.push(a + ' 0 ile 89 arasında olmalı');
    });
    if (!h.length && k.minKar > k.hedefKar) h.push('Minimum kâr, hedef kârdan büyük olamaz');
    return h;
  };
  // Mevcut teklif_maliyet.detay satırlarını ("k03_Kenar bandı": 450) 10 bileşene dağıtır.
  H.detaydanBilesenler = function (detay) {
    let b = {}; H.MALIYET_BILESENLERI.forEach(([k]) => b[k] = 0);
    const kural = [
      [/band/i, 'bant'], [/kesim|cnc|boya|işleme/i, 'kesim'], [/menteşe|ray|çekmece/i, 'menteseRay'],
      [/kulp|aksesuar|tezgah|tezgâh|ekstra/i, 'kulpAksesuar'], [/işçili/i, 'iscilik'], [/nakliye/i, 'nakliye'], [/montaj/i, 'montaj'],
      [/fire/i, 'fire'], [/genel gider|ek maliyet|beklenmeyen/i, 'beklenmeyen'], [/tabaka|gövde|kapak|arkalık|levha|cam|ahşap/i, 'levha']];
    // Oran yönteminin sabit anahtarları (panel: govde, donanim, mentese, ekstra, montaj, kesim, ek)
    const SABIT = { govde: 'levha', donanim: 'menteseRay', mentese: 'menteseRay', ekstra: 'kulpAksesuar', montaj: 'montaj', kesim: 'kesim', ek: 'beklenmeyen' };
    Object.entries(detay || {}).forEach(([ad, tutar]) => {
      let metin = String(ad).replace(/^k\d+_/, '');
      let hedef = SABIT[ad] || (kural.find(([re]) => re.test(metin)) || [null, 'levha'])[1];
      b[hedef] += sayi(tutar);
    });
    Object.keys(b).forEach(k => b[k] = yuv(b[k], 2));
    return b;
  };
  // bilesenler: {levha, bant, ...} TL. Fire ve beklenmeyen 0 ise kural yüzdesiyle hesaplanır.
  H.fiyatHesapla = function (bilesenler, kural) {
    kural = Object.assign({}, H.FIYAT_KURALI_VARSAYILAN, kural || {});
    let b = {}; H.MALIYET_BILESENLERI.forEach(([k]) => b[k] = Math.max(0, yuv(sayi((bilesenler || {})[k]), 2)));
    let otomatik = {};
    if (!b.fire && kural.fireYuzde) { b.fire = yuv((b.levha + b.bant) * kural.fireYuzde / 100, 2); otomatik.fire = true; }
    let ara = H.MALIYET_BILESENLERI.filter(([k]) => k !== 'beklenmeyen').reduce((t, [k]) => t + b[k], 0);
    if (!b.beklenmeyen && kural.beklenmeyenYuzde) { b.beklenmeyen = yuv(ara * kural.beklenmeyenYuzde / 100, 2); otomatik.beklenmeyen = true; }
    let maliyet = yuv(ara + b.beklenmeyen, 2);
    const fiyat = kar => maliyet ? Math.ceil(maliyet / (1 - kar / 100)) : 0;
    return { bilesenler: b, otomatik, maliyet, minFiyat: fiyat(kural.minKar), hedefFiyat: fiyat(kural.hedefKar), minKar: kural.minKar, hedefKar: kural.hedefKar };
  };
  H.karOrani = (satis, maliyet) => satis > 0 ? yuv((satis - maliyet) / satis * 100, 1) : null;
  // durum: 'hedef' (hedef kâr ve üstü), 'uygun' (min ile hedef arası), 'altinda' (min fiyatın altında → istisna gerekir)
  H.fiyatDurumu = function (satis, hesap) {
    satis = sayi(satis);
    if (!hesap || !hesap.maliyet) return { durum: 'bilinmiyor', karOrani: null, fark: 0 };
    let d = satis >= hesap.hedefFiyat ? 'hedef' : (satis >= hesap.minFiyat ? 'uygun' : 'altinda');
    return { durum: d, karOrani: H.karOrani(satis, hesap.maliyet), fark: yuv(satis - hesap.minFiyat, 2) };
  };
  // Güvenlik kuralıyla aynı denetim (kurallar: minFiyat × (100 − minKar) ≥ maliyet × 100 − 100)
  H.minFiyatKurala = (minFiyat, maliyet, minKar) => minFiyat * (100 - minKar) >= maliyet * 100 - 100;
  H.TEKLIF_EVRESI = ['Yeni Müşteri', 'Keşif Bekliyor', 'Ölçü Alındı', 'Tasarım Hazırlanıyor', 'Teklif Verildi', 'Müşteri Onayı Bekleniyor'];
  H.fiyatOnayiGerekir = (eskiDurum, yeniDurum) => H.TEKLIF_EVRESI.includes(eskiDurum || 'Teklif Verildi') && !H.TEKLIF_EVRESI.includes(yeniDurum);
  H.onayGecerli = (onay, toplamNum) => !!onay && sayi(onay.satisFiyat) === sayi(toplamNum) && ['uygun', 'istisna'].includes(onay.durum);

  // ======================================================================== 2. alternatifli teklif
  H.PAKETLER = ['Ekonomik', 'Standart', 'Premium', 'Özel'];
  H.ALT_ALANLAR = [['malzeme', 'Malzeme'], ['kapak', 'Kapak türü'], ['govde', 'Gövde malzemesi'], ['menteseRay', 'Menteşe ve ray'],
    ['kulp', 'Kulp'], ['tezgah', 'Tezgâh'], ['aksesuar', 'Aksesuar']];
  // Müşteriye giden kopya: yalnız bu alanlar (maliyet, kâr, iç not asla)
  H.musteriAlternatifi = function (a) {
    let o = { id: String(a.id || ''), ad: String(a.ad || '').slice(0, 60), paket: String(a.paket || '').slice(0, 20),
      aciklama: String(a.aciklama || '').slice(0, 600), gorsel: H.gorselGuvenli(a.gorsel) ? a.gorsel : '', satisFiyat: yuv(sayi(a.satisFiyat), 2), ozellik: {} };
    H.ALT_ALANLAR.forEach(([k]) => { if (a[k]) o.ozellik[k] = String(a[k]).slice(0, 120); });
    return o;
  };
  H.gorselGuvenli = u => typeof u === 'string' && (/^assets\/[A-Za-z0-9_\-./]+\.(jpe?g|png|webp|svg)$/i.test(u) && !u.includes('..') || /^https:\/\/[^\s"'<>]+$/i.test(u)) && u.length <= 400;
  H.alternatifKopyala = function (a, yeniAd) {
    let k = JSON.parse(JSON.stringify(a)); delete k.id; delete k.olusturma; delete k.guncelleme;
    k.ad = yeniAd || (String(a.ad || 'Alternatif') + ' (kopya)').slice(0, 60); k.kaynak = a.id || null; return k;
  };
  // Karşılaştırma tablosu: satırlar alanlar, sütunlar alternatifler; farklı olan hücre işaretli
  H.alternatifKarsilastir = function (liste) {
    let satirlar = H.ALT_ALANLAR.map(([k, ad]) => {
      let degerler = liste.map(a => String(a[k] || '—'));
      return { k, ad, degerler, farkli: new Set(degerler).size > 1 };
    });
    satirlar.push({ k: 'satisFiyat', ad: 'Fiyat', degerler: liste.map(a => yuv(sayi(a.satisFiyat), 2)), farkli: true });
    return satirlar;
  };

  // ======================================================================== 3. fire ve yeniden işleme
  H.HATA_KATEGORILERI_V5 = ['Yanlış ölçü', 'Yanlış kesim', 'Bantlama hatası', 'Delik hatası', 'Yanlış malzeme', 'Montaj hatası', 'Nakliye hasarı', 'Müşteri değişikliği', 'Diğer'];
  H.HATA_KATEGORILERI_ESKI = ['Malzeme kusuru', 'Tasarım hatası'];   // eski kayıtlar için geçerli kalır
  H.HATA_NEDENLERI = ['Ölçü / bilgi eksikliği', 'Çizim veya tasarım', 'Makine / ekipman ayarı', 'Malzeme kalitesi', 'İş talimatı belirsiz', 'Taşıma / paketleme', 'Müşteri talebi', 'Diğer'];
  // Fire maliyeti = ek malzeme; yeniden işleme maliyeti = ek işçilik süresi × saat ücreti (elle zarar girilmişse orantılı ayrılır)
  H.hataMaliyetAyrimi = function (kayit, m, saatUcret) {
    let fire = sayi(m && m.ekMalzeme), isc = yuv(sayi(kayit && kayit.ekIscilikDk) / 60 * sayi(saatUcret), 2);
    let el = m && m.tahminiZarar != null && m.tahminiZarar !== '' ? sayi(m.tahminiZarar) : null;
    if (el != null) { let top = fire + isc; if (top > 0) { fire = yuv(el * fire / top, 2); isc = yuv(el - fire, 2); } else { fire = el; isc = 0; } }
    return { fire: yuv(fire, 2), yenidenIsleme: yuv(isc, 2), toplam: yuv(fire + isc, 2) };
  };
  H.hataAnaliz = function (kayitlar, maliyetler, ay, saatUcret, ayGeri) {
    let l = (kayitlar || []).filter(k => !ay || String(k.tarih || '').slice(0, 7) === ay);
    const grupla = alan => {
      let g = {};
      l.forEach(k => {
        let anahtar = k[alan] || 'Belirtilmedi';
        let x = g[anahtar] = g[anahtar] || { ad: anahtar, adet: 0, dk: 0, fire: 0, yenidenIsleme: 0 };
        let a = H.hataMaliyetAyrimi(k, (maliyetler || {})[k.id], saatUcret);
        x.adet++; x.dk += sayi(k.ekIscilikDk); x.fire = yuv(x.fire + a.fire, 2); x.yenidenIsleme = yuv(x.yenidenIsleme + a.yenidenIsleme, 2);
      });
      return Object.values(g).sort((a, b) => b.adet - a.adet || (b.fire + b.yenidenIsleme) - (a.fire + a.yenidenIsleme));
    };
    let kategori = grupla('kategori'), asama = grupla('asama'), neden = grupla('neden');
    let fire = yuv(kategori.reduce((t, x) => t + x.fire, 0), 2), yi = yuv(kategori.reduce((t, x) => t + x.yenidenIsleme, 0), 2);
    // Aylık eğilim (seçili aydan geriye)
    let trend = [];
    if (ay && /^\d{4}-\d{2}$/.test(ay)) {
      let [y, a] = ay.split('-').map(Number);
      for (let i = (ayGeri || 6) - 1; i >= 0; i--) {
        let d = new Date(y, a - 1 - i, 1), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
        trend.push({ ay: k, adet: (kayitlar || []).filter(x => String(x.tarih || '').slice(0, 7) === k).length });
      }
    }
    // Tekrarlayan nedenler: aynı kategori + neden çifti en az 2 kez
    let cift = {};
    l.forEach(k => { let a = (k.kategori || '') + ' · ' + (k.neden || 'Belirtilmedi'); cift[a] = (cift[a] || 0) + 1; });
    let tekrarlayan = Object.entries(cift).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([ad, adet]) => ({ ad, adet }));
    return { adet: l.length, acik: l.filter(k => k.durum !== 'cozuldu').length, dk: l.reduce((t, k) => t + sayi(k.ekIscilikDk), 0),
      fire, yenidenIsleme: yi, toplam: yuv(fire + yi, 2), kategori, asama, neden, trend, tekrarlayan };
  };

  // ======================================================================== 4. malzeme seçim panosu
  H.SECIM_KATEGORILERI = [['kapakRengi', 'Kapak rengi'], ['kapakYuzeyi', 'Kapak yüzeyi'], ['govdeRengi', 'Gövde rengi'], ['ahsapDesen', 'Ahşap desenleri'],
    ['tezgah', 'Tezgâh'], ['kulp', 'Kulp'], ['mentese', 'Menteşe'], ['ray', 'Ray'], ['aydinlatma', 'Aydınlatma'], ['aksesuar', 'Diğer aksesuarlar']];
  H.SECIM_DURUMLARI = [['secildi', 'Seçildi'], ['beklemede', 'Beklemede'], ['alternatif', 'Alternatif']];
  // Müşteri sayfası kopyası: yalnız ad, kod, görsel, kategori, durum, müşteriye not
  H.musteriSecimleri = function (secimler, katalog) {
    let kat = {}; (katalog || []).forEach(k => kat[k.id] = k);
    return (secimler || []).map(s => {
      let k = kat[s.katalogId] || {};
      return { kategori: String(s.kategori || k.kategori || ''), ad: String(k.ad || s.ad || '').slice(0, 80), kod: String(k.kod || '').slice(0, 40),
        gorsel: H.gorselGuvenli(k.gorsel) ? k.gorsel : '', durum: ['secildi', 'beklemede', 'alternatif'].includes(s.durum) ? s.durum : 'beklemede',
        not: String(s.musteriNotu || '').slice(0, 200) };
    });
  };
  H.secimOzeti = function (secimler) {
    let o = { secildi: 0, beklemede: 0, alternatif: 0, eksikKategori: [] };
    (secimler || []).forEach(s => { if (o[s.durum] != null) o[s.durum]++; });
    H.SECIM_KATEGORILERI.slice(0, 3).forEach(([k, ad]) => { if (!(secimler || []).some(s => s.kategori === k && s.durum === 'secildi')) o.eksikKategori.push(ad); });
    return o;
  };

  // ======================================================================== 5. montaj saha iş emri
  H.SAHA_KONTROL = [['yukleme', 'Araç yüklemesi tamamlandı'], ['parcalar', 'Tüm parçalar kontrol edildi'], ['aksesuar', 'Gerekli aksesuarlar mevcut'],
    ['montaj', 'Montaj tamamlandı'], ['ayar', 'Kapak ve çekmece ayarları yapıldı'], ['temizlik', 'Temizlik yapıldı'], ['eksikler', 'Eksikler kontrol edildi'], ['teslim', 'Teslimat tamamlandı']];
  H.SAHA_DURUMLARI = [['hazirlaniyor', 'Hazırlanıyor'], ['yuklendi', 'Araç yüklendi'], ['sahada', 'Sahada'], ['tamamlandi', 'Tamamlandı']];
  H.sahaIlerleme = function (kontrol) {
    let n = H.SAHA_KONTROL.filter(([k]) => kontrol && kontrol[k] && kontrol[k].ok).length;
    return { tamam: n, toplam: H.SAHA_KONTROL.length, yuzde: Math.round(n / H.SAHA_KONTROL.length * 100), bitti: n === H.SAHA_KONTROL.length };
  };
  // Durum geçişi: yalnız ileri ve sıradaki ya da aynı; "tamamlandı" tüm kontroller tamamsa
  H.sahaGecisGecerli = function (eski, yeni, kontrol) {
    let s = H.SAHA_DURUMLARI.map(x => x[0]), i = s.indexOf(eski || 'hazirlaniyor'), j = s.indexOf(yeni);
    if (j < 0) return false;
    if (yeni === 'yuklendi' && !(kontrol && kontrol.yukleme && kontrol.yukleme.ok)) return false;
    if (yeni === 'tamamlandi' && !H.sahaIlerleme(kontrol).bitti) return false;
    return j >= i;
  };

  // ======================================================================== 6. QR parça takibi
  // Eski V4 anahtarları korunur; araya "bekliyor" aşamaları eklenir.
  H.PARCA_ASAMALARI_V5 = [['bekliyor', 'Kesim bekliyor'], ['kesildi', 'Kesildi'], ['bant_bekliyor', 'Bantlama bekliyor'], ['bantlandi', 'Bantlandı'],
    ['delik_bekliyor', 'Delik bekliyor'], ['delindi', 'Delindi'], ['montaj_bekliyor', 'Montaj bekliyor'], ['kontrol', 'Kontrolden geçti'], ['paket', 'Paketlendi']];
  H.parcaSira = a => H.PARCA_ASAMALARI_V5.findIndex(x => x[0] === (a || 'bekliyor'));
  H.sonrakiParcaAsamasi = a => { let i = H.parcaSira(a); return i >= 0 && i < H.PARCA_ASAMALARI_V5.length - 1 ? H.PARCA_ASAMALARI_V5[i + 1][0] : null; };
  // Okutma kararı: beklenenSiparis seçiliyse farklı siparişin parçası uyarı verir
  H.okutmaKarari = function (kod, takip, beklenenSiparis) {
    let m = String(kod || '').trim().match(/^(.+)-(\d{3,4})$/);
    if (!m) return { tur: 'gecersiz', mesaj: 'Kod okunamadı. Etiketteki kodu elle yazın.' };
    let siparisId = m[1];
    if (beklenenSiparis && siparisId !== beklenenSiparis) return { tur: 'yanlis_siparis', siparisId, mesaj: 'Bu parça seçili siparişe ait değil!' };
    let t = takip && takip[siparisId];
    let p = t && (t.parcalar || []).find(x => x.kod === kod);
    if (!p) return { tur: 'bulunamadi', siparisId, mesaj: 'Bu kodla kayıtlı parça yok.' };
    let simdiki = ((t.durumlar || {})[kod] || {}).a || 'bekliyor';
    let sonraki = H.sonrakiParcaAsamasi(simdiki);
    if (!sonraki) return { tur: 'son', siparisId, parca: p, simdiki, mesaj: 'Parça zaten paketlendi.' };
    return { tur: 'ilerle', siparisId, parca: p, simdiki, sonraki };
  };
  H.hareketId = (kod, yeni) => String(kod) + '_' + yeni;
  H.parcaIlerlemeV5 = function (durumlar, kodlar) {
    let say = {}; H.PARCA_ASAMALARI_V5.forEach(([k]) => say[k] = 0);
    (kodlar || []).forEach(k => { let a = ((durumlar || {})[k] || {}).a || 'bekliyor'; if (say[a] == null) a = 'bekliyor'; say[a]++; });
    let toplam = (kodlar || []).length;
    return { say, toplam, paket: say.paket, yuzde: toplam ? yuv(say.paket / toplam * 100) : 0 };
  };
  // Kenar bandı kodu: nB = boy kenarı, nE = en kenarı (elle listede tiklenir); eski nU / nK = uzun / kısa kenar kodları geçerli kalır
  H.BANT_ADLARI = { '0': 'Yok', '1B': '1 boy', '2B': '2 boy', '1E': '1 en', '2E': '2 en', '1B1E': '1 boy + 1 en', '2B1E': '2 boy + 1 en', '1B2E': '1 boy + 2 en', '2B2E': '2 boy + 2 en (4 kenar)', '1U': '1 uzun', '2U': '2 uzun', '1U1K': '1 uzun + 1 kısa', '2U1K': '2 uzun + 1 kısa', '2U2K': '4 kenar' };
  H.bantKodu = (boy, en) => (boy ? boy + 'B' : '') + (en ? en + 'E' : '') || '0';
  H.bantCoz = function (kod, en, boy) {
    let s = h => +((String(kod || '').match(new RegExp('(\\d)' + h)) || [0, 0])[1]), uzunBoy = (+boy || 0) >= (+en || 0);
    return { boy: s('B') + (uzunBoy ? s('U') : s('K')), en: s('E') + (uzunBoy ? s('K') : s('U')) };
  };
  H.DAMAR = [['', 'Yok / önemsiz'], ['boy', 'Boyuna'], ['en', 'Enine']];
  // Etiket listesi: V4 kod düzeni ({siparisId}-{001}) korunur; modül, kalınlık ve damar yönü eklenir
  H.parcaEtiketleriV5 = function (siparisId, parcalar) {
    let l = [], n = 0;
    (parcalar || []).forEach(p => {
      if (!(+p.en > 0 && +p.boy > 0)) return;
      for (let i = 0; i < (Math.round(+p.adet) || 0); i++) {
        n++;
        l.push({ kod: siparisId + '-' + String(n).padStart(3, '0'), ad: `${p.dolap || p.bilesen || ''} – ${p.ad || ''}`.replace(/^ – /, '').slice(0, 80), modul: String(p.dolap || p.bilesen || '').slice(0, 40),
          en: +p.en, boy: +p.boy, kalinlik: +p.kalinlik || 0, malzeme: String(p.malzeme || '').slice(0, 40), bant: p.bant || '0', damar: p.damar ? 'boy' : '' });
      }
    });
    return l;
  };

  // ======================================================================== 7. kapasite ve gecikme riski
  H.ISTASYONLAR = [['kesim', 'Kesim'], ['bantlama', 'Bantlama'], ['delik', 'Delik'], ['govde', 'Gövde montajı'], ['kapak', 'Kapak ve aksesuar'], ['paket', 'Paketleme'], ['saha', 'Saha montajı']];
  H.KAPASITE_VARSAYILAN = {
    gunlukDk: { kesim: 420, bantlama: 420, delik: 420, govde: 420, kapak: 420, paket: 240, saha: 480 },
    dkM2: { kesim: 20, bantlama: 15, delik: 12, govde: 25, kapak: 10, paket: 6, saha: 45 },
    calismaGunleri: [1, 2, 3, 4, 5, 6], montajPayiGun: 1 };
  H.isTahmini = function (s, plan, ayar) {
    ayar = Object.assign({}, H.KAPASITE_VARSAYILAN, ayar || {});
    let m2 = sayi(s.m2) || 3, out = {};
    H.ISTASYONLAR.forEach(([k]) => {
      let ozel = plan && plan.sureler && plan.sureler[k];
      out[k] = ozel != null && ozel !== '' ? Math.max(0, Math.round(sayi(ozel))) : Math.round(m2 * sayi((ayar.dkM2 || {})[k]));
    });
    return out;
  };
  // isler: [{id, musteri, m2, teslim (ISO), plan: {sureler, gunler{istasyon: ISO}, blokaj}}], bugun: Date
  // Sonuç: gün × istasyon yükü, aşım, iş başına bitiş ve risk. Plan günü olmayan istasyonlar sıraya göre en erken boş güne yerleşir.
  H.kapasitePlani = function (isler, ayar, bugun, gunSayisi) {
    ayar = Object.assign({}, H.KAPASITE_VARSAYILAN, ayar || {});
    let calis = d => (ayar.calismaGunleri || []).includes(d.getDay());
    let ilk = gunBas(bugun || new Date()); while (!calis(ilk)) ilk = gunEkle(ilk, 1);
    let gunler = [], d = new Date(ilk);
    while (gunler.length < (gunSayisi || 14)) { if (calis(d)) gunler.push(H.isoGun(d)); d = gunEkle(d, 1); }
    let yuk = {}; gunler.forEach(g => { yuk[g] = {}; H.ISTASYONLAR.forEach(([k]) => yuk[g][k] = 0); });
    let ufukDisi = 0;
    let sonuc = [];
    let sirali = (isler || []).slice().sort((a, b) => String(a.teslim || '9999').localeCompare(String(b.teslim || '9999')));
    sirali.forEach(is => {
      let sure = H.isTahmini(is, is.plan, ayar);
      let plan = (is.plan && is.plan.gunler) || {};
      let blokaj = (is.plan && is.plan.blokaj) || is.blokaj || '';
      let atama = {}, oncekiGun = -1, gunDk = 0, bitis = null;
      let enErken = is.enErken ? gunler.findIndex(g => g >= is.enErken) : 0; if (enErken < 0) enErken = gunler.length;   // parçalar gelmeden otomatik yerleşmez
      let isGunuDk = ayar.isGunuDk || 480;   // bir işin aynı gün geçebileceği toplam istasyon süresi (sıralı akış)
      H.ISTASYONLAR.forEach(([k]) => {
        if (!sure[k]) return;
        let g = plan[k];
        let gi = g ? gunler.indexOf(g) : -1;
        if (g && gi < 0) { if (g < gunler[0]) { atama[k] = g; return; } ufukDisi++; atama[k] = g; bitis = g; return; }
        if (gi < 0) {
          if (blokaj) return;   // bloke iş otomatik yerleşmez
          gi = Math.max(enErken, oncekiGun);
          if (gi === oncekiGun && gunDk > 0 && gunDk + sure[k] > isGunuDk) gi++;
          while (gi < gunler.length && yuk[gunler[gi]][k] + sure[k] > (ayar.gunlukDk[k] || 0) && yuk[gunler[gi]][k] > 0) gi++;
          if (gi >= gunler.length) { ufukDisi++; atama[k] = null; bitis = 'ufuk_disi'; return; }
        }
        if (gi !== oncekiGun) gunDk = 0;
        gunDk += sure[k];
        atama[k] = gunler[gi]; yuk[gunler[gi]][k] += sure[k]; oncekiGun = gi;
        if (bitis !== 'ufuk_disi' && (!bitis || gunler[gi] > bitis)) bitis = gunler[gi];
      });
      let sonGun = is.teslim ? H.isoGun(gunEkle(H.tarihAl(is.teslim), -(ayar.montajPayiGun || 0))) : null;
      let risk = 'yok';
      if (blokaj) risk = 'bloke';
      else if (bitis === 'ufuk_disi' || (sonGun && bitis && bitis > sonGun)) risk = 'gecikme';
      else if (sonGun && bitis) { let kalan = gunler.indexOf(sonGun) - gunler.indexOf(bitis); if (gunler.includes(sonGun) && kalan <= 1) risk = 'sinirda'; }
      sonuc.push({ id: is.id, musteri: is.musteri, sure, atama, bitis, sonGun, risk, blokaj, toplamDk: Object.values(sure).reduce((t, x) => t + x, 0) });
    });
    let asim = [];
    gunler.forEach(g => H.ISTASYONLAR.forEach(([k]) => { if (yuk[g][k] > (ayar.gunlukDk[k] || 0)) asim.push({ gun: g, istasyon: k, yuk: yuk[g][k], kapasite: ayar.gunlukDk[k] || 0 }); }));
    let doluluk = {}; H.ISTASYONLAR.forEach(([k]) => {
      let top = gunler.reduce((t, g) => t + yuk[g][k], 0), kap = gunler.length * (ayar.gunlukDk[k] || 0);
      doluluk[k] = kap ? Math.round(top / kap * 100) : 0;
    });
    return { gunler, yuk, isler: sonuc, asim, doluluk, ufukDisi };
  };

  // ======================================================================== 8. servis talebi
  H.SERVIS_DURUMLARI = [['yeni', 'Yeni'], ['acik', 'Açık'], ['islemde', 'İşlemde'], ['bekliyor', 'Parça / müşteri bekleniyor'], ['kapandi', 'Kapandı']];
  H.SERVIS_ONCELIK = [['dusuk', 'Düşük'], ['normal', 'Normal'], ['yuksek', 'Yüksek'], ['acil', 'Acil']];
  H.SERVIS_KAYNAK = [['whatsapp', 'WhatsApp'], ['telefon', 'Telefon'], ['yuz', 'Yüz yüze'], ['panel', 'Panel']];
  // servis.html'in WhatsApp'a hazırladığı metni alanlara ayırır (ekip mesajı panele yapıştırır)
  H.servisMesajCoz = function (metin) {
    let o = {}, harita = { 'ad': 'ad', 'telefon': 'telefon', 'sipariş': 'ref', 'konu': 'konu', 'açıklama': 'aciklama', 'uygun zaman': 'zaman' };
    String(metin || '').split(/\r?\n/).forEach(sat => {
      let m = sat.match(/^\s*([^:]{2,20}):\s*(.*)$/); if (!m) return;
      let a = harita[m[1].trim().toLocaleLowerCase('tr-TR')]; if (a && !o[a]) o[a] = m[2].trim().slice(0, a === 'aciklama' ? 800 : 120);
    });
    return o;
  };
  // Ölçümler: ilk dönüş (saat), çözüm (gün), 24 saati geçip dönüş yapılmayan
  H.servisOzeti = function (kayitlar, simdi) {
    simdi = simdi ? new Date(simdi) : new Date();
    let zaman = x => { if (!x) return null; if (x.toDate) return x.toDate(); if (x.seconds) return new Date(x.seconds * 1000); let d = new Date(x); return isNaN(d) ? null : d; };
    let ilk = [], coz = [], bekleyen = 0, acik = 0;
    (kayitlar || []).forEach(k => {
      let o = zaman(k.olusturma) || zaman(k.tarih);
      if (k.durum !== 'kapandi') acik++;
      let d = zaman(k.ilkDonus), c = zaman(k.cozumTarihi);
      // elle girilen zaman dakika hassasiyetindedir: 1 dakikalık fark sıfır sayılır
      if (o && d && d - o >= -60000) ilk.push(Math.max(0, d - o) / 36e5);
      if (o && c && c - o >= -60000) coz.push(Math.max(0, c - o) / 864e5);
      if (o && !d && k.durum !== 'kapandi' && (simdi - o) / 36e5 > 24) bekleyen++;
    });
    let ort = l => l.length ? Math.round(l.reduce((t, x) => t + x, 0) / l.length * 10) / 10 : null;
    return { acik, ortIlkDonusSaat: ort(ilk), ortCozumGun: ort(coz), donusBekleyen24: bekleyen, olculen: ilk.length };
  };

  // ======================================================================== 10. 13 haftalık nakit akışı
  H.SENARYOLAR = {
    iyimser: { ad: 'İyimser', tahsilat: 100, gecikmeHafta: 0, gider: 100 },
    normal: { ad: 'Normal', tahsilat: 90, gecikmeHafta: 1, gider: 100 },
    temkinli: { ad: 'Temkinli', tahsilat: 70, gecikmeHafta: 2, gider: 110 } };
  H.ONAYLI_DURUMLAR = ['Kaparo Alındı', 'Üretim Planlandı', 'Onaylandı / İmalatta', 'Montaja Hazır', 'Sevkiyatta', 'Montaj Aşamasında', 'Tamamlandı'];
  H.siparisIptal = s => !!(s && (s.iptal || /iptal/i.test(String(s.durum || ''))));
  H.haftaBasi = function (d) { let x = gunBas(d); let g = (x.getDay() + 6) % 7; return gunEkle(x, -g); };   // pazartesi
  // veri: { bugun, baslangicBakiye, siparisler[{id, musteri, durum, toplamNum, odemeler[{tutar, tarih}], tahminiTeslimat, iptal}],
  //   planlar[{tur:'tahsilat'|'odeme'|'gider', tutar, tarih, siparisId, aciklama, iptal}], alimlar[{tutar kalan, vade}], giderler[{tutar, tarih}], tedarikciOdemeleri[{tutar,tarih,giderId}] }
  H.nakitTahmini = function (veri, senaryoAd) {
    let sn = H.SENARYOLAR[senaryoAd] || H.SENARYOLAR.normal;
    let bugun = gunBas(veri.bugun || new Date());
    let bas = H.haftaBasi(bugun);
    let haftalar = Array.from({ length: 13 }, (_, i) => ({ no: i + 1, bas: H.isoGun(gunEkle(bas, i * 7)), bit: H.isoGun(gunEkle(bas, i * 7 + 6)),
      tahminiGiris: 0, tahminiCikis: 0, gercekGiris: 0, gercekCikis: 0, kalemler: [] }));
    const haftaNo = d => Math.floor((gunBas(d) - bas) / (7 * 86400000));
    const ekle = (d, alan, tutar, kalem) => {
      let i = haftaNo(d); if (i < 0) i = 0; if (i > 12) return false;
      haftalar[i][alan] = yuv(haftalar[i][alan] + tutar, 2); if (kalem) haftalar[i].kalemler.push(Object.assign({ alan, tutar: yuv(tutar, 2) }, kalem)); return true;
    };
    let vadesiGecmis = [], iptalEdilen = 0, sayilanOdeme = new Set();
    let siparisler = veri.siparisler || [];
    let iptalSet = new Set(siparisler.filter(H.siparisIptal).map(s => s.id));
    // Gerçekleşen tahsilat: yalnız kesin (7+) siparişlerin alınmış ödemeleri, her ödeme bir kez (sipariş + sıra anahtarı)
    siparisler.forEach(s => {
      if (!H.ONAYLI_DURUMLAR.includes(s.durum)) return;
      (s.odemeler || []).forEach((o, i) => {
        let k = s.id + '#' + i; if (sayilanOdeme.has(k)) return; sayilanOdeme.add(k);
        let d = H.tarihAl(o.tarih); if (!d || d < bas || d > bugun) return;
        ekle(d, 'gercekGiris', sayi(o.tutar), { tur: 'Tahsilat', ad: s.musteri || s.id, kesin: true });
      });
    });
    (veri.giderler || []).forEach(g => { let d = H.tarihAl(g.tarih || g.timestamp); if (d && d >= bas && d <= bugun) ekle(d, 'gercekCikis', sayi(g.tutar), { tur: 'Gider', ad: g.tur || g.aciklama || '', kesin: true }); });
    (veri.tedarikciOdemeleri || []).forEach(o => { if (o.giderId) return; let d = H.tarihAl(o.tarih); if (d && d >= bas && d <= bugun) ekle(d, 'gercekCikis', sayi(o.tutar), { tur: 'Tedarikçi ödemesi', ad: o.tedarikci || '', kesin: true }); });
    // Beklenen tahsilat: kesin siparişlerin kalan alacağı. Plan varsa plana göre, yoksa teslim tarihinde.
    let planlar = (veri.planlar || []).filter(p => !p.iptal && !(p.siparisId && iptalSet.has(p.siparisId)));
    siparisler.forEach(s => {
      let alinan = (s.odemeler || []).reduce((t, o) => t + sayi(o.tutar), 0);
      let kalan = yuv(sayi(s.toplamNum) - alinan, 2);
      if (H.siparisIptal(s)) { if (kalan > 0 && H.ONAYLI_DURUMLAR.includes(String(s.durum))) iptalEdilen = yuv(iptalEdilen + kalan, 2); return; }
      if (!H.ONAYLI_DURUMLAR.includes(s.durum) || kalan <= 0) return;
      let sp = planlar.filter(p => p.tur === 'tahsilat' && p.siparisId === s.id);
      let parcalar = sp.length ? sp.map(p => ({ tarih: p.tarih, tutar: Math.min(sayi(p.tutar), kalan) })) : [{ tarih: s.tahminiTeslimat || null, tutar: kalan }];
      let planToplam = parcalar.reduce((t, p) => t + p.tutar, 0);
      if (sp.length && planToplam < kalan) parcalar.push({ tarih: s.tahminiTeslimat || null, tutar: yuv(kalan - planToplam, 2) });
      parcalar.forEach(p => {
        let d = H.tarihAl(p.tarih);
        if (d && d < bugun) { vadesiGecmis.push({ siparisId: s.id, musteri: s.musteri || '', tutar: p.tutar, tarih: H.isoGun(d) }); d = bugun; }
        if (!d) { vadesiGecmis.push({ siparisId: s.id, musteri: s.musteri || '', tutar: p.tutar, tarih: null, tarihsiz: true }); return; }
        let tutar = yuv(p.tutar * sn.tahsilat / 100, 2);
        ekle(gunEkle(d, sn.gecikmeHafta * 7), 'tahminiGiris', tutar, { tur: 'Beklenen tahsilat', ad: s.musteri || s.id, kesin: false });
      });
    });
    // Beklenen ödemeler: tedarikçi borcu (vade), planlı ödemeler ve diğer giderler
    (veri.alimlar || []).forEach(a => {
      let d = H.tarihAl(a.vade) || bugun; if (d < bugun) d = bugun;
      if (sayi(a.kalan) > 0) ekle(d, 'tahminiCikis', yuv(sayi(a.kalan) * sn.gider / 100, 2), { tur: 'Tedarikçi ödemesi', ad: a.tedarikci || '', kesin: false });
    });
    planlar.filter(p => p.tur !== 'tahsilat').forEach(p => {
      let d = H.tarihAl(p.tarih); if (!d) return; if (d < bugun) d = bugun;
      ekle(d, 'tahminiCikis', yuv(sayi(p.tutar) * sn.gider / 100, 2), { tur: p.tur === 'odeme' ? 'Planlı ödeme' : 'Planlı gider', ad: p.aciklama || '', kesin: false });
    });
    planlar.filter(p => p.tur === 'tahsilat' && !p.siparisId).forEach(p => {
      let d = H.tarihAl(p.tarih); if (!d) return; if (d < bugun) d = bugun;
      ekle(gunEkle(d, sn.gecikmeHafta * 7), 'tahminiGiris', yuv(sayi(p.tutar) * sn.tahsilat / 100, 2), { tur: 'Diğer beklenen giriş', ad: p.aciklama || '', kesin: false });
    });
    let bakiye = sayi(veri.baslangicBakiye), ilkAcik = null;
    haftalar.forEach(h => {
      h.acilis = yuv(bakiye, 2);
      bakiye = bakiye + h.gercekGiris - h.gercekCikis + h.tahminiGiris - h.tahminiCikis;
      h.kapanis = yuv(bakiye, 2);
      h.acik = h.kapanis < 0;
      if (h.acik && !ilkAcik) ilkAcik = h;
    });
    return { senaryo: sn.ad, haftalar, vadesiGecmis, vadesiGecmisToplam: yuv(vadesiGecmis.reduce((t, x) => t + x.tutar, 0), 2), iptalEdilen,
      enDusuk: haftalar.reduce((m, h) => Math.min(m, h.kapanis), Infinity), ilkAcik: ilkAcik ? { no: ilkAcik.no, bas: ilkAcik.bas, kapanis: ilkAcik.kapanis } : null,
      toplamTahminiGiris: yuv(haftalar.reduce((t, h) => t + h.tahminiGiris, 0), 2), toplamTahminiCikis: yuv(haftalar.reduce((t, h) => t + h.tahminiCikis, 0), 2),
      toplamGercekGiris: yuv(haftalar.reduce((t, h) => t + h.gercekGiris, 0), 2) };
  };
  // Tedarikçi borcu: teslim alınan alımlardan yapılan ödemeler düşülür (eski tarihli alım önce kapanır). Vade = alım tarihi + vadeGun
  H.tedarikciBorclari = function (alimlar, odemeler, vadeGun) {
    let tedarikci = {};
    (alimlar || []).filter(a => a.durum === 'teslim' || a.durum === 'siparis').forEach(a => {
      (tedarikci[a.tedarikciId || '-'] = tedarikci[a.tedarikciId || '-'] || { alimlar: [], odenen: 0 }).alimlar.push(a);
    });
    (odemeler || []).forEach(o => { let t = tedarikci[o.tedarikciId || '-']; if (t) t.odenen += sayi(o.tutar); });
    let sonuc = [];
    Object.entries(tedarikci).forEach(([id, t]) => {
      let kalanOdeme = t.odenen;
      t.alimlar.sort((a, b) => String(a.tarih).localeCompare(String(b.tarih))).forEach(a => {
        let tutar = sayi(a.toplam), dus = Math.min(tutar, kalanOdeme); kalanOdeme -= dus;
        let kalan = yuv(tutar - dus, 2); if (kalan <= 0) return;
        let d = H.tarihAl(a.tarih) || new Date();
        sonuc.push({ tedarikciId: id, alimId: a.id, kalan, vade: H.isoGun(gunEkle(d, vadeGun == null ? 30 : vadeGun)) });
      });
    });
    return sonuc;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = H;
  else kok.DMH5 = H;
})(typeof window !== 'undefined' ? window : this);
