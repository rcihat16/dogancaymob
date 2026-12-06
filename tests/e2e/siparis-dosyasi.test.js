const run=require('./tarayici'); const seed=require('./ornek-veri'); const {yaz,iso}=require('./veri');
(async()=>{ await seed();
 await yaz('ortak_teklifler','Q1',{musteri:'İrem',durum:'Tasarım Hazırlanıyor',m2:'5',tahminiTeslimat:iso(20),mobilyaTuru:'gardırop',toplamNum:60000,odemeler:[],telefon:'05321112266',timestamp:'2026-12-03',
   inputState:{g_width:2.5,g_height:2.4,g_doors:4,g_drawers:2,g_material:'lake',g_ray:'r_tandem',g_back:'ark4',g_hinges:8,g_hinge_type:'samet',g_advance:0}});
 const h=await run(async (p,ctx)=>{
  // QR linkiyle açılış: önce giriş
  await p.goto('http://localhost:5599/panel.html?siparis=Q1'); await p.waitForTimeout(600);
  await p.fill('#loginUser','personel@x.com'); await p.fill('#loginPass','sifre1234'); await p.evaluate(()=>girisYap());
  await p.waitForFunction(()=>document.getElementById('sdGovde'),null,{timeout:15000});
  console.log('QR ile açıldı:', (await p.textContent('#sdGovde')).replace(/\s+/g,' ').slice(0,160));
  await p.evaluate(()=>DM.sdSekme('parca')); console.log('parça:', (await p.textContent('#sdGovde')).replace(/\s+/g,' ').slice(0,200));
  await p.evaluate(()=>DM.sdSekme('dosya'));
  await p.selectOption('#sdTur','render'); await p.fill('#sdAd','Gardırop render'); await p.fill('#sdUrl','https://drive.google.com/r1'); await p.evaluate(()=>DM.dosyaEkle()); await p.waitForTimeout(900);
  await p.selectOption('#sdTur','render'); await p.fill('#sdAd','Gardırop render'); await p.fill('#sdUrl','https://drive.google.com/r2'); await p.fill('#sdAciklama','Kulp değişti'); await p.evaluate(()=>DM.dosyaEkle()); await p.waitForTimeout(900);
  console.log('dosyalar:', (await p.textContent('#sdGovde')).replace(/\s+/g,' ').slice(-200));
  await p.evaluate(()=>DM.sdSekme('tasarim')); await p.evaluate(()=>document.querySelector('.sdRev').checked=true); await p.fill('#sdRevAciklama','İlk tasarım');
  await p.evaluate(()=>DM.revizyonGonder()); await p.waitForTimeout(1200);
  console.log('sipariş:', await p.evaluate(()=>JSON.stringify({r:DM.siparis('Q1').tasarim.revNo,d:DM.siparis('Q1').durum})));
  // müşteri: ayrı oturum, takip linki
  const m=await ctx.newPage(); m.on('dialog',d=>d.accept());
  await m.goto('http://localhost:5599/panel.html?takip=Q1'); await m.waitForTimeout(2500);
  console.log('müşteri görür:', (await m.textContent('#trackTasarimKart')).replace(/\s+/g,' ').slice(0,200));
  await m.fill('#trackTasarimNot','Kapaklar beyaz olsun'); await m.evaluate(()=>DM.takipTasarimYanit('Q1',1,'revizyon')); await m.waitForTimeout(1500);
  console.log('müşteri sonrası:', (await m.textContent('#trackTasarimDurum')).replace(/\s+/g,' '));
  // müşteri iç bilgilere ulaşamaz
  console.log('müşteri arşiv okuma:', await m.evaluate(()=>db.collection('proje_dosyalari').where('siparisId','==','Q1').get().then(()=>'OKUDU').catch(()=>'reddedildi')));
  await p.waitForTimeout(800); await p.evaluate(()=>DM.sdSekme('tasarim'));
  console.log('ekip görür:', (await p.textContent('#sdGovde')).replace(/\s+/g,' ').slice(0,220));
  await p.evaluate(()=>DM.sdSekme('qr')); console.log('qr svg:', await p.evaluate(()=>!!document.querySelector('#sdGovde svg')));
  await p.setViewportSize({width:390,height:844}); await p.evaluate(()=>DM.sdSekme('bilgi')); await p.waitForTimeout(200); await p.screenshot({path:'/tmp/dosya.png'});
  await m.setViewportSize({width:390,height:844}); await m.evaluate(()=>document.getElementById('trackTasarimKart').scrollIntoView()); await m.screenshot({path:'/tmp/musteri-onay.png'});
 });
 console.log('HATALAR', h.filter(x=>!/Failed to load resource|ERR_|three/i.test(x)));
})();
