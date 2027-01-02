// Dükkan açılışı provası: keşiften kasaya bir iş günü (telefon ekranı, "ortak" yetkisi, gerçek güvenlik kuralları)
// Çalıştırma: firebase emulators:exec --only firestore,auth --project demo-dm "node tests/e2e/v8-acilis.test.js"   (EKRAN=klasör → görüntü kaydeder)
const run = require('./tarayici'); const seed = require('./ornek-veri');
const fs = require('fs'), path = require('path');
const fsb = 'http://127.0.0.1:8085/v1/projects/demo-dm/databases/(default)/documents', HD = { Authorization: 'Bearer owner' };
const coz = v => v == null ? undefined : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, coz(x)])) : 'arrayValue' in v ? (v.arrayValue.values || []).map(coz)
  : 'integerValue' in v ? +v.integerValue : 'nullValue' in v ? null : Object.values(v)[0];
const liste = async kol => (((await (await fetch(`${fsb}/${kol}?pageSize=300`, { headers: HD })).json()).documents) || []).map(d => Object.assign({ id: d.name.split('/').pop() }, coz({ mapValue: { fields: d.fields } })));
let kalan = 0, gecen = 0;
const dogrula = (ad, kosul, ek) => { kosul ? gecen++ : kalan++; console.log(`  ${kosul ? '✓' : '✗'} ${ad}${kosul || ek === undefined ? '' : ' → ' + JSON.stringify(ek).slice(0, 250)}`); };

(async () => {
  await seed();
  const hatalar = await run(async p => {
    p.setDefaultTimeout(8000);
    const git = v => p.evaluate(x => switchTab(x, null), v), bekle = ms => p.waitForTimeout(ms || 700);
    const gorsel = async ad => { if (process.env.EKRAN) await p.screenshot({ path: `${process.env.EKRAN}/${ad}.png` }); };
    const giris = async rol => {
      await p.goto('http://localhost:5599/panel.html'); await bekle(400);
      await p.fill('#loginUser', rol + '@x.com'); await p.fill('#loginPass', 'sifre1234'); await p.evaluate(() => girisYap());
      await p.waitForFunction(r => typeof aktifRol !== 'undefined' && aktifRol === r, rol); await bekle(1500);
    };
    const giris2 = async rol => { await p.evaluate(() => auth.signOut()); await giris(rol); };
    await giris('ortak');
    dogrula('Ortak yetkisi kasa, kâr ve maliyeti görür', await p.evaluate(() => ['muhasebeView', 'karlilikView', 'nakitView', 'tedarikView'].every(x => ROLLER.ortak.menuler.includes(x))));

    console.log('1) Sipariş ve ölçü listesi');
    await git('elleSiparisView'); await p.fill('#esAd', 'Açılış Müşterisi'); await p.fill('#esTel', '05330001122'); await p.fill('#esDetay', 'L mutfak');
    await p.fill('#esFiyat', '100.000'); await p.fill('#esAlinan', '40.000'); await p.selectOption('#esYontem', 'Nakit');
    await p.click('#esForm [data-v="Üretim Planlandı"]'); await p.click('#esKaydet'); await p.waitForSelector('#esSonuc');
    const sip = async () => (await liste('ortak_teklifler'))[0]; const id = (await sip()).id;
    await p.click('#esSonuc .koyu'); await p.waitForSelector('#ebForm');
    await p.selectOption('#ebYeniDolap', 'Alt dolap'); await p.click('#ebForm [data-v="Yan"]'); await p.fill('#ebMal', 'Beyaz MDF-lam');
    await p.fill('#ebBoy', '720'); await p.fill('#ebEn', '560'); await p.fill('#ebAdet', '2'); await p.press('#ebAdet', 'Enter'); await bekle();
    dogrula('Ölçü listesi siparişe yazıldı', ((await liste('bom'))[0] || {}).parcalar.length === 1); await p.evaluate(() => DM.pencereKapat(true));

    console.log('2) Montaj ve teslim');
    await p.evaluate(x => DM.montajAc(x), id); await p.fill('#mtSorumlu', 'Usta'); await p.evaluate(x => DM.montajKaydet(x, true), id); await bekle(1200);
    dogrula('Montaj bitince sipariş tamamlandı', (await sip()).durum === 'Tamamlandı');

    console.log('3) Tahsilat ve gider');
    await p.evaluate(x => openPaymentModal(x), id); await p.waitForSelector('#payModalAmountInput');
    await p.evaluate(() => { document.getElementById('payModalAmountInput').value = ''; }); await p.type('#payModalAmountInput', '12.500'); await p.selectOption('#payModalYontem', 'Nakit'); await p.click('#paymentModalOverlay .btn-primary'); await bekle(1200);
    let o = (await sip()).odemeler; dogrula('Ödemeye 12.500 yazınca 12500 ₺ kaydolur', o[1] && o[1].tutar === 12500, o);
    await p.evaluate(() => closePaymentModal());
    await git('muhasebeView'); await p.type('#expAmount', '3.500'); await p.selectOption('#expYontem', 'Nakit'); await p.click('#muhasebeView .btn-danger'); await bekle(1000);
    let g = await liste('giderler'); dogrula('Gidere 3.500 yazınca 3500 ₺ kaydolur', g[0] && g[0].tutar === 3500, g);

    console.log('4) Yedek');
    const kurallar = fs.readFileSync(path.join(__dirname, '../../docs/firestore.rules'), 'utf8');
    const kol = [...kurallar.matchAll(/^    match \/([a-z_]+)\//gm)].map(m => m[1]), yedek = fs.readFileSync(path.join(__dirname, '../../assets/js/v2-guvenlik.js'), 'utf8').split('YEDEK_KOLEKSIYONLARI = [')[1].split('];')[0];
    const eksik = [...new Set(kol)].filter(k => k !== 'sure_kilit' && !yedek.includes(`'${k}'`));
    dogrula('Elle yedek bütün koleksiyonları içerir', !eksik.length, eksik);
    await p.evaluate(() => { window.confirm = () => true; }); await giris2('yonetici');
    const ind = p.waitForEvent('download'); await p.evaluate(() => yedekIndir()); const dosya = JSON.parse(fs.readFileSync(await (await ind).path(), 'utf8'));
    dogrula('Yönetici yedeği eksiksiz iner, ölçü listesi içinde', !Object.entries(dosya.koleksiyonlar).some(([, x]) => x.__hata) && !!dosya.koleksiyonlar.bom[id], Object.entries(dosya.koleksiyonlar).filter(([, x]) => x.__hata).map(x => x[0]));

    console.log('5) Günlük kasa');
    await giris2('ortak'); await git('kasaView'); await p.click('[data-ks=basla]'); await p.fill('#ksAcilis', '1.000'); await p.click('#ksKaydet'); await p.waitForSelector('#ksBeklenen');
    const metin = s => p.textContent(s);
    dogrula('Kasa = açılış 1.000 + 40.000 + 12.500 − 3.500', (await metin('#ksBeklenen')) === '50.000 ₺', await metin('#ksBeklenen'));
    await p.click('[data-ks=cikti]'); await p.fill('#ksTutar', '20.000'); await p.selectOption('#ksYontem', 'Havale / EFT'); await p.fill('#ksAciklama', 'Ebatlamacı'); await p.click('#ksKaydet'); await bekle(900);
    dogrula('Havaleyle ödenen gider nakdi düşürmez, toplam çıkana yazılır', (await metin('#ksBeklenen')) === '50.000 ₺' && (await metin('#ksCikan')) === '23.500 ₺', [await metin('#ksBeklenen'), await metin('#ksCikan')]);
    await p.click('[data-ks=cikti]'); await p.fill('#ksTutar', '250'); await p.click('#ksKaydet'); await bekle(300);
    dogrula('Ödeme yöntemi seçilmeden gider kaydolmaz', (await liste('giderler')).length === 2); await p.evaluate(() => DM.pencereKapat(true));
    await p.click('[data-ks=girdi]'); await p.fill('#ksAra', 'AÇILIŞ'); dogrula('Ödeyen müşteri kalan borcuyla listelenir', /47\.500 ₺/.test(await metin('#ksKim [data-ks=odeme]:visible')));
    await gorsel('kasa-para-girdi'); await p.click('#ksKim [data-ks=odeme]'); await p.waitForSelector('#payModalAmountInput', { state: 'visible' }); await p.fill('#payModalAmountInput', '47.500'); await p.selectOption('#payModalYontem', 'Nakit'); await p.click('#paymentModalOverlay .btn-primary'); await bekle(1500); await p.evaluate(() => closePaymentModal());
    dogrula('Kalan para alınınca borç biter, kasa artar', (await sip()).kalanNum === 0 && (await metin('#ksBeklenen')) === '97.500 ₺', await metin('#ksBeklenen'));
    await p.click('[data-ks=say]'); await p.fill('#ksSayilan', '97.400'); await p.click('#ksKaydet'); await p.waitForSelector('#ksSayim'); dogrula('Sayım farkı görünür', /Eksik 100 ₺/.test(await metin('#ksSayim')), await metin('#ksSayim'));
    dogrula('390 px: taşma yok', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('.main-content').scrollWidth <= innerWidth + 1)); await bekle(3300); await gorsel('gunluk-kasa');
    const d = await p.evaluate(() => { let l = [{ gun: '2027-01-04', yon: 1, tutar: 500, yontem: 'Nakit' }, { gun: '2027-01-05', yon: -1, tutar: 50, yontem: 'Nakit' }, { gun: '2027-01-03', yon: 1, tutar: 999, yontem: 'Nakit' }], a = { acilis: 100, acilisTarihi: '2027-01-04' };
      return [DM.kasaHesapla(l, a, '2027-01-06').devir, DM.kasaHesapla(l, Object.assign({ sayimlar: { '2027-01-04': { sayilan: 590 } } }, a), '2027-01-06').devir, DM.kasaHesapla(l, a, '2027-01-03').basladi]; });
    dogrula('Ertesi güne devir: sayımsız hesap, sayımlıysa sayılan tutar; açılıştan önceki para katılmaz', d.join() === '550,540,false', d);
    await p.evaluate(() => { aktifRol = 'personel'; }); dogrula('Personel menüsünde kasa yok', await p.evaluate(() => !ROLLER.personel.menuler.includes('kasaView')));
  }, { vp: { width: 390, height: 800 }, olcek: 2 });
  const js = hatalar.filter(x => !/net::|Failed to load/.test(x)); dogrula('Sayfa hatası yok', !js.length, js);
  console.log(`${gecen} geçti, ${kalan} kaldı`); process.exit(kalan ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
