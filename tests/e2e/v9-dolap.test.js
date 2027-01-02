// Dolap sihirbazı → panel köprüsü (emülatör + gerçek kurallar).
// firebase emulators:exec --only firestore,auth --project demo-dm "node tests/e2e/v9-dolap.test.js"   (EKRAN=klasör → görüntü kaydeder)
const run = require('./tarayici'), seed = require('./ornek-veri'), { yaz, iso } = require('./veri');
let gecen = 0, kalan = 0; const t = (ad, ok, ek) => { ok ? gecen++ : kalan++; console.log(`  ${ok ? '✓' : '✗'} ${ad}${ok ? '' : ' → ' + JSON.stringify(ek)}`); };
(async () => {
  await seed();
  await yaz('ortak_teklifler', 'T1', { musteri: 'Ayşe Yılmaz', durum: 'Onaylandı / İmalatta', mobilyaTuru: 'mutfak', toplamNum: 1000, m2: 4, odemeler: [], tahminiTeslimat: iso(20), timestamp: new Date().toISOString() });
  await yaz('bom', 'T1', { siparisId: 'T1', kaynak: 'elle', donanim: [], parcalar: [{ dolap: 'Elle dolap', bilesen: 'Gövde', ad: 'Yan', boy: 700, en: 500, adet: 2, kalinlik: 18, malzeme: 'Beyaz', bant: '1B', damar: '' }] });
  await yaz('ayarlar_gizli', 'maliyet', { kalemler: { tabaka_govde: 1234, mentese_samet: 11 }, yontem: 'detayli' });
  for (const rol of ['yonetici', 'personel']) {
    const hata = await run(async (p, ctx) => {
      console.log(rol);
      const s = await ctx.newPage(); await s.goto('http://localhost:5599/dolap.html');
      await s.click('[data-tip=alt]'); await s.click('[data-tip=gardirop]'); await s.click('[data-sek=liste]'); await s.check('[data-is=damarli]');
      await p.goto('http://localhost:5599/panel.html'); await p.waitForTimeout(500);
      await p.fill('#loginUser', rol + '@x.com'); await p.fill('#loginPass', 'sifre1234'); await p.evaluate(() => girisYap());
      await p.waitForFunction(r => typeof aktifRol !== 'undefined' && aktifRol === r, rol, { timeout: 15000 }); await p.waitForTimeout(2000);
      await p.evaluate(() => switchTab('dolapView', document.querySelector(`.sidebar [onclick*="'dolapView'"]`)));
      if (process.env.EKRAN) await p.screenshot({ path: process.env.EKRAN + '/dolap-panel.png' });
      t('Fiyat kopyalama yalnız yönetici / ortakta', (await p.locator('#dsFiyat').count()) === (rol === 'yonetici' ? 1 : 0));
      if (rol === 'yonetici') { await p.click('#dsFiyat'); await s.click('[data-sek=para]'); t('Panel fiyatı sihirbaza geldi', await s.inputValue('[data-f=tabaka_govde]') === '1.234'); }
      for (let i = 0; i < 2; i++) {          // ikinci ekleme aynı dolapları çoğaltmamalı
        await p.click('#dsEkle'); await p.waitForTimeout(1200);
        const b = await p.evaluate(() => DM.bomKayit('T1')), k = b.parcalar.find(x => x.dolap === 'Gardırop 1' && x.ad === 'Kapak');
        t(`Parçalar eklendi, eskiler duruyor (${i + 1})`, b.parcalar.filter(x => x.dolap === 'Elle dolap').length === 1 && b.parcalar.filter(x => x.dolap === 'Alt dolap 1' && x.ad === 'Yan').length === 1 && k && k.boy === 2196 && k.en === 446, b.parcalar);
        t('Ölçü listesi sekmesi açıldı', /Gardırop 1/.test(await p.textContent('#ebGovde')));
        t('Kesim planında damar plakanın uzun kenarında, sığıyor', await p.evaluate(() => { let l = DM.bomParcalari('T1').filter(x => /Kapak – Kapak/.test(x.name)), d = []; l.forEach(x => { for (let i = 0; i < x.qty; i++) d.push({ name: x.name, w: x.w, h: x.h, rotate: x.rotate }); }); return l.some(x => x.w === 2196 && !x.rotate) && !!enIyiKesimPlani(d, 2780, 2080, 4); }));
        await p.evaluate(() => { DM.pencereKapat(); switchTab('dolapView', document.querySelector(`.sidebar [onclick*="'dolapView'"]`)); });
      }
    });
    t('Konsol hatası yok', !hata.filter(h => !/ERR_FAILED|Failed to load resource|THREE/.test(h)).length, hata);
  }
  console.log(`${gecen} geçti, ${kalan} kaldı.`); process.exit(kalan ? 1 : 0);
})();
