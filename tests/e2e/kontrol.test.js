const run=require('./tarayici'); const seed=require('./ornek-veri'); const {yaz,iso}=require('./veri');
(async()=>{ await seed();
 const S=(id,m,d,t,ek={})=>yaz('ortak_teklifler',id,Object.assign({musteri:m,durum:d,m2:'6',tahminiTeslimat:iso(t),mobilyaTuru:'gardırop',toplamNum:50000,odemeler:[{tutar:20000,tarih:new Date().toLocaleDateString('tr-TR')}],telefon:'0532111220'+id.slice(-1),timestamp:new Date().toISOString()},ek));
 await S('A1','Ahmet','Onaylandı / İmalatta',-2); await S('A2','Burcu','Montaja Hazır',3); await S('A3','Cem','Teklif Verildi',30,{odemeler:[]}); await S('A4','Deniz','Kaparo Alındı',10);
 await yaz('montajlar','A2',{tarih:iso(0),saat:'10:00',sorumlu:'Ali'});
 await yaz('adaylar','L1',{ad:'Aday X',asama:'Görüşüldü',sonrakiTarih:iso(-1),sonrakiAdim:'Ara',olusturma:new Date().toISOString()});
 await yaz('stok','S1',{ad:'MDF',miktar:2,minimum:10,birim:'tabaka'});
 const h=await run(async p=>{
  await p.goto('http://localhost:5599/panel.html'); await p.waitForTimeout(600);
  await p.fill('#loginUser','yonetici@x.com'); await p.fill('#loginPass','sifre1234'); await p.evaluate(()=>girisYap());
  await p.waitForFunction(()=>typeof aktifRol!=='undefined' && aktifRol==='yonetici',null,{timeout:15000}); await p.waitForTimeout(2500);
  console.log('ilk ekran:', await p.evaluate(()=>document.querySelector('.view-section.active').id));
  console.log('kartlar:', (await p.textContent('#kmKartlar')).replace(/\s+/g,' '));
  console.log('görevler:', (await p.textContent('#kmGorevler')).replace(/\s+/g,' '));
  console.log('alt menü:', await p.evaluate(()=>[...document.querySelectorAll('.bottom-nav-item')].filter(b=>b.style.display!=='none'&&!b.classList.contains('m-fazla')).map(b=>b.textContent.trim()).join(',')));
  await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(300); await p.screenshot({path:'/tmp/kontrol.png'});
 });
 console.log('HATALAR', h.filter(x=>!/Failed to load resource/i.test(x)));
})();
