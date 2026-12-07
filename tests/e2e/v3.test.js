// V3 modülleri uçtan uca testi (Firebase emülatörü + gerçek SDK + Playwright)
// Çalıştırma: firebase emulators:exec --only firestore,auth --project demo-dm "node tests/e2e/v3.test.js"
const fs = require('fs'); const path = require('path');
const run = require('./tarayici'); const seed = require('./ornek-veri'); const { yaz, iso } = require('./veri');
const fsb = 'http://127.0.0.1:8085/v1/projects/demo-dm/databases/(default)/documents';
const H = { Authorization: 'Bearer owner' };
async function oku(kol, id) { const r = await fetch(`${fsb}/${kol}${id ? '/' + id : ''}?pageSize=300`, { headers: H }); return r.ok ? r.json() : null; }
const alan = (d, k) => { let v = d && d.fields && d.fields[k]; if (!v) return undefined; return v.stringValue ?? (v.integerValue != null ? +v.integerValue : (v.doubleValue ?? v.booleanValue ?? v)); };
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

(async () => {
  await seed();
  const ortak = { m2: '6', odemeler: [], telefon: '05321112233', timestamp: new Date().toISOString() };
  await yaz('ortak_teklifler', 'P1', Object.assign({}, ortak, { musteri: 'Teklif Müşterisi', durum: 'Teklif Verildi', mobilyaTuru: 'mutfak', toplamNum: 80000, durumGecmisi: [{ durum: 'Teklif Verildi', tarih: gun(-3) }], tahminiTeslimat: iso(30) }));
  await yaz('ortak_teklifler', 'P2', Object.assign({}, ortak, { musteri: 'Üretim Müşterisi', durum: 'Onaylandı / İmalatta', mobilyaTuru: 'gardırop', toplamNum: 100000, kaparoNum: 40000, kapak: 'Beyaz lake',
    odemeler: [{ tutar: 40000, tarih: new Date().toLocaleDateString('tr-TR'), aciklama: 'Kaparo' }], tahminiTeslimat: iso(20), tasarim: { revNo: 1, dosyalar: [{ ad: 'Render', url: 'https://example.com/r.jpg' }], tarih: 'x' },
    inputState: { g_width: 2.4, g_height: 2.6, g_doors: 4, g_drawers: 2, g_material: 'lake', g_hinges: 12 }, durumGecmisi: [{ durum: 'Kaparo Alındı', tarih: gun(-1) }] }));
  await yaz('ortak_teklifler', 'P3', Object.assign({}, ortak, { musteri: 'Biten Müşteri', durum: 'Tamamlandı', mobilyaTuru: 'banyo', toplamNum: 30000, durumGecmisi: [{ durum: 'Tamamlandı', tarih: gun(-2) }], odemeler: [{ tutar: 30000, tarih: new Date().toLocaleDateString('tr-TR') }] }));
  await yaz('tasarim_onaylari', 'P2_r1', { siparisId: 'P2', revNo: 1, karar: 'onay', ad: 'Müşteri' });

  const h = await run(async (p, ctx) => {
    await ctx.route(/firebase-app-compat\.js/, r => r.fulfill({ body: fs.readFileSync(NM + 'firebase-app-compat.js', 'utf8') + OVERRIDE, contentType: 'application/javascript' }));
    console.log('1) Web sitesi teklif formu ve SEO sayfaları');
    await p.goto('http://localhost:5599/mutfak-dolabi-bursa.html?utm_source=instagram&utm_medium=reklam'); await p.waitForTimeout(600);
    const ld = await p.$$eval('script[type="application/ld+json"]', l => l.map(s => { try { JSON.parse(s.textContent); return true; } catch (e) { return false; } }));
    dogrula('SEO sayfası yapılandırılmış verisi geçerli', ld.length && ld.every(Boolean));
    dogrula('SEO sayfasında form ilgi alanı Mutfak', await p.$eval('.dm-talep-formu select[name=ilgi]', s => s.value) === 'Mutfak');
    await p.fill('input[name=ad]', 'Web Müşterisi'); await p.fill('input[name=telefon]', '0542 999 88 77');
    await p.click('.dm-talep-formu button[type=submit]'); await p.waitForTimeout(500);
    dogrula('KVKK onayı olmadan gönderilmez', /onay kutusunu/.test(await p.textContent('.tf-mesaj')));
    await p.check('input[name=izin]'); await p.click('.dm-talep-formu button[type=submit]');
    await p.waitForSelector('.tf-tamam', { timeout: 10000 }).catch(() => {});
    dogrula('Form gönderildi', !!(await p.$('.tf-tamam')));
    let t = await oku('talepler'); let talep = t && t.documents && t.documents[0];
    dogrula('Talep kaynağı kaydedildi (instagram)', talep && /instagram/.test(alan(talep, 'kaynak')), talep && alan(talep, 'kaynak'));
    await p.setViewportSize({ width: 390, height: 844 }); await p.goto('http://localhost:5599/index.html'); await p.waitForTimeout(600);
    dogrula('Mobil iletişim çubuğu görünür', await p.isVisible('.dm-mobil-bar'));
    dogrula('Ana sayfada teklif formu var', !!(await p.$('#teklif .dm-talep-formu form')));
    dogrula('Mobilde yatay taşma yok', await p.evaluate(() => document.documentElement.scrollWidth <= 390));
    await p.setViewportSize({ width: 1280, height: 900 });

    console.log('2) Personel: otomatik aday, keşif, teklif takibi, BOM, ek iş, kontrol');
    await giris(p, 'personel@x.com');
    await p.waitForTimeout(1500);
    let aday = await oku('adaylar', 'web_' + talep.name.split('/').pop());
    dogrula('Web talebi otomatik aday oldu', aday && alan(aday, 'asama') === 'Yeni kayıt' && alan(aday, 'kanal') === 'Instagram', aday && JSON.stringify(aday.fields || {}).slice(0, 200));
    let t2 = await oku('talepler', talep.name.split('/').pop());
    dogrula('Talep işlendi olarak işaretlendi', alan(t2, 'islendi') === true);
    await p.evaluate(() => switchTab('satisView', null)); await p.waitForTimeout(400);
    dogrula('Satış hunisinde web formu özeti', /Formdan gelen/.test(await p.textContent('#satisView')));

    await p.evaluate(() => DM.kesifAc(null, { siparisId: 'P2' })); await p.waitForTimeout(300);
    await p.fill('[data-k=genislik]', '240'); await p.fill('[data-k=yukseklik]', 'abc');
    dogrula('Keşifte eksik / geçersiz ölçü uyarısı', /Eksik/.test(await p.textContent('#kfUyari')) && /geçersiz/.test(await p.textContent('#kfUyari')));
    await p.evaluate(() => DM.kesifKaydet()); await p.waitForTimeout(800);
    let kf = await oku('kesifler'); kf = kf && kf.documents && kf.documents[0];
    dogrula('Keşif kaydedildi (eksik olarak)', kf && alan(kf, 'durum') === 'eksik' && alan(kf, 'siparisId') === 'P2');

    await p.evaluate(() => switchTab('teklifTakipView', null)); await p.waitForTimeout(400);
    let tt = await p.textContent('#ttListe');
    dogrula('Teklif takibinde 2. gün gecikti', /Teklif Müşterisi/.test(tt) && /Gecikti/.test(tt));
    dogrula('Hazır WhatsApp mesajı', !!(await p.$('#ttListe a[href*="wa.me"]')));
    await p.evaluate(() => DM.ttAdim('P1', 'g2')); await p.waitForTimeout(600);
    let ttk = await oku('teklif_takip', 'P1');
    dogrula('Takip adımı kaydedildi', !!(ttk && ttk.fields && ttk.fields.adimlar));
    dogrula('Dönüşüm tablosu', /Siparişe dönen/.test(await p.textContent('#ttOran')));

    dogrula('BOM formülü', await p.evaluate(() => DM.bomFormul('(G-36)/2+R*2', { G: 1036, R: 3 }) === 506));
    dogrula('Formülde kod çalıştırılamaz', await p.evaluate(() => { try { DM.bomFormul('alert(1)', {}); return false; } catch (e) { return true; } }));
    await p.evaluate(() => DM.siparisDosyasiAc('P2', 'bom')); await p.waitForTimeout(300);
    await p.evaluate(() => DM.bomOtomatik()); await p.waitForTimeout(200);
    await p.evaluate(() => DM.bomKaydet()); await p.waitForTimeout(700);
    let bom = await oku('bom', 'P2');
    let bomN = bom && bom.fields && bom.fields.parcalar.arrayValue.values.length;
    dogrula('BOM kaydedildi', bomN > 3, bomN);
    dogrula('Üretim emri BOM kullanıyor', await p.evaluate(() => DM.bomParcalari('P2').length > 3 && DM.bomParcalari('P2')[0].name.includes('–')));

    const toplam0 = alan(await oku('ortak_teklifler', 'P2'), 'toplamNum');
    await p.evaluate(() => teklifDuzenle('P2')); await p.waitForTimeout(500);
    dogrula('Kilitli sipariş düzenlenemez, ek iş sekmesi açılır', await p.evaluate(() => typeof editingDocId === 'undefined' || !editingDocId) && /kilitli/i.test(await p.textContent('#sdGovde')));
    await p.evaluate(() => DM.ekIsAc(null, 'P2')); await p.waitForTimeout(200);
    await p.fill('#eiBaslik', 'Cam kapak'); await p.fill('#eiAciklama', 'Üst bölüme füme cam kapak'); await p.fill('#eiMalzeme', '3000'); await p.fill('#eiIscilik', '1000'); await p.fill('#eiGun', '5');
    dogrula('Ek iş fiyatı maliyetten önerildi', +(await p.inputValue('#eiFiyat')) >= 5400);
    await p.fill('#eiFiyat', '6000');
    await p.evaluate(() => DM.ekIsKaydet(null, 'P2')); await p.waitForTimeout(800);
    let ek = await oku('ek_isler'); ek = ek.documents[0]; const ekId = ek.name.split('/').pop();
    await p.evaluate(id => DM.ekIsDahilEt(id), ekId); await p.waitForTimeout(500);
    dogrula('Onaysız ek iş siparişe eklenmez', alan(await oku('ortak_teklifler', 'P2'), 'toplamNum') === toplam0);
    await p.evaluate(id => DM.ekIsOnayaGonder(id), ekId); await p.waitForTimeout(700);
    dogrula('Ek iş müşteri onayına gönderildi', alan(await oku('ortak_teklifler', 'P2'), 'ekIsBekleyen') === ekId);

    console.log('3) Müşteri takip ekranından ek iş onayı (giriş yok)');
    const mp = await ctx.newPage(); mp.on('dialog', d => d.accept());
    const mh = []; mp.on('pageerror', e => mh.push(e.message));
    await mp.goto('http://localhost:5599/panel.html?takip=P2'); await mp.waitForTimeout(2500);
    let kartVar = await mp.isVisible('#trackEkIsKart');
    dogrula('Müşteri ek işi görüyor', kartVar && /Cam kapak/.test(await mp.textContent('#trackEkIsKart')));
    dogrula('Müşteri ekranında maliyet yok', !/3\.000|1\.000|Maliyet/.test(await mp.textContent('#trackEkIsKart')));
    if (kartVar) { await mp.fill('#trackEkIsAd', 'Üretim Müşterisi'); await mp.click('#trackEkIsKart button.btn-primary'); await mp.waitForTimeout(1200); }
    dogrula('Müşteri onayı yazıldı', !!(await oku('ek_is_onaylari', 'P2_' + ekId)));
    dogrula('Müşteri ekranında hata yok', !mh.length, mh.join(' | '));
    await mp.close();
    await p.waitForTimeout(800);
    await p.evaluate(id => DM.ekIsDahilEt(id), ekId); await p.waitForTimeout(1000);
    let p2 = await oku('ortak_teklifler', 'P2');
    dogrula('Onaylı ek iş siparişe dahil: tutar arttı', alan(p2, 'toplamNum') === toplam0 + 6000, alan(p2, 'toplamNum'));
    dogrula('Kalan tutar güncellendi', alan(p2, 'kalanNum') === toplam0 + 6000 - 40000, alan(p2, 'kalanNum'));
    dogrula('Teslim tarihi 5 gün uzadı', alan(p2, 'tahminiTeslimat') === iso(25), alan(p2, 'tahminiTeslimat'));

    for (let i = 0; i < 4; i++) await p.evaluate(i => DM.ukMadde('P2', 'kesim', i, true), i);
    await p.waitForTimeout(500); await p.evaluate(() => DM.ukTamamla('P2', 'kesim')); await p.waitForTimeout(700);
    let uk = await oku('uretim_kontrol', 'P2');
    dogrula('Kesim kontrol aşaması tamamlandı', JSON.stringify(uk || {}).includes('"tamam":{"booleanValue":true}'));

    let popup = ctx.waitForEvent('page'); await p.evaluate(() => DM.uretimDosyasi('P2')); let ud = await popup; await ud.waitForLoadState();
    let udMetin = await ud.textContent('body');
    dogrula('Üretim dosyası: tüm bölümler', ['Onaylı tasarım', 'Ölçüler ve keşif', 'Parça listesi', 'Malzeme listesi', 'Kesim planı', 'Montaj talimatları'].every(x => udMetin.includes(x)));
    dogrula('Üretim dosyasında fiyat / maliyet yok', !/₺|maliyet|kâr/i.test(udMetin.replace('Fiyat, maliyet ve kâr', '')), (udMetin.match(/.{20}(₺|maliyet|kâr).{20}/i) || [''])[0]);
    dogrula('Kesim planı çizildi', (await ud.$$('.plakalar svg')).length > 0);
    await ud.close();
    await p.evaluate(() => switchTab('memnuniyetView', null)); await p.waitForTimeout(400);
    dogrula('Memnuniyet listesinde biten iş', /Biten Müşteri/.test(await p.textContent('#mmListe')));
    dogrula('Personel fiyat geçmişini görmez', await p.evaluate(() => !ROLLER.personel.menuler.includes('fiyatView') && !ROLLER.personel.menuler.includes('haftalikView')));

    console.log('4) Yönetici: fiyat geçmişi, haftalık rapor');
    await p.evaluate(() => cikisYap()); await p.waitForTimeout(800);
    await giris(p, 'yonetici@x.com');
    await p.evaluate(() => switchTab('fiyatView', null)); await p.evaluate(() => DM.fgEkle());
    await p.fill('#fgMal', '18 mm beyaz MDF-Lam'); await p.fill('#fgFiyat', '3150'); await p.fill('#fgBirim', 'tabaka');
    await p.evaluate(() => DM.fgKaydet()); await p.waitForTimeout(900);
    dogrula('Fiyat kaydı listede', /3\.150/.test(await p.textContent('#fgListe')));
    await p.evaluate(() => DM.fgEsle('18 mm beyaz mdf-lam', MALIYET_KALEMLERI.find(x => x.k && !String(x.birim).startsWith('%')).k)); await p.waitForTimeout(800);
    await p.evaluate(() => DM.fgUygula()); await p.waitForTimeout(900);
    let mk = await oku('ayarlar_gizli', 'maliyet');
    dogrula('Güncel fiyat maliyet kalemine uygulandı', JSON.stringify(mk || {}).includes('3150'));
    await p.evaluate(() => switchTab('haftalikView', null)); await p.waitForTimeout(500);
    let hr = await p.textContent('#hrIcerik');
    dogrula('Haftalık rapor: tahsilat ve yeni sipariş', /Tahsilat/.test(hr) && /Üretim Müşterisi/.test(hr));
    dogrula('Haftalık rapor: tahsilat yalnız onaylı siparişler', !/Teklif Müşterisi · [\d.]+ ₺<\/li>/.test(await p.innerHTML('#hrIcerik')));
    await p.evaluate(() => switchTab('kontrolView', null)); await p.waitForTimeout(500);
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
    for (const v of ['teklifTakipView', 'kesifView', 'bomView', 'uretimKontrolView', 'memnuniyetView', 'haftalikView', 'fiyatView']) {
      await p.evaluate(v => switchTab(v, null), v); await p.waitForTimeout(250);
      let sw = await p.evaluate(() => document.querySelector('.view-section.active').scrollWidth <= document.querySelector('.view-section.active').clientWidth + 2);
      if (!sw) console.log('   (bilgi) ' + v + ' mobilde yatay kaydırmalı tablo içeriyor');
    }
    await p.screenshot({ path: '/tmp/v3-mobil.png' });
  });
  const hatalar = h.filter(x => !/Failed to load resource|net::ERR/i.test(x));
  dogrula('Sayfa hatası yok', !hatalar.length, hatalar.join(' | '));
  console.log(`\n${gecen} kontrol geçti, ${kalan} kaldı.`);
  process.exit(kalan ? 1 : 0);
})();
