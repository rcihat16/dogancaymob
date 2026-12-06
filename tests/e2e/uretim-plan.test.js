const run=require('./tarayici'); const seed=require('./ornek-veri'); const {yaz,iso}=require('./veri');
(async()=>{ await seed();
 const S=(id,m,d,m2,t,ek={})=>yaz('ortak_teklifler',id,Object.assign({musteri:m,durum:d,m2:String(m2),tahminiTeslimat:iso(t),mobilyaTuru:'gardırop',toplamNum:50000,odemeler:[{tutar:10000,tarih:'01.12.2026'}],telefon:'0532111223'+id.slice(-1),timestamp:new Date().toISOString()},ek));
 await S('O1','Ahmet','Onaylandı / İmalatta',8,5); await S('O2','Burcu','Kaparo Alındı',12,6); await S('O3','Cem','Kaparo Alındı',4,20,{uretimPlan:{oncelik:1}}); await S('O4','Deniz','Üretim Planlandı',20,4); await S('O5','Ece','Teklif Verildi',5,30);
 await yaz('ayarlar_ic','uretim',{gunlukKapasiteM2:4,calismaGunleri:[1,2,3,4,5,6],ustalar:['Mustafa','Ali'],montajPayiGun:1});
 const h=await run(async p=>{
  await p.goto('http://localhost:5599/panel.html'); await p.waitForTimeout(600);
  await p.fill('#loginUser','personel@x.com'); await p.fill('#loginPass','sifre1234'); await p.evaluate(()=>girisYap());
  await p.waitForFunction(()=>typeof aktifRol!=='undefined' && aktifRol==='personel',null,{timeout:15000});
  await p.evaluate(()=>switchTab('planView',null)); await p.waitForTimeout(1500);
  console.log('özet:', (await p.textContent('#upOzet')).replace(/\s+/g,' '));
  console.log('liste:', (await p.textContent('#upIcerik')).replace(/\s+/g,' ').slice(0,700));
  await p.evaluate(()=>DM.planDuzenle('O2')); await p.selectOption('#upUsta','Ali'); await p.fill('#upSure','2'); await p.evaluate(()=>DM.planKaydet('O2')); await p.waitForTimeout(1000);
  console.log('O2 sonrası:', await p.evaluate(()=>JSON.stringify(DM.siparis('O2').uretimPlan)+' '+DM.siparis('O2').durum));
  await p.evaluate(()=>DM.planGorunum('hafta')); await p.waitForTimeout(300); await p.screenshot({path:'/tmp/plan-hafta.png'});
  await p.evaluate(()=>DM.planGorunum('gun')); await p.waitForTimeout(300); console.log('gün:', (await p.textContent('#upIcerik')).replace(/\s+/g,' ').slice(0,300));
  // personel kapasite ayarını kaydetmeye çalışırsa kurallar reddetmeli
  const r=await p.evaluate(()=>db.collection('ayarlar_ic').doc('uretim').set({gunlukKapasiteM2:99},{merge:true}).then(()=>'yazdı').catch(e=>'reddedildi'));
  console.log('personel kapasite yazma:', r);
 });
 console.log('HATALAR', h.filter(x=>!/Failed to load resource|insufficient permissions|PERMISSION_DENIED/i.test(x)));
})();
