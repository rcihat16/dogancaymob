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

    if (calis(3)) {
      console.log('3) Keşif randevusu');
      const gunSec = n => { let d = new Date(); d.setDate(d.getDate() + n); while (d.getDay() === 0) d.setDate(d.getDate() + 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      let g = gunSec(3);
      await p.setViewportSize({ width: 390, height: 844 });
      await p.goto('http://localhost:5599/randevu.html'); await p.evaluate(() => sessionStorage.clear());   // modül 1'in ilk-temas kaynağı karışmasın
      await p.goto('http://localhost:5599/randevu.html?utm_source=google'); await p.waitForTimeout(700);
      dogrula('Randevu formu mobilde taşmıyor', await p.evaluate(() => document.documentElement.scrollWidth <= 390));
      await p.fill('#dmRandevu input[name=ad]', 'Randevu Müşterisi'); await p.fill('#dmRandevu input[name=telefon]', '0542 333 44 55');
      await p.selectOption('#dmRandevu select[name=tur]', 'Gardırop'); await p.selectOption('#dmRandevu select[name=ilce]', 'Osmangazi');
      await p.fill('#dmRandevu textarea[name=adres]', 'Çekirge Mah. Örnek Sok. No 5');
      await p.fill('#dmRandevu input[name=tarih]', new Date().toISOString().slice(0, 10));
      await p.check('#dmRandevu input[name=izin]'); await p.click('#dmRandevu button[type=submit]'); await p.waitForTimeout(300);
      dogrula('Bugün için randevu talebi engellenir', /yarından itibaren/.test(await p.textContent('#dmRandevu .tf-mesaj')));
      await p.fill('#dmRandevu input[name=tarih]', g); await p.selectOption('#dmRandevu select[name=aralik]', '11:00-13:00');
      await p.click('#dmRandevu button[type=submit]'); await p.waitForSelector('#dmRandevu .tf-tamam', { timeout: 10000 }).catch(() => {});
      dogrula('Randevu talebi gönderildi (onay bekliyor mesajı)', /onayımızdan sonra kesinleşir/.test(await p.textContent('#dmRandevu')));
      await p.setViewportSize({ width: 1280, height: 900 });
      let rl = await belgeler('randevular'); let r = rl.find(x => alan(x, 'ad') === 'Randevu Müşterisi'); let rid = r && r.name.split('/').pop();
      dogrula('Talep "talep" durumunda kaydedildi', r && alan(r, 'durum') === 'talep' && alan(r, 'tarih') === g && /google/.test(alan(r, 'kaynak')), JSON.stringify(r && r.fields));
      await yaz('randevular', 'RV0', { ad: 'Önceki Onaylı', durum: 'onaylandi', tarih: g, aralik: '11:00-13:00', ilce: 'Nilüfer', tur: 'Mutfak', onaylayan: 'yonetici@x.com', adayId: 'x' });
      await giris(p, 'personel@x.com'); await p.waitForTimeout(1200);
      let ad = await oku('adaylar', 'rdv_' + rid);
      dogrula('Randevu talebi satış hunisine aday oldu', ad && alan(ad, 'randevuId') === rid && alan(ad, 'ilgi') === 'Gardırop' && /Osmangazi/.test(alan(ad, 'adres')));
      await p.evaluate(() => switchTab('randevuView', null)); await p.waitForTimeout(400);
      let bk = await p.textContent('#rdBekleyen');
      dogrula('Onay bekleyen listesinde çakışma uyarısı', /Randevu Müşterisi/.test(bk) && /Aynı saatte onaylı randevu var: Önceki Onaylı/.test(bk), bk.slice(0, 200));
      await p.evaluate(id => DM.randevuAc(id), rid); await p.waitForTimeout(200);
      dogrula('Personel onay düğmesini görmez', !(await p.$('#dmPencere button[onclick^="DM.randevuOnayla"]')));
      await p.evaluate(() => switchTab('ajandaView', null)); await p.evaluate(() => DM.pencereKapat()); await p.waitForTimeout(500);
      dogrula('Ajandada keşif randevuları', /Keşif randevuları/.test(await p.textContent('#ajandaView')) && /Randevu Müşterisi/.test(await p.textContent('#ajKesifler')));
      dogrula('Takvimde keşif noktası', !!(await p.$(`#ajTakvim .nokta.kesif-talep`)));
      await p.evaluate(() => switchTab('kontrolView', null)); await p.waitForTimeout(400);
      dogrula('Kontrol merkezinde randevu onayı görevi', /Keşif randevusu onayı: Randevu Müşterisi/.test(await p.textContent('#kontrolView')));
      await cikis(p);
      await giris(p, 'yonetici@x.com');
      await p.evaluate(() => switchTab('randevuView', null)); await p.waitForTimeout(400);
      await p.evaluate(id => DM.randevuAc(id), rid); await p.waitForTimeout(200);
      dogrula('Pencerede çakışma uyarısı', /onaylı keşif var/.test(await p.textContent('#rdCakisma')));
      await p.selectOption('#rdAralik', '13:00-15:00'); await p.waitForTimeout(100);
      dogrula('Saat değişince çakışma kalkar', !(await p.textContent('#rdCakisma')).trim());
      await p.evaluate(id => DM.randevuOnayla(id), rid); await p.waitForTimeout(1000);
      let r2 = await oku('randevular', rid);
      dogrula('Yönetici onayladı (onaylayan ve saat kayıtlı)', alan(r2, 'durum') === 'onaylandi' && alan(r2, 'onaylayan') === 'yonetici@x.com' && !!r2.fields.onayZamani && alan(r2, 'aralik') === '13:00-15:00');
      let ad2 = await oku('adaylar', 'rdv_' + rid);
      dogrula('Aday Keşif aşamasına geçti, takip günü randevu günü', alan(ad2, 'asama') === 'Keşif' && alan(ad2, 'sonrakiTarih') === g);
      dogrula('Onay sonrası WhatsApp bildirimi', !!(await p.$('#dmPencere a[href*="wa.me/905423334455"]')));
      await p.evaluate(() => DM.pencereKapat());
      await cikis(p);
    }

    if (calis(4)) {
      console.log('4) Proje referans sayfaları');
      await yaz('ortak_teklifler', 'Q3', Object.assign({}, ortak, { musteri: 'Teslim Müşterisi', durum: 'Tamamlandı', mobilyaTuru: 'mutfak', toplamNum: 90000, durumGecmisi: [{ durum: 'Tamamlandı', tarih: gun(-5) }] }));
      await yaz('memnuniyet', 'Q3', { fotoIzni: 'hayir' });
      await giris(p, 'personel@x.com');
      await p.evaluate(() => switchTab('projelerView', null)); await p.waitForTimeout(400);
      await p.evaluate(() => DM.projeAc(null)); await p.waitForTimeout(200);
      await p.fill('#prBaslik', 'Görükle beyaz lake mutfak'); await p.fill('#prIlce', 'Nilüfer');
      await p.selectOption('#prSiparis', 'Q3'); await p.waitForTimeout(100);
      dogrula('Memnuniyet kaydındaki izin reddi uyarısı', /REDDETMİŞ/.test(await p.textContent('#prIzinIpucu')));
      await p.fill('#prAciklama', "Görükle'de bir dairede beyaz lake kapaklı, gizli kulplu L mutfak. Üst dolaplar tavana kadar.");
      await p.fill('#prMalzeme', '18 mm beyaz lake kapak\nSuya dayanıklı MDF gövde'); await p.fill('#prOzellik', 'Gizli kulp\nLED aydınlatma');
      await p.fill('#prSonra', 'assets/projeler/mutfak-klasik.jpg'); await p.fill('#prOnce', 'javascript:alert(1)');
      await p.evaluate(() => DM.projeKaydet(null, false)); await p.waitForTimeout(400);
      dogrula('Geçersiz fotoğraf adresi reddedilir', !(await belgeler('projeler')).length);
      await p.fill('#prOnce', 'assets/projeler/mutfak-vitrin-dolabi.jpg');
      await p.evaluate(() => DM.projeKaydet(null, true)); await p.waitForTimeout(500);
      dogrula('İzinsiz proje yayınlanmaz', !(await belgeler('projeler')).length);
      await p.evaluate(() => DM.projeKaydet(null, false)); await p.waitForTimeout(1200);
      let pl = await belgeler('projeler'); let slug = pl[0] && pl[0].name.split('/').pop();
      dogrula('Taslak proje benzersiz adresle kaydedildi', slug === 'gorukle-beyaz-lake-mutfak-nilufer' && alan(pl[0], 'yayinda') === false, slug);
      dogrula('Bağlı sipariş herkese açık belgede değil', !JSON.stringify(pl[0].fields).includes('Q3') && alan(await oku('projeler_ic', slug), 'siparisId') === 'Q3');
      await p.evaluate(() => DM.pencereKapat()); await cikis(p);
      await p.goto('http://localhost:5599/proje.html?p=' + slug); await p.waitForTimeout(900);
      dogrula('Taslak proje sayfası açılmaz', /Proje bulunamadı/.test(await p.textContent('#dmProjeDetay')));
      await giris(p, 'personel@x.com');
      await p.evaluate(s => DM.projeAc(s), slug); await p.waitForTimeout(200);
      await p.check('#prIzin'); await p.fill('#prIzinNot', 'WhatsApp yazılı onay 05.12.2026');
      await p.evaluate(s => DM.projeKaydet(s, true), slug); await p.waitForTimeout(1200);
      dogrula('İzinli proje yayınlandı', alan(await oku('projeler', slug), 'yayinda') === true);
      await p.evaluate(() => DM.pencereKapat()); await p.evaluate(() => DM.projeAc(null));
      await p.fill('#prBaslik', 'Görükle beyaz lake mutfak'); await p.fill('#prIlce', 'Nilüfer'); await p.fill('#prSonra', 'assets/projeler/mutfak-klasik.jpg');
      await p.evaluate(() => DM.projeKaydet(null, false)); await p.waitForTimeout(1500);
      dogrula('Aynı başlıkta ikinci proje -2 adresini alır', !!(await oku('projeler', slug + '-2')));
      await p.evaluate(() => DM.pencereKapat()); await cikis(p);
      await p.goto('http://localhost:5599/proje.html?p=' + slug); await p.waitForTimeout(1200);
      let tx = await p.textContent('#dmProjeDetay');
      dogrula('Proje sayfası içeriği', /Görükle beyaz lake mutfak/.test(tx) && /Kullanılan malzemeler/.test(tx) && /Gizli kulp/.test(tx) && /Öncesi/.test(tx));
      dogrula('Sayfa başlığı ve meta açıklama', /Görükle beyaz lake mutfak – Nilüfer/.test(await p.title()) && /beyaz lake/.test(await p.getAttribute('meta[name=description]', 'content')));
      let ld = await p.$$eval('script[type="application/ld+json"]', l => l.map(s => { try { return JSON.parse(s.textContent); } catch (e) { return null; } }));
      dogrula('Yapılandırılmış veri (CreativeWork + Breadcrumb)', ld.some(x => Array.isArray(x) && x[0]['@type'] === 'CreativeWork' && x[1]['@type'] === 'BreadcrumbList'));
      dogrula('WhatsApp teklif bağlantısı', /wa\.me/.test(await p.getAttribute('#dmProjeDetay .js-wa', 'href')));
      dogrula('Kişisel bilgi (müşteri adı) sayfada yok', !/Teslim Müşterisi/.test(await p.content()));
      await p.goto('http://localhost:5599/projeler.html'); await p.waitForTimeout(1200);
      dogrula('Katalogda yayındaki proje kartı (taslak yok)', (await p.$$('#dmDetayliProjeler .project')).length === 1);
    }

    if (calis(5)) {
      console.log('5) Mobilya modül kütüphanesi');
      await giris(p, 'atolye@x.com');
      await p.evaluate(() => switchTab('modulKutuphanesiView', null)); await p.waitForTimeout(400);
      dogrula('Kütüphanede 11 hazır modül', (await p.$$('#mkGrup .mk-kart')).length === 11);
      await p.evaluate(() => DM.mkSec('alt_cekmeceli')); await p.waitForTimeout(100);
      await p.fill('#mkHesap input[data-o=G]', '900'); await p.waitForTimeout(100);
      let tb = await p.textContent('#mkHesap table');
      dogrula('Ölçü değişince parça listesi yeniden hesaplanır', /Taban[^]*864/.test(tb) && /Çekmece yanı/.test(tb), tb.slice(0, 160));
      dogrula('Ölçü yazarken odak kaybolmaz', await p.evaluate(() => document.activeElement && document.activeElement.dataset.o === 'G'));
      await p.fill('#mkHesap input[data-o=C]', '5'); await p.waitForTimeout(100);
      dogrula('Üretime uygun olmayan ölçüde hata ve ekleme kapalı', /mk-uyari hata/.test(await p.innerHTML('#mkUyari')) && await p.isDisabled('#mkHesap .btn-primary'));
      await p.fill('#mkHesap input[data-o=C]', '3'); await p.fill('#mkHesap input[data-m=govde]', '18 mm beyaz MDF-lam'); await p.press('#mkHesap input[data-m=govde]', 'Tab'); await p.waitForTimeout(100);
      dogrula('Malzeme adı parçalara yazılır', /18 mm beyaz MDF-lam/.test(await p.textContent('#mkHesap table')));
      dogrula('Donanım listesi (ray takımı)', /Bilyalı ray \(takım\): 3/.test(await p.textContent('#mkHesap')));
      await p.evaluate(() => DM.mkBomaEkle()); await p.waitForTimeout(200);
      await p.selectOption('#mkSiparis', 'Q1'); await p.fill('#mkAdet', '2');
      await p.evaluate(() => DM.mkBomaEkle(DM.deger('mkSiparis'), DM.sayi('mkAdet'))); await p.waitForTimeout(1200);
      let bom = await oku('bom', 'Q1'); let bj = JSON.stringify(bom && bom.fields || {});
      dogrula('Modül siparişin BOM\'una 2 adet eklendi', /Çekmeceli alt dolap 900×720: Yan/.test(bj) && /"integerValue":"4"/.test(bj), bj.slice(0, 200));
      dogrula('Donanım BOM\'a eklendi (6 ray takımı)', /Bilyalı ray \(takım\)[^}]*"6"/.test(bj) || /"adet":\{"integerValue":"6"\}/.test(bj));
      // Sipariş dosyasındaki BOM sekmesinden ekleme
      await p.evaluate(() => DM.siparisDosyasiAc('Q1', 'bom')); await p.waitForTimeout(800);
      await p.evaluate(() => DM.modulSec()); await p.waitForTimeout(300);
      await p.selectOption('#mkSecim', 'm:ust'); await p.waitForTimeout(150);
      dogrula('Pencerede hesap gösterilir', /Üst dolap/.test(await p.textContent('#mkHesapP')));
      await p.click('#mkHesapP .btn-primary'); await p.waitForTimeout(900);
      dogrula('Açık BOM listesine üst dolap eklendi', /Üst dolap 600×720/.test(await p.evaluate(() => Array.from(document.querySelectorAll('#bmTablo input[data-a=ad]')).map(i => i.value).join('|'))));
      await p.evaluate(() => DM.bomKaydet()); await p.waitForTimeout(1000);
      dogrula('Kaydedince BOM\'da üst dolap ve donanım', /Üst dolap 600×720/.test(JSON.stringify((await oku('bom', 'Q1')).fields)) && /Dolap askı/.test(JSON.stringify((await oku('bom', 'Q1')).fields)));
      let kp = await p.evaluate(() => DM.bomParcalari('Q1'));
      dogrula('Kesim planına aktarılacak parça listesi', kp && kp.length >= 12 && kp.every(x => x.w > 0 && x.h > 0 && x.qty > 0));
      await p.evaluate(() => DM.pencereKapat());
      await p.evaluate(() => switchTab('modulKutuphanesiView', null)); await p.evaluate(() => DM.mkSec('alt_kapakli'));
      await p.evaluate(() => DM.mkKaydetAc()); await p.fill('#mkKAd', "Bizim 60'lık alt dolap"); await p.evaluate(() => DM.mkKaydet()); await p.waitForTimeout(1000);
      let mkk = await belgeler('modul_kayitlari');
      dogrula('Standart ölçü kaydedildi', mkk.length === 1 && alan(mkk[0], 'modulId') === 'alt_kapakli');
      await p.waitForTimeout(300);
      dogrula('Standartlar listede', /Bizim standartlarımız/.test(await p.textContent('#mkGrup')));
      await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);
      dogrula('Kütüphane mobilde taşmıyor', await p.evaluate(() => document.querySelector('#modulKutuphanesiView').scrollWidth <= document.querySelector('#modulKutuphanesiView').clientWidth + 2));
      await p.setViewportSize({ width: 1280, height: 900 });
      await cikis(p);
    }

    if (calis(6)) {
      console.log('6) İş bazlı çalışma süresi');
      await giris(p, 'atolye@x.com');
      await p.evaluate(() => switchTab('sureView', null)); await p.waitForTimeout(500);
      dogrula('Atölye rapor kartını görmez', !(await p.isVisible('#szRapor')));
      await p.selectOption('#szSiparis', 'Q1'); await p.check('input[name=szAsama][value=kesim]', { force: true });
      await p.evaluate(() => DM.sureBaslat()); await p.waitForTimeout(1500);
      dogrula('Süre başladı, sayaç görünüyor', /Şu an çalışılan iş/.test(await p.textContent('#szAktif')) && /Onaylı Müşteri/.test(await p.textContent('#szAktif')));
      let z = (await belgeler('is_sureleri'))[0];
      dogrula('Kayıt sunucu saatiyle ve kilitle açıldı', z && alan(z, 'durum') === 'aktif' && !!z.fields.baslangic && alan(await oku('sure_kilit', 'atolye@x.com'), 'aktif') === z.name.split('/').pop());
      let hataMesaji = '';
      p.once('dialog', d => { hataMesaji = d.message(); });
      await p.evaluate(() => { let s = document.createElement('select'); s.id = 'szSiparis'; s.innerHTML = '<option value="Q1">Q1</option>'; document.body.appendChild(s); let r = document.createElement('input'); r.type = 'radio'; r.name = 'szAsama'; r.value = 'delik'; r.checked = true; document.body.appendChild(r); DM.sureBaslat(); });
      await p.waitForTimeout(1200);
      dogrula('Aynı anda ikinci süre başlatılamaz', /Zaten açık/.test(hataMesaji) && (await belgeler('is_sureleri')).length === 1, hataMesaji);
      await p.evaluate(() => { document.querySelectorAll('body > #szSiparis, body > input[name=szAsama]').forEach(e => e.remove()); });
      await p.fill('#szNot', 'Kesim tamam'); await p.evaluate(() => DM.sureBitir()); await p.waitForTimeout(1200);
      let z2 = await oku('is_sureleri', z.name.split('/').pop());
      dogrula('Süre bitti, kilit açıldı', alan(z2, 'durum') === 'bitti' && !!z2.fields.bitis && alan(await oku('sure_kilit', 'atolye@x.com'), 'aktif') === '');
      dogrula('Bugünkü kayıtlarım listesinde', /Onaylı Müşteri/.test(await p.textContent('#szBugun')));
      await cikis(p);
      await yaz('is_sureleri', 'ZZ1', { siparisId: 'Q1', asama: 'kesim', personel: 'atolye@x.com', durum: 'bitti', sureDk: 150, baslangic: new Date(Date.now() - 3 * 3600000), bitis: new Date(Date.now() - 3600000) });
      await yaz('is_sureleri', 'ZZ2', { siparisId: 'Q1', asama: 'bantlama', personel: 'personel@x.com', durum: 'aktif', baslangic: new Date(Date.now() - 11 * 3600000) });
      await giris(p, 'ortak@x.com');
      await p.evaluate(() => switchTab('sureView', null)); await p.waitForTimeout(500);
      await p.evaluate(() => DM.sureAyarAc()); await p.fill('.szT[data-k=kesim]', '20'); await p.fill('#szUcretG', '300');
      await p.evaluate(() => DM.sureAyarKaydet()); await p.waitForTimeout(1200);
      let rp = await p.textContent('#szRapor');
      let oz = await p.evaluate(() => DM.sureOzetSiparis('Q1'));
      dogrula('Sipariş süre özeti (tahmin m² × dk, gerçek)', oz.asamalar.kesim.tahmin === 120 && oz.asamalar.kesim.gercek >= 150 && /Onaylı Müşteri/.test(rp), JSON.stringify(oz.asamalar.kesim));
      dogrula('İşçilik maliyeti saat ücretinden', oz.iscilikMaliyeti > 0 && Math.abs(oz.iscilikMaliyeti - oz.gercek / 60 * 300) < 0.02, String(oz.iscilikMaliyeti));
      dogrula('Açık kalmış süre listede', /personel@x\.com/.test(await p.textContent('#szAcik')));
      await p.evaluate(() => switchTab('kontrolView', null)); await p.waitForTimeout(400);
      dogrula('Kontrol merkezinde açık kalmış süre', /Açık kalmış süre/.test(await p.textContent('#kontrolView')));
      await p.evaluate(() => switchTab('sureView', null)); await p.evaluate(() => DM.sureDuzelt('ZZ2')); await p.fill('#szDk', '240');
      await p.evaluate(() => DM.sureDuzeltKaydet('ZZ2')); await p.waitForTimeout(1000);
      dogrula('Ortak unutulan süreyi düzeltti', alan(await oku('is_sureleri', 'ZZ2'), 'sureDk') === 240 && alan(await oku('is_sureleri', 'ZZ2'), 'durum') === 'bitti');
      await p.evaluate(() => DM.siparisDosyasiAc('Q1', 'sure')); await p.waitForTimeout(700);
      dogrula('Sipariş dosyasında Süre sekmesi', /Verimlilik/.test(await p.textContent('#dmPencere')) && /Bantlama/.test(await p.textContent('#dmPencere')));
      await p.evaluate(() => DM.pencereKapat());
      await cikis(p);
      await giris(p, 'personel@x.com');
      await p.evaluate(() => switchTab('sureView', null)); await p.waitForTimeout(400);
      dogrula('Personel başkalarının sürelerini görmez', (await p.evaluate(() => DM.sureOzetSiparis('Q1').asamalar.kesim.gercek)) === 0 && !(await p.isVisible('#szRapor')));
      await cikis(p);
    }

    if (calis(7)) {
      console.log('7) Fire ve hata analizi');
      await giris(p, 'atolye@x.com');
      await p.evaluate(() => switchTab('hataView', null)); await p.waitForTimeout(400);
      await p.evaluate(() => DM.hataAc(null)); await p.waitForTimeout(200);
      dogrula('Atölye maliyet alanını görmez', !(await p.$('#htMalzeme')));
      await p.selectOption('#htSiparis', 'Q1'); await p.check('input[name=htKat][value="Yanlış ölçü"]', { force: true });
      await p.fill('#htAciklama', 'Üst dolap yanları 10 mm kısa kesildi'); await p.fill('#htMalzemeAc', 'Yarım tabaka 18 mm'); await p.fill('#htDk', '60');
      await p.selectOption('#htDurum', 'cozuldu'); await p.evaluate(() => DM.hataKaydet(null)); await p.waitForTimeout(300);
      dogrula('Çözümsüz "çözüldü" kaydedilmez', !(await belgeler('uretim_hatalari')).length);
      await p.selectOption('#htDurum', 'acik'); await p.evaluate(() => DM.hataKaydet(null)); await p.waitForTimeout(1000);
      let hl = await belgeler('uretim_hatalari');
      dogrula('Hata kaydedildi (kaydeden, ek işçilik)', hl.length === 1 && alan(hl[0], 'kaydeden') === 'atolye@x.com' && alan(hl[0], 'ekIscilikDk') === 60);
      await cikis(p);
      await yaz('uretim_hatalari', 'HX2', { siparisId: 'Q1', kategori: 'Bantlama hatası', asama: 'bantlama', tarih: iso(0), aciklama: 'Bant kalktı', ekIscilikDk: 20, durum: 'cozuldu', cozum: 'Yeniden bantlandı', kaydeden: 'personel@x.com' });
      await yaz('uretim_hatalari', 'HX3', { siparisId: 'Q1', kategori: 'Yanlış ölçü', asama: 'tasarim', tarih: iso(0), aciklama: 'Niş ölçüsü yanlış', ekIscilikDk: 0, durum: 'acik', kaydeden: 'personel@x.com' });
      await yaz('uretim_hatalari', 'HX4', { siparisId: 'Q1', kategori: 'Montaj hatası', asama: 'montaj', tarih: '2025-01-15', aciklama: 'Eski', durum: 'cozuldu', kaydeden: 'personel@x.com' });
      await giris(p, 'ortak@x.com');
      await p.evaluate(() => switchTab('hataView', null)); await p.waitForTimeout(600);
      let hid = hl[0].name.split('/').pop();
      await p.evaluate(id => DM.hataAc(id), hid); await p.fill('#htMalzeme', '1500'); await p.evaluate(id => DM.hataKaydet(id), hid); await p.waitForTimeout(1000);
      dogrula('Ortak hata maliyetini girdi (ayrı gizli belge)', alan(await oku('hata_maliyet', hid), 'ekMalzeme') === 1500 && !JSON.stringify((await oku('uretim_hatalari', hid)).fields).includes('1500'));
      await yaz('ayarlar_gizli', 'iscilik', { saatUcret: 300 }); await p.waitForTimeout(800);
      let oz = await p.textContent('#htOzet');
      dogrula('Aylık özet: 3 kayıt, en sık Yanlış ölçü, zarar', /Kayıt: 3/.test(oz) && /En sık: Yanlış ölçü/.test(oz) && /Tahmini zarar/.test(oz), oz);
      let z = await p.evaluate(() => DM.hataZarariSiparis('Q1'));
      dogrula('Tahmini zarar = malzeme + işçilik × saat ücreti', Math.abs(z - (1500 + 60 / 60 * 300 + 20 / 60 * 300)) < 0.02, String(z));
      dogrula('Kategori çubuklarında sıralama', (await p.textContent('#htKategori')).indexOf('Yanlış ölçü') < (await p.textContent('#htKategori')).indexOf('Bantlama'));
      let kr = await p.evaluate(() => { let s = DM.siparis('Q1'); return DM.karlilik(s).kalem.fire; });
      dogrula('Kârlılıkta Fire kalemine eklendi', Math.abs(kr - z) < 0.02, String(kr));
      await p.evaluate(() => DM.siparisDosyasiAc('Q1', 'hata')); await p.waitForTimeout(600);
      dogrula('Sipariş dosyasında Hata / fire sekmesi', /Toplam tahmini zarar/.test(await p.textContent('#dmPencere')));
      await p.evaluate(() => DM.pencereKapat());
      const [rw] = await Promise.all([ctx.waitForEvent('page'), p.evaluate(() => DM.hataRaporu())]);
      await rw.waitForLoadState(); let rt = await rw.textContent('body');
      dogrula('Aylık PDF raporu', /Hata ve fire raporu/.test(rt) && /Yanlış ölçü/.test(rt) && /Üst dolap yanları/.test(rt));
      await rw.close();
      await cikis(p);
    }

    if (calis(8)) {
      console.log('8) Parça QR etiketleme');
      await yaz('bom', 'Q1', { siparisId: 'Q1', parcalar: [{ bilesen: 'Gövde', ad: 'Yan', malzeme: 'Beyaz MDF-lam', kalinlik: 18, en: 720, boy: 560, adet: 2, bant: '1U', damar: true },
        { bilesen: 'Kapak', ad: 'Kapak', malzeme: 'Beyaz lake', kalinlik: 18, en: 716, boy: 396.5, adet: 1, bant: '2U2K', damar: true }] });
      await giris(p, 'atolye@x.com');
      await p.evaluate(() => switchTab('parcaView', null)); await p.waitForTimeout(400);
      await p.selectOption('#pqSiparis', 'Q1'); await p.evaluate(() => DM.pqSec());
      await p.evaluate(() => DM.etiketOlustur('Q1')); await p.waitForTimeout(1200);
      let pt = await oku('parca_takip', 'Q1'); let pj = JSON.stringify(pt && pt.fields || {});
      dogrula('Her parçaya benzersiz kod verildi', /Q1-001/.test(pj) && /Q1-002/.test(pj) && /Q1-003/.test(pj) && !/Q1-004/.test(pj));
      dogrula('İlerleme özeti (3 parça kesim bekliyor)', /Kesim bekliyor: 3/.test(await p.textContent('#pqGovde')));
      const [ew] = await Promise.all([ctx.waitForEvent('page'), p.evaluate(() => DM.etiketYazdir('Q1'))]);
      await ew.waitForLoadState(); let eh = await ew.content();
      dogrula('A4 etiket sayfası: QR, işletme, kod, ölçü, malzeme, bant', (await ew.$$('.e')).length === 3 && (await ew.$$('.e svg')).length === 3 && /DOĞANÇAY MOBİLYA/.test(eh) && /Q1-003/.test(eh) && /716 × 396.5 mm/.test(eh) && /Beyaz lake/.test(eh) && /4 kenar/.test(eh));
      dogrula('Etikette fiyat yok', !/₺|TL\b/.test(eh));
      await ew.close();
      await p.goto('http://localhost:5599/panel.html?parca=Q1-002'); await p.waitForTimeout(4000);
      dogrula('QR bağlantısı giriş yapmış ekip üyesine parçayı açar', /Parça Q1-002/.test(await p.textContent('#dmPencere').catch(() => '')) && /Yan/.test(await p.textContent('#pqParca').catch(() => '')));
      await p.evaluate(() => DM.parcaAsama('Q1-002', 'kesildi')); await p.waitForTimeout(800);
      await p.evaluate(() => DM.parcaAsama('Q1-002', 'bantlandi')); await p.waitForTimeout(800);
      pt = await oku('parca_takip', 'Q1');
      dogrula('Parça aşaması kaydedildi (kim ve ne zaman)', /bantlandi/.test(JSON.stringify(pt.fields.durumlar)) && /atolye@x\.com/.test(JSON.stringify(pt.fields.durumlar)));
      dogrula('Parça ekranı güncel aşamayı gösterir', /Şu anki aşama: Bantlandı/.test(await p.textContent('#pqParca')));
      await p.evaluate(() => DM.pencereKapat());
      // V5: toplu aşama değişikliği yalnız yönetici/ortak (şartname gereği; önceden atölye de yapabiliyordu)
      await cikis(p); await giris(p, 'yonetici@x.com');
      await p.evaluate(() => switchTab('parcaView', null)); await p.selectOption('#pqSiparis', 'Q1'); await p.evaluate(() => DM.pqSec());
      await p.evaluate(() => DM.parcaTopluAsama('Q1', 'paket')); await p.waitForTimeout(1000);
      dogrula('Toplu aşama: tümü paketlendi (100%)', /Tamamlanan: 100%/.test(await p.textContent('#pqGovde')));
      await p.evaluate(() => switchTab('kontrolView', null)); await p.waitForTimeout(500);
      dogrula('Kontrol merkezinde sevkiyat hatırlatması', /Tüm parçalar paketlendi/.test(await p.textContent('#kontrolView')));
      await cikis(p);
      await p.goto('http://localhost:5599/panel.html?parca=Q1-001'); await p.waitForTimeout(2500);
      dogrula('Giriş yapmayan kişi parça bilgisini göremez', !(await p.$('#pqParca')) && await p.isVisible('#loginUser'));
    }

    if (calis(9)) {
      console.log('9) Dijital ölçü onayı');
      await yaz('kesifler', 'KF9', { tur: 'mutfak', siparisId: 'Q1', musteri: 'Onaylı Müşteri', olculer: { duvarA: '320', tavan: '265' }, secimler: { sekil: 'L' }, olusturma: new Date() });
      await yaz('ortak_teklifler', 'Q9', Object.assign({}, ortak, { musteri: 'Ölçü Müşterisi', durum: 'Kaparo Alındı', mobilyaTuru: 'mutfak', toplamNum: 90000, kapak: 'Antrasit MDF',
        detaylar: 'Alt dolap 3 m (+12.500 TL)\nÜst dolap tavana kadar\nCam vitrin (4.000 ₺)', tasarim: { revNo: 2, dosyalar: [], tarih: '1.1.2030' }, tahminiTeslimat: iso(30), durumGecmisi: [{ durum: 'Kaparo Alındı', tarih: gun(-1) }] }));
      await yaz('kesifler', 'KF9b', { tur: 'mutfak', siparisId: 'Q9', musteri: 'Ölçü Müşterisi', olculer: { duvarA: '410', duvarB: '180' }, secimler: { sekil: 'L', kapak: 'MDF' }, olusturma: new Date() });
      await giris(p, 'personel@x.com');
      await p.evaluate(() => DM.siparisDosyasiAc('Q9', 'olcuonay')); await p.waitForTimeout(800);
      let olc = await p.inputValue('#ooOlcu'), mlz = await p.inputValue('#ooMalzeme'), kps = await p.inputValue('#ooKapsam');
      dogrula('Ölçüler keşiften dolduruldu', /A duvarı uzunluğu: 410 cm/.test(olc) && /B duvarı.*180 cm/.test(olc), olc);
      dogrula('Malzeme tercihleri dolduruldu', /Kapak: Antrasit MDF/.test(mlz) && /Mutfak şekli: L/.test(mlz), mlz);
      dogrula('Kapsamda fiyat yok', /Alt dolap 3 m/.test(kps) && !/12\.500|4\.000|TL|₺/.test(kps), kps);
      await p.evaluate(() => DM.olcuYayinla('Q9')); await p.waitForTimeout(1500);
      let s1 = await oku('olcu_surumleri', 'Q9_s1'), q9 = await oku('ortak_teklifler', 'Q9');
      let h1 = alan(s1, 'hash');
      dogrula('Sürüm 1 değiştirilemez kopya olarak kaydedildi', s1 && /^[0-9a-f]{64}$/.test(h1) && alan(s1, 'yayinlayan') === 'personel@x.com');
      dogrula('Sipariş güncel sürümü gösteriyor', JSON.stringify(q9.fields.olcuOnay).includes(h1));
      await p.evaluate(() => DM.pencereKapat()); await cikis(p);
      // Müşteri düzeltme ister
      await p.goto('http://localhost:5599/panel.html?takip=Q9'); await p.waitForTimeout(2500);
      let kt = await p.textContent('#trackOlcuKart');
      dogrula('Müşteri ölçü özetini görür', await p.isVisible('#trackOlcuKart') && /410 cm/.test(kt) && /Revizyon 2/.test(kt) && /Antrasit MDF/.test(kt), kt.slice(0, 200));
      dogrula('Müşteri ekranında yasal imza yerine geçmez uyarısı', /Sözleşme veya yasal imza yerine geçmez/.test(kt));
      dogrula('Müşteri ekranında maliyet / kâr yok', !/maliyet|kâr/i.test(kt));
      await p.fill('#trackOlcuAd', 'Ölçü Müşterisi'); await p.fill('#trackOlcuNot', 'B duvarı 185 cm olmalı');
      await p.evaluate(() => DM.takipOlcuYanit('Q9', 'duzeltme')); await p.waitForTimeout(1500);
      let d1 = await oku('olcu_onaylari', 'Q9_s1');
      dogrula('Düzeltme isteği kaydedildi', alan(d1, 'karar') === 'duzeltme' && alan(d1, 'hash') === h1 && /185/.test(alan(d1, 'not')));
      dogrula('Müşteri düzeltme isteğinin ulaştığını görür', /Düzeltme isteğiniz bize ulaştı/.test(await p.textContent('#trackOlcuKart')));
      // Ofis yeni sürüm yayınlar
      await giris(p, 'personel@x.com');
      await p.evaluate(() => switchTab('kontrolView', null)); await p.waitForTimeout(500);
      dogrula('Kontrol merkezinde düzeltme görevi', /Ölçü düzeltmesi istendi: Ölçü Müşterisi/.test(await p.textContent('#kontrolView')));
      await p.evaluate(() => DM.siparisDosyasiAc('Q9', 'olcuonay')); await p.waitForTimeout(800);
      dogrula('Sipariş dosyasında müşteri notu', /B duvarı 185 cm olmalı/.test(await p.textContent('#dmPencere')));
      await p.evaluate(() => document.querySelector('#dmPencere details').open = true);
      await p.fill('#ooOlcu', (await p.inputValue('#ooOlcu')).replace('180 cm', '185 cm'));
      await p.evaluate(() => DM.olcuYayinla('Q9')); await p.waitForTimeout(1500);
      let s2 = await oku('olcu_surumleri', 'Q9_s2'), h2 = alan(s2, 'hash');
      dogrula('Değişiklik yeni sürüm (2) olarak yayınlandı, sürüm 1 korunuyor', s2 && h2 !== h1 && alan(await oku('olcu_surumleri', 'Q9_s1'), 'hash') === h1);
      await p.evaluate(() => DM.pencereKapat()); await cikis(p);
      await p.goto('http://localhost:5599/panel.html?takip=Q9'); await p.waitForTimeout(2500);
      dogrula('Müşteri yeni sürümü görür', /sürüm 2/.test(await p.textContent('#trackOlcuKart')) && /185 cm/.test(await p.textContent('#trackOlcuKart')));
      await p.fill('#trackOlcuAd', 'Ölçü Müşterisi'); await p.evaluate(() => DM.takipOlcuYanit('Q9', 'onay')); await p.waitForTimeout(1500);
      let o2 = await oku('olcu_onaylari', 'Q9_s2');
      dogrula('Onay sürüm 2 ve özet koduyla kaydedildi (sunucu saati)', alan(o2, 'karar') === 'onay' && alan(o2, 'hash') === h2 && !!(o2.fields.zaman || {}).timestampValue);
      dogrula('Müşteri onay tarihini görür', /özetini .* tarihinde onayladınız/.test(await p.textContent('#trackOlcuKart')));
      let degistir = await p.evaluate(() => db.collection('olcu_onaylari').doc('Q9_s2').set({ siparisId: 'Q9', surum: 2, hash: 'x', karar: 'duzeltme', ad: 'X Y', not: '', zaman: firebase.firestore.FieldValue.serverTimestamp() }).then(() => 'yazildi', e => e.code));
      dogrula('Verilen onay sonradan değiştirilemez', degistir === 'permission-denied', degistir);
      await giris(p, 'ortak@x.com');
      await p.evaluate(() => DM.siparisDosyasiAc('Q9', 'olcuonay')); await p.waitForTimeout(800);
      let pt9 = await p.textContent('#dmPencere');
      dogrula('Sürüm geçmişi: 1 düzeltme, 2 onaylandı', /Sürüm 2[\s\S]*Onaylandı[\s\S]*Sürüm 1[\s\S]*Düzeltme/.test(pt9));
      const [ow] = await Promise.all([ctx.waitForEvent('page'), p.evaluate(() => DM.olcuYazdir('Q9'))]);
      await ow.waitForLoadState(); let ot = await ow.textContent('body');
      dogrula('Yazdırılabilir özet: onaylayan, özet kodu, uyarı', /Onaylandı – Ölçü Müşterisi/.test(ot) && ot.includes(h2) && /yasal imza yerine geçmez/.test(ot));
      await ow.close(); await p.evaluate(() => DM.pencereKapat());
      await cikis(p);
    }

    if (calis(10)) {
      console.log('10) Muhasebe aktarımı');
      const kas = d => new Date(2026, 10, d, 12);
      await yaz('ortak_teklifler', 'M1', Object.assign({}, ortak, { musteri: 'Muhasebe Müşterisi', durum: 'Onaylandı / İmalatta', mobilyaTuru: 'mutfak', toplamNum: 80000,
        odemeler: [{ tutar: 30000, tarih: '03.11.2026', aciklama: 'Kaparo havale' }, { tutar: 10000, tarih: '20.11.2026', aciklama: 'Ara ödeme', yontem: 'Kredi kartı' }, { tutar: 5000, tarih: '02.12.2026', aciklama: 'Aralık' }],
        durumGecmisi: [{ durum: 'Onaylandı / İmalatta', tarih: gun(-30) }] }));
      await yaz('ortak_teklifler', 'M2', Object.assign({}, ortak, { musteri: 'Teklif Aşamasında', durum: 'Teklif Verildi', mobilyaTuru: 'mutfak', toplamNum: 50000,
        odemeler: [{ tutar: 777, tarih: '10.11.2026', aciklama: 'nakit' }], durumGecmisi: [{ durum: 'Teklif Verildi', tarih: gun(-30) }] }));
      await yaz('giderler', 'GM1', { tur: 'Malzeme', tutar: 4000, aciklama: 'MDF', tarih: '05.11.2026', yontem: 'Havale / EFT', siparisId: 'M1', timestamp: kas(5) });
      await yaz('giderler', 'GM2', { tur: 'Tedarikçi Ödemesi', tutar: 2500, aciklama: 'Kereste A.Ş.', tarih: '12.11.2026', timestamp: kas(12) });
      await yaz('giderler', 'GM3', { tur: 'Kira', tutar: 9000, aciklama: 'Ekim kirası', tarih: '28.10.2026', timestamp: new Date(2026, 9, 28, 12) });
      await yaz('tedarikciler', 'TD1', { ad: 'Kereste A.Ş.' });
      await yaz('tedarikci_odemeleri', 'TO1', { tedarikciId: 'TD1', tutar: 2500, tarih: '2026-11-12', giderId: 'GM2' });
      await yaz('tedarikci_odemeleri', 'TO2', { tedarikciId: 'TD1', tutar: 1200, tarih: '2026-11-18', aciklama: '=cmd|calc' });
      await giris(p, 'personel@x.com');
      dogrula('Personel muhasebe aktarımını göremez', await p.evaluate(() => !document.querySelector('[onclick*="muhasebeAktarView"]') || getComputedStyle(document.querySelector('[onclick*="muhasebeAktarView"]')).display === 'none'));
      let pr = await p.evaluate(() => db.collection('ayarlar_gizli').doc('muhasebe').get().then(() => 'okundu', e => e.code));
      dogrula('Personel muhasebe ayarını sunucudan da okuyamaz', pr === 'permission-denied', pr);
      await cikis(p);
      await giris(p, 'ortak@x.com');
      // Ödeme yöntemi seçimi kaydedilir
      await p.evaluate(() => openPaymentModal('M2')); await p.waitForTimeout(300);
      await p.fill('#payModalAmountInput', '100'); await p.fill('#payModalDescInput', 'Deneme'); await p.selectOption('#payModalYontem', 'Nakit');
      await p.evaluate(() => saveNewPayment()); await p.waitForTimeout(1200);
      dogrula('Ödemede yöntem saklanır', JSON.stringify((await oku('ortak_teklifler', 'M2')).fields.odemeler).includes('"Nakit"'));
      await p.evaluate(() => switchTab('muhasebeAktarView', null)); await p.waitForTimeout(500);
      await p.evaluate(() => DM.maAyarAc()); await p.check('#maKdvAyir'); await p.fill('#maKdvOrani', '20'); await p.fill('#maAlanlar', 'Hesap kodu | 600 | 770');
      await p.evaluate(() => DM.maAyarKaydet()); await p.waitForTimeout(800);
      dogrula('Muhasebeci vergi alanları gizli ayara kaydedildi', alan(await oku('ayarlar_gizli', 'muhasebe'), 'kdvAyir') === true);
      await p.fill('#maAy', '2026-11'); await p.evaluate(() => DM.maHazirla()); await p.waitForTimeout(1500);
      let mo = await p.textContent('#maSonuc');
      dogrula('Kasım: 2 tahsilat + 2 gider + 1 tedarikçi ödemesi', /Kayıt: 5/.test(mo), mo.slice(0, 120));
      dogrula('Tahsilat 40.000, çıkış 7.700 (çift kayıt yok)', /Tahsilat: 40\.000/.test(mo) && /Çıkış: 7\.700/.test(mo), mo.slice(0, 160));
      dogrula('Teklif aşamasındaki ödeme ve başka ayın kaydı yok', !/Teklif Aşamasında|Ekim kirası|Aralık/.test(mo));
      dogrula('Ödeme yöntemi: kayıtlı ve açıklamadan', /Kredi kartı/.test(mo) && /Havale \/ EFT/.test(mo));
      const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => DM.maIndir('excel'))]);
      let ex = fs.readFileSync(await dl.path(), 'utf8');
      dogrula('Excel CSV: BOM, ; ayraç, KDV ve hesap kodu sütunları', ex.charCodeAt(0) === 0xFEFF && ex.slice(1).split('\r\n')[0] === 'Tarih;İşlem türü;Müşteri;Tedarikçi;Açıklama;Tutar (TL);Ödeme yöntemi;Sipariş no;Belge referansı;Matrah;KDV (%20);Hesap kodu' && /25000|30000/.test(ex.replace(/\./g, '')) && /;600$/m.test(ex) && /;770$/m.test(ex), ex.split('\r\n')[0]);
      dogrula('Tedarikçi adı ve formül engeli', /Kereste A\.Ş\./.test(ex) && /'=cmd/.test(ex));
      dogrula('Dosya adı ayı içerir', /dogancay-muhasebe-2026-11-excel\.csv/.test(dl.suggestedFilename()));
      const [dl2] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => DM.maIndir('csv'))]);
      let cs = fs.readFileSync(await dl2.path(), 'utf8');
      dogrula('Düz CSV: virgül ayraç, BOM yok', cs.charCodeAt(0) !== 0xFEFF && cs.startsWith('Tarih,İşlem türü') && cs.split('\r\n').length === 6);
      const [pw] = await Promise.all([ctx.waitForEvent('page'), p.evaluate(() => DM.maPdf())]);
      await pw.waitForLoadState(); let pt = await pw.textContent('body');
      dogrula('PDF: ay, toplamlar, fatura değildir notu', /Kasım 2026/.test(pt) && /Bu belge fatura değildir/.test(pt) && /Muhasebe Müşterisi/.test(pt));
      dogrula('PDF ve dosyada maliyet/kâr oranı yok', !/kâr|maliyet/i.test(pt + ex));
      await pw.close();
      await cikis(p);
    }

    // MODUL-SON
  });
  const hatalar = h.filter(x => !/Failed to load resource|net::ERR|Zaten açık bir iş süreniz/i.test(x));
  dogrula('Sayfa hatası yok', !hatalar.length, hatalar.join(' | '));
  console.log(`\n${gecen} kontrol geçti, ${kalan} kaldı.`);
  process.exit(kalan ? 1 : 0);
})();
