// Emülatöre test kullanıcıları ve rolleri
module.exports=async function(){
 const base='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key';
 for (const r of ['yonetici','ortak','personel','atolye','izleyici']) {
  await fetch(base,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:r+'@x.com',password:'sifre1234',returnSecureToken:true})});
 }
 const fsb='http://127.0.0.1:8085/v1/projects/demo-dm/databases/(default)/documents';
 const H={'content-type':'application/json',Authorization:'Bearer owner'};
 for (const r of ['yonetici','ortak','personel','atolye','izleyici'])
  await fetch(`${fsb}/kullanicilar/${r}@x.com`,{method:'PATCH',headers:H,body:JSON.stringify({fields:{ad:{stringValue:r.toUpperCase()},rol:{stringValue:r},aktif:{booleanValue:true}}})});
};
