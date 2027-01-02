// Telefon "Menü" sayfası testi. Emülatör gerekmez: node tests/e2e/menu.test.js   (EKRAN=klasör → görüntü kaydeder)
const run = require('./tarayici');
let kalan = 0;
const dogrula = (ad, kosul, ek) => { if (!kosul) kalan++; console.log(`  ${kosul ? '✓' : '✗'} ${ad}${kosul || !ek ? '' : ' → ' + ek}`); };
(async () => {
  for (const rol of ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici']) {
    await run(async p => {
      console.log(rol);
      await p.goto('http://localhost:5599/panel.html'); await p.waitForFunction(() => window.DM && DM.moduller.elleSiparisView);
      await p.evaluate(r => { auth.signOut = async () => {}; oturumAc(r, 'Deneme'); }, rol);
      await p.click('#mMenuBtn'); await p.waitForTimeout(400);
      const d = await p.evaluate(() => {
        const ad = l => [...document.querySelectorAll(l)].map(b => b.textContent.trim());
        const kutu = document.querySelector('.m-menu-panel');
        return { yetki: [...document.querySelectorAll('.sidebar .nav-item')].filter(b => b.style.display !== 'none').map(b => b.textContent.trim()),
          menu: ad('.m-menu-oge, .m-menu-satir'), onde: ad('.m-menu-oge'), grup: ad('.m-menu-grup-bas b'), sigar: document.getElementById('mMenuGruplar').getBoundingClientRect().bottom <= innerHeight, tasma: kutu.scrollWidth > kutu.clientWidth };
      });
      console.log(`   ${d.yetki.length} ekran, önde ${d.onde.length}, grup ${d.grup.length}`);
      dogrula('Role açık her ekran menüde tam bir kez', d.menu.length === d.yetki.length && d.yetki.every(x => d.menu.includes(x)), d.yetki.filter(x => !d.menu.includes(x)).join());
      dogrula('Gruplanmamış ekran yok', !d.grup.includes('Diğer'));
      dogrula('Bütün başlıklar kaydırmadan görünür, yana taşmaz', d.sigar && !d.tasma);
      if (process.env.EKRAN && rol === 'yonetici') await p.screenshot({ path: `${process.env.EKRAN}/menu-yeni.png` });
      const baslar = p.locator('.m-menu-grup-bas'); const n = await baslar.count(); let bozuk = [];
      for (let i = 0; i < n; i++) {
        const satir = p.locator('.m-menu-grup').nth(i).locator('.m-menu-satir');
        for (let j = 0, k = await satir.count(); j < k; j++) {
          if (!(await p.locator('#mMenuSayfa.acik').count())) await p.evaluate(() => mobilMenuAc());
          if (!(await p.locator('.m-menu-grup').nth(i).evaluate(g => g.classList.contains('acik')))) await baslar.nth(i).click();
          if (process.env.EKRAN && rol === 'yonetici' && i === 0 && j === 0) { await p.waitForTimeout(300); await p.screenshot({ path: `${process.env.EKRAN}/menu-yeni-grup-acik.png` }); }
          const ad = (await satir.nth(j).textContent()).trim(); await satir.nth(j).click();
          const ok = await p.evaluate(a => !document.querySelector('#mMenuSayfa.acik') && [...document.querySelectorAll('.sidebar .nav-item.active')].some(b => b.textContent.trim() === a), ad);
          if (!ok) bozuk.push(ad);
        }
      }
      dogrula('Gruptaki her satır kendi ekranını açar', !bozuk.length, bozuk.join());
      await p.evaluate(() => mobilMenuAc()); await p.click('.m-menu-oge >> nth=0');
      dogrula('Öndeki düğme ekranını açar', await p.evaluate(a => document.querySelector('.sidebar .nav-item.active').textContent.trim() === a, d.onde[0]));
    }, { vp: { width: 390, height: 720 }, olcek: 2 });
  }
  console.log(kalan ? `${kalan} kontrol KALDI` : 'Hepsi geçti'); process.exit(kalan ? 1 : 0);
})();
