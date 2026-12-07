// V5 modülleri uçtan uca testi (Firebase emülatörü + gerçek SDK + Playwright, 5 rol)
// Çalıştırma: firebase emulators:exec --only firestore,auth --project demo-dm "node tests/e2e/v5.test.js"   (MODUL=1,2 ile seçili modüller)
const fs = require('fs'); const path = require('path');
const run = require('./tarayici'); const seed = require('./ornek-veri'); const { yaz, iso } = require('./veri');
const fsb = 'http://127.0.0.1:8085/v1/projects/demo-dm/databases/(default)/documents';
const H = { Authorization: 'Bearer owner' };
async function oku(kol, id) { const r = await fetch(`${fsb}/${kol}${id ? '/' + id : ''}?pageSize=300`, { headers: H }); return r.ok ? r.json() : null; }
const deger = v => v == null ? undefined : (v.stringValue ?? (v.integerValue != null ? +v.integerValue : (v.doubleValue ?? v.booleanValue ?? (v.nullValue === null ? null : (v.mapValue ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, deger(x)])) : (v.arrayValue ? (v.arrayValue.values || []).map(deger) : v))))));
const alan = (d, k) => deger(d && d.fields && d.fields[k]);
const belgeler = async kol => ((await oku(kol)) || {}).documents || [];
let gecen = 0, kalan = 0;
function dogrula(ad, kosul, ek) { if (kosul) { gecen++; console.log('  ✓ ' + ad); } else { kalan++; console.log('  ✗ ' + ad + (ek ? ' → ' + String(ek).slice(0, 300) : '')); } }
const gun = n => { let d = new Date(); d.setDate(d.getDate() + n); return d.toISOString(); };
const trGun = n => { let d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('tr-TR'); };
const NM = path.dirname(require.resolve('firebase/package.json')) + '/';
const OVERRIDE = `\n;(function(){const o=firebase.initializeApp.bind(firebase);firebase.initializeApp=function(c,n){const a=o(Object.assign({},c,{projectId:'demo-dm',apiKey:'demo-key'}),n);try{a.firestore().useEmulator('127.0.0.1',8085);}catch(e){}return a;};})();`;
let sonDialog = '';
async function giris(p, e) {
  await p.goto('http://localhost:5599/panel.html'); await p.waitForTimeout(500);
  await p.fill('#loginUser', e); await p.fill('#loginPass', 'sifre1234'); await p.evaluate(() => girisYap());
  await p.waitForFunction(r => typeof aktifRol !== 'undefined' && aktifRol === r, e.split('@')[0], { timeout: 15000 }); await p.waitForTimeout(2000);
}
async function cikis(p) { await p.evaluate(() => cikisYap()); await p.waitForTimeout(1200); }
async function tasmaYok(p) { return p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1); }
const SECIM = (process.env.MODUL || '').split(',').filter(Boolean);
const calis = n => !SECIM.length || SECIM.includes(String(n));

(async () => {
  await seed();
  const ortak = { m2: '6', odemeler: [], telefon: '05321112233', timestamp: new Date().toISOString() };
  await yaz('ortak_teklifler', 'Q1', Object.assign({}, ortak, { musteri: 'Onaylı Müşteri', durum: 'Onaylandı / İmalatta', mobilyaTuru: 'mutfak', toplamNum: 120000, kaparoNum: 50000, kapak: 'Beyaz lake',
    odemeler: [{ tutar: 50000, tarih: trGun(-3), aciklama: 'Kaparo havale' }], tahminiTeslimat: iso(25), durumGecmisi: [{ durum: 'Onaylandı / İmalatta', tarih: gun(-2) }] }));
  await yaz('ortak_teklifler', 'Q2', Object.assign({}, ortak, { musteri: 'Teklifteki Müşteri', durum: 'Teklif Verildi', mobilyaTuru: 'gardırop', toplamNum: 60000, tahminiTeslimat: iso(30), durumGecmisi: [{ durum: 'Teklif Verildi', tarih: gun(-1) }] }));
  await yaz('ortak_teklifler', 'Q3', Object.assign({}, ortak, { musteri: 'Paket Müşterisi', durum: 'Teklif Verildi', mobilyaTuru: 'mutfak', toplamNum: 100000, tahminiTeslimat: iso(40), durumGecmisi: [{ durum: 'Teklif Verildi', tarih: gun(-1) }] }));
  await yaz('teklif_maliyet', 'Q2', { satis: 60000, maliyet: 45000, detay: { 'k00_Gövde tabakası': 30000, 'k01_Kenar bandı': 2000, 'k02_Menteşe': 3000, 'k03_Atölye işçiliği': 6000, 'k04_Montaj': 4000 } });

  const h = await run(async (p, ctx) => {
    await ctx.route(/firebase-app-compat\.js/, r => r.fulfill({ body: fs.readFileSync(NM + 'firebase-app-compat.js', 'utf8') + OVERRIDE, contentType: 'application/javascript' }));
    p.on('dialog', d => { sonDialog = d.message(); });

    if (calis(1)) {
      console.log('1) Akıllı fiyat ve minimum kâr');
      await giris(p, 'yonetici@x.com');
      await p.evaluate(() => switchTab('fiyatOnayView', null)); await p.waitForTimeout(400);
      dogrula('Fiyat Onayı ekranı açıldı, kural uyarısı', /Fiyat kuralı henüz kaydedilmedi/.test(await p.textContent('#fiyatOnayView')));
      await p.fill('#fkMin', '40'); await p.fill('#fkHedef', '30'); await p.evaluate(() => DM.fiyatKuraliKaydet()); await p.waitForTimeout(500);
      dogrula('Hatalı kural (min > hedef) kaydedilmez', !(await oku('ayarlar_gizli', 'fiyat_kurali')) && /hedef/i.test(sonDialog), sonDialog);
      await p.fill('#fkMin', '20'); await p.fill('#fkHedef', '30'); await p.fill('#fkFire', '5'); await p.fill('#fkBek', '3');
      await p.evaluate(() => DM.fiyatKuraliKaydet()); await p.waitForTimeout(1200);
      let k = await oku('ayarlar_gizli', 'fiyat_kurali');
      dogrula('Fiyat kuralı sürüm 1 kaydedildi', alan(k, 'surum') === 1 && alan(k, 'minKar') === 20 && alan(k, 'guncelleyen') === 'yonetici@x.com', JSON.stringify(k && k.fields));
      dogrula('Kural geçmişi yazıldı', !!(await oku('fiyat_kurali_gecmis', 'v1')));
      let bek = await p.textContent('#fyBekleyen');
      dogrula('Onay bekleyen teklifler listesi', /Teklifteki Müşteri/.test(bek) && /Paket Müşterisi/.test(bek) && !/Onaylı Müşteri/.test(bek), bek.slice(0, 200));
      await p.evaluate(() => switchTab('teklifView', null)); await p.waitForTimeout(500);
      await p.evaluate(() => hesaplaVeCiz()); await p.waitForTimeout(200);
      let roz = await p.textContent('#v5FiyatRozet').catch(() => '');
      dogrula('Teklif ekranında minimum fiyat rozeti (yönetici)', /Minimum/.test(roz) && /Hedef/.test(roz), roz);
      await cikis(p);

      await giris(p, 'personel@x.com');
      await p.evaluate(() => switchTab('teklifView', null)); await p.waitForTimeout(300); await p.evaluate(() => hesaplaVeCiz());
      dogrula('Personel teklif ekranında maliyet / minimum görmez', !/Minimum/.test(await p.evaluate(() => (document.getElementById('v5FiyatRozet') || {}).textContent || '')) && !(await p.isVisible('.maliyet-kutu')));
      await p.evaluate(() => switchTab('fiyatOnayView', null)); await p.waitForTimeout(300);
      dogrula('Personel kural bölümünü görmez, onay bekleniyor yazısı', !(await p.isVisible('#fyKural')) && /Yönetici onayı bekleniyor/.test(await p.textContent('#fyBekleyen')));
      sonDialog = '';
      await p.evaluate(() => durumGuncelle('Q2', 'Kaparo Alındı')); await p.waitForTimeout(800);
      dogrula('Personel onaysız teklifi kesin siparişe geçiremez (açıklama)', /fiyat onayı gerekiyor/.test(sonDialog) && alan(await oku('ortak_teklifler', 'Q2'), 'durum') === 'Teklif Verildi', sonDialog);
      let dogrudan = await p.evaluate(() => db.collection('ortak_teklifler').doc('Q2').update({ durum: 'Kaparo Alındı' }).then(() => 'yazdi', e => e.code));
      dogrula('Arayüz atlanınca da sunucu kuralı engeller', dogrudan === 'permission-denied', dogrudan);
      let okuma = await p.evaluate(() => db.collection('fiyat_onay_maliyet').doc('Q2').get().then(() => 'okudu', e => e.code));
      dogrula('Personel onay maliyetini okuyamaz', okuma === 'permission-denied', okuma);
      await cikis(p);

      await giris(p, 'ortak@x.com');
      await p.evaluate(() => DM.fiyatOnayAc('Q2')); await p.waitForTimeout(1000);
      let lev = await p.inputValue('.fyB[data-k="levha"]');
      dogrula('Onay penceresi teklif maliyet dökümünden doldu', lev === '30000', lev);
      await p.fill('.fyB[data-k="levha"]', '42000'); await p.evaluate(() => DM.fiyatOnayHesap());
      let hs = await p.textContent('#fyHesap');
      dogrula('Minimum altı uyarısı ve istisna düğmesi', /Minimum fiyatın/.test(hs) && (await p.textContent('#fyOnayBtn')).includes('istisna'), hs);
      sonDialog = ''; await p.evaluate(() => DM.fiyatOnayKaydet()); await p.waitForTimeout(600);
      dogrula('Gerekçesiz istisna verilemez', /gerekçe/.test(sonDialog) && !(await oku('fiyat_onaylari', 'Q2')), sonDialog);
      await p.fill('#fyGerekce', 'Mimar referansı, ilk iş indirimi');
      await p.evaluate(() => DM.fiyatOnayKaydet()); await p.waitForTimeout(1500);
      let on = await oku('fiyat_onaylari', 'Q2');
      dogrula('İstisna onayı kim/ne zaman/fiyat ile kaydedildi', alan(on, 'durum') === 'istisna' && alan(on, 'onaylayan') === 'ortak@x.com' && alan(on, 'satisFiyat') === 60000 && alan(on, 'no') === 1, JSON.stringify(on && on.fields));
      let ge = await oku('fiyat_onay_gecmisi', 'Q2_1');
      dogrula('Onay geçmişinde maliyet dökümü', alan(ge, 'maliyet') > 0 && alan(ge, 'minFiyat') > 60000);
      dogrula('Eski teklif maliyet kaydı değişmedi', alan(await oku('teklif_maliyet', 'Q2'), 'maliyet') === 45000);
      await p.evaluate(() => DM.pencereKapat(true)); await cikis(p);

      await giris(p, 'personel@x.com');
      await p.evaluate(() => durumGuncelle('Q2', 'Kaparo Alındı')); await p.waitForTimeout(1200);
      dogrula('Onaydan sonra personel kesin siparişe geçirir', alan(await oku('ortak_teklifler', 'Q2'), 'durum') === 'Kaparo Alındı');
      let dus = await p.evaluate(() => db.collection('ortak_teklifler').doc('Q2').update({ toplamNum: 50000 }).then(() => 'yazdi', e => e.code));
      dogrula('Kesin siparişte fiyat onaysız düşürülemez', dus === 'permission-denied', dus);
      await p.setViewportSize({ width: 390, height: 800 });
      await p.evaluate(() => switchTab('fiyatOnayView', null)); await p.waitForTimeout(300);
      dogrula('Mobil (390 px) fiyat ekranında yatay taşma yok', await tasmaYok(p));
      await p.setViewportSize({ width: 1280, height: 900 });
      await cikis(p);
      await giris(p, 'atolye@x.com');
      dogrula('Atölye menüsünde Fiyat Onayı yok', !(await p.evaluate(() => ROLLER.atolye.menuler.includes('fiyatOnayView'))));
      let af = await p.evaluate(() => db.collection('ortak_teklifler').doc('Q1').update({ toplamNum: 1 }).then(() => 'yazdi', e => e.code));
      dogrula('Atölye fiyatı değiştiremez', af === 'permission-denied', af);
      await cikis(p);
    }

    if (calis(2)) {
      console.log('2) Alternatifli teklif');
      await giris(p, 'personel@x.com');
      await p.evaluate(() => DM.alternatifleriAc('Q3')); await p.waitForTimeout(1200);
      dogrula('Alternatif ekranı boş liste mesajı', /alternatif yok/.test(await p.textContent('#alGovde')));
      await p.evaluate(() => DM.altAc(null)); await p.waitForTimeout(200);
      await p.fill('#alAd', 'Standart mutfak'); await p.selectOption('#alPaket', 'Standart'); await p.fill('#al_kapak', 'Lake'); await p.fill('#al_govde', '18 mm beyaz'); await p.fill('#al_menteseRay', 'Samet');
      await p.fill('#alFiyat', '');
      sonDialog = ''; await p.evaluate(() => DM.altKaydet(null, null)); await p.waitForTimeout(400);
      dogrula('Fiyatsız alternatif kaydedilmez', /fiyat/i.test(sonDialog), sonDialog);
      await p.fill('#alFiyat', '100000'); await p.fill('#alGorsel', 'javascript:alert(1)');
      sonDialog = ''; await p.evaluate(() => DM.altKaydet(null, null)); await p.waitForTimeout(400);
      dogrula('Güvensiz görsel bağlantısı reddedilir', /Görsel/.test(sonDialog), sonDialog);
      await p.fill('#alGorsel', 'assets/projeler/mutfak-klasik.jpg');
      await p.evaluate(() => { DM.altKaydet(null, null); DM.altKaydet(null, null); }); await p.waitForTimeout(1500);
      let al = await belgeler('teklif_alternatifleri');
      dogrula('Alternatif kaydedildi (çift tıklama tek kayıt)', al.length === 1 && alan(al[0], 'satisFiyat') === 100000, al.length);
      let altId = al[0] && al[0].name.split('/').pop();
      await p.evaluate(id => DM.altKopyala(id), altId); await p.waitForTimeout(200);
      dogrula('Kopya formu dolu geldi', (await p.inputValue('#alAd')) === 'Standart mutfak (kopya)' && (await p.inputValue('#al_kapak')) === 'Lake');
      await p.fill('#alAd', 'Premium mutfak'); await p.selectOption('#alPaket', 'Premium'); await p.fill('#al_kapak', 'Akrilik'); await p.fill('#al_menteseRay', 'Blum frenli'); await p.fill('#alFiyat', '140000');
      await p.evaluate(() => DM.altKaydet(null, document.querySelector('[id=alKaydetBtn]') ? null : null)); await p.waitForTimeout(1500);
      al = await belgeler('teklif_alternatifleri');
      dogrula('İki alternatif', al.length === 2, al.length);
      await p.evaluate(() => DM.altKarsilastir()); await p.waitForTimeout(200);
      let kars = await p.textContent('#dmPencere');
      dogrula('Karşılaştırma: farklı özellikler ve fiyatlar', /Akrilik/.test(kars) && /Lake/.test(kars) && /140\.000/.test(kars) && (await p.$$('.al-kars .farkli')).length >= 3);
      dogrula('Personel karşılaştırmada kâr görmez', !/Kâr/.test(kars));
      await p.evaluate(() => DM.pencereKapat(true)); await cikis(p);

      await giris(p, 'ortak@x.com');
      await p.evaluate(() => DM.alternatifleriAc('Q3')); await p.waitForTimeout(1500);
      let premId = (await belgeler('teklif_alternatifleri')).find(x => alan(x, 'paket') === 'Premium').name.split('/').pop();
      await p.evaluate(id => DM.altAc(id), premId); await p.waitForTimeout(200);
      await p.fill('#alMaliyet', '97531'); await p.fill('#alIcNot', 'GIZLI-PAZARLIK-NOTU');
      await p.evaluate(id => DM.altKaydet(id, null), premId); await p.waitForTimeout(1500);
      dogrula('Ortak dahili maliyeti gizli belgeye yazdı', alan(await oku('alternatif_maliyet', premId), 'maliyet') === 97531);
      dogrula('Alternatif belgesinde maliyet yok', !JSON.stringify(await oku('teklif_alternatifleri', premId)).includes('97531'));
      dogrula('Ortak kartta kâr oranını görür', /kâr %/.test(await p.textContent('#alGovde')));
      await p.evaluate(() => DM.altSun()); await p.waitForTimeout(2000);
      let sl = await belgeler('teklif_sunumlari');
      let anahtar = sl[0] && sl[0].name.split('/').pop();
      dogrula('Müşteri sunumu tahmin edilemez anahtarla oluştu', sl.length === 1 && /^[A-Za-z0-9]{32}$/.test(anahtar), anahtar);
      let sj = JSON.stringify(sl[0]);
      dogrula('Sunumda maliyet / iç not / kâr yok', !/97531|GIZLI-PAZARLIK|maliyet|"kar"/.test(sj), sj.slice(0, 200));
      dogrula('WhatsApp ile gönder bağlantısı', /wa\.me\/90532/.test(await p.innerHTML('#dmPencere')));
      let sr = await belgeler('teklif_surumleri');
      dogrula('Sunum sürümü kaydedildi', sr.some(x => alan(x, 'tur') === 'sunum' && alan(x, 'anahtar') === anahtar));
      await p.evaluate(() => DM.pencereKapat(true)); await cikis(p);

      // Müşteri sayfası
      await p.setViewportSize({ width: 390, height: 844 });
      await p.goto('http://localhost:5599/teklif-sunum.html?k=' + anahtar); await p.waitForSelector('.dm-m-paket', { timeout: 10000 }).catch(() => {});
      let mt = await p.textContent('#dmMusteri');
      dogrula('Müşteri iki paketi ve fiyatları görür', (await p.$$('.dm-m-paket')).length === 2 && /140\.000/.test(mt) && /Blum frenli/.test(mt), mt.slice(0, 200));
      dogrula('Müşteri sayfasında maliyet / kâr / iç not yok', !/97531|97\.531|GIZLI|maliyet|kâr/i.test(await p.content()));
      dogrula('Müşteri sayfası mobilde yatay taşmıyor', await tasmaYok(p));
      dogrula('Müşteri sayfası arama motoruna kapalı (noindex)', /noindex/.test(await p.content()));
      let btn = await p.$$('.dm-m-sec'); await btn[1].click(); await p.waitForTimeout(300);
      await p.fill('#dmTercih input[name=ad]', 'Paket Müşterisi'); await p.fill('#dmTercih textarea[name=not]', 'Premium olsun');
      await p.click('#dmTercih button[type=submit]'); await p.waitForSelector('.dm-m-tamam', { timeout: 10000 }).catch(() => {});
      let sc = await oku('sunum_secimleri', anahtar);
      dogrula('Müşteri tercihi kaydedildi', alan(sc, 'altId') === premId && alan(sc, 'ad') === 'Paket Müşterisi', JSON.stringify(sc && sc.fields));
      dogrula('Tercihten sonra seçim düğmesi kalkar (mükerrer yok)', (await p.$$('.dm-m-sec')).length === 0 && /Tercihiniz alındı/.test(await p.textContent('#dmMusteri')));
      let tekrar = await p.evaluate(k => firebase.firestore().collection('sunum_secimleri').doc(k).set({ altId: 'x', ad: 'Hile', zaman: firebase.firestore.FieldValue.serverTimestamp() }).then(() => 'yazdi', e => e.code), anahtar);
      dogrula('Müşteri seçimi değiştiremez (sunucu kuralı)', tekrar === 'permission-denied', tekrar);
      let baska = await p.evaluate(() => firebase.firestore().collection('teklif_alternatifleri').get().then(() => 'okudu', e => e.code));
      dogrula('Müşteri bağlantısı başka teklif verisine erişemez', baska === 'permission-denied', baska);
      let mal2 = await p.evaluate(id => firebase.firestore().collection('alternatif_maliyet').doc(id).get().then(() => 'okudu', e => e.code), premId);
      dogrula('Müşteri alternatif maliyetini okuyamaz', mal2 === 'permission-denied', mal2);
      await p.goto('http://localhost:5599/teklif-sunum.html?k=YanlisAnahtarYanlisAnahtarYanlis12'); await p.waitForTimeout(1500);
      dogrula('Yanlış anahtar: teklif bulunamadı', /bulunamadı/.test(await p.textContent('#dmMusteri')));
      await p.goto('http://localhost:5599/teklif-sunum.html?k=abc'); await p.waitForTimeout(500);
      dogrula('Kısa anahtar: bağlantı geçersiz', /geçersiz/.test(await p.textContent('#dmMusteri')));
      await p.setViewportSize({ width: 1280, height: 900 });

      await giris(p, 'personel@x.com');
      await p.evaluate(() => DM.alternatifleriAc('Q3')); await p.waitForTimeout(1500);
      dogrula('Ofiste müşteri tercihi görünür', /Müşteri seçti: Premium mutfak/.test(await p.textContent('#alGovde')));
      await p.evaluate(id => DM.altSipariseDonustur(id), premId); await p.waitForTimeout(1500);
      let q3 = await oku('ortak_teklifler', 'Q3');
      dogrula('Seçilen paket siparişe işlendi', alan(q3, 'toplamNum') === 140000 && alan(q3, 'secilenAlternatif').ad === 'Premium mutfak' && alan(q3, 'durum') === 'Teklif Verildi', JSON.stringify(alan(q3, 'secilenAlternatif')));
      sr = await belgeler('teklif_surumleri');
      dogrula('Sipariş sürümü önceki tutarla saklandı', sr.some(x => alan(x, 'tur') === 'siparis' && alan(x, 'oncekiToplam') === 100000));
      dogrula('Sunum kapatıldı', alan(await oku('teklif_sunumlari', anahtar), 'aktif') === false);
      let gecis = await p.evaluate(() => db.collection('ortak_teklifler').doc('Q3').update({ durum: 'Kaparo Alındı' }).then(() => 'yazdi', e => e.code));
      dogrula('Yeni tutar fiyat onayı olmadan kesinleşemez', gecis === 'permission-denied', gecis);
      await cikis(p);
    }

    if (calis(3)) {
      console.log('3) Fire ve yeniden işleme');
      await yaz('ayarlar_gizli', 'iscilik', { saatUcret: 600 });
      await giris(p, 'atolye@x.com');
      await p.evaluate(() => DM.hataAc(null, 'Q1')); await p.waitForTimeout(300);
      let kats = await p.$$eval('input[name=htKat]', l => l.map(x => x.value));
      dogrula('Yeni hata türleri formda', ['Yanlış malzeme', 'Nakliye hasarı', 'Diğer'].every(x => kats.includes(x)), kats.join());
      await p.evaluate(() => { document.querySelector('input[name=htKat][value="Nakliye hasarı"]').checked = true; }); await p.selectOption('#htAsama', 'sevkiyat'); await p.selectOption('#htNeden', 'Taşıma / paketleme');
      await p.fill('#htAciklama', 'Kapak köşesi taşımada ezildi'); await p.fill('#htDk', '90'); await p.fill('#htMalzemeAc', '1 kapak');
      await p.evaluate(() => { DM.hataKaydet(null); DM.hataKaydet(null); }); await p.waitForTimeout(1500);
      let hl = await belgeler('uretim_hatalari');
      dogrula('Hata kaydı kök nedenle kaydedildi (tek kayıt)', hl.length === 1 && alan(hl[0], 'neden') === 'Taşıma / paketleme' && alan(hl[0], 'kategori') === 'Nakliye hasarı', hl.length);
      let hid = hl[0] && hl[0].name.split('/').pop();
      await p.evaluate(() => switchTab('hataView', null)); await p.waitForTimeout(600);
      let an = await p.textContent('#hataView');
      dogrula('Aşama, kök neden ve 6 aylık eğilim görünür', /Üretim aşamasına göre/.test(an) && /Kök nedene göre/.test(an) && /Son 6 ay/.test(an));
      dogrula('Atölye maliyet ve fire tutarı görmez', !/Fire \(malzeme\)|Tahmini zarar|₺/.test(an), an.match(/.{0,30}₺.{0,10}/));
      dogrula('Kişi bazlı sıralama yok', !/atolye@x\.com/.test(an));
      await p.evaluate(() => DM.hataAc(null, 'Q1')); await p.evaluate(() => { document.querySelector('input[name=htKat][value="Yanlış kesim"]').checked = true; }); await p.fill('#htAciklama', 'x');
      sonDialog = ''; await p.evaluate(() => DM.hataKaydet(null)); await p.waitForTimeout(300);
      dogrula('Eksik açıklama reddedilir', /ne olduğunu/.test(sonDialog));
      await p.evaluate(() => DM.pencereKapat(true));
      await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(200);
      dogrula('Mobilde fire ekranı taşmıyor', await tasmaYok(p));
      await p.setViewportSize({ width: 1280, height: 900 });
      await cikis(p);
      await giris(p, 'ortak@x.com');
      await p.evaluate(id => DM.hataAc(id), hid); await p.fill('#htMalzeme', '2500'); await p.evaluate(id => DM.hataKaydet(id), hid); await p.waitForTimeout(1200);
      await p.evaluate(() => switchTab('hataView', null)); await p.waitForTimeout(600);
      let oz = await p.textContent('#htOzet');
      dogrula('Ortak fire ve yeniden işleme maliyetini ayrı görür', /Fire \(malzeme\): 2\.500/.test(oz) && /Yeniden işleme \(işçilik\): 900/.test(oz), oz);
      dogrula('Kârlılığa fire aktarımı sürüyor (V4 entegrasyonu)', await p.evaluate(() => DM.hataZarariSiparis('Q1')) === 3400);
      await cikis(p);
    }

    if (calis(4)) {
      console.log('4) Malzeme ve tasarım seçim panosu');
      await giris(p, 'personel@x.com');
      await p.evaluate(() => { switchTab('secimView', null); DM.scSekme('katalog'); }); await p.waitForTimeout(300);
      const urun = async (kat, ad, kod, gorsel) => { await p.evaluate(k => DM.katalogAc(null), kat); await p.selectOption('#kaKat', kat); await p.fill('#kaAd', ad); await p.fill('#kaKod', kod); await p.fill('#kaGorsel', gorsel || '');
        await p.evaluate(() => { DM.katalogKaydet(null); DM.katalogKaydet(null); }); await p.waitForTimeout(900); };
      await urun('kapakRengi', 'Antrasit mat lake', 'RAL7016', 'assets/projeler/mutfak-1.jpg');
      await urun('kapakRengi', 'Beyaz parlak lake', 'RAL9016');
      await urun('tezgah', 'Beyaz kuvars tezgâh', 'KV-01');
      let kat = await belgeler('malzeme_katalogu');
      dogrula('Katalog ürünleri eklendi (çift tıklamada tek kayıt)', kat.length === 3, kat.length);
      await p.evaluate(() => DM.katalogAc(null)); await p.fill('#kaAd', 'Kötü görsel'); await p.fill('#kaGorsel', 'javascript:alert(1)'); sonDialog = '';
      await p.evaluate(() => DM.katalogKaydet(null)); await p.waitForTimeout(300); await p.evaluate(() => DM.pencereKapat(true));
      dogrula('Güvensiz görsel bağlantısı reddedilir', /assets/.test(sonDialog) && (await belgeler('malzeme_katalogu')).length === 3, sonDialog);
      let fiyatli = await p.evaluate(() => db.collection('malzeme_katalogu').add({ kategori: 'kulp', ad: 'Fiyatlı kulp', fiyat: 100 }).then(() => 'yazdi', e => e.code));
      dogrula('Katalogda fiyat alanı kuralla yasak', fiyatli === 'permission-denied', fiyatli);
      await p.fill('#scAra', 'antrasit'); await p.evaluate(() => DM.scAra()); await p.waitForTimeout(500);
      dogrula('Katalog araması çalışıyor', await p.$$eval('#scGovde .sc-kart', l => l.length) === 1);
      const id = ad => kat.find(d => alan(d, 'ad') === ad).name.split('/').pop();
      await p.evaluate(() => DM.secimPanosuAc('Q1')); await p.waitForTimeout(300);
      await p.evaluate(i => { DM.scEkleAc('kapakRengi'); DM.scEkle(i[0]); DM.scEkleAc('kapakRengi'); DM.scEkle(i[1]); DM.scEkleAc('tezgah'); DM.scEkle(i[2]); },
        [id('Antrasit mat lake'), id('Beyaz parlak lake'), id('Beyaz kuvars tezgâh')]);
      await p.evaluate(() => { DM.scNot(0, 'icNot', 'GIZLI-IC-NOT'); DM.scNot(0, 'musteriNotu', 'Mat yüzey önerilir'); DM.scDurum(2, 'beklemede'); });
      dogrula('Personel onay düğmesini görmez', !(await p.isVisible('#scOnayBtn')));
      await p.evaluate(() => DM.scKaydet()); await p.waitForTimeout(1000);
      let sc = await oku('malzeme_secimleri', 'Q1'), sl = alan(sc, 'secimler') || [];
      dogrula('Seçimler durumlarıyla kaydedildi', sl.length === 3 && sl[0].durum === 'secildi' && sl[1].durum === 'alternatif' && sl[2].durum === 'beklemede', JSON.stringify(sl));
      dogrula('Seçim geçmişi yazıldı', (await belgeler('secim_gecmisi')).length === 1);
      let kendiOnay = await p.evaluate(() => db.collection('malzeme_secimleri').doc('Q1').update({ onay: { onaylayan: 'personel@x.com', zaman: firebase.firestore.FieldValue.serverTimestamp() } }).then(() => 'yazdi', e => e.code));
      dogrula('Personel seçimleri onaylayamaz (sunucu kuralı)', kendiOnay === 'permission-denied', kendiOnay);
      sonDialog = ''; await p.evaluate(() => DM.scUretimeAktar()); await p.waitForTimeout(300);
      dogrula('Onaysız seçim üretime aktarılamaz', /onaylanması/.test(sonDialog) && !alan(await oku('malzeme_secimleri', 'Q1'), 'uretimeAktarim'));
      await p.evaluate(() => DM.scSayfa()); await p.waitForTimeout(1200);
      let link = await p.inputValue('#scLink').catch(() => '');
      let anahtar = (link.match(/k=([A-Za-z0-9]+)/) || [])[1] || '';
      let sayfa = anahtar && await oku('secim_sayfalari', anahtar);
      dogrula('Müşteri sayfası tahmin edilemez anahtarla oluştu', anahtar.length >= 24 && !!sayfa, link);
      dogrula('Müşteri sayfasında iç not ve fiyat yok', sayfa && !JSON.stringify(sayfa).includes('GIZLI-IC-NOT') && !/fiyat|maliyet/i.test(JSON.stringify(sayfa)) && JSON.stringify(sayfa).includes('Mat yüzey önerilir'));
      await p.evaluate(() => DM.pencereKapat(true));
      await cikis(p);
      let anonim = await p.evaluate(() => db.collection('secim_sayfalari').doc('X'.repeat(30)).set({ musteriAdi: 'x', baslik: 'x', secimler: [], onayli: true, aktif: true }).then(() => 'yazdi', e => e.code));
      dogrula('Müşteri (giriş yapmamış) seçim sayfasına yazamaz', anonim === 'permission-denied', anonim);
      await p.goto('http://localhost:5599/secim.html?k=' + anahtar); await p.waitForTimeout(2500);
      let mt = await p.textContent('body');
      dogrula('Müşteri sayfası seçimleri gösteriyor (yalnız görüntüleme)', /Antrasit mat lake/.test(mt) && /Kapak rengi/.test(mt) && !/GIZLI-IC-NOT/.test(mt), mt.slice(0, 200));
      await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(200);
      dogrula('Müşteri seçim sayfası mobilde taşmıyor', await tasmaYok(p));
      await p.setViewportSize({ width: 1280, height: 900 });

      await giris(p, 'yonetici@x.com');
      await p.evaluate(() => DM.secimPanosuAc('Q1')); await p.waitForTimeout(400);
      await p.evaluate(() => DM.scOnayla()); await p.waitForTimeout(1000);
      let on = alan(await oku('malzeme_secimleri', 'Q1'), 'onay');
      dogrula('Yönetici seçimleri onayladı (ad + sunucu saati)', on && on.onaylayan === 'yonetici@x.com' && !!on.zaman, JSON.stringify(on));
      await p.waitForTimeout(500);
      dogrula('Onay müşteri sayfasına yansıdı', alan(await oku('secim_sayfalari', anahtar), 'onayli') === true);
      await p.evaluate(() => DM.scUretimeAktar()); await p.waitForTimeout(1000);
      dogrula('Onaylı seçimler üretime aktarıldı', !!alan(await oku('malzeme_secimleri', 'Q1'), 'uretimeAktarim'));
      let ud = await p.evaluate(() => { let h = ''; window.open = () => ({ document: { open() {}, write(x) { h += x; }, close() {} } }); DM.uretimDosyasi('Q1'); return h; });
      dogrula('Üretim dosyasında onaylı seçimler bölümü var (alternatif yok)', /Malzeme ve tasarım seçimleri/.test(ud) && /Antrasit mat lake/.test(ud) && !/Beyaz parlak lake/.test(ud), ud.length);
      await p.setViewportSize({ width: 390, height: 800 }); await p.evaluate(() => DM.secimPanosuAc('Q1')); await p.waitForTimeout(300);
      dogrula('Mobilde seçim panosu taşmıyor', await tasmaYok(p));
      await p.setViewportSize({ width: 1280, height: 900 });
      await cikis(p);

      await giris(p, 'personel@x.com');
      await p.evaluate(() => DM.secimPanosuAc('Q1')); await p.waitForTimeout(400);
      let degis = await p.evaluate(() => db.collection('malzeme_secimleri').doc('Q1').update({ secimler: [] }).then(() => 'yazdi', e => e.code));
      dogrula('Onaylı seçim, onay kaldırılmadan değiştirilemez (sunucu)', degis === 'permission-denied', degis);
      await p.evaluate(() => { DM.scDurum(1, 'secildi'); DM.scKaydet(); }); await p.waitForTimeout(1000);
      let sc2 = await oku('malzeme_secimleri', 'Q1');
      dogrula('Değişiklikle onay ve üretim aktarımı kalktı, geçmiş tutuldu', !alan(sc2, 'onay') && !alan(sc2, 'uretimeAktarim') && (await belgeler('secim_gecmisi')).length >= 5, JSON.stringify(Object.keys(sc2.fields)));
      await cikis(p);
    }

    if (calis(5)) {
      console.log('5) Montaj saha iş emri');
      await yaz('parca_takip', 'Q1', { siparisId: 'Q1', parcalar: [{ kod: 'Q1-P01', ad: 'Yan dikme', en: 60, boy: 72, malzeme: 'MDF', bant: '' }, { kod: 'Q1-P02', ad: 'Raf', en: 58, boy: 56, malzeme: 'MDF', bant: '' }], durumlar: {} });
      await giris(p, 'atolye@x.com');
      await p.evaluate(() => DM.sahaIsEmriAc('Q1')); await p.waitForTimeout(400);
      await p.evaluate(() => DM.shParcaGetir()); await p.waitForTimeout(800);
      dogrula('Parça listesi etiketlerden geldi', await p.$$eval('#shGovde code', l => l.length) === 2);
      await p.evaluate(() => { DM.shAlan('tarih', DM.bugunIso()); DM.shAlan('konum', 'Nilüfer, Bursa'); DM.shListe('urunler', 0, 'oda', 'Mutfak'); DM.shEkle('aksesuarlar'); DM.shListe('aksesuarlar', 0, 'ad', 'Frenli menteşe'); DM.shListe('aksesuarlar', 0, 'adet', 12); DM.shAlan('montajSirasi', '1. Alt dolaplar\n2. Tezgâh'); });
      await p.evaluate(() => { DM.shKaydet(); DM.shKaydet(); }); await p.waitForTimeout(1000);
      let e = await oku('saha_is_emirleri', 'Q1');
      dogrula('İş emri oluşturuldu', alan(e, 'durum') === 'hazirlaniyor' && (alan(e, 'parcalar') || []).length === 2 && alan(e, 'olusturan') === 'atolye@x.com', JSON.stringify(e && e.fields).slice(0, 200));
      dogrula('İş emrinde fiyat / maliyet alanı yok', !/fiyat|maliyet|toplam|kar\b/i.test(JSON.stringify(Object.keys(e.fields))));
      sonDialog = ''; await p.evaluate(() => DM.shIlerlet('yuklendi')); await p.waitForTimeout(400);
      dogrula('Araç kontrolü olmadan “yüklendi” yapılamaz', /Araç yüklemesi/.test(sonDialog) && alan(await oku('saha_is_emirleri', 'Q1'), 'durum') === 'hazirlaniyor', sonDialog);
      let atla = await p.evaluate(() => db.collection('saha_is_emirleri').doc('Q1').update({ durum: 'yuklendi' }).then(() => 'yazdi', e => e.code));
      dogrula('Arayüz atlanınca sunucu da engeller', atla === 'permission-denied', atla);
      await p.evaluate(() => { DM.shTumParca(true); DM.shListe('aksesuarlar', 0, 'var', true); DM.shKontrol('yukleme', true); DM.shKaydet(); }); await p.waitForTimeout(900);
      await p.evaluate(() => DM.shIlerlet('yuklendi')); await p.waitForTimeout(900);
      dogrula('Araç yüklendi aşamasına geçti', alan(await oku('saha_is_emirleri', 'Q1'), 'durum') === 'yuklendi');
      await p.evaluate(() => DM.shIlerlet('sahada')); await p.waitForTimeout(900);
      await p.evaluate(() => DM.shBildirimAc('hasar')); await p.fill('#sbAciklama', 'Üst kapakta nakliye çiziği'); await p.fill('#sbFoto', 'https://drive.google.com/x');
      await p.evaluate(() => { DM.shBildirimKaydet('hasar'); DM.shBildirimKaydet('hasar'); }); await p.waitForTimeout(900);
      let bl = await belgeler('saha_bildirimleri');
      dogrula('Hasar bildirimi kaydedildi (tek kayıt)', bl.length === 1 && alan(bl[0], 'tur') === 'hasar' && alan(bl[0], 'kaydeden') === 'atolye@x.com', bl.length);
      let silme = await p.evaluate(i => db.collection('saha_bildirimleri').doc(i).delete().then(() => 'sildi', e => e.code), bl[0].name.split('/').pop());
      dogrula('Bildirim silinemez', silme === 'permission-denied', silme);
      sonDialog = ''; await p.evaluate(() => DM.shIlerlet('tamamlandi')); await p.waitForTimeout(400);
      dogrula('8 kontrol tamamlanmadan iş bitirilemez', /8 kontrol/.test(sonDialog) && alan(await oku('saha_is_emirleri', 'Q1'), 'durum') === 'sahada', sonDialog);
      await p.evaluate(() => { ['parcalar', 'aksesuar', 'montaj', 'ayar', 'temizlik', 'eksikler', 'teslim'].forEach(a => DM.shKontrol(a, true)); DM.shTeslim('ad', 'Ayşe Hanım'); DM.shKaydet(); }); await p.waitForTimeout(1000);
      let gtext = await p.textContent('#shGovde');
      dogrula('Teslim bilgisinin yasal imza olmadığı yazıyor', /yasal imza veya sözleşme yerine geçmez/.test(gtext));
      await p.evaluate(() => DM.shIlerlet('tamamlandi')); await p.waitForTimeout(1000);
      let e2 = await oku('saha_is_emirleri', 'Q1');
      dogrula('Tüm kontrollerle iş tamamlandı', alan(e2, 'durum') === 'tamamlandi' && !!(alan(e2, 'durumZamanlari') || {}).tamamlandi);
      let geri = await p.evaluate(() => db.collection('saha_is_emirleri').doc('Q1').update({ durum: 'sahada' }).then(() => 'yazdi', e => e.code));
      dogrula('Atölye durumu geri alamaz', geri === 'permission-denied', geri);
      let yazdir = await p.evaluate(() => { let h = ''; window.open = () => ({ document: { write(x) { h += x; }, close() {} } }); DM.shYazdir(); return h; });
      dogrula('Yazdırılan iş emrinde fiyat yok, parça ve kontrol listesi var', /Q1-P01/.test(yazdir) && /Frenli menteşe/.test(yazdir) && !/₺|fiyat|maliyet/i.test(yazdir) && /yasal imza/.test(yazdir));
      await p.setViewportSize({ width: 390, height: 800 }); await p.evaluate(() => DM.sahaIsEmriAc('Q1')); await p.waitForTimeout(300);
      dogrula('Mobilde iş emri taşmıyor', await tasmaYok(p));
      await p.setViewportSize({ width: 1280, height: 900 });
      await cikis(p);
      await giris(p, 'izleyici@x.com');
      let iz = await p.evaluate(() => db.collection('saha_bildirimleri').add({ siparisId: 'Q1', tur: 'eksik', aciklama: 'deneme', durum: 'acik', kaydeden: 'izleyici@x.com', zaman: firebase.firestore.FieldValue.serverTimestamp() }).then(() => 'yazdi', e => e.code));
      dogrula('İzleyici saha bildirimi yazamaz', iz === 'permission-denied', iz);
      await cikis(p);
      await giris(p, 'yonetici@x.com');
      await p.evaluate(() => DM.sahaIsEmriAc('Q1')); await p.waitForTimeout(300);
      await p.evaluate(() => DM.shGeriAl()); await p.waitForTimeout(1000);
      dogrula('Yönetici durumu geri alabilir', alan(await oku('saha_is_emirleri', 'Q1'), 'durum') === 'sahada');
      await cikis(p);
    }

    // MODUL-SON
  });
  const hatalar = h.filter(x => !/Failed to load resource|net::ERR|Zaten açık bir iş süreniz|permission|Missing or insufficient/i.test(x));
  dogrula('Sayfa hatası yok', !hatalar.length, hatalar.join(' | '));
  console.log(`\n${gecen} kontrol geçti, ${kalan} kaldı.`);
  process.exit(kalan ? 1 : 0);
})();
