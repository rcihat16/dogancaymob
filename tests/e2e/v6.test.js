// V6 hızlı teklif sihirbazı uçtan uca testi (Firebase emülatörü + gerçek SDK + güvenlik kuralları + Playwright)
// Çalıştırma: firebase emulators:exec --only firestore,auth --project demo-dm "node tests/e2e/v6.test.js"
const run = require('./tarayici'); const seed = require('./ornek-veri'); const { yaz } = require('./veri');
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
const yazGir = async (p, sec, v) => { await p.fill(sec, String(v)); await p.dispatchEvent(sec, 'input'); };
const MALIYET_ANAHTAR = /maliyet|kar\b|kâr|minFiyat|hedefFiyat|bilesen/i;

(async () => {
  await seed();
  await yaz('ayarlar', 'malzeme_fiyatlari', { lake: 5000, mdf: 3000, cam: 1500, ark4: 500, r_tele: 400, r_tandem: 1000, r_blum: 2000, samet: 100, blum: 200, montaj: 4000, kesim_m2: 300,
    tezgah_laminat: 1500, tezgah_ahsap: 3000, tezgah_granit: 6000, tezgah_cimstone: 7500, banyo_m2: 4500, kapaksiz: 6000, vestiyer_m2: 3600 });
  await yaz('ayarlar_gizli', 'fiyat_kurali', { hedefKar: 30, minKar: 15, fireYuzde: 5, beklenmeyenYuzde: 3, surum: 1, guncelleyen: 'yonetici@x.com' });
  await yaz('ayarlar_gizli', 'maliyet', { govde: 55, donanim: 70, mentese: 70, ekstra: 75, montaj: 60, yontem: 'detayli',
    kalemler: { tabaka_govde: 3000, tabaka_lake: 4000, tabaka_ark4: 600, bant_mt: 12, kesim_tabaka: 250, ray_tandem: 600, mentese_samet: 45, montaj_is: 1500 } });
  await yaz('bom', 'ELLE1', { siparisId: 'ELLE1', parcalar: [{ ad: 'Atölyenin elle girdiği parça', en: 100, boy: 100, adet: 1 }], donanim: [] });

  const h = await run(async (p) => {
    console.log('1) Yönetici: mutfak teklifi');
    await giris(p, 'yonetici@x.com');
    dogrula('Menüde Hızlı Teklif var', await p.isVisible('.sidebar [onclick*="hizliTeklifView"]'));
    await p.evaluate(() => switchTab('teklifView', null)); await p.waitForTimeout(300);
    dogrula('Klasik teklif ekranında "Hızlı teklif" kısayolu', await p.isVisible('#htKisayol'));
    await p.click('#htKisayol'); await p.waitForTimeout(500);
    dogrula('Sihirbaz açıldı, 4 mobilya türü', await p.isVisible('#hizliTeklifView') && (await p.$$('.ht-tur')).length === 4);
    await yazGir(p, '[data-g="alt"]', 340); await yazGir(p, '[data-g="ust"]', 260); await p.waitForTimeout(200);
    let sonuc = await p.textContent('#htSonuc');
    dogrula('Modüller yerleşti ve liste fiyatı çıktı', /Evye dolabı/.test(sonuc) && /Üst dolap/.test(sonuc) && /Liste fiyatı/.test(sonuc), sonuc.slice(0, 300));
    let r = await p.evaluate(() => { let y = DMH6.yerlesim('mutfak', { alt: 340, ust: 260 }); return DMH6.hesapla('mutfak', y, {}, dynamicPrices); });
    let fiyat0 = +(await p.inputValue('#htFiyat'));
    dogrula('Teklif fiyatı = fiyat listesiyle hesaplanan öneri', fiyat0 === r.onerilen && r.satis.tezgah === r.olcu.altM * 6000, fiyat0 + ' / ' + r.onerilen);
    let gizli = await p.textContent('#htGizli').catch(() => '');
    dogrula('Yönetici maliyet, minimum ve hedef fiyatı görür', /Tahmini maliyet/.test(gizli) && /Minimum \(%15\)/.test(gizli) && /Hedef \(%30\)/.test(gizli), gizli.slice(0, 200));
    await p.selectOption('#ht_kapak', 'mdf'); await p.waitForTimeout(200);
    let fiyatMdf = +(await p.inputValue('#htFiyat'));
    dogrula('Malzeme değişince fiyat yeniden hesaplanır', fiyatMdf < fiyat0, fiyatMdf + ' < ' + fiyat0);
    await p.selectOption('#ht_kapak', 'lake'); await p.waitForTimeout(200);
    dogrula('Diğer kapak seçenekleri listesi', /MDF Lam kapak/.test(await p.textContent('.ht-karsi')));
    await yazGir(p, '#htFiyat', 1000); await p.waitForTimeout(100);
    dogrula('Minimumun altındaki fiyat uyarısı', /Minimum fiyatın .* altında/.test(await p.textContent('#htGizli .ht-durum')));
    let hedef = await p.evaluate(() => { let y = DMH6.yerlesim('mutfak', { alt: 340, ust: 260 }); return DMH6.hesapla('mutfak', y, {}, dynamicPrices, { kalemler: maliyetOranlari.kalemler, oranlar: maliyetOranlari, kural: DM.fiyatKurali() }).maliyet.hedefFiyat; });
    await p.click('#htGizli button'); await p.waitForTimeout(200);
    let fHedef = +(await p.inputValue('#htFiyat'));
    dogrula('"Hedef fiyatı uygula" 100 ₺ yukarı yuvarlar', fHedef === Math.ceil(hedef / 100) * 100 && /Hedef kârın üzerinde/.test(await p.textContent('#htGizli .ht-durum')), fHedef + ' / ' + hedef);
    await p.fill('#htAd', ''); await p.click('#htKaydet'); await p.waitForTimeout(400);
    dogrula('Müşteri adı olmadan kaydedilmez', !(await belgeler('ortak_teklifler')).length);
    await p.fill('#htAd', 'Hızlı Mutfak Müşterisi'); await p.fill('#htTel', '05321234567');
    await p.click('#htKaydet'); await p.waitForTimeout(2000);
    let d = await bul('ortak_teklifler', 'musteri', 'Hızlı Mutfak Müşterisi'), sid = idAl(d);
    dogrula('Teklif kaydedildi (Teklif Verildi, tutar, tür)', d && alan(d, 'durum') === 'Teklif Verildi' && alan(d, 'toplamNum') === fHedef && alan(d, 'mobilyaTuru') === 'mutfak' && alan(d, 'kalanNum') === fHedef, d && JSON.stringify(d.fields).slice(0, 300));
    let hz = alan(d, 'inputState') || {};
    dogrula('Sihirbaz girdileri ve eski alanlar saklandı', hz.hizli && hz.hizli.tur === 'mutfak' && hz.hizli.girdi.alt === '340' && hz.k_lower_len === 3.4 && hz.hizli.moduller.length > 5, JSON.stringify(hz).slice(0, 300));
    dogrula('Müşteriye açık belgede maliyet / kâr yok', !MALIYET_ANAHTAR.test(JSON.stringify(d.fields).replace(/"kaynak"/g, '')) && /Hızlı teklif/.test(alan(d, 'detaylar')), alan(d, 'detaylar'));
    let tm = await oku('teklif_maliyet', sid);
    dogrula('Maliyet dökümü ayrı belgede (yönetici)', tm && alan(tm, 'satis') === fHedef && alan(tm, 'maliyet') > 0 && alan(tm, 'kaynak') === 'hizli_teklif' && Object.keys(alan(tm, 'detay')).some(k => /Levha/.test(k)), tm && JSON.stringify(tm.fields).slice(0, 300));
    let bom = await oku('bom', sid);
    dogrula('Parça listesi siparişin BOM\'una yazıldı', bom && alan(bom, 'parcalar').length === r.parcalar.length && alan(bom, 'kaynak') === 'hizli_teklif' && alan(bom, 'donanim').length > 0, bom && alan(bom, 'parcalar').length + ' / ' + r.parcalar.length);
    dogrula('Kayıt sonrası kısayollar (fiyat onayı dahil)', /teklif olarak kaydedildi/.test(await p.textContent('#htKayitSonuc')) && /Fiyatı onayla/.test(await p.textContent('#htKayitSonuc')));
    await p.click('#htKayitSonuc button:has-text("Fiyatı onayla")'); await p.waitForTimeout(1200);
    let lev = await p.inputValue('.fyB[data-k="levha"]').catch(() => '');
    dogrula('V5 fiyat onayı penceresi sihirbazın maliyetiyle doldu', +lev > 0 && +lev === (await p.evaluate(() => 0)) + Object.entries(alan(tm, 'detay')).filter(([k]) => /Levha/.test(k)).reduce((t, [, v]) => t + v, 0), lev);
    await p.evaluate(() => DM.pencereKapat(true));

    console.log('2) Düzenleme');
    await p.evaluate(id => teklifDuzenle(id), sid); await p.waitForTimeout(1500);
    dogrula('Sihirbazla kaydedilen teklif sihirbazda açılır', await p.isVisible('#hizliTeklifView') && /düzenliyorsunuz/.test(await p.textContent('#htGovde')) && await p.inputValue('[data-g="alt"]') === '340' && +(await p.inputValue('#htFiyat')) === fHedef);
    await yazGir(p, '#htFiyat', fHedef + 500); await p.fill('#htTel', '05329998877'); await p.click('#htKaydet'); await p.waitForTimeout(1800);
    let d2 = await oku('ortak_teklifler', sid);
    dogrula('Düzenleme aynı belgeyi günceller', alan(d2, 'toplamNum') === fHedef + 500 && alan(d2, 'telefon') === '05329998877' && (await belgeler('ortak_teklifler')).length === 1 && alan(await oku('teklif_maliyet', sid), 'satis') === fHedef + 500);
    await p.evaluate(() => DM.htYeni()); await p.waitForTimeout(200);

    console.log('3) Diğer türler ve mobil');
    await p.click('.ht-tur:has-text("Gardırop")'); await p.waitForTimeout(200);
    await yazGir(p, '[data-g="Y"]', 300); await p.waitForTimeout(200);
    dogrula('Üretilemeyen ölçüde hata ve kaydet kapalı', /kapak eğilir/.test(await p.textContent('#htSonuc')) && await p.isDisabled('#htKaydet'));
    await yazGir(p, '[data-g="Y"]', 230); await p.waitForTimeout(200);
    dogrula('Ölçü düzelince kaydet açılır', !(await p.isDisabled('#htKaydet')));
    for (const tur of ['Banyo dolabı', 'Raf / kitaplık']) { await p.click(`.ht-tur:has-text("${tur}")`); await p.waitForTimeout(200); }
    dogrula('Raf için kapak seçimi yok, fiyat çıkar', !(await p.isVisible('#ht_kapak')) && +(await p.inputValue('#htFiyat')) > 0);
    await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(300);
    dogrula('Telefonda sihirbaz taşmıyor', await tasmaYok(p));
    await p.setViewportSize({ width: 1280, height: 900 });
    await cikis(p);

    console.log('4) Personel');
    await giris(p, 'personel@x.com');
    await p.evaluate(() => switchTab('hizliTeklifView', null)); await p.waitForTimeout(400);
    await p.click('.ht-tur:has-text("Gardırop")'); await p.waitForTimeout(200);
    dogrula('Personel maliyet / minimum fiyat görmez', !(await p.$('#htGizli')) && !/maliyet|Minimum/i.test(await p.textContent('#htSonuc')));
    await p.fill('#htAd', 'Personel Gardırop'); await p.click('#htKaydet'); await p.waitForTimeout(2000);
    let pd = await bul('ortak_teklifler', 'musteri', 'Personel Gardırop'), pid = idAl(pd);
    dogrula('Personel teklif kaydeder (gardırop)', pd && alan(pd, 'mobilyaTuru') === 'gardırop' && alan(pd, 'toplamNum') > 0 && (alan(pd, 'inputState') || {}).g_width === 2.4, pd && JSON.stringify(pd.fields).slice(0, 400));
    dogrula('Personel kaydında maliyet belgesi yazılmaz', !(await oku('teklif_maliyet', pid)));
    dogrula('Personel kaydında da BOM yazılır', !!(await oku('bom', pid)));
    dogrula('Personel için fiyat onayı düğmesi yok', !/Fiyatı onayla/.test(await p.textContent('#htKayitSonuc')));
    let dg = await p.evaluate(() => db.collection('ortak_teklifler').doc('X').get().then(() => 'ok', e => e.code));
    dogrula('Personel kuralı: ayarlar_gizli okunamaz (maliyet istemciye gelmez)', await p.evaluate(() => db.collection('ayarlar_gizli').doc('maliyet').get().then(() => 'okudu', e => e.code)) === 'permission-denied' && dg === 'ok');
    await cikis(p);

    console.log('5) Atölye ve izleyici');
    for (const rol of ['atolye', 'izleyici']) {
      await giris(p, rol + '@x.com');
      dogrula(`${rol}: menüde Hızlı Teklif yok`, !(await p.isVisible('.sidebar [onclick*="hizliTeklifView"]')));
      await cikis(p);
    }

    console.log('6) Atölyenin elle girdiği BOM korunur');
    await yaz('ortak_teklifler', 'ELLE1', { musteri: 'Elle BOM', durum: 'Teklif Verildi', mobilyaTuru: 'mutfak', toplamNum: 1000, odemeler: [], inputState: { hizli: { surum: 1, tur: 'mutfak', girdi: { alt: 200, ust: 0, ustY: 72, evye: true, firin: false, cekmeceli: 0, boy: 0 }, secim: { kapak: 'mdf' } } } });
    await giris(p, 'yonetici@x.com');
    await p.evaluate(() => DM.htAc('ELLE1')); await p.waitForTimeout(1200);
    await p.click('#htKaydet'); await p.waitForTimeout(1800);
    let eb = await oku('bom', 'ELLE1');
    dogrula('Düzenlemede elle girilmiş BOM üzerine yazılmaz', alan(eb, 'parcalar').length === 1 && alan(await oku('ortak_teklifler', 'ELLE1'), 'toplamNum') === 1000);
    await cikis(p);
  });
  const hatalar = h.filter(x => !/Failed to load resource|net::ERR|permission|Missing or insufficient/i.test(x));
  dogrula('Sayfa hatası yok', !hatalar.length, hatalar.join(' | '));
  console.log(`\n${gecen} kontrol geçti, ${kalan} kaldı.`);
  process.exit(kalan ? 1 : 0);
})();
