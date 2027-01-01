// V7 atölye tablet ekranı uçtan uca testi (Firebase emülatörü + gerçek SDK + güvenlik kuralları + Playwright)
// Çalıştırma: firebase emulators:exec --only firestore,auth --project demo-dm "node tests/e2e/v7.test.js"   (EKRAN=klasör → görüntü kaydeder)
const run = require('./tarayici'); const seed = require('./ornek-veri'); const { yaz, iso } = require('./veri');
const fsb = 'http://127.0.0.1:8085/v1/projects/demo-dm/databases/(default)/documents';
const HD = { Authorization: 'Bearer owner' };
async function oku(kol, id) { const r = await fetch(`${fsb}/${kol}${id ? '/' + id : ''}?pageSize=300`, { headers: HD }); return r.ok ? r.json() : null; }
const deger = v => v == null ? undefined : (v.stringValue ?? (v.integerValue != null ? +v.integerValue : (v.doubleValue ?? v.booleanValue ?? (v.nullValue === null ? null : (v.mapValue ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, deger(x)])) : (v.arrayValue ? (v.arrayValue.values || []).map(deger) : v))))));
const alan = (d, k) => deger(d && d.fields && d.fields[k]);
const belgeler = async kol => ((await oku(kol)) || {}).documents || [];
const bul = async (kol, k, v) => (await belgeler(kol)).find(d => alan(d, k) === v);
const idAl = d => d && d.name.split('/').pop();
let gecen = 0, kalan = 0;
function dogrula(ad, kosul, ek) { if (kosul) { gecen++; console.log('  ✓ ' + ad); } else { kalan++; console.log('  ✗ ' + ad + (ek ? ' → ' + String(ek).slice(0, 300) : '')); } }
async function giris(p, e) {
  await p.goto('http://localhost:5599/panel.html'); await p.waitForTimeout(500);
  await p.fill('#loginUser', e); await p.fill('#loginPass', 'sifre1234'); await p.evaluate(() => girisYap());
  await p.waitForFunction(r => typeof aktifRol !== 'undefined' && aktifRol === r, e.split('@')[0], { timeout: 15000 }); await p.waitForTimeout(2000);
}
async function cikis(p) { await p.evaluate(() => cikisYap()); await p.waitForTimeout(1200); }
async function tasmaYok(p) { return p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1); }

const EKRAN = process.env.EKRAN;   // klasör verilirse ekran görüntüsü kaydeder
const dokun = (p, sec) => p.click('#atKok ' + sec);
const sonuc = p => p.textContent('#atSonuc');
const tara = async (p, m) => { await p.keyboard.type(m); await p.keyboard.press('Enter'); await p.waitForTimeout(900); };
const parca = (sid, n, ad, bant) => ({ kod: `${sid}-${String(n).padStart(3, '0')}`, ad, modul: 'Alt modül 1', en: 720, boy: 560, kalinlik: 18, malzeme: 'Beyaz MDF-lam', bant, damar: 'boy' });

(async () => {
  await seed();
  const sip = (id, musteri, durum, ek) => yaz('ortak_teklifler', id, Object.assign({ musteri, durum, mobilyaTuru: 'mutfak', toplamNum: 98765, m2: 4, odemeler: [], tahminiTeslimat: iso(20), telefon: '05321112233', timestamp: new Date().toISOString() }, ek));
  await sip('T1', 'Ayşe Yılmaz', 'Onaylandı / İmalatta'); await sip('T2', 'Mehmet Demir', 'Üretim Planlandı', { mobilyaTuru: 'gardırop', tahminiTeslimat: iso(12) });
  await sip('T3', 'Selin Kaya', 'Üretim Planlandı'); await sip('T4', 'Teklif Aşaması', 'Teklif Verildi'); await sip('T5', 'İptal Sipariş', 'Onaylandı / İmalatta', { iptal: true });
  await yaz('ayarlar_ic', 'kapasite', { calismaGunleri: [0, 1, 2, 3, 4, 5, 6] });
  await yaz('kapasite_plan', 'T3', { siparisId: 'T3', gunler: {}, blokaj: 'malzeme' });
  const yer = require('../../assets/js/v5-hesap.js').isoGun, gunIso = n => yer(new Date(Date.now() + n * 864e5));
  await yaz('parca_takip', 'T1', { siparisId: 'T1', parcalar: [parca('T1', 1, 'Yan', '1U'), parca('T1', 2, 'Yan', '1U'), parca('T1', 3, 'Kapak', '2U2K'), parca('T1', 4, 'Arkalık', '0'), parca('T1', 5, 'Raf', '1U')], durumlar: {} });
  await yaz('parca_takip', 'T2', { siparisId: 'T2', parcalar: [parca('T2', 1, 'Raf', '1U')], durumlar: {}, ebat: { firma: 'Örnek Ebat', gonderim: gunIso(-3), beklenen: gunIso(-1) } });
  await yaz('parca_takip', 'T5', { siparisId: 'T5', parcalar: [parca('T5', 1, 'Raf', '1U')], durumlar: {} });
  await sip('T6', 'Can Aydın', 'Üretim Planlandı'); await yaz('parca_takip', 'T6', { siparisId: 'T6', parcalar: [parca('T6', 1, 'Raf', '1U')], durumlar: {} });
  const gorsel = async (p, ad) => { if (EKRAN) await p.screenshot({ path: `${EKRAN}/${ad}.png` }); };

  const h = await run(async (p, ctx) => {
    console.log('0) Ofis: ebatlamacıya gönderim');
    p.setDefaultTimeout(6000); await p.setViewportSize({ width: 1280, height: 800 });
    await giris(p, 'ortak@x.com');
    console.log('00) Elle sipariş');
    await p.evaluate(() => switchTab('takipView', null)); await p.click('#takipView .es-kisayol');
    await p.fill('#esAd', 'Selin Kaya'); await p.press('#esAd', 'Tab');
    dogrula('Kayıtlı müşterinin telefonu gelir', await p.inputValue('#esTel') === '05321112233');
    await p.fill('#esAd', 'Elle Müşteri'); await p.fill('#esTel', '05330001122'); await p.click('#esForm [data-v=mutfak]'); await p.fill('#esDetay', 'L mutfak, beyaz lake');
    await p.click('#esForm [data-v="Üretim Planlandı"]'); await p.click('#esKaydet');
    dogrula('Fiyatsız iş kesime verilemez', !(await bul('ortak_teklifler', 'musteri', 'Elle Müşteri')) && await p.inputValue('#esDetay') === 'L mutfak, beyaz lake');
    await p.click('#esForm [data-v="Ölçü Alındı"]'); await p.evaluate(() => { let b = document.getElementById('esKaydet'); b.click(); b.click(); }); await p.waitForSelector('#esSonuc');
    let el = (await belgeler('ortak_teklifler')).filter(d => alan(d, 'musteri') === 'Elle Müşteri'), eid = idAl(el[0]);
    dogrula('Fiyatsız ölçü kaydı açıldı, çift tıklama tek kayıt', el.length === 1 && alan(el[0], 'durum') === 'Ölçü Alındı' && alan(el[0], 'toplamNum') === 0 && alan(el[0], 'telefon') === '05330001122');
    await p.evaluate(id => teklifDuzenle(id), eid); await p.waitForSelector('.es-bant');
    await p.fill('#esFiyat', '125.000'); await p.fill('#esAlinan', '25000'); await p.selectOption('#esYontem', 'Nakit'); await p.fill('#esTeslim', iso(30));
    dogrula('Kalan hesaplanır', /Kalan 100\.000 ₺/.test(await p.textContent('#esKalan')));
    await p.click('#esForm [data-v="Üretim Planlandı"]'); await p.waitForTimeout(100);
    dogrula('Aşama seçilince yazılanlar silinmez', await p.inputValue('#esAlinan') === '25000' && await p.inputValue('#esYontem') === 'Nakit'); await gorsel(p, 'elle-siparis');
    await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(200); dogrula('390 px: form taşmıyor', await tasmaYok(p)); await gorsel(p, 'elle-siparis-telefon'); await p.setViewportSize({ width: 1280, height: 800 });
    await p.click('#esKaydet'); await p.waitForSelector('#esSonuc');
    let eb = await oku('ortak_teklifler', eid);
    dogrula('Fiyat, kaparo ve aşama kaydedildi', alan(eb, 'toplamNum') === 125000 && alan(eb, 'kaparoNum') === 25000 && alan(eb, 'kalanNum') === 100000 && alan(eb, 'odemeler')[0].yontem === 'Nakit' && alan(eb, 'durum') === 'Üretim Planlandı' && alan(eb, 'durumGecmisi').length === 2, JSON.stringify(eb.fields));
    await p.click('#esSonuc [onclick*="teklifDuzenle"]'); await p.waitForSelector('.es-odenen'); await p.fill('#esFiyat', '130.000'); await p.click('#esKaydet'); await p.waitForSelector('#esSonuc');
    eb = await oku('ortak_teklifler', eid);
    dogrula('Yeniden düzenlemede ödeme ve geçmiş korunur', alan(eb, 'kalanNum') === 105000 && alan(eb, 'odemeler').length === 1 && alan(eb, 'durumGecmisi').length === 2);
    dogrula('Elle siparişe başka ekranın parçaları karışmaz', await p.evaluate(id => kayittanParcaListesi(DM.siparis(id)).length === 0, eid));
    await p.click('#esSonuc .koyu'); await p.waitForSelector('#ebForm');
    dogrula('Kayıttan ölçü listesine geçilir', /Elle Müşteri/.test(await p.textContent('#dmPencere h3'))); await p.evaluate(() => DM.pencereKapat());
    await p.evaluate(() => { aktifRol = 'personel'; switchTab('elleSiparisView', null); });
    dogrula('Personel kesin aşamayı seçemez', !(await p.$('#esForm [data-v="Üretim Planlandı"]')) && !!(await p.$('#esForm [data-v="Ölçü Alındı"]'))); await p.evaluate(() => { aktifRol = 'ortak'; });
    console.log('0a) Elle ölçü listesi');
    await p.evaluate(() => switchTab('ebatView', null)); await p.waitForTimeout(300);
    await p.click('#ebSiparisler .dm-fis:has-text("Selin Kaya")'); await p.waitForTimeout(500);
    const ekle = async (parca, en, boy, adet) => { if (parca) await p.click(`#ebForm [data-eb=parca][data-v="${parca}"]`); await p.fill('#ebBoy', String(boy)); await p.press('#ebBoy', 'Enter'); await p.keyboard.type(String(en)); await p.keyboard.press('Enter'); await p.keyboard.type(String(adet)); await p.keyboard.press('Enter'); await p.waitForTimeout(250); };
    await p.selectOption('#ebYeniDolap', 'Alt dolap'); await p.click('#ebForm [data-v="Yan"]'); await p.fill('#ebMal', 'Beyaz MDF-lam');
    await ekle('', 560, 720, 2);
    dogrula('Dolap ve parça seçilip ölçü yazıldı, Enter ile eklendi', /Alt dolap 1.*Yan.*720 × 560 mm.*2 adet/s.test(await p.textContent('#ebGovde')));
    dogrula('Ekledikten sonra dolap seçili, imleç Boy alanında', await p.evaluate(() => document.activeElement.id === 'ebBoy' && document.activeElement.value === '' && document.querySelector('[data-eb=dolap].secili').textContent === 'Alt dolap 1'));
    dogrula('Bant önerisi: bir boy tikli', await p.$$eval('#ebForm [data-kenar]', l => l.map(x => +x.checked).join('')) === '1000');
    await p.click('#ebForm [data-v="Alt"]'); await p.check('#ebKenar1'); await p.check('#ebKenar3');
    await ekle('', 560, 564, 1);
    dogrula('Tiklenen kenarlar listeye yazıldı', alan(await oku('bom', 'T3'), 'parcalar')[1].bant === '2B1E' && /Alt.*bant|Bant: 2 boy \+ 1 en/s.test(await p.textContent('#ebGovde')));
    dogrula('Bant metresi boy ve en kenarına göre', await p.evaluate(() => Math.abs(bantMetre(560, 564, '2B1E') - 1.688) < 1e-9 && Math.abs(bantMetre(560, 720, '2U1K') - 2) < 1e-9));
    await p.click('.eb-ac:has-text("2 boy + 1 en")');
    dogrula('Düzenlemede tikler geri gelir', await p.$$eval('#ebForm [data-kenar]', l => l.map(x => +x.checked).join('')) === '1110'); await p.click('[data-eb=vazgec]');
    await ekle('Dikme', 540, 684, 1);
    await p.selectOption('#ebYeniDolap', 'Üst dolap'); await ekle('Yan', 320, 720, 2); await ekle('Raf', 300, 560, 1);
    let bm = alan(await oku('bom', 'T3'), 'parcalar');
    dogrula('Her satır hemen kaydedildi; aynı parçanın malzemesi hatırlandı', bm.length === 5 && bm[3].dolap === 'Üst dolap 1' && bm[3].malzeme === 'Beyaz MDF-lam' && bm[2].ad === 'Dikme', JSON.stringify(bm));
    await ekle('Raf', 5, 560, 1); dogrula('Hatalı ölçü eklenmez', alan(await oku('bom', 'T3'), 'parcalar').length === 5);
    await p.click('.eb-ac:has-text("Raf")'); await p.fill('#ebEn', '310'); await p.click('#ebEkle'); await p.waitForTimeout(300);
    dogrula('Satır düzeltildi', alan(await oku('bom', 'T3'), 'parcalar')[4].en === 310);
    await p.click('#ebForm [data-v="*"]'); await p.fill('#ebAdGir', 'Ara bölme'); await p.press('#ebAdGir', 'Enter'); await ekle('', 200, 560, 1);
    dogrula('Listede olmayan parça adı yazılabilir', /Ara bölme.*560 × 200/s.test(await p.textContent('#ebGovde')));
    await p.click('#ebForm [data-v="Kapak"]'); await p.$eval('#dmPencere .dm-pencere', e => e.scrollTo(0, 0)); await gorsel(p, 'olcu-listesi');
    await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(200); await gorsel(p, 'olcu-listesi-telefon');
    dogrula('Telefonda form taşmıyor', await p.evaluate(() => { let e = document.getElementById('ebGovde'); return e.scrollWidth <= e.clientWidth + 1; })); await p.setViewportSize({ width: 1280, height: 800 });
    await p.$eval('#ebGovde .eb-h', e => e.scrollIntoView()); await gorsel(p, 'olcu-listesi-dolu');
    await p.click('#ebEtiketBtn'); await p.waitForTimeout(900);
    let tk = await oku('parca_takip', 'T3');
    dogrula('Listeden etiketler oluştu', alan(tk, 'parcalar').length === 8 && alan(tk, 'parcalar')[0].ad === 'Alt dolap 1 – Yan' && await p.isVisible('#ebFirma'));
    await p.fill('#ebBeklenen', gunIso(5)); await p.click('#ebKaydetBtn'); await p.waitForTimeout(700);
    await p.click('[data-eb=dolap][data-v="Alt dolap 1"]'); await ekle('Baza', 100, 600, 1);
    dogrula('Sonradan eklenen parça için uyarı', /Etiketleri güncelle \(1 yeni\)/.test(await p.textContent('#ebGovde')) && /eski listeyi kullanır/.test(await p.textContent('#ebGovde')));
    await p.click('#ebEtiketBtn'); await p.waitForTimeout(900); tk = await oku('parca_takip', 'T3');
    dogrula('Yeni parça sonraki numarayı aldı, gönderim kaydı korundu', alan(tk, 'parcalar')[8].kod === 'T3-009' && /Baza/.test(alan(tk, 'parcalar')[8].ad) && alan(tk, 'ebat').beklenen === gunIso(5));
    await p.evaluate(() => DM.pencereKapat(true));

    console.log('0b) Gönderim');
    await p.evaluate(() => DM.siparisDosyasiAc('T1', 'ebat')); await p.waitForTimeout(600);
    await p.fill('#ebFirma', 'Örnek Ebat'); await p.fill('#ebBeklenen', gunIso(0)); await p.click('#ebKaydetBtn'); await p.waitForTimeout(900);
    dogrula('Gönderim kaydı yazıldı', (alan(await oku('parca_takip', 'T1'), 'ebat') || {}).beklenen === gunIso(0));
    await gorsel(p, 'ebatlamaci-listesi');
    const [ew] = await Promise.all([ctx.waitForEvent('page'), p.evaluate(() => DM.ebatYazdir('T1'))]); let eh = await ew.content(); await ew.close();
    dogrula('Ebatlamacı çıktısında müşteri, telefon, fiyat yok', /T1/.test(eh) && /1–2.*Yan.*560.*720/s.test(eh) && /4 kenar/.test(eh) && !/Ayşe|0532|98765|₺/.test(eh));
    await p.evaluate(() => { DM.pencereKapat(true); switchTab('kapasiteView', null); }); await p.waitForTimeout(400);
    let kpt = await p.textContent('.kp-takvim');
    dogrula('Kapasitede dış istasyonlar yok', !/Kesim|Bantlama|Delik/.test(kpt) && /Gövde montajı/.test(kpt), kpt.slice(0, 200));
    await p.evaluate(() => switchTab('kontrolView', null)); await p.waitForTimeout(700);
    dogrula('Gecikme Kontrol Merkezi\'nde', /Ebatlamacıdan gecikti: Mehmet Demir/.test(await p.textContent('#kontrolView')));
    await cikis(p);

    console.log('1) Açılış ve parça teslim');
    await giris(p, 'atolye@x.com');
    await p.evaluate(() => DM.siparisDosyasiAc('T1', 'ebat')); await p.waitForTimeout(400);
    dogrula('Atölye gönderim kaydını değiştiremez', !(await p.$('#ebKaydetBtn')) && await p.evaluate(() => db.collection('parca_takip').doc('T1').update({ ebat: {} }).then(() => 'yazdi', e => e.code)) === 'permission-denied');
    await p.evaluate(() => { DM.pencereKapat(true); switchTab('atolyeView', null); }); await p.waitForTimeout(700);
    let kutu = await p.evaluate(() => { let r = document.getElementById('atKok').getBoundingClientRect(), e = document.elementFromPoint(20, 400); return [r.left, r.top, r.width, r.height, !!e.closest('#atKok')]; });
    dogrula('Tam ekran: yan menüyü kaplar', kutu.join() === '0,0,1280,800,true', kutu);
    let ic = await p.textContent('#atIcerik');
    dogrula('Bugün gelecekler, geciken önde; teklif ve iptal görünmez', /Bugün gelecek parçalar.*Mehmet Demir.*Gecikiyor.*Ayşe Yılmaz.*Daha sonra.*Selin Kaya/s.test(ic) && !/Teklif Aşaması|İptal Sipariş/.test(ic), ic);
    dogrula('Fiyat ve telefon görünmez', !/98765|₺|0532/.test(ic));
    let kucuk = await p.evaluate(() => [...document.querySelectorAll('#atKok button')].filter(b => b.offsetParent && b.offsetHeight < 64).map(b => b.textContent));
    dogrula('Tüm düğmeler en az 64 px', !kucuk.length, kucuk);
    await gorsel(p, 'atolye-tablet-isler');
    await tara(p, 'http://localhost:5599/panel.html?parca=T1-001');
    dogrula('Okuyucuyla teslim alma', /001 Geldi/.test(await sonuc(p)) && alan(await oku('parca_takip', 'T1'), 'durumlar')['T1-001'].a === 'bantlandi', await sonuc(p));
    let hr = await oku('parca_hareketleri', 'T1-001_bantlandi');
    dogrula('Değiştirilemez okutma kaydı', hr && alan(hr, 'istasyon') === 'tablet: Parça teslim' && alan(hr, 'kullanici') === 'atolye@x.com');
    await tara(p, 'T1-001');
    dogrula('Aynı parça ikinci kez kaydedilmez', /zaten tamam/.test(await sonuc(p)) && (await belgeler('parca_hareketleri')).length === 1);
    await tara(p, 'T5-001'); dogrula('İptal siparişin parçası reddedilir', /İPTAL/.test(await sonuc(p)) && (await belgeler('parca_hareketleri')).length === 1);
    await dokun(p, '.at-kart:has-text("Ayşe Yılmaz")'); await p.waitForTimeout(200);
    await tara(p, 'T2-001'); dogrula('Açık işe ait olmayan parça: yanlış iş uyarısı', /YANLIŞ İŞ.*Mehmet Demir/.test(await sonuc(p)) && !(await oku('parca_hareketleri', 'T2-001_bantlandi')));
    await tara(p, 'bozuk'); dogrula('Bozuk kod uyarısı', /okunamadı/.test(await sonuc(p)));
    await dokun(p, '[data-at=tuslar]'); await dokun(p, '[data-v="2"]'); await dokun(p, '[data-v="Tamam"]'); await p.waitForTimeout(900);
    dogrula('Tuş takımından numara', /002 Geldi/.test(await sonuc(p)), await sonuc(p));

    console.log('2) Eksik parça ve toplu teslim');
    await dokun(p, '.at-parca:has-text("005")'); await dokun(p, '#atSayfa [data-v=eksik]'); await dokun(p, '[data-v="Parça yok"]'); await dokun(p, '#atGonder'); await p.waitForTimeout(900);
    await gorsel(p, 'atolye-tablet-is');
    await dokun(p, '[data-at=toplu]'); dogrula('Toplu teslim onayı sayıyı gösterir', /2 parça geldi mi/.test(await p.textContent('#atSayfa')) && /1 parça bekleyenlerde/.test(await p.textContent('#atSayfa')));
    await p.evaluate(() => { let b = document.querySelector('[data-at=topluOnay]'); b.click(); b.click(); }); await p.waitForFunction(() => /✓ 2 parça geldi/.test(document.getElementById('atSonuc').textContent), null, { timeout: 8000 }).catch(() => {});
    let du = alan(await oku('parca_takip', 'T1'), 'durumlar');
    dogrula('Eksik bildirilen hariç hepsi teslim alındı, her parçanın kaydı var', du['T1-003'].a === 'bantlandi' && du['T1-004'].a === 'bantlandi' && !du['T1-005'] && (await belgeler('parca_hareketleri')).length === 4, await sonuc(p));
    await dokun(p, '.at-parca:has-text("005")'); await dokun(p, '[data-at=yap]'); await p.waitForTimeout(1200);
    dogrula('Eksik parça gelince bildirimi kapanır', /005 Geldi/.test(await sonuc(p)) && (await belgeler('saha_bildirimleri')).every(x => alan(x, 'durum') === 'cozuldu') && /tamamlandı/.test(await p.textContent('#atIcerik')));

    console.log('3) Montaj ve paketleme');
    await dokun(p, '[data-at=ist]:has-text("Montaj")'); await p.waitForTimeout(200);
    await tara(p, 'T1-001'); dogrula('Montaj okutması', /001 Montajı tamam/.test(await sonuc(p)), await sonuc(p));
    await dokun(p, '[data-at=ist]:has-text("Paketleme")'); await p.waitForTimeout(200);
    await tara(p, 'T1-002');
    dogrula('Önceki adım okutulmadıysa onay ister, kayıt yazmaz', /okutulmamış.*Montaj/s.test(await p.textContent('#atSayfa')) && !(await oku('parca_hareketleri', 'T1-002_paket')));
    await dokun(p, '#atSayfa .at-iki [data-at=kapat]');
    dogrula('Vazgeçince aşama değişmez', alan(await oku('parca_takip', 'T1'), 'durumlar')['T1-002'].a === 'bantlandi');
    await tara(p, 'T1-002'); await dokun(p, '[data-at=atlaOnay]'); await p.waitForTimeout(900);
    dogrula('Onaylanınca kaydedilir', /002 Paketlendi/.test(await sonuc(p)), await sonuc(p));
    await tara(p, 'T1-004'); dogrula('Aynı iş ve istasyonda tekrar sormaz', /004 Paketlendi/.test(await sonuc(p)));
    await dokun(p, '[data-at=ist]:has-text("Montaj")'); await p.waitForTimeout(200);

    console.log('4) Eksik / hasar');
    await dokun(p, '.at-parca:has-text("003")'); await dokun(p, '#atSayfa [data-v=hasar]');
    dogrula('Neden seçilmeden gönderilemez', await p.isDisabled('#atGonder'));
    await dokun(p, '[data-v="Çizik"]'); await dokun(p, '[data-at=adet][data-v="1"]'); await p.fill('#atNot', 'sol kenar');
    await gorsel(p, 'atolye-tablet-hasar');
    await p.evaluate(() => { let b = document.getElementById('atGonder'); b.click(); b.click(); }); await p.waitForTimeout(1000);
    let bl = (await belgeler('saha_bildirimleri')).filter(x => alan(x, 'tur') === 'hasar');
    dogrula('Hasar bildirimi tek kayıt, parça ve istasyonla', bl.length === 1 && alan(bl[0], 'tur') === 'hasar' && alan(bl[0], 'siparisId') === 'T1' && alan(bl[0], 'aciklama') === '[Atölye · Montaj] Çizik × 2 · Parça T1-003 Kapak (560×720 mm) · sol kenar', bl.map(x => alan(x, 'aciklama')));
    dogrula('Bildirim iş ekranında görünür', /Çizik × 2/.test(await p.textContent('.at-bildirim')));
    await dokun(p, '[data-at=geri]'); await dokun(p, '.at-yan [data-v=eksik]');
    await dokun(p, '[data-at=bIs]:has-text("Mehmet Demir")'); await dokun(p, '[data-v="Diğer"]');
    dogrula('"Diğer" için not zorunlu', await p.isDisabled('#atGonder'));
    await p.fill('#atNot', 'Ayna gelmedi'); dogrula('Not yazılınca açılır', await p.isEnabled('#atGonder'));
    await p.evaluate(() => DM.atOkut('T2-001')); await p.waitForTimeout(200);
    dogrula('Form açıkken okutulan etiket bildirime eklenir, aşama değişmez, not korunur', /Parça 001/.test(await p.textContent('#atSayfa')) && await p.inputValue('#atNot') === 'Ayna gelmedi' && !(await oku('parca_hareketleri', 'T2-001_kontrol')));
    await dokun(p, '#atGonder'); await p.waitForTimeout(1000);
    dogrula('Eksik bildirimi kaydedildi', (await belgeler('saha_bildirimleri')).some(x => alan(x, 'tur') === 'eksik' && alan(x, 'siparisId') === 'T2' && /Diğer · Parça T2-001 .* · Ayna gelmedi/.test(alan(x, 'aciklama'))));

    console.log('5) Kamera (BarcodeDetector yokken jsQR)');
    await dokun(p, '[data-at=ist]:has-text("Parça teslim")');
    await p.evaluate(async () => {
      delete window.BarcodeDetector;
      let c = document.createElement('canvas'); c.width = 640; c.height = 480; let x = c.getContext('2d');
      let im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(DM.qrSvg(location.origin + '/panel.html?parca=T2-001', 4).replace(/^<svg(?![^>]*xmlns)/, '<svg xmlns="http://www.w3.org/2000/svg"')); await im.decode();
      let z = setInterval(() => { x.fillStyle = '#fff'; x.fillRect(0, 0, 640, 480); x.drawImage(im, 170, 90, 300, 300); }, 100);
      window.__akis = c.captureStream(10); window.__dur = () => clearInterval(z);
      Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => window.__akis }, configurable: true });
    });
    await dokun(p, '#atKameraBtn'); await p.waitForFunction(() => /001 (Geldi|zaten)/.test(document.getElementById('atSonuc').textContent), null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(600);
    dogrula('Kameradaki QR okunur ve kaydedilir', !!(await oku('parca_hareketleri', 'T2-001_bantlandi')), await sonuc(p));
    await dokun(p, '[data-at=cik]'); await p.waitForTimeout(300);
    dogrula('Panele dönünce kamera kapanır', await p.evaluate(() => { window.__dur(); return !document.querySelector('#atKamera video') && window.__akis.getTracks().every(t => t.readyState === 'ended') && document.getElementById('uretimView').classList.contains('active'); }));

    console.log('6) Hatırlama, bağlantısız çalışma, diğer boyutlar');
    await p.evaluate(() => switchTab('atolyeView', null)); await dokun(p, '[data-at=ist]:has-text("Paketleme")');
    await p.reload(); await p.waitForFunction(() => document.getElementById('atolyeView').classList.contains('active') && document.querySelector('.at-kart'), null, { timeout: 15000 }).catch(() => {});
    dogrula('Tablet yeniden açılınca ekran ve istasyon hatırlanır', await p.isVisible('#atKok') && /Paketleme/.test(await p.textContent('.at-ist .secili')));
    await dokun(p, '[data-at=ist]:has-text("Parça teslim")');
    await p.waitForFunction(() => DM.parcaTakip('T6'), null, { timeout: 10000 });
    await p.evaluate(() => db.disableNetwork()); await ctx.setOffline(true); await p.evaluate(() => { DM.atOkut('T6-001'); }); await p.waitForTimeout(500);
    dogrula('Bağlantı yokken "sırada" uyarısı', /kaydediliyor.*İnternet yok/.test(await sonuc(p)), await sonuc(p));
    await ctx.setOffline(false); await p.evaluate(() => db.enableNetwork()); await p.waitForTimeout(2500);
    dogrula('Bağlantı gelince kaydedilir', /001 Geldi/.test(await sonuc(p)) && !!(await oku('parca_hareketleri', 'T6-001_bantlandi')), await sonuc(p));
    for (const [w, yk] of [[800, 1280], [390, 800]]) {
      await p.setViewportSize({ width: w, height: yk }); await p.waitForTimeout(200); await gorsel(p, 'atolye-' + w);
      dogrula(`${w} px: yatay taşma yok`, await tasmaYok(p) && await p.evaluate(() => [...document.querySelectorAll('#atKok, .at-ust, .at-icerik, .at-yan')].every(e => e.scrollWidth <= e.clientWidth + 1)));
    }
    p.setDefaultTimeout(6000); await p.setViewportSize({ width: 1280, height: 800 });
    await dokun(p, '[data-at=cik]'); await cikis(p);

    console.log('7) Ofis ve izleyici');
    await giris(p, 'yonetici@x.com'); await p.evaluate(() => switchTab('kontrolView', null)); await p.waitForTimeout(800);
    dogrula('Atölye bildirimi Kontrol Merkezi\'nde', /Saha bildirimi: Ayşe Yılmaz/.test(await p.textContent('#kontrolView')));
    await cikis(p); await giris(p, 'izleyici@x.com');
    dogrula('İzleyicide tablet ekranı yok', !(await p.isVisible('.sidebar [onclick*="atolyeView"]')));
  }, { olcek: EKRAN ? 2 : 1 });
  const hatalar = h.filter(x => !/Failed to load resource|net::ERR|permission|Missing or insufficient|Could not reach Cloud Firestore/i.test(x));
  dogrula('Sayfa hatası yok', !hatalar.length, hatalar.join(' | '));
  console.log(`\n${gecen} kontrol geçti, ${kalan} kaldı.`);
  process.exit(kalan ? 1 : 0);
})();
