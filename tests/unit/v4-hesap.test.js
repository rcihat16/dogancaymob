// V4 saf hesap işlevleri birim testleri – çalıştırma: node tests/unit/v4-hesap.test.js
const H = require('../../assets/js/v4-hesap.js');
let gecen = 0, kalan = 0;
function t(ad, kosul, ek) { if (kosul) { gecen++; } else { kalan++; console.log('  ✗ ' + ad + (ek !== undefined ? ' → ' + JSON.stringify(ek) : '')); } }
const at = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };

(async () => {
  console.log('Genel');
  t('slug Türkçe', H.slug('Nilüfer Çağdaş Mutfak – Işıklı Ünite') === 'nilufer-cagdas-mutfak-isikli-unite', H.slug('Nilüfer Çağdaş Mutfak – Işıklı Ünite'));
  t('slug boş', H.slug('  ') === '');
  t('tarihAl TR', +H.tarihAl('07.12.2026') === +new Date(2026, 11, 7));
  t('tarihAl ISO gün', +H.tarihAl('2026-12-07') === +new Date(2026, 11, 7));
  t('tarihAl Timestamp benzeri', +H.tarihAl({ seconds: 10 }) === 10000);

  console.log('1) İş ortakları');
  let say = 0; const r = () => (say++ % 7) / 7;
  let kod = H.refKodUret('Mimar', r);
  t('ref kodu ön ek ve biçim', /^MIM[A-Z0-9]{4}$/.test(kod) && H.refKodGecerli(kod), kod);
  t('ref kodu karışan harf yok', !/[01OI]/.test(kod.slice(3)));
  t('bilinmeyen tür ORT', H.refKodUret('x').startsWith('ORT'));
  t('kaynaktan ref kodu', H.refKodBul('ref=MIMAB12 / instagram') === 'MIMAB12' && H.refKodBul('direkt') === '' && H.refKodBul('x?ref=icmzz99') === 'ICMZZ99');
  let ad = [{ isOrtagiId: 'O1', asama: 'Kazanıldı', siparisId: 'S1' }, { isOrtagiId: 'O1', asama: 'Kaybedildi' }, { isOrtagiId: 'O1', asama: 'Teklif' }, { isOrtagiId: 'O2', asama: 'Kazanıldı' }];
  let pf = H.ortakPerformans('O1', ad, [{ id: 'S1', toplamNum: 100000 }, { id: 'S2', toplamNum: 50000, isOrtagiId: 'O1' }, { id: 'S3', toplamNum: 7 }]);
  t('ortak performansı', pf.aday === 3 && pf.kazanilan === 1 && pf.acik === 1 && pf.donusum === 50 && pf.siparis === 2 && pf.tutar === 150000, pf);

  console.log('2) Hızlı dönüş');
  t('dakika farkı', H.dakikaFark('2026-12-07T10:00:00', '2026-12-07T10:14:00') === 14);
  t('dönüş sınıfları', H.donusSinifi(10) === 'zamaninda' && H.donusSinifi(30) === 'uyari' && H.donusSinifi(200) === 'gecikti' && H.donusSinifi(2000) === 'kritik');
  t('özel hedef', H.donusSinifi(30, { hedefDk: 30 }) === 'zamaninda');
  t('süre yazımı', H.sureYaz(45) === '45 dk' && H.sureYaz(1500).startsWith('1 gün'));
  let simdi = new Date('2026-12-07T12:00:00');
  let oz = H.donusOzet([
    { olusturma: '2026-12-07T10:00:00', ilkIletisim: '2026-12-07T10:10:00' },
    { olusturma: '2026-12-07T10:00:00', ilkIletisim: '2026-12-07T11:00:00' },
    { olusturma: '2026-12-07T11:50:00' },
    { olusturma: '2026-12-07T09:00:00', asama: 'Kaybedildi' },
    { talepZamani: '2026-12-07T11:00:00', olusturma: '2026-12-07T11:30:00' }], {}, simdi);
  t('dönüş özeti', oz.olculen === 2 && oz.medyan === 35 && oz.hedefOrani === 50 && oz.bekleyen.length === 2 && oz.geciken.length === 1 && oz.geciken[0].dk === 60, oz);

  console.log('3) Keşif randevusu');
  let rl = [{ id: 'a', durum: 'onaylandi', tarih: '2026-12-10', aralik: '09:00-11:00' }, { id: 'b', durum: 'talep', tarih: '2026-12-10', aralik: '09:00-11:00' }, { id: 'c', durum: 'iptal', tarih: '2026-12-10', aralik: '09:00-11:00' }];
  t('çakışma yalnız onaylılarla', H.randevuCakisma(rl, '2026-12-10', '09:00-11:00').length === 1);
  t('çakışma kendini saymaz', H.randevuCakisma(rl, '2026-12-10', '09:00-11:00', 'a').length === 0);
  t('farklı aralık çakışmaz', H.randevuCakisma(rl, '2026-12-10', '11:00-13:00').length === 0);
  let bug = new Date(2026, 11, 7);
  t('randevu tarihi: yarın geçerli', H.randevuTarihGecerli('2026-12-08', bug));
  t('randevu tarihi: bugün ve geçmiş geçersiz', !H.randevuTarihGecerli('2026-12-07', bug) && !H.randevuTarihGecerli('2026-12-01', bug));
  t('randevu tarihi: pazar ve 60 gün sonrası geçersiz', !H.randevuTarihGecerli('2026-12-13', bug) && !H.randevuTarihGecerli('2027-03-01', bug));
  t('randevu tarihi: bozuk biçim', !H.randevuTarihGecerli('8.12.2026', bug) && !H.randevuTarihGecerli('', bug));
  t('telefon doğrulama', H.telefonGecerli('0542 118 16 66') && H.telefonGecerli('5421181666') && H.telefonGecerli('+90 542 118 16 66') && !H.telefonGecerli('12345') && !H.telefonGecerli('0212 111 22 33'));

  console.log('5) Formül ve modül kütüphanesi');
  t('formül öncelik', H.formul('G-36*2', { G: 600 }) === 528);
  t('formül parantez', H.formul('(G-4-(K-1)*3)/K', { G: 600, K: 2 }) === 296.5);
  t('formül ondalık virgül', H.formul('G*0,5', { G: 100 }) === 50);
  t('formül negatif', H.formul('-D+10', { D: 5 }) === 5);
  t('formül kod çalıştırmaz', /Geçersiz/.test(at(() => H.formul('alert(1)', {}))) && /Geçersiz/.test(at(() => H.formul('G;process.exit()', { G: 1 }))));
  t('formül parantez hatası', /Parantez/.test(at(() => H.formul('(G-1', { G: 1 }))));
  t('formül sıfıra bölme hata verir', /Sıfıra/.test(at(() => H.formul('G/K', { G: 1, K: 0 }))));
  t('ray boyu', H.rayBoyu(560) === 500 && H.rayBoyu(450) === 400 && H.rayBoyu(270) === 0);
  t('tüm modüller standart ölçüde hatasız', H.MODULLER.every(m => H.modulGecerli(H.modulHesapla(m, {}))), H.MODULLER.filter(m => !H.modulGecerli(H.modulHesapla(m, {}))).map(m => m.id));
  t('tüm modül formülleri sınır ölçülerinde hesaplanır', H.MODULLER.every(m => { let s = m.sinir; let min = {}, max = {}; Object.keys(s).forEach(k => { min[k] = s[k][0]; max[k] = s[k][1]; }); return !at(() => H.modulHesapla(m, min)) && !at(() => H.modulHesapla(m, max)); }));
  let ak = H.modulHesapla('alt_kapakli', { G: 800, Y: 720, D: 560, K: 2, R: 1 });
  let p = n => ak.parcalar.find(x => x.ad === n);
  t('alt dolap yan (damar uzun kenar)', p('Yan').en === 720 && p('Yan').boy === 560 && p('Yan').adet === 2);
  t('alt dolap taban G-36', p('Taban').en === 764 && p('Taban').boy === 560);
  t('alt dolap kapak genişliği 3 mm aralıkla', p('Kapak').gen === 396.5 && p('Kapak').yuk === 716 && p('Kapak').adet === 2);
  t('iki kapak + aralık + pay = gövde genişliği', p('Kapak').gen * 2 + 3 + 4 === 800);
  t('alt dolap menteşe K*2', ak.donanim.find(d => d.ad === 'Menteşe').adet === 4);
  t('raf 0 ise raf parçası ve pimi yok', !H.modulHesapla('alt_kapakli', { R: 0 }).parcalar.some(x => x.ad === 'Raf') && !H.modulHesapla('alt_kapakli', { R: 0 }).donanim.some(d => d.ad === 'Raf pimi'));
  let ce = H.modulHesapla('alt_cekmeceli', { G: 600, Y: 720, D: 560, C: 3 });
  let on = ce.parcalar.find(x => x.ad === 'Çekmece önü');
  t('çekmece önleri + aralıklar = yükseklik - pay', Math.abs(on.yuk * 3 + 2 * 3 + 4 - 720) < 0.2, on);
  t('çekmece yanı ray boyunda', ce.parcalar.find(x => x.ad === 'Çekmece yanı').en === 500 && ce.rayBoyu === 500);
  t('çekmece ray takımı C', ce.donanim.find(d => /ray/.test(d.ad)).adet === 3);
  t('ölçü değişince yeniden hesap', H.modulHesapla('alt_cekmeceli', { G: 900 }).parcalar.find(x => x.ad === 'Taban').en === 864);
  t('5 çekmece: sınır hatası', !H.modulGecerli(H.modulHesapla('alt_cekmeceli', { C: 5 })));
  t('çok küçük çekmece önü hatası', H.modulHesapla('alt_cekmeceli', { Y: 400, C: 4 }).uyarilar.some(u => /120 mm/.test(u.metin)));
  t('derinlik ray için yetersiz', H.modulHesapla('alt_cekmeceli', { D: 260 }).uyarilar.some(u => /ray/.test(u.metin) && u.tur === 'hata'));
  t('geniş tek kapak uyarısı', H.modulHesapla('alt_kapakli', { G: 900, K: 1 }).uyarilar.some(u => /sarkabilir/.test(u.metin)));
  t('1000 mm raf sarkma uyarısı', H.modulHesapla('raf', { G: 1000 }).uyarilar.some(u => /sarkar/.test(u.metin)));
  t('tabakadan büyük parça hatası', H.modulHesapla('boy', { Y: 3000 }).uyarilar.some(u => /tabakadan/.test(u.metin) && u.tur === 'hata'));
  t('gövde kalınlığından küçük ölçü hatası', !H.modulGecerli(H.modulHesapla('ust', { G: 30 })));
  t('fırın nişi: dar gövde uyarısı', H.modulHesapla('firin', { G: 560 }).uyarilar.length > 0);
  t('fırın alt çekmece önü Y-604', H.modulHesapla('firin', { Y: 720 }).parcalar.find(x => /Alt çekmece/.test(x.ad)).gen === 596);
  t('gardırop askı borusu metresi', H.modulHesapla('gardirop', { G: 1036 }).donanim.find(d => /borusu \(m\)/.test(d.ad)).adet === 1);
  t('cam raf tabaka kontrolüne girmez', !H.modulHesapla('banyo_ust', {}).uyarilar.some(u => /Cam/.test(u.metin)));
  t('bilinmeyen modül hata', /bulunamadı/.test(at(() => H.modulHesapla('yok', {}))));
  t('tüm parçalar pozitif ve tamsayı adet', H.MODULLER.every(m => H.modulHesapla(m, {}).parcalar.every(x => x.en > 0 && x.boy > 0 && Number.isInteger(x.adet) && x.adet > 0)));

  console.log('6) İş süreleri');
  let k = [{ asama: 'kesim', durum: 'bitti', sureDk: 50 }, { asama: 'kesim', durum: 'bitti', sureDk: 30 }, { asama: 'bantlama', baslangic: '2026-12-07T10:00:00', bitis: '2026-12-07T10:45:00', durum: 'bitti' },
    { asama: 'delik', baslangic: '2026-12-07T11:00:00', durum: 'aktif' }];
  let so = H.sureOzet(k, 4, { kesim: 20, bantlama: 10, delik: 5 }, 300, new Date('2026-12-07T11:30:00'));
  t('süre aşama toplamları', so.asamalar.kesim.gercek === 80 && so.asamalar.bantlama.gercek === 45 && so.asamalar.delik.gercek === 30, so.asamalar);
  t('tahmin m² × dk', so.asamalar.kesim.tahmin === 80 && so.asamalar.bantlama.tahmin === 40 && so.asamalar.kesim.fark === 0 && so.asamalar.bantlama.fark === 5);
  t('işçilik maliyeti (dk/60 × ücret)', so.iscilikMaliyeti === H.yuvarla(so.gercek / 60 * 300, 2) && so.gercek === 155, so);
  t('ücret yoksa maliyet null', H.sureOzet(k, 4, {}, 0).iscilikMaliyeti === null);
  t('verimlilik yüzdesi', H.sureOzet([{ asama: 'kesim', durum: 'bitti', sureDk: 40 }], 1, { kesim: 20, hazirlik: 0, bantlama: 0, delik: 0, govde: 0, kapak: 0, montaj: 0 }).verimlilik === 50);
  t('duraklatma düşülür', H.kayitDakika({ baslangic: '2026-12-07T10:00:00', bitis: '2026-12-07T11:00:00', duraklatmaDk: 15 }) === 45);

  console.log('7) Hata ve fire');
  t('zarar: malzeme + işçilik', H.hataZarari({ ekMalzeme: 500, ekIscilikDk: 90 }, 200) === 800);
  t('zarar: elle girilen öncelikli', H.hataZarari({ ekMalzeme: 500, tahminiZarar: 1200 }, 200) === 1200);
  let ho = H.hataOzet([{ id: 'h1', kategori: 'Yanlış ölçü', tarih: '2026-12-02', ekIscilikDk: 60 }, { id: 'h2', kategori: 'Yanlış ölçü', tarih: '2026-12-05', durum: 'cozuldu' },
    { id: 'h3', kategori: 'Bantlama hatası', tarih: '2026-12-06' }, { id: 'h4', kategori: 'Bantlama hatası', tarih: '2026-11-30' }], { h1: { ekMalzeme: 300 }, h3: { tahminiZarar: 100 } }, '2026-12', 120);
  t('aylık hata özeti', ho.adet === 3 && ho.acik === 2 && ho.enCok === 'Yanlış ölçü' && ho.zarar === 520 && ho.dk === 60, ho);

  console.log('8) Parça QR');
  let et = H.parcaEtiketleri('S9', [{ bilesen: 'Gövde', ad: 'Yan', en: 720, boy: 560, adet: 2, malzeme: 'Gövde', kalinlik: 18, bant: '1U' }, { bilesen: 'Kapak', ad: 'Kapak', en: 716, boy: 396, adet: 1, malzeme: 'Kapak' }, { ad: 'Boş', adet: 0 }]);
  t('etiket sayısı adet kadar', et.length === 3);
  t('benzersiz sıralı kod', et.map(e => e.kod).join() === 'S9-001,S9-002,S9-003' && new Set(et.map(e => e.kod)).size === 3);
  t('etiket malzeme ve bant', et[0].malzeme === 'Gövde 18 mm' && et[0].bant === '1U' && et[2].bant === '0');
  t('kod çözme', JSON.stringify(H.parcaKodCoz('dm_AB12C-007')) === JSON.stringify({ siparisId: 'dm_AB12C', no: 7 }) && H.parcaKodCoz('x') === null);
  let il = H.parcaIlerleme({ 'S9-001': { a: 'paket' }, 'S9-002': { a: 'kesildi' } }, et.map(e => e.kod));
  t('parça ilerlemesi', il.toplam === 3 && il.say.paket === 1 && il.say.kesildi === 1 && il.say.bekliyor === 1 && il.yuzde === 33);

  console.log('9) Ölçü onayı');
  t('kanonik JSON sıralı', H.kanonik({ b: 1, a: [2, { d: 1, c: null }] }) === '{"a":[2,{"c":null,"d":1}],"b":1}');
  let h1 = await H.ozetHash({ a: 1, b: 'x' }), h2 = await H.ozetHash({ b: 'x', a: 1 }), h3 = await H.ozetHash({ a: 2, b: 'x' });
  t('özet: anahtar sırası farketmez', h1 === h2 && /^[0-9a-f]{64}$/.test(h1));
  t('özet: içerik değişince değişir', h1 !== h3);

  console.log('10) Muhasebe aktarımı');
  let veri = {
    siparisler: [{ id: 'S1', musteri: 'Ali', onayli: true, odemeler: [{ tutar: 10000, tarih: '03.12.2026', aciklama: 'Kaparo havale' }, { tutar: 5000, tarih: '15.11.2026' }] },
      { id: 'S2', musteri: 'Veli', onayli: false, odemeler: [{ tutar: 999, tarih: '04.12.2026' }] }],
    giderler: [{ tur: 'Nakliye', tutar: 1500, tarih: '05.12.2026', aciklama: 'nakit', siparisId: 'S1' }, { tur: 'Tedarikçi Ödemesi', tutar: 2000, tarih: '06.12.2026' }],
    tedarikciOdemeleri: [{ tedarikci: 'Kereste A.Ş.', tutar: 2000, tarih: '2026-12-06', giderId: 'g2' }, { tedarikci: 'Bant Ltd', tutar: 700, tarih: '2026-12-08', aciklama: 'EFT' }]
  };
  let ayar = { kdvOrani: 20, kdvAyir: true, alanlar: [{ ad: 'Hesap kodu', giris: '600', cikis: '770' }] };
  let mr = H.muhasebeSatirlari(veri, '2026-12', ayar);
  t('yalnız ayın gerçek hareketleri', mr.satirlar.length === 4, mr.satirlar);
  t('onaysız siparişin ödemesi yok', !mr.satirlar.some(r => r.siparisNo === 'S2'));
  t('gidere işlenmiş tedarikçi ödemesi çift yazılmaz', mr.satirlar.filter(r => r.tutar === 2000).length === 1);
  t('giriş/çıkış/net', mr.giris === 10000 && mr.cikis === 4200 && mr.net === 5800, mr);
  t('ödeme yöntemi tahmini', mr.satirlar[0].yontem === 'Havale / EFT' && mr.satirlar.find(r => r.tutar === 1500).yontem === 'Nakit' && mr.satirlar.find(r => r.tutar === 700).yontem === 'Havale / EFT');
  t('KDV ayrıştırma', mr.satirlar[0].matrah === 8333.33 && mr.satirlar[0].kdv === 1666.67);
  t('muhasebeci alanı giriş/çıkış', mr.satirlar[0]['v_Hesap kodu'] === '600' && mr.satirlar[1]['v_Hesap kodu'] === '770');
  let sut = H.muhasebeSutunlari(ayar);
  t('sütunlar', sut.length === 12 && sut[sut.length - 1][1] === 'Hesap kodu');
  let c1 = H.csv(mr.satirlar, sut, false), c2 = H.csv(mr.satirlar, sut, true);
  t('CSV başlık ve satır sayısı', c1.split('\r\n').length === 5 && c1.startsWith('Tarih,İşlem türü'));
  t('Excel CSV: BOM, noktalı virgül, ondalık virgül', c2.charCodeAt(0) === 0xFEFF && c2.includes(';') && c2.includes('8333,33'));
  t('CSV tırnak kaçışı', H.csv([{ a: 'x,"y"' }], [['a', 'A']]) === 'A\r\n"x,""y"""');
  t('CSV formül enjeksiyonu engellenir', H.csv([{ a: '=HYPERLINK("x")' }], [['a', 'A']]).includes("'=HYPERLINK"));

  const EF = require('../../assets/js/v4-efatura-arayuz.js');
  t('e-Fatura adaptörü yapılandırılmamış: hiçbir şey göndermez', await EF.adaptor.kes({}).then(() => false, e => /yapılandırılmadı/.test(e.message)));
  t('e-Fatura talep doğrulaması', EF.talepGecerli({ siparisId: 'S1', tur: 'e-arsiv', alici: { ad: 'Ali', vkn_tckn: '12345678901' }, kalemler: [{ miktar: 1, birimFiyat: 100, kdvOrani: 20 }] }).length === 0
    && EF.talepGecerli({ tur: 'fatura', alici: { vkn_tckn: '12' }, kalemler: [] }).length >= 4);

  console.log(`\nBirim testleri: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})();
