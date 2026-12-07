// V4 modülleri uçtan uca testi (Firebase emülatörü + gerçek SDK + Playwright)
// Çalıştırma: firebase emulators:exec --only firestore,auth --project demo-dm "node tests/e2e/v4.test.js"
const fs = require('fs'); const path = require('path');
const run = require('./tarayici'); const seed = require('./ornek-veri'); const { yaz, iso } = require('./veri');
const fsb = 'http://127.0.0.1:8085/v1/projects/demo-dm/databases/(default)/documents';
const H = { Authorization: 'Bearer owner' };
async function oku(kol, id) { const r = await fetch(`${fsb}/${kol}${id ? '/' + id : ''}?pageSize=300`, { headers: H }); return r.ok ? r.json() : null; }
const alan = (d, k) => { let v = d && d.fields && d.fields[k]; if (!v) return undefined; return v.stringValue ?? (v.integerValue != null ? +v.integerValue : (v.doubleValue ?? v.booleanValue ?? (v.nullValue === null ? null : v))); };
const belgeler = async kol => ((await oku(kol)) || {}).documents || [];
let gecen = 0, kalan = 0;
function dogrula(ad, kosul, ek) { if (kosul) { gecen++; console.log('  ✓ ' + ad); } else { kalan++; console.log('  ✗ ' + ad + (ek ? ' → ' + ek : '')); } }
const gun = n => { let d = new Date(); d.setDate(d.getDate() + n); return d.toISOString(); };
const NM = path.dirname(require.resolve('firebase/package.json')) + '/';
const OVERRIDE = `\n;(function(){const o=firebase.initializeApp.bind(firebase);firebase.initializeApp=function(c,n){const a=o(Object.assign({},c,{projectId:'demo-dm',apiKey:'demo-key'}),n);try{a.firestore().useEmulator('127.0.0.1',8085);}catch(e){}return a;};})();`;
async function giris(p, e) {
  await p.goto('http://localhost:5599/panel.html'); await p.waitForTimeout(500);
  await p.fill('#loginUser', e); await p.fill('#loginPass', 'sifre1234'); await p.evaluate(() => girisYap());
  await p.waitForFunction(r => typeof aktifRol !== 'undefined' && aktifRol === r, e.split('@')[0], { timeout: 15000 }); await p.waitForTimeout(2000);
}
async function cikis(p) { await p.evaluate(() => cikisYap()); await p.waitForTimeout(1200); }
const SECIM = (process.env.MODUL || '').split(',').filter(Boolean);
const calis = n => !SECIM.length || SECIM.includes(String(n));

(async () => {
  await seed();
  const ortak = { m2: '6', odemeler: [], telefon: '05321112233', timestamp: new Date().toISOString() };
  await yaz('ortak_teklifler', 'Q1', Object.assign({}, ortak, { musteri: 'Onaylı Müşteri', durum: 'Onaylandı / İmalatta', mobilyaTuru: 'mutfak', toplamNum: 120000, kaparoNum: 50000, kapak: 'Beyaz lake',
    odemeler: [{ tutar: 50000, tarih: new Date().toLocaleDateString('tr-TR'), aciklama: 'Kaparo havale' }], tahminiTeslimat: iso(25), durumGecmisi: [{ durum: 'Onaylandı / İmalatta', tarih: gun(-2) }],
    inputState: { g_width: 2.4, g_height: 2.6, g_doors: 4, g_drawers: 2, g_material: 'lake', g_hinges: 12 } }));
  await yaz('ortak_teklifler', 'Q2', Object.assign({}, ortak, { musteri: 'Teklifteki Müşteri', durum: 'Teklif Verildi', mobilyaTuru: 'gardırop', toplamNum: 60000, odemeler: [{ tutar: 999, tarih: new Date().toLocaleDateString('tr-TR') }], durumGecmisi: [{ durum: 'Teklif Verildi', tarih: gun(-1) }] }));

  const h = await run(async (p, ctx) => {
    await ctx.route(/firebase-app-compat\.js/, r => r.fulfill({ body: fs.readFileSync(NM + 'firebase-app-compat.js', 'utf8') + OVERRIDE, contentType: 'application/javascript' }));

    if (calis(1)) {
      console.log('1) İş ortaklığı');
      await giris(p, 'personel@x.com');
      await p.evaluate(() => switchTab('isOrtaklariView', null)); await p.waitForTimeout(400);
      dogrula('İş ortakları ekranı açıldı', /İş Ortakları/.test(await p.textContent('#isOrtaklariView')));
      await p.evaluate(() => DM.ortakAc(null)); await p.waitForTimeout(200);
      await p.fill('#ioFirma', 'Yılmaz Mimarlık'); await p.fill('#ioAd', 'Ece Yılmaz'); await p.fill('#ioTel', '0533 444 55 66');
      await p.evaluate(() => DM.ortakKaydet()); await p.waitForTimeout(1500);
      let ol = await belgeler('is_ortaklari'); let o = ol[0]; let kod = o && o.name.split('/').pop();
      dogrula('İş ortağı referans koduyla kaydedildi', o && /^MIM[A-Z0-9]{4}$/.test(kod) && alan(o, 'refKod') === kod, kod);
      dogrula('Katalog bağlantısı gösterildi', (await p.inputValue('#ioLink')).endsWith('projeler.html?ref=' + kod));
      await p.evaluate(() => DM.pencereKapat()); await p.evaluate(() => DM.ortakAc(null)); await p.fill('#ioFirma', 'Tekrar'); await p.fill('#ioTel', '05334445566');
      await p.evaluate(() => DM.ortakKaydet()); await p.waitForTimeout(800);
      dogrula('Aynı telefonla ikinci ortak eklenmez', (await belgeler('is_ortaklari')).length === 1);
      await p.evaluate(() => DM.pencereKapat());
      await p.evaluate(k => DM.ortakAc(k), kod); await p.fill('#ioGorusme', 'Katalog gönderildi'); await p.evaluate(k => DM.ortakGorusme(k), kod); await p.waitForTimeout(900);
      let o2 = await oku('is_ortaklari', kod);
      dogrula('Görüşme notu kaydedildi', JSON.stringify(o2.fields.gorusmeler || {}).includes('Katalog gönderildi'));
      await p.evaluate(() => DM.pencereKapat()); await cikis(p);
      // Müşteri katalogdan teklif ister
      await p.goto('http://localhost:5599/projeler.html?ref=' + kod); await p.waitForTimeout(700);
      dogrula('Katalogda iş ortağı bandı', /referans koduyla/.test(await p.textContent('#dmOrtakBant')));
      dogrula('Katalogda galeri fotoğrafları', (await p.$$('#dmKatalog .project')).length >= 10);
      await p.fill('input[name=ad]', 'Katalog Müşterisi'); await p.fill('input[name=telefon]', '0542 111 22 33'); await p.check('input[name=izin]');
      await p.click('.dm-talep-formu button[type=submit]'); await p.waitForSelector('.tf-tamam', { timeout: 10000 }).catch(() => {});
      let tl = await belgeler('talepler');
      dogrula('Talep ref koduyla kaydedildi', tl.some(x => (alan(x, 'kaynak') || '').startsWith('ref=' + kod)), tl.map(x => alan(x, 'kaynak')).join());
      await giris(p, 'personel@x.com'); await p.waitForTimeout(1500);
      let ad = (await belgeler('adaylar')).find(x => alan(x, 'ad') === 'Katalog Müşterisi');
      dogrula('Katalog talebi iş ortağına bağlı aday oldu', ad && alan(ad, 'isOrtagiId') === kod && alan(ad, 'kanal') === 'Mimar / iş ortağı', ad && JSON.stringify(ad.fields).slice(0, 300));
      await p.evaluate(() => switchTab('isOrtaklariView', null)); await p.waitForTimeout(500);
      let satir = await p.textContent('#ioListe');
      let pf = await p.evaluate(k => DMH.ortakPerformans(k, DM.adaylar(), siparisleriListele()), kod);
      dogrula('Ortak listesinde 1 aday', /Yılmaz Mimarlık/.test(satir) && pf.aday === 1, JSON.stringify(pf));
      // Adayı kazanıldı yap ve siparişe bağla → proje tutarı
      let adId = ad.name.split('/').pop();
      await yaz('adaylar', adId, { ad: 'Katalog Müşterisi', isOrtagiId: kod, asama: 'Kazanıldı', siparisId: 'Q1', kanal: 'Mimar / iş ortağı', olusturma: new Date().toISOString() });
      await p.waitForTimeout(900); await p.evaluate(() => DM.ioCiz());
      satir = await p.textContent('#ioListe');
      dogrula('Kazandırılan sipariş tutarı ve dönüşüm', /120\.000/.test(satir) && /100%/.test(satir), satir);
      await p.evaluate(a => DM.adayAc(a), adId); await p.waitForTimeout(200);
      dogrula('Aday penceresinde iş ortağı seçili', await p.inputValue('#adOrtak') === kod);
      await p.evaluate(() => DM.adayKaydet(DM.adaylar().find(x => x.ad === 'Katalog Müşterisi').id)); await p.waitForTimeout(800);
      dogrula('Aday kaydında iş ortağı korunur', alan(await oku('adaylar', adId), 'isOrtagiId') === kod);
      await p.evaluate(k => DM.ortakAc(k), kod); await p.fill('#ioTakip', iso(-1)); await p.fill('#ioTakipAdim', 'Ziyaret et'); await p.evaluate(() => DM.ortakKaydet()); await p.waitForTimeout(800);
      await p.evaluate(() => switchTab('kontrolView', null)); await p.waitForTimeout(600);
      dogrula('Kontrol merkezinde ortak takibi', /İş ortağı takibi/.test(await p.textContent('#kontrolView')));
      await cikis(p);
      await giris(p, 'atolye@x.com');
      dogrula('Atölye iş ortakları menüsünü görmez', !(await p.evaluate(() => ROLLER.atolye.menuler.includes('isOrtaklariView'))));
      await cikis(p);
    }

    if (calis(2)) {
      console.log('2) Müşteriye hızlı dönüş');
      let once = new Date(Date.now() - 90 * 60000).toISOString(), yeni = new Date(Date.now() - 5 * 60000).toISOString();
      await yaz('adaylar', 'D1', { ad: 'Bekleyen Müşteri', telefon: '05421112233', asama: 'Yeni kayıt', ilgi: 'Mutfak', kanal: 'Instagram', olusturma: new Date(once) });
      await yaz('adaylar', 'D2', { ad: 'Yeni Müşteri', telefon: '05421112244', asama: 'Yeni kayıt', ilgi: 'Banyo', kanal: 'Telefon', olusturma: new Date(yeni) });
      await giris(p, 'personel@x.com');
      await p.evaluate(() => switchTab('donusView', null)); await p.waitForTimeout(600);
      let l = await p.textContent('#dnListe');
      dogrula('Bekleyen adaylar süreyle listelenir', /Bekleyen Müşteri/.test(l) && /1 sa 30/.test(l) && /Yeni Müşteri/.test(l), l.slice(0, 200));
      dogrula('Bekleyen en uzun bekleyen başta', l.indexOf('Bekleyen Müşteri') < l.indexOf('Yeni Müşteri'));
      dogrula('Hedefi geçen sayısı', /Hedefi geçen: 1/.test(await p.textContent('#dnOzet')), await p.textContent('#dnOzet'));
      dogrula('Personel hedef ayarını göremez', !(await p.isVisible('#dnAyarBtn')));
      await p.evaluate(() => switchTab('kontrolView', null)); await p.waitForTimeout(500);
      dogrula('Kontrol merkezinde geciken dönüş', /Dönüş bekliyor: Bekleyen Müşteri/.test(await p.textContent('#kontrolView')));
      await p.evaluate(() => switchTab('donusView', null)); await p.waitForTimeout(200);
      await p.evaluate(() => DM.donusWa('D2')); await p.waitForTimeout(200);
      let wa = await p.getAttribute('#dmPencere a[href*="wa.me"]', 'href');
      dogrula('Hazır WhatsApp mesajı ad ve ilgiyle', wa && wa.includes('905421112244') && decodeURIComponent(wa).includes('Merhaba Yeni') && decodeURIComponent(wa).includes('Banyo'));
      await p.evaluate(() => DM.pencereKapat());
      await p.evaluate(() => DM.donusKaydet('D1', 'ulasilamadi')); await p.waitForTimeout(800);
      let d1 = await oku('adaylar', 'D1');
      dogrula('Ulaşılamadı: ilk dönüş saati ve durum kaydedildi', alan(d1, 'iletisimDurum') === 'ulasilamadi' && !!d1.fields.ilkIletisim && alan(d1, 'sonrakiAdim') === 'Tekrar ara');
      dogrula('Ulaşılamayan tekrar aranacaklar listesinde', /Bekleyen Müşteri/.test(await p.textContent('#dnTekrar')));
      await p.evaluate(() => DM.donusKaydet('D2', 'gorusuldu')); await p.waitForTimeout(800);
      let d2 = await oku('adaylar', 'D2');
      dogrula('Görüşüldü: aşama ilerledi', alan(d2, 'asama') === 'Görüşüldü' && alan(d2, 'iletisimDurum') === 'gorusuldu');
      let oz = await p.textContent('#dnOzet');
      dogrula('Dönüş istatistiği (medyan ve hedef oranı)', /Bekleyen: 0/.test(oz) && /dönülen: 50%/.test(oz), oz);
      dogrula('Son dönüşler tablosu', /Yeni Müşteri/.test(await p.textContent('#dnSon')));
      await cikis(p);
      await giris(p, 'ortak@x.com');
      await p.evaluate(() => switchTab('donusView', null)); await p.evaluate(() => DM.donusAyarAc());
      await p.fill('#dnHedef', '30'); await p.fill('#dnUyari', '20'); await p.evaluate(() => DM.donusAyarKaydet()); await p.waitForTimeout(400);
      dogrula('Sırasız hedef kaydedilmez', !(await oku('ayarlar_ic', 'donus')));
      await p.fill('#dnUyari', '90'); await p.evaluate(() => DM.donusAyarKaydet()); await p.waitForTimeout(800);
      dogrula('Ortak hedefi 30 dk yaptı', alan(await oku('ayarlar_ic', 'donus'), 'hedefDk') === 30);
      await cikis(p);
    }

    // MODUL-SON
  });
  const hatalar = h.filter(x => !/Failed to load resource|net::ERR/i.test(x));
  dogrula('Sayfa hatası yok', !hatalar.length, hatalar.join(' | '));
  console.log(`\n${gecen} kontrol geçti, ${kalan} kaldı.`);
  process.exit(kalan ? 1 : 0);
})();
