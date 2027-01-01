// Gerçek Firebase SDK + emülatör ile panel uçtan uca testi
const {chromium}=require('playwright');const fs=require('fs');
const path=require('path'); const ROOT=path.join(__dirname,'..','..')+'/'; const NM=path.dirname(require.resolve('firebase/package.json'))+'/';
const inj=`<script>
(function(){const o=firebase.initializeApp.bind(firebase);
firebase.initializeApp=function(c,n){const a=o(Object.assign({},c,{projectId:'demo-dm',apiKey:'demo-key'}),n);
 try{a.firestore().useEmulator('127.0.0.1',8085);}catch(e){} try{a.auth().useEmulator('http://127.0.0.1:9099',{disableWarnings:true});}catch(e){} return a;};})();
</script>`;
module.exports=async function(fn,opt={}){
 const b=await chromium.launch({args:['--disable-features=BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,LocalNetworkAccessChecks,LocalNetworkAccessChecksWebRTC']});
 const ctx=await b.newContext({viewport:opt.vp||{width:1280,height:900},deviceScaleFactor:opt.olcek||1});
 await ctx.route('**/*',r=>{const u=r.request().url();
  let m=u.match(/gstatic\.com\/firebasejs\/[\d.]+\/(firebase-[a-z-]+\.js)/); if(m) return r.fulfill({body:fs.readFileSync(NM+m[1]),contentType:'application/javascript'});
  if(u.startsWith('http://localhost:5599/')){let f=ROOT+u.replace('http://localhost:5599/','').split('?')[0].split('#')[0]; if(!fs.existsSync(f)) return r.fulfill({status:404,body:''});
   let body=fs.readFileSync(f); if(f.endsWith('panel.html')) body=body.toString().replace('<script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-auth-compat.js"></script>', m0=>m0+inj);
   return r.fulfill({body,contentType:f.endsWith('.html')?'text/html':(f.endsWith('.js')?'application/javascript':(f.endsWith('.svg')?'image/svg+xml':undefined))});}
  if(u.startsWith('http://127.0.0.1')) return r.continue();
  return r.abort();});
 const p=await ctx.newPage(); const hatalar=[];
 p.on('pageerror',e=>hatalar.push(e.message)); p.on('console',m=>{if(m.type()==='error') hatalar.push('console: '+m.text().slice(0,200));});
 p.on('dialog',d=>{console.log('   [dialog]',d.message().slice(0,120)); d.accept();});
 try{ await fn(p,ctx); } finally { await b.close(); }
 return hatalar;
};
