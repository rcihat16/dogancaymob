// ============================================================================
// Doğançay Mobilya V4 – saf hesap işlevleri (DOM ve Firebase kullanmaz)
// Tarayıcıda window.DMH olarak, Node testlerinde require() ile kullanılır.
// tests/unit/v4-hesap.test.js bu dosyayı test eder.
// ============================================================================
(function (kok) {
  'use strict';
  const H = {};

  // ---------------------------------------------------------------- genel
  H.yuvarla = (n, b = 0) => { let k = Math.pow(10, b); return Math.round((+n || 0) * k) / k; };
  H.trKucuk = s => String(s || '').toLocaleLowerCase('tr-TR');
  H.slug = function (metin) {
    const harf = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'i̇': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
    return H.trKucuk(metin).replace(/[çğıöşüâîû]|i̇/g, c => harf[c] || c)
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);
  };
  // ISO gün (YYYY-AA-GG) yerel saatle
  H.isoGun = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  H.tarihAl = function (t) {
    if (!t) return null;
    if (t instanceof Date) return t;
    if (typeof t.toDate === 'function') return t.toDate();
    if (typeof t.seconds === 'number') return new Date(t.seconds * 1000);
    if (typeof t === 'number') return new Date(t);
    let s = String(t), m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    let d = new Date(s); return isNaN(d) ? null : d;
  };

  // ---------------------------------------------------------------- 1. iş ortakları
  const ORTAK_ON = { 'Mimar': 'MIM', 'İç mimar': 'ICM', 'Emlakçı': 'EML', 'Tadilat firması': 'TAD', 'İnşaat firması': 'INS', 'Diğer': 'ORT' };
  H.ORTAK_TURLERI = Object.keys(ORTAK_ON);
  // Karışması kolay harfler (0/O, 1/I) kullanılmaz
  H.refKodUret = function (tur, rastgele) {
    const A = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
    let r = rastgele || Math.random, s = '';
    for (let i = 0; i < 4; i++) s += A[Math.floor(r() * A.length) % A.length];
    return (ORTAK_ON[tur] || 'ORT') + s;
  };
  H.refKodGecerli = k => /^[A-Z]{3}[A-Z0-9]{4}$/.test(String(k || ''));
  // Web kaynağından referans kodu: "ref=MIMAB12 / ..." ya da "...?ref=MIMAB12"
  H.refKodBul = function (kaynak) {
    let m = String(kaynak || '').match(/(?:^|[\s/?&;|])ref[=:]([A-Z0-9]{7})\b/i);
    return m ? m[1].toUpperCase() : '';
  };
  // Ortak performansı: adaylar ve siparişler üzerinden
  H.ortakPerformans = function (ortakId, adaylar, siparisler) {
    let a = (adaylar || []).filter(x => x.isOrtagiId === ortakId);
    let kaz = a.filter(x => x.asama === 'Kazanıldı');
    let kapanan = a.filter(x => x.asama === 'Kazanıldı' || x.asama === 'Kaybedildi');
    let sipIdler = new Set(kaz.map(x => x.siparisId).filter(Boolean));
    (siparisler || []).forEach(s => { if (s.isOrtagiId === ortakId) sipIdler.add(s.id); });
    let sip = (siparisler || []).filter(s => sipIdler.has(s.id));
    let tutar = sip.reduce((t, s) => t + (+s.toplamNum || 0), 0);
    return { aday: a.length, acik: a.length - kapanan.length, kazanilan: kaz.length, kaybedilen: kapanan.length - kaz.length,
      donusum: kapanan.length ? H.yuvarla(kaz.length / kapanan.length * 100) : null, siparis: sip.length, tutar };
  };

  // ---------------------------------------------------------------- 2. hızlı dönüş
  H.DONUS_VARSAYILAN = { hedefDk: 15, uyariDk: 60, kritikDk: 1440, mesaiBas: 9, mesaiSon: 19 };
  H.dakikaFark = (bas, son) => { let a = H.tarihAl(bas), b = H.tarihAl(son); return a && b ? Math.max(0, Math.round((b - a) / 60000)) : null; };
  // Durum: 'zamaninda' | 'uyari' | 'gecikti' | 'kritik'
  H.donusSinifi = function (dk, h) {
    h = Object.assign({}, H.DONUS_VARSAYILAN, h || {});
    if (dk == null) return '';
    if (dk <= h.hedefDk) return 'zamaninda';
    if (dk <= h.uyariDk) return 'uyari';
    if (dk <= h.kritikDk) return 'gecikti';
    return 'kritik';
  };
  H.sureYaz = function (dk) {
    if (dk == null) return '-';
    if (dk < 60) return dk + ' dk';
    if (dk < 1440) return Math.floor(dk / 60) + ' sa ' + (dk % 60 ? dk % 60 + ' dk' : '');
    return Math.floor(dk / 1440) + ' gün ' + (Math.floor(dk % 1440 / 60) ? Math.floor(dk % 1440 / 60) + ' sa' : '');
  };
  // Adaylar listesinden dönüş istatistiği
  H.donusOzet = function (adaylar, h, simdi) {
    h = Object.assign({}, H.DONUS_VARSAYILAN, h || {});
    simdi = simdi || new Date();
    let sureler = [], bekleyen = [];
    (adaylar || []).forEach(a => {
      let bas = H.tarihAl(a.talepZamani || a.olusturma); if (!bas) return;
      if (a.ilkIletisim) { let dk = H.dakikaFark(bas, a.ilkIletisim); if (dk != null) sureler.push(dk); }
      else if (!['Kazanıldı', 'Kaybedildi'].includes(a.asama)) bekleyen.push({ a, dk: H.dakikaFark(bas, simdi) });
    });
    sureler.sort((x, y) => x - y);
    let medyan = sureler.length ? (sureler.length % 2 ? sureler[(sureler.length - 1) / 2] : Math.round((sureler[sureler.length / 2 - 1] + sureler[sureler.length / 2]) / 2)) : null;
    let hedefte = sureler.filter(x => x <= h.hedefDk).length;
    bekleyen.sort((x, y) => y.dk - x.dk);
    return { olculen: sureler.length, medyan, hedefOrani: sureler.length ? H.yuvarla(hedefte / sureler.length * 100) : null,
      bekleyen, geciken: bekleyen.filter(b => b.dk > h.hedefDk) };
  };

  // ---------------------------------------------------------------- 3. keşif randevusu
  H.RANDEVU_ARALIKLARI = ['09:00-11:00', '11:00-13:00', '13:00-15:00', '15:00-17:00', '17:00-19:00'];
  // Aynı gün ve saat aralığındaki onaylı randevular (iptal edilenler hariç)
  H.randevuCakisma = function (randevular, tarih, aralik, haricId) {
    return (randevular || []).filter(r => r.id !== haricId && r.durum === 'onaylandi' && r.tarih === tarih && r.aralik === aralik);
  };
  // Müşterinin seçebileceği en erken gün (bugünden 1 gün sonra) ve en geç gün (60 gün)
  H.randevuTarihGecerli = function (iso, bugun) {
    let d = H.tarihAl(iso); if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return false;
    let b = bugun ? new Date(bugun) : new Date(); b.setHours(0, 0, 0, 0);
    let fark = Math.round((d - b) / 86400000);
    return fark >= 1 && fark <= 60 && d.getDay() !== 0;
  };
  H.telefonGecerli = t => { let d = String(t || '').replace(/\D/g, ''); return d.length === 10 ? d[0] === '5' : d.length === 11 ? d.startsWith('05') : d.length === 12 ? d.startsWith('905') : false; };

  // ---------------------------------------------------------------- 5. formül ve modül kütüphanesi
  // Güvenli formül: sayı, + - * / ( ) ve tek harfli değişkenler (G Y D K C R). eval kullanılmaz.
  H.formul = function (formul, v) {
    let s = String(formul == null ? '' : formul).replace(/,/g, '.').replace(/\s+/g, '').toUpperCase();
    if (!s) return 0;
    if (!/^[0-9.+\-*/()GYDKCR]+$/.test(s)) throw new Error('Geçersiz formül: ' + formul);
    let i = 0;
    const ifade = () => { let x = terim(); while (s[i] === '+' || s[i] === '-') { let o = s[i++]; let y = terim(); x = o === '+' ? x + y : x - y; } return x; };
    const terim = () => { let x = carpan(); while (s[i] === '*' || s[i] === '/') { let o = s[i++]; let y = carpan(); if (o === '/' && !y) throw new Error('Sıfıra bölme: ' + formul); x = o === '*' ? x * y : x / y; } return x; };
    const carpan = () => {
      if (s[i] === '-') { i++; return -carpan(); }
      if (s[i] === '(') { i++; let x = ifade(); if (s[i] !== ')') throw new Error('Parantez kapanmadı: ' + formul); i++; return x; }
      if (s[i] && 'GYDKCR'.includes(s[i])) return +(v[s[i++]] || 0);
      let m = s.slice(i).match(/^\d+(\.\d+)?/); if (!m) throw new Error('Geçersiz formül: ' + formul);
      i += m[0].length; return parseFloat(m[0]);
    };
    let x = ifade(); if (i !== s.length) throw new Error('Geçersiz formül: ' + formul);
    return x;
  };

  const TABAKA = { en: 2800, boy: 2100 };
  H.TABAKA = TABAKA;
  // Standart bilyalı ray boyları (mm)
  H.rayBoyu = D => { let l = [250, 300, 350, 400, 450, 500, 550, 600].filter(x => x <= D - 30); return l.length ? l[l.length - 1] : 0; };

  // Parça: [bileşen, ad, en, boy, adet, malzeme, kalınlık, bant, damar sabit]
  // Değişkenler: G genişlik, Y yükseklik, D derinlik (mm), K kapak, C çekmece, R raf. Gövde kalınlığı 18 mm kabul edilir.
  // Ek değişken: "R" çekmecelerde ray boyu yerine kullanılmaz; ray boyu ayrıca hesaplanır (kod: çekmece kutusu).
  const M = [
    { id: 'alt_kapakli', ad: 'Kapaklı alt dolap', grup: 'Mutfak',
      std: { G: 600, Y: 720, D: 560, K: 2, C: 0, R: 1 }, sinir: { G: [300, 1200], Y: [600, 900], D: [400, 650], K: [1, 2], R: [0, 3] },
      parcalar: [['Gövde', 'Yan', 'D', 'Y', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Taban', 'D', 'G-36', '1', 'Gövde', 18, '1U', 1],
        ['Gövde', 'Üst kuşak', '100', 'G-36', '2', 'Gövde', 18, '0', 0], ['Raf', 'Raf', 'D-40', 'G-37', 'R', 'Gövde', 18, '1U', 0],
        ['Arkalık', 'Arkalık', 'G-10', 'Y-10', '1', 'Arkalık', 8, '0', 0], ['Kapak', 'Kapak', '(G-4-(K-1)*3)/K', 'Y-4', 'K', 'Kapak', 18, '2U2K', 1]],
      donanim: [['Menteşe', 'K*2'], ['Ayarlı ayak', '4'], ['Kulp', 'K'], ['Raf pimi', 'R*4'], ['Minifix bağlantı', '8']],
      not: 'Tezgah ayrı ölçülür. Ayak yüksekliği (genelde 100 mm) gövdeye dahil değildir.' },
    { id: 'alt_cekmeceli', ad: 'Çekmeceli alt dolap', grup: 'Mutfak',
      std: { G: 600, Y: 720, D: 560, K: 0, C: 3, R: 0 }, sinir: { G: [300, 1200], Y: [600, 900], D: [400, 650], C: [2, 4] },
      parcalar: [['Gövde', 'Yan', 'D', 'Y', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Taban', 'D', 'G-36', '1', 'Gövde', 18, '1U', 1],
        ['Gövde', 'Üst kuşak', '100', 'G-36', '2', 'Gövde', 18, '0', 0], ['Arkalık', 'Arkalık', 'G-10', 'Y-10', '1', 'Arkalık', 8, '0', 0],
        ['Çekmece', 'Çekmece önü', 'G-4', '(Y-4-(C-1)*3)/C', 'C', 'Kapak', 18, '2U2K', 1],
        ['Çekmece', 'Çekmece yanı', '@RAY', '@KUTU_Y', 'C*2', 'Gövde', 18, '1U', 0],
        ['Çekmece', 'Çekmece ön/arka iç', 'G-98', '@KUTU_Y', 'C*2', 'Gövde', 18, '1U', 0],
        ['Çekmece', 'Çekmece tabanı', 'G-72', '@RAY-10', 'C', 'Arkalık', 8, '0', 0]],
      donanim: [['Bilyalı ray (takım)', 'C'], ['Ayarlı ayak', '4'], ['Kulp', 'C'], ['Minifix bağlantı', '8']],
      not: 'Ray boyu derinliğe göre otomatik seçilir. Ray boşluğu her yanda 13 mm kabul edilmiştir; kullandığınız ray kataloğuna göre kontrol edin.' },
    { id: 'evye', ad: 'Evye dolabı', grup: 'Mutfak',
      std: { G: 800, Y: 720, D: 560, K: 2, C: 0, R: 0 }, sinir: { G: [600, 1200], Y: [600, 900], D: [500, 650], K: [1, 2] },
      parcalar: [['Gövde', 'Yan', 'D', 'Y', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Taban', 'D', 'G-36', '1', 'Gövde', 18, '1U', 1],
        ['Gövde', 'Üst kuşak', '100', 'G-36', '2', 'Gövde', 18, '0', 0], ['Kapak', 'Kapak', '(G-4-(K-1)*3)/K', 'Y-4', 'K', 'Kapak', 18, '2U2K', 1]],
      donanim: [['Menteşe', 'K*2'], ['Ayarlı ayak', '4'], ['Kulp', 'K'], ['Alüminyum taban koruma', '1'], ['Minifix bağlantı', '8']],
      not: 'Tesisat için arkalık konmaz. Taban suya dayanıklı malzeme ya da alüminyum koruma ile korunmalıdır.' },
    { id: 'firin', ad: 'Fırın dolabı (ankastre)', grup: 'Mutfak',
      std: { G: 600, Y: 720, D: 560, K: 0, C: 1, R: 0 }, sinir: { G: [596, 620], Y: [700, 900], D: [550, 650] },
      parcalar: [['Gövde', 'Yan', 'D', 'Y', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Taban', 'D', 'G-36', '1', 'Gövde', 18, '1U', 1],
        ['Gövde', 'Fırın rafı', 'D-50', 'G-36', '1', 'Gövde', 18, '1U', 0], ['Gövde', 'Üst kuşak', '100', 'G-36', '1', 'Gövde', 18, '0', 0],
        ['Çekmece', 'Alt çekmece önü', 'G-4', 'Y-604', 'C', 'Kapak', 18, '2U2K', 1]],
      donanim: [['Bilyalı ray (takım)', 'C'], ['Ayarlı ayak', '4'], ['Kulp', 'C'], ['Minifix bağlantı', '6']],
      not: 'Fırın nişi 600 mm yükseklik ve en az 560 mm iç genişlik içindir. Fırının montaj kılavuzundaki havalandırma boşluğunu kontrol edin.' },
    { id: 'ust', ad: 'Üst dolap', grup: 'Mutfak',
      std: { G: 600, Y: 720, D: 320, K: 2, C: 0, R: 1 }, sinir: { G: [300, 1200], Y: [350, 1000], D: [280, 400], K: [1, 2], R: [0, 3] },
      parcalar: [['Gövde', 'Yan', 'D', 'Y', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Tavan / taban', 'D', 'G-36', '2', 'Gövde', 18, '1U', 1],
        ['Raf', 'Raf', 'D-20', 'G-37', 'R', 'Gövde', 18, '1U', 0], ['Arkalık', 'Arkalık', 'G-10', 'Y-10', '1', 'Arkalık', 8, '0', 0],
        ['Kapak', 'Kapak', '(G-4-(K-1)*3)/K', 'Y-4', 'K', 'Kapak', 18, '2U2K', 1]],
      donanim: [['Menteşe', 'K*2'], ['Dolap askı aparatı', '2'], ['Kulp', 'K'], ['Raf pimi', 'R*4'], ['Minifix bağlantı', '8']],
      not: 'Duvar askı rayının taşıma kapasitesini ve duvar yapısını keşifte kontrol edin.' },
    { id: 'boy', ad: 'Boy dolabı', grup: 'Mutfak',
      std: { G: 600, Y: 2100, D: 560, K: 1, C: 0, R: 4 }, sinir: { G: [400, 900], Y: [1800, 2600], D: [500, 650], K: [1, 2], R: [1, 6] },
      parcalar: [['Gövde', 'Yan', 'D', 'Y', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Tavan / taban', 'D', 'G-36', '2', 'Gövde', 18, '1U', 1],
        ['Gövde', 'Sabit orta raf', 'D-20', 'G-36', '1', 'Gövde', 18, '1U', 0], ['Raf', 'Raf', 'D-40', 'G-37', 'R', 'Gövde', 18, '1U', 0],
        ['Arkalık', 'Arkalık', 'G-10', 'Y-10', '1', 'Arkalık', 8, '0', 0],
        ['Kapak', 'Alt kapak', '(G-4-(K-1)*3)/K', '(Y-7)/2', 'K', 'Kapak', 18, '2U2K', 1], ['Kapak', 'Üst kapak', '(G-4-(K-1)*3)/K', '(Y-7)/2', 'K', 'Kapak', 18, '2U2K', 1]],
      donanim: [['Menteşe', 'K*2*3'], ['Ayarlı ayak', '4'], ['Kulp', 'K*2'], ['Raf pimi', 'R*4'], ['Minifix bağlantı', '10']],
      not: 'Kapaklar ikiye bölünmüştür; boy kapak isteniyorsa kapak boyu 2200 mm\'yi geçmemelidir.' },
    { id: 'kose', ad: 'Köşe dolabı (kör köşe)', grup: 'Mutfak',
      std: { G: 900, Y: 720, D: 560, K: 1, C: 0, R: 1 }, sinir: { G: [900, 1250], Y: [600, 900], D: [500, 650], K: [1, 1], R: [0, 2] },
      parcalar: [['Gövde', 'Yan', 'D', 'Y', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Taban', 'D', 'G-36', '1', 'Gövde', 18, '1U', 1],
        ['Gövde', 'Üst kuşak', '100', 'G-36', '2', 'Gövde', 18, '0', 0], ['Raf', 'Raf', 'D-40', 'G-37', 'R', 'Gövde', 18, '1U', 0],
        ['Arkalık', 'Arkalık', 'G-10', 'Y-10', '1', 'Arkalık', 8, '0', 0], ['Kapak', 'Kapak', 'G-D-4', 'Y-4', 'K', 'Kapak', 18, '2U2K', 1],
        ['Kapak', 'Kör panel', 'D-4', 'Y-4', '1', 'Kapak', 18, '1U', 1]],
      donanim: [['Menteşe', 'K*2'], ['Ayarlı ayak', '4'], ['Kulp', 'K'], ['Raf pimi', 'R*4'], ['Köşe aksesuarı (isteğe bağlı)', '0'], ['Minifix bağlantı', '8']],
      not: 'Köşe ölçüsü ve komşu dolabın kapak açılımı yerinde kontrol edilmelidir.' },
    { id: 'gardirop', ad: 'Gardırop modülü', grup: 'Gardırop',
      std: { G: 900, Y: 2300, D: 600, K: 2, C: 2, R: 2 }, sinir: { G: [400, 1200], Y: [1800, 2700], D: [550, 650], K: [1, 2], C: [0, 3], R: [0, 5] },
      parcalar: [['Gövde', 'Yan', 'D', 'Y', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Tavan / taban', 'D', 'G-36', '2', 'Gövde', 18, '1U', 1],
        ['Raf', 'Raf', 'D-40', 'G-37', 'R', 'Gövde', 18, '1U', 0], ['Baza', 'Baza', '100', 'G-36', '2', 'Gövde', 18, '1U', 0],
        ['Arkalık', 'Arkalık', 'G-10', 'Y-110', '1', 'Arkalık', 8, '0', 0], ['Kapak', 'Kapak', '(G-4-(K-1)*3)/K', 'Y-104', 'K', 'Kapak', 18, '2U2K', 1],
        ['Çekmece', 'İç çekmece önü', 'G-80', '180', 'C', 'Gövde', 18, '2U2K', 1], ['Çekmece', 'Çekmece yanı', '@RAY', '140', 'C*2', 'Gövde', 18, '1U', 0],
        ['Çekmece', 'Çekmece arka', 'G-134', '140', 'C', 'Gövde', 18, '1U', 0], ['Çekmece', 'Çekmece tabanı', 'G-108', '@RAY-10', 'C', 'Arkalık', 8, '0', 0]],
      donanim: [['Menteşe', 'K*4'], ['Askı borusu (m)', '(G-36)/1000'], ['Askı borusu taşıyıcı', '2'], ['Bilyalı ray (takım)', 'C'], ['Kulp', 'K'], ['Raf pimi', 'R*4'], ['Minifix bağlantı', '12']],
      not: 'İç çekmeceler kapak arkasında kalır, kapak menteşe payı (40 mm) bırakılmıştır.' },
    { id: 'raf', ad: 'Raf / kitaplık modülü', grup: 'Raf',
      std: { G: 800, Y: 1800, D: 300, K: 0, C: 0, R: 4 }, sinir: { G: [300, 1000], Y: [400, 2600], D: [200, 450], R: [1, 8] },
      parcalar: [['Gövde', 'Yan', 'D', 'Y', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Tavan / taban', 'D', 'G-36', '2', 'Gövde', 18, '1U', 1],
        ['Raf', 'Raf', 'D-10', 'G-37', 'R', 'Gövde', 18, '1U', 0], ['Arkalık', 'Arkalık', 'G-10', 'Y-10', '1', 'Arkalık', 8, '0', 0]],
      donanim: [['Raf pimi', 'R*4'], ['Duvara sabitleme aparatı', '2'], ['Minifix bağlantı', '8']],
      not: 'Boyu 1200 mm\'den yüksek açık raflar devrilmeye karşı duvara sabitlenmelidir.' },
    { id: 'banyo_alt', ad: 'Banyo alt dolabı', grup: 'Banyo',
      std: { G: 800, Y: 550, D: 450, K: 2, C: 0, R: 0 }, sinir: { G: [400, 1400], Y: [400, 900], D: [350, 550], K: [1, 2], R: [0, 1] },
      parcalar: [['Gövde', 'Yan', 'D', 'Y', '2', 'Gövde', 18, '2U1K', 1], ['Gövde', 'Taban', 'D', 'G-36', '1', 'Gövde', 18, '1U', 1],
        ['Gövde', 'Üst kuşak', '100', 'G-36', '2', 'Gövde', 18, '0', 0], ['Raf', 'Raf', 'D-60', 'G-37', 'R', 'Gövde', 18, '1U', 0],
        ['Kapak', 'Kapak', '(G-4-(K-1)*3)/K', 'Y-4', 'K', 'Kapak', 18, '2U2K', 1]],
      donanim: [['Menteşe', 'K*2'], ['Duvar askı aparatı', '2'], ['Kulp', 'K'], ['Minifix bağlantı', '8']],
      not: 'Banyoda suya dayanıklı (yeşil) MDF ve tüm kenarlarda bant önerilir. Lavabo tesisatı için arkalık konmamıştır.' },
    { id: 'banyo_ust', ad: 'Banyo üst (aynalı) dolap', grup: 'Banyo',
      std: { G: 600, Y: 700, D: 160, K: 2, C: 0, R: 2 }, sinir: { G: [400, 1200], Y: [400, 900], D: [120, 250], K: [1, 3], R: [0, 3] },
      parcalar: [['Gövde', 'Yan', 'D', 'Y', '2', 'Gövde', 18, '2U1K', 1], ['Gövde', 'Tavan / taban', 'D', 'G-36', '2', 'Gövde', 18, '1U', 1],
        ['Raf', 'Cam raf (ölçü)', 'D-30', 'G-40', 'R', 'Cam', 6, '0', 0], ['Arkalık', 'Arkalık', 'G-10', 'Y-10', '1', 'Arkalık', 8, '0', 0],
        ['Kapak', 'Ayna taşıyıcı kapak', '(G-4-(K-1)*3)/K', 'Y-4', 'K', 'Kapak', 18, '2U2K', 1]],
      donanim: [['Menteşe', 'K*2'], ['Ayna (kapak ölçüsünde)', 'K'], ['Duvar askı aparatı', '2'], ['Minifix bağlantı', '8']],
      not: 'Cam raflar camcıya ölçü olarak verilir, tabakadan kesilmez.' }
  ];
  H.MODULLER = M;

  // Modül hesabı: { parcalar, donanim, uyarilar:[{tur:'hata'|'uyari', metin}], degerler }
  H.modulHesapla = function (modul, olcu) {
    let m = typeof modul === 'string' ? M.find(x => x.id === modul) : modul;
    if (!m) throw new Error('Modül bulunamadı');
    let v = Object.assign({}, m.std);
    Object.keys(olcu || {}).forEach(k => { let x = parseFloat(String(olcu[k]).replace(',', '.')); if (!isNaN(x)) v[k] = x; });
    ['K', 'C', 'R'].forEach(k => v[k] = Math.max(0, Math.round(v[k] || 0)));
    let uyarilar = [];
    const ek = (tur, metin) => uyarilar.push({ tur, metin });
    Object.entries(m.sinir || {}).forEach(([k, [a, b]]) => {
      if (v[k] < a || v[k] > b) ek(k === 'G' || k === 'Y' || k === 'D' ? 'uyari' : 'hata', `${({ G: 'Genişlik', Y: 'Yükseklik', D: 'Derinlik', K: 'Kapak sayısı', C: 'Çekmece sayısı', R: 'Raf sayısı' })[k]} ${v[k]} — bu modül için önerilen aralık ${a}–${b}.`);
    });
    if (v.G <= 36 || v.Y <= 36 || v.D <= 0) { ek('hata', 'Genişlik, yükseklik ve derinlik gövde kalınlığından büyük olmalı.'); return { parcalar: [], donanim: [], uyarilar, degerler: v }; }
    let ray = H.rayBoyu(v.D);
    let onBoy = v.C ? (v.Y - 4 - (v.C - 1) * 3) / v.C : 0;
    let kutuY = Math.max(0, Math.min(250, onBoy - 60));
    const coz = f => {
      let s = String(f).replace(/@RAY/g, String(ray)).replace(/@KUTU_Y/g, String(kutuY));
      return H.formul(s, v);
    };
    let parcalar = [];
    m.parcalar.forEach(([bilesen, ad, en, boy, adet, malzeme, kalinlik, bant, damar]) => {
      let n = Math.round(coz(adet)); if (n <= 0) return;
      let a = H.yuvarla(coz(en), 1), b = H.yuvarla(coz(boy), 1), gen = a, yuk = b;
      // Damarlı parçada "en" damar yönüdür (tabakanın 2800 mm kenarı); damar uzun kenar boyunca kabul edilir
      if (damar && b > a) { let t = a; a = b; b = t; }
      parcalar.push({ bilesen, ad, en: a, boy: b, adet: n, malzeme, kalinlik, bant, damar: !!damar, gen, yuk });
    });
    let donanim = m.donanim.map(([ad, f]) => ({ ad, adet: H.yuvarla(coz(f), 2) })).filter(d => d.adet > 0);
    // Fiziksel üretim kontrolleri
    if (/@RAY/.test(JSON.stringify(m.parcalar)) && v.C > 0 && !ray) ek('hata', 'Derinlik çekmece rayı için yetersiz (en kısa ray 250 mm, derinlik en az 280 mm olmalı).');
    if (v.C > 0 && m.parcalar.some(p => p[1] === 'Çekmece önü') && onBoy < 120) ek('hata', `Çekmece önü ${Math.round(onBoy)} mm: 120 mm'den küçük çekmece önü yapılamaz. Çekmece sayısını azaltın.`);
    parcalar.forEach(p => {
      let ad = `${p.bilesen} – ${p.ad}`;
      if (!(p.en > 0 && p.boy > 0)) { ek('hata', `${ad}: ölçü sıfır ya da negatif çıktı (${p.en} × ${p.boy}).`); return; }
      if (p.malzeme === 'Cam') return;
      let duz = p.en <= TABAKA.en && p.boy <= TABAKA.boy, cevrik = p.en <= TABAKA.boy && p.boy <= TABAKA.en;
      if (!duz && !cevrik) ek('hata', `${ad}: ${p.en} × ${p.boy} mm tabakadan (${TABAKA.en} × ${TABAKA.boy}) büyük.`);
      else if (p.damar && !duz) ek('uyari', `${ad}: damar yönü korunursa tabakaya sığmıyor; damar yönünü kontrol edin.`);
      if (p.bilesen === 'Kapak' && p.ad !== 'Kör panel') {
        if (p.gen > 600) ek('uyari', `${ad}: kapak genişliği ${p.gen} mm (600 mm üstü kapak sarkabilir, kapak sayısını artırın).`);
        if (p.yuk > 2500) ek('hata', `${ad}: kapak boyu ${p.yuk} mm (2500 mm üstü kapak eğilir, kapağı bölün).`);
        else if (p.yuk > 2200) ek('uyari', `${ad}: kapak boyu ${p.yuk} mm (2200 mm üstü: en az 5 menteşe ve kapak düzeltici kullanın).`);
        if (p.gen < 100) ek('hata', `${ad}: kapak genişliği ${p.gen} mm çok dar.`);
      }
      if (p.bilesen === 'Raf' && p.kalinlik <= 18 && p.yuk > 900) ek('uyari', `${ad}: ${p.yuk} mm açıklıkta 18 mm raf sarkar; ara dikme ekleyin.`);
      if (p.kalinlik >= 18 && Math.min(p.en, p.boy) < 50) ek('uyari', `${ad}: ${Math.min(p.en, p.boy)} mm dar parça kesimde zor işlenir.`);
    });
    if (v.Y > 1200 && m.grup === 'Raf') ek('uyari', 'Yüksek açık raf duvara sabitlenmelidir.');
    return { parcalar, donanim, uyarilar, degerler: v, rayBoyu: ray };
  };
  H.modulGecerli = sonuc => !sonuc.uyarilar.some(u => u.tur === 'hata');

  // ---------------------------------------------------------------- 6. iş süreleri
  H.SURE_ASAMALARI = [['hazirlik', 'Hazırlık'], ['kesim', 'Kesim'], ['bantlama', 'Bantlama'], ['delik', 'Delik'], ['govde', 'Gövde montajı'], ['kapak', 'Kapak ayarı'], ['montaj', 'Montaj (müşteride)']];
  // Varsayılan tahmin: cephe m² başına dakika (işletme kendi değerini girmeli)
  H.SURE_TAHMIN_VARSAYILAN = { hazirlik: 10, kesim: 20, bantlama: 15, delik: 12, govde: 25, kapak: 10, montaj: 45 };
  H.kayitDakika = function (k, simdi) {
    if (k.sureDk != null && k.durum === 'bitti') return +k.sureDk;
    let b = H.tarihAl(k.baslangic); if (!b) return 0;
    let s = k.bitis ? H.tarihAl(k.bitis) : (simdi || new Date());
    return Math.max(0, Math.round((s - b) / 60000 - (+k.duraklatmaDk || 0)));
  };
  // Sipariş süre özeti. tahminDkM2: aşama → dk/m², m2: sipariş cephe m², saatUcret: TL (yalnız yetkiliye verilir)
  H.sureOzet = function (kayitlar, m2, tahminDkM2, saatUcret, simdi) {
    tahminDkM2 = Object.assign({}, H.SURE_TAHMIN_VARSAYILAN, tahminDkM2 || {});
    let asamalar = {}, toplamG = 0, toplamT = 0;
    H.SURE_ASAMALARI.forEach(([k, ad]) => {
      let g = (kayitlar || []).filter(x => x.asama === k).reduce((t, x) => t + H.kayitDakika(x, simdi), 0);
      let t = Math.round((+m2 || 0) * (+tahminDkM2[k] || 0));
      asamalar[k] = { ad, gercek: g, tahmin: t, fark: g - t };
      toplamG += g; toplamT += t;
    });
    let ucret = +saatUcret || 0;
    return { asamalar, gercek: toplamG, tahmin: toplamT, fark: toplamG - toplamT,
      verimlilik: toplamG && toplamT ? H.yuvarla(toplamT / toplamG * 100) : null,
      iscilikMaliyeti: ucret ? H.yuvarla(toplamG / 60 * ucret, 2) : null };
  };

  // ---------------------------------------------------------------- 7. hata ve fire
  H.HATA_KATEGORILERI = ['Yanlış ölçü', 'Yanlış kesim', 'Bantlama hatası', 'Delik hatası', 'Malzeme kusuru', 'Tasarım hatası', 'Montaj hatası', 'Müşteri değişikliği'];
  // Tahmini zarar = ek malzeme + ek işçilik süresi × saat ücreti (elle girilen zarar varsa o kullanılır)
  H.hataZarari = (m, saatUcret) => {
    if (m && m.tahminiZarar != null && m.tahminiZarar !== '') return +m.tahminiZarar || 0;
    return H.yuvarla((+(m && m.ekMalzeme) || 0) + (+(m && m.ekIscilikDk) || 0) / 60 * (+saatUcret || 0), 2);
  };
  H.hataOzet = function (kayitlar, maliyetler, ay, saatUcret) {
    let l = (kayitlar || []).filter(k => !ay || String(k.tarih || '').slice(0, 7) === ay);
    let kat = {};
    l.forEach(k => {
      let x = kat[k.kategori] = kat[k.kategori] || { kategori: k.kategori, adet: 0, zarar: 0, dk: 0 };
      x.adet++; x.dk += +k.ekIscilikDk || 0;
      x.zarar += H.hataZarari(Object.assign({ ekIscilikDk: k.ekIscilikDk }, (maliyetler || {})[k.id] || {}), saatUcret);
    });
    let liste = Object.values(kat).sort((a, b) => b.adet - a.adet || b.zarar - a.zarar);
    return { adet: l.length, acik: l.filter(k => k.durum !== 'cozuldu').length, zarar: H.yuvarla(liste.reduce((t, x) => t + x.zarar, 0), 2),
      dk: liste.reduce((t, x) => t + x.dk, 0), kategoriler: liste, enCok: liste[0] ? liste[0].kategori : null };
  };

  // ---------------------------------------------------------------- 8. parça QR
  H.PARCA_ASAMALARI = [['bekliyor', 'Kesim bekliyor'], ['kesildi', 'Kesildi'], ['bantlandi', 'Bantlandı'], ['delindi', 'Delindi'], ['kontrol', 'Kontrol edildi'], ['paket', 'Paketlendi']];
  // BOM parçalarını tek tek etiketlenecek parçalara açar; kod: {sipariş}-{3 haneli sıra}
  H.parcaEtiketleri = function (siparisId, parcalar) {
    let l = [], n = 0;
    (parcalar || []).forEach(p => {
      for (let i = 0; i < (Math.round(+p.adet) || 0); i++) {
        n++;
        l.push({ kod: siparisId + '-' + String(n).padStart(3, '0'), ad: `${p.bilesen || ''} – ${p.ad || ''}`.replace(/^ – /, ''),
          en: +p.en, boy: +p.boy, malzeme: [p.malzeme, p.kalinlik ? p.kalinlik + ' mm' : ''].filter(Boolean).join(' '), bant: p.bant || '0', sira: i + 1, toplam: Math.round(+p.adet) });
      }
    });
    return l;
  };
  H.parcaKodCoz = kod => { let m = String(kod || '').match(/^(.+)-(\d{3,4})$/); return m ? { siparisId: m[1], no: +m[2] } : null; };
  H.parcaIlerleme = function (durumlar, kodlar) {
    let say = {}; H.PARCA_ASAMALARI.forEach(([k]) => say[k] = 0);
    (kodlar || []).forEach(k => { let d = (durumlar || {})[k]; say[(d && d.a) || 'bekliyor']++; });
    let toplam = (kodlar || []).length;
    return { say, toplam, paket: say.paket, yuzde: toplam ? H.yuvarla(say.paket / toplam * 100) : 0 };
  };

  // ---------------------------------------------------------------- 9. ölçü ve kapsam onayı
  // Kanonik JSON: anahtarlar sıralı, böylece aynı içerik hep aynı özeti verir
  H.kanonik = function k(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(k).join(',') + ']';
    return '{' + Object.keys(v).filter(x => v[x] !== undefined).sort().map(x => JSON.stringify(x) + ':' + k(v[x])).join(',') + '}';
  };
  H.ozetHash = async function (obj) {
    let veri = new TextEncoder().encode(H.kanonik(obj));
    let c = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto : require('crypto').webcrypto;
    let h = await c.subtle.digest('SHA-256', veri);
    return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, '0')).join('');
  };

  // ---------------------------------------------------------------- 10. muhasebe aktarımı
  H.ODEME_YONTEMLERI = ['Nakit', 'Havale / EFT', 'Kredi kartı', 'Çek / senet', 'Diğer'];
  H.yontemTahmin = function (y, aciklama) {
    if (y) return y;
    let a = H.trKucuk(aciklama);
    if (/nakit|elden/.test(a)) return 'Nakit';
    if (/havale|eft|iban|banka/.test(a)) return 'Havale / EFT';
    if (/kart|pos|kredi/.test(a)) return 'Kredi kartı';
    if (/çek|senet/.test(a)) return 'Çek / senet';
    return '';
  };
  // Ay: "2026-12". Yalnız gerçekleşen para hareketleri (tahsil edilen ödemeler, giderler, tedarikçi ödemeleri)
  H.muhasebeSatirlari = function (veri, ay, ayar) {
    ayar = ayar || {};
    let satirlar = [];
    const ayda = t => { let d = H.tarihAl(t); return d && H.isoGun(d).slice(0, 7) === ay ? d : null; };
    (veri.siparisler || []).forEach(s => {
      if (!s.onayli) return;   // onaylanmamış teklifin ödemesi yok sayılır
      (s.odemeler || []).forEach((o, i) => {
        let d = ayda(o.tarih); if (!d) return;
        satirlar.push({ tarih: H.isoGun(d), tur: 'Tahsilat', musteri: s.musteri || '', tedarikci: '', aciklama: o.aciklama || '', tutar: +o.tutar || 0, yon: 'giris',
          yontem: H.yontemTahmin(o.yontem, o.aciklama), siparisNo: s.id, belge: o.belge || '' });
      });
    });
    (veri.giderler || []).forEach(g => {
      let d = ayda(g.tarih || g.timestamp); if (!d) return;
      satirlar.push({ tarih: H.isoGun(d), tur: 'Gider: ' + (g.tur || ''), musteri: '', tedarikci: g.tedarikci || '', aciklama: g.aciklama || '', tutar: +g.tutar || 0, yon: 'cikis',
        yontem: H.yontemTahmin(g.yontem, g.aciklama), siparisNo: g.siparisId || '', belge: g.belge || '' });
    });
    // Gidere de işlenmiş tedarikçi ödemeleri iki kez yazılmaz
    (veri.tedarikciOdemeleri || []).forEach(o => {
      if (o.giderId) return;
      let d = ayda(o.tarih); if (!d) return;
      satirlar.push({ tarih: H.isoGun(d), tur: 'Tedarikçi ödemesi', musteri: '', tedarikci: o.tedarikci || '', aciklama: o.aciklama || '', tutar: +o.tutar || 0, yon: 'cikis',
        yontem: H.yontemTahmin(o.yontem, o.aciklama), siparisNo: o.siparisId || '', belge: o.belge || '' });
    });
    satirlar.sort((a, b) => a.tarih.localeCompare(b.tarih) || a.tur.localeCompare(b.tur));
    // Muhasebecinin belirlediği vergi alanları: sabit değer ya da KDV dahil tutardan ayrıştırma
    let oran = parseFloat(ayar.kdvOrani);
    satirlar.forEach(r => {
      (ayar.alanlar || []).forEach(a => { if (a && a.ad) r['v_' + a.ad] = (r.yon === 'giris' ? a.giris : a.cikis) || a.deger || ''; });
      if (!isNaN(oran) && oran > 0 && ayar.kdvAyir) { r.matrah = H.yuvarla(r.tutar / (1 + oran / 100), 2); r.kdv = H.yuvarla(r.tutar - r.matrah, 2); }
    });
    let giris = satirlar.filter(r => r.yon === 'giris').reduce((t, r) => t + r.tutar, 0);
    let cikis = satirlar.filter(r => r.yon === 'cikis').reduce((t, r) => t + r.tutar, 0);
    return { satirlar, giris: H.yuvarla(giris, 2), cikis: H.yuvarla(cikis, 2), net: H.yuvarla(giris - cikis, 2) };
  };
  H.muhasebeSutunlari = function (ayar) {
    let s = [['tarih', 'Tarih'], ['tur', 'İşlem türü'], ['musteri', 'Müşteri'], ['tedarikci', 'Tedarikçi'], ['aciklama', 'Açıklama'], ['tutar', 'Tutar (TL)'], ['yontem', 'Ödeme yöntemi'], ['siparisNo', 'Sipariş no'], ['belge', 'Belge referansı']];
    if (ayar && ayar.kdvAyir && parseFloat(ayar.kdvOrani) > 0) s.push(['matrah', 'Matrah'], ['kdv', 'KDV (%' + parseFloat(ayar.kdvOrani) + ')']);
    ((ayar && ayar.alanlar) || []).forEach(a => { if (a && a.ad) s.push(['v_' + a.ad, a.ad]); });
    return s;
  };
  // excel: true → noktalı virgül ayraç, ondalık virgül, UTF-8 BOM (Türkçe Excel doğrudan açar)
  H.csv = function (satirlar, sutunlar, excel) {
    let ayr = excel ? ';' : ',';
    const hucre = (v, k) => {
      if (typeof v === 'number') v = excel ? String(v).replace('.', ',') : String(v);
      v = String(v == null ? '' : v);
      if (/^[=+\-@\t\r]/.test(v) && !(k === 'tutar' || k === 'matrah' || k === 'kdv')) v = "'" + v;   // formül enjeksiyonu engeli
      return /[",;\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    };
    let l = [sutunlar.map(s => hucre(s[1])).join(ayr)].concat(satirlar.map(r => sutunlar.map(s => hucre(r[s[0]], s[0])).join(ayr)));
    return (excel ? '﻿' : '') + l.join('\r\n');
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = H;
  else kok.DMH = H;
})(typeof window !== 'undefined' ? window : this);
