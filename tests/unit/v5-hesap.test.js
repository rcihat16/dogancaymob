// V5 saf hesap işlevleri birim testleri – çalıştırma: node tests/unit/v5-hesap.test.js
const H = require('../../assets/js/v5-hesap.js');
let gecen = 0, kalan = 0;
function t(ad, kosul, ek) { if (kosul) { gecen++; } else { kalan++; console.log('  ✗ ' + ad + (ek !== undefined ? ' → ' + JSON.stringify(ek) : '')); } }

console.log('Genel');
let a1 = H.erisimAnahtari(), a2 = H.erisimAnahtari();
t('erişim anahtarı 32 karakter, kurala uygun', a1.length === 32 && /^[A-Za-z0-9]{32}$/.test(a1) && H.anahtarGecerli(a1), a1);
t('erişim anahtarı her seferinde farklı', a1 !== a2);
t('kısa anahtar geçersiz', !H.anahtarGecerli('abc123') && !H.anahtarGecerli('x'.repeat(23)) && !H.anahtarGecerli('a/b' + 'x'.repeat(30)));

console.log('1) Fiyat ve minimum kâr');
let kural = { hedefKar: 30, minKar: 20, fireYuzde: 5, beklenmeyenYuzde: 2 };
t('kural doğrulama geçerli', H.kuralDogrula(kural).length === 0);
t('kural: min > hedef reddedilir', H.kuralDogrula({ hedefKar: 10, minKar: 20, fireYuzde: 0, beklenmeyenYuzde: 0 }).length === 1);
t('kural: eksik/yanlış değer reddedilir', H.kuralDogrula({ hedefKar: 95, minKar: -1, fireYuzde: 'x' }).length >= 3);
let b = { levha: 40000, bant: 2000, kesim: 3000, menteseRay: 5000, kulpAksesuar: 4000, iscilik: 10000, montaj: 4000, nakliye: 2000 };
let h = H.fiyatHesapla(b, kural);
t('fire otomatik (levha+bant × %5)', h.bilesenler.fire === 2100 && h.otomatik.fire, h.bilesenler);
t('beklenmeyen otomatik (%2 ara toplam)', h.bilesenler.beklenmeyen === 1442 && h.otomatik.beklenmeyen, h.bilesenler);
t('maliyet toplamı', h.maliyet === 73542, h.maliyet);
t('minimum fiyat = maliyet / (1 − %20)', h.minFiyat === Math.ceil(73542 / 0.8), h.minFiyat);
t('hedef fiyat = maliyet / (1 − %30)', h.hedefFiyat === Math.ceil(73542 / 0.7), h.hedefFiyat);
t('min fiyat güvenlik kuralıyla uyumlu', H.minFiyatKurala(h.minFiyat, h.maliyet, 20) && !H.minFiyatKurala(h.minFiyat - 100, h.maliyet, 20));
t('elle girilen fire korunur', H.fiyatHesapla(Object.assign({}, b, { fire: 999 }), kural).bilesenler.fire === 999);
t('negatif bileşen sıfırlanır', H.fiyatHesapla({ levha: -500 }, kural).bilesenler.levha === 0);
t('fiyat durumu: altında', H.fiyatDurumu(80000, h).durum === 'altinda');
t('fiyat durumu: uygun', H.fiyatDurumu(95000, h).durum === 'uygun');
t('fiyat durumu: hedef', H.fiyatDurumu(110000, h).durum === 'hedef');
t('kâr oranı', H.karOrani(100000, 75000) === 25 && H.karOrani(0, 5) === null);
t('maliyetsiz hesapta durum bilinmiyor', H.fiyatDurumu(1, H.fiyatHesapla({}, { hedefKar: 30, minKar: 20, fireYuzde: 0, beklenmeyenYuzde: 0 })).durum === 'bilinmiyor');
let det = { 'k00_Gövde tabakası': 10000, 'k01_Kapak tabakası': 8000, 'k02_Kesim': 1500, 'k03_Kenar bandı': 700, 'k04_Lake boya': 3000, 'k05_Çekmece rayı': 2000, 'k06_Menteşe': 900,
  'k07_Kulp': 600, 'k08_Tezgah / aksesuar': 4000, 'k09_Atölye işçiliği': 5000, 'k10_Montaj': 3000, 'k11_Nakliye': 1000, 'k12_Genel gider payı': 1200 };
let db = H.detaydanBilesenler(det);
t('detay → levha', db.levha === 18000, db);
t('detay → kesim ve işleme (kesim+boya)', db.kesim === 4500, db);
t('detay → menteşe ve ray', db.menteseRay === 2900, db);
t('detay → kulp ve aksesuar', db.kulpAksesuar === 4600, db);
t('detay → işçilik / montaj / nakliye / bant', db.iscilik === 5000 && db.montaj === 3000 && db.nakliye === 1000 && db.bant === 700, db);
t('detay → beklenmeyen (genel gider)', db.beklenmeyen === 1200, db);
t('oran yöntemi anahtarları', JSON.stringify(H.detaydanBilesenler({ govde: 100, donanim: 10, mentese: 5, ekstra: 7, montaj: 20, kesim: 3, ek: 1 })) === JSON.stringify({ levha: 100, bant: 0, kesim: 3, menteseRay: 15, kulpAksesuar: 7, iscilik: 0, montaj: 20, nakliye: 0, fire: 0, beklenmeyen: 1 }));
t('detay toplamı korunur', Object.values(db).reduce((a, x) => a + x, 0) === Object.values(det).reduce((a, x) => a + x, 0));
t('fiyat onayı gerekir: teklif → kaparo', H.fiyatOnayiGerekir('Teklif Verildi', 'Kaparo Alındı'));
t('fiyat onayı gerekmez: teklif içi', !H.fiyatOnayiGerekir('Ölçü Alındı', 'Teklif Verildi'));
t('fiyat onayı gerekmez: zaten kesin', !H.fiyatOnayiGerekir('Kaparo Alındı', 'Üretim Planlandı'));
t('onay geçerli: tutar eşit', H.onayGecerli({ satisFiyat: 1000, durum: 'uygun' }, 1000) && !H.onayGecerli({ satisFiyat: 1000, durum: 'uygun' }, 999) && !H.onayGecerli(null, 1));

console.log('2) Alternatifler');
let alt = { id: 'A1', ad: 'Premium', paket: 'Premium', kapak: 'Akrilik', satisFiyat: 150000, maliyet: 99000, kar: 51000, icNot: 'pazarlık', gorsel: 'assets/projeler/x.jpg', aciklama: 'Blum' };
let m = H.musteriAlternatifi(alt);
t('müşteri kopyasında maliyet/kâr/iç not yok', !('maliyet' in m) && !('kar' in m) && !('icNot' in m) && !JSON.stringify(m).includes('99000') && !JSON.stringify(m).includes('pazarlık'), m);
t('müşteri kopyası alanları', m.satisFiyat === 150000 && m.ozellik.kapak === 'Akrilik' && m.gorsel === 'assets/projeler/x.jpg');
t('güvensiz görsel atılır', H.musteriAlternatifi({ gorsel: 'javascript:alert(1)' }).gorsel === '' && H.musteriAlternatifi({ gorsel: 'assets/../x.jpg' }).gorsel === '' && H.gorselGuvenli('https://lh3.googleusercontent.com/a.jpg'));
let kop = H.alternatifKopyala(alt);
t('kopya yeni kimliksiz ve "(kopya)"', !kop.id && kop.ad === 'Premium (kopya)' && kop.kaynak === 'A1' && kop.kapak === 'Akrilik');
let kar = H.alternatifKarsilastir([{ kapak: 'Lake', govde: 'Beyaz', satisFiyat: 1 }, { kapak: 'Akrilik', govde: 'Beyaz', satisFiyat: 2 }]);
t('karşılaştırma farklı satırı işaretler', kar.find(x => x.k === 'kapak').farkli && !kar.find(x => x.k === 'govde').farkli && kar[kar.length - 1].k === 'satisFiyat');

console.log('3) Fire ve yeniden işleme');
let ay = '2026-12';
let hatalar = [
  { id: 'h1', kategori: 'Yanlış kesim', asama: 'kesim', neden: 'Makine / ekipman ayarı', tarih: '2026-12-02', ekIscilikDk: 60, durum: 'acik' },
  { id: 'h2', kategori: 'Yanlış kesim', asama: 'kesim', neden: 'Makine / ekipman ayarı', tarih: '2026-12-05', ekIscilikDk: 30, durum: 'cozuldu' },
  { id: 'h3', kategori: 'Nakliye hasarı', asama: 'sevkiyat', neden: 'Taşıma / paketleme', tarih: '2026-12-06', ekIscilikDk: 0, durum: 'acik' },
  { id: 'h4', kategori: 'Yanlış ölçü', asama: 'tasarim', tarih: '2026-11-20', ekIscilikDk: 10, durum: 'acik' }];
let mal = { h1: { ekMalzeme: 1000 }, h2: { ekMalzeme: 500 }, h3: { ekMalzeme: 2000, tahminiZarar: 3000 } };
let an = H.hataAnaliz(hatalar, mal, ay, 600);
t('aylık adet', an.adet === 3 && an.acik === 2, an);
t('fire (malzeme) maliyeti', an.fire === 1000 + 500 + 3000, an.fire);
t('yeniden işleme (işçilik) maliyeti', an.yenidenIsleme === 600 + 300, an.yenidenIsleme);
t('türe göre dağılım (en sık önce)', an.kategori[0].ad === 'Yanlış kesim' && an.kategori[0].adet === 2);
t('aşamaya göre dağılım', an.asama.find(x => x.ad === 'kesim').adet === 2 && an.asama.find(x => x.ad === 'sevkiyat').adet === 1);
t('tekrarlayan neden', an.tekrarlayan.length === 1 && an.tekrarlayan[0].adet === 2 && /Makine/.test(an.tekrarlayan[0].ad), an.tekrarlayan);
t('6 aylık eğilim', an.trend.length === 6 && an.trend[5].ay === '2026-12' && an.trend[5].adet === 3 && an.trend[4].adet === 1, an.trend);
t('elle zarar orantılı ayrılır', JSON.stringify(H.hataMaliyetAyrimi({ ekIscilikDk: 60 }, { ekMalzeme: 300, tahminiZarar: 1000 }, 300)) === JSON.stringify({ fire: 500, yenidenIsleme: 500, toplam: 1000 }));
t('kayıtta kişi bazlı sıralama yok', !('kaydeden' in an) && !an.kategori.some(x => 'kisi' in x));
t('yeni türler listede, eski türler ayrı', H.HATA_KATEGORILERI_V5.includes('Nakliye hasarı') && H.HATA_KATEGORILERI_V5.includes('Diğer') && H.HATA_KATEGORILERI_ESKI.includes('Malzeme kusuru'));

console.log('4) Malzeme seçimi');
let katalog = [{ id: 'K1', kategori: 'kapakRengi', ad: 'Antrasit', kod: 'L1', gorsel: 'assets/a.jpg', alisFiyati: 99 }];
let ms = H.musteriSecimleri([{ kategori: 'kapakRengi', katalogId: 'K1', durum: 'secildi', icNot: 'stokta az', musteriNotu: 'Mat' }], katalog);
t('müşteri seçiminde fiyat ve iç not yok', !JSON.stringify(ms).includes('99') && !JSON.stringify(ms).includes('stokta') && ms[0].ad === 'Antrasit' && ms[0].not === 'Mat', ms);
t('bilinmeyen durum beklemede', H.musteriSecimleri([{ durum: 'x' }], [])[0].durum === 'beklemede');
let oz = H.secimOzeti([{ kategori: 'kapakRengi', durum: 'secildi' }, { kategori: 'kulp', durum: 'beklemede' }]);
t('seçim özeti ve eksik ana kategori', oz.secildi === 1 && oz.beklemede === 1 && oz.eksikKategori.includes('Gövde rengi') && !oz.eksikKategori.includes('Kapak rengi'), oz);

console.log('5) Saha iş emri');
const k = n => Object.fromEntries(H.SAHA_KONTROL.slice(0, n).map(([x]) => [x, { ok: true }]));
t('ilerleme', H.sahaIlerleme(k(4)).yuzde === 50 && !H.sahaIlerleme(k(7)).bitti && H.sahaIlerleme(k(8)).bitti);
t('yüklemesiz "yüklendi" geçersiz', !H.sahaGecisGecerli('hazirlaniyor', 'yuklendi', {}) && H.sahaGecisGecerli('hazirlaniyor', 'yuklendi', k(1)));
t('eksik kontrolle "tamamlandı" geçersiz', !H.sahaGecisGecerli('sahada', 'tamamlandi', k(7)) && H.sahaGecisGecerli('sahada', 'tamamlandi', k(8)));
t('geri geçiş geçersiz', !H.sahaGecisGecerli('sahada', 'hazirlaniyor', k(8)) && !H.sahaGecisGecerli('sahada', 'uydurma', k(8)));

console.log('6) QR parça');
t('9 aşama, eski anahtarlar korunur', H.PARCA_ASAMALARI_V5.length === 9 && ['bekliyor', 'kesildi', 'bantlandi', 'delindi', 'kontrol', 'paket'].every(x => H.parcaSira(x) >= 0));
t('sonraki aşama', H.sonrakiParcaAsamasi('bekliyor') === 'kesildi' && H.sonrakiParcaAsamasi('kesildi') === 'bant_bekliyor' && H.sonrakiParcaAsamasi('paket') === null && H.sonrakiParcaAsamasi(undefined) === 'kesildi');
let takip = { S1: { parcalar: [{ kod: 'S1-001' }, { kod: 'S1-002' }], durumlar: { 'S1-002': { a: 'paket' } } } };
t('okutma: ilerle', H.okutmaKarari('S1-001', takip).tur === 'ilerle' && H.okutmaKarari('S1-001', takip).sonraki === 'kesildi');
t('okutma: yanlış sipariş uyarısı', H.okutmaKarari('S1-001', takip, 'S2').tur === 'yanlis_siparis');
t('okutma: geçersiz kod', H.okutmaKarari('merhaba', takip).tur === 'gecersiz' && H.okutmaKarari('', takip).tur === 'gecersiz');
t('okutma: bulunamadı', H.okutmaKarari('S1-009', takip).tur === 'bulunamadi' && H.okutmaKarari('S9-001', takip).tur === 'bulunamadi');
t('okutma: zaten son aşama', H.okutmaKarari('S1-002', takip).tur === 'son');
t('hareket kimliği sabit (mükerrer engeli)', H.hareketId('S1-001', 'kesildi') === H.hareketId('S1-001', 'kesildi') && H.hareketId('S1-001', 'kesildi') === 'S1-001_kesildi');
let il = H.parcaIlerlemeV5({ a: { a: 'paket' }, b: { a: 'bant_bekliyor' }, c: { a: 'eski_bilinmeyen' } }, ['a', 'b', 'c', 'd']);
t('ilerleme (bilinmeyen eski değer bekliyor sayılır)', il.paket === 1 && il.say.bant_bekliyor === 1 && il.say.bekliyor === 2 && il.yuzde === 25, il);

console.log('7) Kapasite');
let bugun = new Date(2026, 11, 7);   // pazartesi
let isler = [
  { id: 'A', musteri: 'A', m2: '10', teslim: '2026-12-09', plan: {} },
  { id: 'B', musteri: 'B', m2: '5', teslim: '2027-01-30', plan: { sureler: { kesim: 300 } } },
  { id: 'C', musteri: 'C', m2: '4', teslim: '2026-12-31', plan: { blokaj: 'malzeme' } }];
let kp = H.kapasitePlani(isler, {}, bugun, 12);
t('12 iş günü (pazar hariç)', kp.gunler.length === 12 && !kp.gunler.includes('2026-12-13'), kp.gunler);
t('tahmini süre m² × dk', H.isTahmini({ m2: '10' }, {}, {}).kesim === 200 && H.isTahmini({ m2: '5' }, { sureler: { kesim: 300 } }, {}).kesim === 300);
let A = kp.isler.find(x => x.id === 'A');
t('teslimi yakın iş gecikme riski', A.risk === 'gecikme', A);
t('bloke iş otomatik yerleşmez ve işaretlenir', kp.isler.find(x => x.id === 'C').risk === 'bloke' && Object.keys(kp.isler.find(x => x.id === 'C').atama).length === 0);
t('uzak teslim riski yok', kp.isler.find(x => x.id === 'B').risk === 'yok', kp.isler.find(x => x.id === 'B'));
t('aşım tespiti (saha 450 dk / 480) yok, kesim 200+300', kp.yuk['2026-12-07'].kesim === 200 || kp.yuk['2026-12-07'].kesim === 500, kp.yuk['2026-12-07']);
let kp2 = H.kapasitePlani([{ id: 'X', m2: '30', teslim: '2027-02-01', plan: {} }], {}, bugun, 10);
t('kapasiteden büyük tek iş aşım olarak raporlanır', kp2.asim.some(x => x.istasyon === 'kesim' && x.yuk === 600), kp2.asim);
let kp3 = H.kapasitePlani([{ id: 'Y', m2: '2', teslim: '2027-02-01', plan: { gunler: { kesim: '2026-12-10' } } }], {}, bugun, 10);
t('elle taşınan gün korunur', kp3.isler[0].atama.kesim === '2026-12-10' && kp3.yuk['2026-12-10'].kesim === 40);
t('istasyonlar sırayla ilerler (bantlama kesimden önce değil)', kp3.isler[0].atama.bantlama >= kp3.isler[0].atama.kesim);
t('büyük iş günlere yayılır (sıralı akış)', A.atama.saha > A.atama.kesim && A.atama.kesim === '2026-12-07', A.atama);

console.log('10) Nakit akışı');
let veri = {
  bugun: new Date(2026, 11, 9), baslangicBakiye: 20000,
  siparisler: [
    { id: 'S1', musteri: 'Kesin', durum: 'Onaylandı / İmalatta', toplamNum: 100000, tahminiTeslimat: '2026-12-21', odemeler: [{ tutar: 40000, tarih: '08.12.2026' }] },
    { id: 'S2', musteri: 'Teklif', durum: 'Teklif Verildi', toplamNum: 50000, tahminiTeslimat: '2026-12-15', odemeler: [{ tutar: 5000, tarih: '08.12.2026' }] },
    { id: 'S3', musteri: 'İptal', durum: 'Kaparo Alındı', toplamNum: 30000, tahminiTeslimat: '2026-12-18', odemeler: [{ tutar: 10000, tarih: '01.11.2026' }], iptal: { neden: 'x' } },
    { id: 'S4', musteri: 'Gecikmiş', durum: 'Tamamlandı', toplamNum: 20000, tahminiTeslimat: '2026-11-30', odemeler: [{ tutar: 15000, tarih: '01.11.2026' }] },
    { id: 'S5', musteri: 'Planlı', durum: 'Kaparo Alındı', toplamNum: 60000, tahminiTeslimat: '2027-02-20', odemeler: [] }],
  planlar: [{ tur: 'tahsilat', siparisId: 'S5', tutar: 20000, tarih: '2026-12-28' }, { tur: 'gider', tutar: 8000, tarih: '2026-12-15', aciklama: 'Kira' },
    { tur: 'tahsilat', siparisId: 'S3', tutar: 20000, tarih: '2026-12-20' }],
  alimlar: [{ kalan: 12000, vade: '2026-12-11', tedarikci: 'Levha A.Ş.' }],
  giderler: [{ tutar: 3000, tarih: '08.12.2026', tur: 'Yakıt' }]
};
let n = H.nakitTahmini(veri, 'iyimser');
t('13 hafta, pazartesi başlangıç', n.haftalar.length === 13 && n.haftalar[0].bas === '2026-12-07', n.haftalar[0]);
t('gerçekleşen tahsilat yalnız kesin siparişten (teklif ödemesi sayılmaz)', n.haftalar[0].gercekGiris === 40000, n.haftalar[0]);
t('gerçekleşen gider', n.haftalar[0].gercekCikis === 3000);
t('iptal edilen siparişin tahmini çıkarıldı', !n.haftalar.some(h => h.kalemler.some(k => k.ad === 'İptal')) && n.iptalEdilen === 20000, n.iptalEdilen);
t('teklif evresindeki sipariş tahmine girmez', !n.haftalar.some(h => h.kalemler.some(k => k.ad === 'Teklif')));
t('vadesi geçmiş alacak', n.vadesiGecmis.length === 1 && n.vadesiGecmis[0].siparisId === 'S4' && n.vadesiGecmisToplam === 5000, n.vadesiGecmis);
t('kalan alacak teslim haftasında (S1 60.000)', n.haftalar[2].kalemler.some(k => k.ad === 'Kesin' && k.tutar === 60000), n.haftalar[2]);
t('tahsilat planı + kalanı teslimde (S5)', n.haftalar[3].kalemler.some(k => k.ad === 'Planlı' && k.tutar === 20000) && n.haftalar[10].kalemler.some(k => k.ad === 'Planlı' && k.tutar === 40000), n.haftalar.map(h => h.kalemler.filter(k => k.ad === 'Planlı')));
t('tahminler ayrı alanda, gerçek alana karışmaz', n.haftalar.every(h => h.kalemler.filter(k => !k.kesin).every(k => k.alan.startsWith('tahmini'))));
t('tedarikçi ve planlı gider çıkışı', n.haftalar[0].tahminiCikis === 12000 && n.haftalar[1].tahminiCikis === 8000, [n.haftalar[0].tahminiCikis, n.haftalar[1].tahminiCikis]);
t('bakiye zinciri', n.haftalar[0].acilis === 20000 && n.haftalar[0].kapanis === 20000 + 40000 - 3000 - 12000 + 5000 && n.haftalar[1].acilis === n.haftalar[0].kapanis, n.haftalar[0]);
let nt = H.nakitTahmini(veri, 'temkinli');
t('temkinli senaryo daha düşük giriş, gecikmeli', nt.toplamTahminiGiris < n.toplamTahminiGiris && nt.haftalar[2].kalemler.every(k => k.ad !== 'Kesin'));
t('senaryo gerçekleşeni değiştirmez', nt.toplamGercekGiris === n.toplamGercekGiris);
let tek = H.nakitTahmini(Object.assign({}, veri, { siparisler: [veri.siparisler[0], veri.siparisler[0]] }), 'normal');
t('aynı ödeme iki kez sayılmaz', tek.toplamGercekGiris === 40000, tek.toplamGercekGiris);
let acik = H.nakitTahmini(Object.assign({}, veri, { baslangicBakiye: -50000 }), 'normal');
t('nakit açığı haftası bulunur', acik.ilkAcik && acik.ilkAcik.no === 1 && acik.enDusuk < 0);
let borc = H.tedarikciBorclari([{ id: 'a1', tedarikciId: 'T', tarih: '2026-11-01', toplam: 10000, durum: 'teslim' }, { id: 'a2', tedarikciId: 'T', tarih: '2026-12-01', toplam: 5000, durum: 'teslim' }, { id: 'a3', tedarikciId: 'T', toplam: 9, durum: 'iptal' }],
  [{ tedarikciId: 'T', tutar: 12000 }], 30);
t('tedarikçi borcu: ödemeler eski alımdan düşülür, iptal sayılmaz', borc.length === 1 && borc[0].alimId === 'a2' && borc[0].kalan === 3000 && borc[0].vade === '2026-12-31', borc);

const et = H.parcaEtiketleriV5('dm_X', [{ bilesen: 'Alt modül 1', ad: 'Yan', en: 560, boy: 720, adet: 2, kalinlik: 18, malzeme: 'Beyaz MDF', bant: '1U', damar: true }, { bilesen: 'B', ad: 'Boş', en: 0, boy: 10, adet: 3 }]);
t('etiket V5: kod düzeni V4 ile aynı, modül/kalınlık/damar eklendi, ölçüsüz parça atlanır', et.length === 2 && et[1].kod === 'dm_X-002' && et[0].modul === 'Alt modül 1' && et[0].kalinlik === 18 && et[0].damar === 'boy', et);
const sm = H.servisMesajCoz('SERVİS TALEBİ\nAd: Ayşe Y\nTelefon: 0532 111 22 33\nSipariş: dm_ABC\nKonu: Çekmece / ray\nAçıklama: Çekmece: kapanmıyor\nUygun zaman: Cumartesi');
t('servis mesajı alanlara ayrılır', sm.ad === 'Ayşe Y' && sm.telefon === '0532 111 22 33' && sm.ref === 'dm_ABC' && sm.konu === 'Çekmece / ray' && sm.aciklama === 'Çekmece: kapanmıyor' && sm.zaman === 'Cumartesi', sm);
t('servis mesajı: tanımsız metin boş döner', Object.keys(H.servisMesajCoz('merhaba')).length === 0);
const so = H.servisOzeti([{ olusturma: '2026-12-01T10:00:00Z', ilkDonus: '2026-12-01T14:00:00Z', cozumTarihi: '2026-12-03T10:00:00Z', durum: 'kapandi' },
  { olusturma: '2026-12-01T10:00:00Z', ilkDonus: '2026-12-01T12:00:00Z', durum: 'islemde' }, { olusturma: '2026-12-05T10:00:00Z', durum: 'yeni' }, { olusturma: '2026-12-06T20:00:00Z', durum: 'yeni' }], '2026-12-07T10:00:00Z');
t('servis özeti: ortalama ilk dönüş, çözüm, 24 saati geçen', so.ortIlkDonusSaat === 3 && so.ortCozumGun === 2 && so.donusBekleyen24 === 1 && so.acik === 3, so);
console.log(`\nV5 birim: ${gecen} test geçti, ${kalan} test kaldı.`);
process.exit(kalan ? 1 : 0);
