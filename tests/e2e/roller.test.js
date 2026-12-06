// Her rol: giriş yap, izinli bütün ekranları gez, yetki hatası olmasın
const run=require('./tarayici'); const seed=require('./ornek-veri');
(async()=>{ await seed(); let sorun=0;
 for (const rol of ['yonetici','ortak','personel','atolye','izleyici']) {
  const h=await run(async p=>{
   await p.goto('http://localhost:5599/panel.html'); await p.waitForTimeout(600);
   await p.fill('#loginUser',rol+'@x.com'); await p.fill('#loginPass','sifre1234'); await p.evaluate(()=>girisYap());
   await p.waitForFunction(r=>typeof aktifRol!=='undefined' && aktifRol===r, rol, {timeout:15000});
   const menuler=await p.evaluate(()=>ROLLER[aktifRol].menuler);
   for (const m of menuler) { await p.evaluate(v=>switchTab(v,null), m); await p.waitForTimeout(350); }
   await p.waitForTimeout(1500);
   console.log(rol, 'ekranlar:', menuler.length);
  });
  const yetki=h.filter(x=>/permission|insufficient|izin/i.test(x)); const js=h.filter(x=>!/Failed to load resource/.test(x));
  if (js.length) { sorun++; console.log('  ', rol, 'HATA:', js.slice(0,6)); }
 }
 console.log(sorun? 'SORUN VAR':'tüm roller temiz');
})();
