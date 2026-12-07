// Kurumsal logo entegrasyonu testi: herkese açık sayfalar, panel (5 rol değil; yönetici + müşteri takip), favicon, PWA ikonları
// Çalıştırma: firebase emulators:exec --only firestore,auth --project demo-dm "node tests/e2e/logo.test.js"
const fs = require('fs'); const path = require('path');
const run = require('./tarayici'); const seed = require('./ornek-veri'); const { yaz } = require('./veri');
const KOK = path.join(__dirname, '..', '..');
let gecen = 0, kalan = 0;
const dogrula = (ad, k, ek) => { if (k) { gecen++; console.log('  ✓ ' + ad); } else { kalan++; console.log('  ✗ ' + ad + (ek ? ' → ' + ek : '')); } };
const NM = path.dirname(require.resolve('firebase/package.json')) + '/';
const OVERRIDE = `\n;(function(){const o=firebase.initializeApp.bind(firebase);firebase.initializeApp=function(c,n){const a=o(Object.assign({},c,{projectId:'demo-dm',apiKey:'demo-key'}),n);try{a.firestore().useEmulator('127.0.0.1',8085);}catch(e){}return a;};})();`;
// Bir öğenin arka plan görseli ya da <img> gerçekten yüklendi mi
const yuklendi = (p, sec) => p.evaluate(async s => {
  let e = document.querySelector(s); if (!e) return 'yok';
  if (e.tagName === 'IMG') { if (!e.complete) await new Promise(r => e.onload = r); return e.naturalWidth > 0 && e.getBoundingClientRect().width > 0 ? 'ok' : 'boş'; }
  let u = (getComputedStyle(e).backgroundImage.match(/url\("?([^")]+)/) || [])[1]; if (!u) return 'arka plan yok';
  let i = new Image(); i.src = u; await new Promise(r => { i.onload = r; i.onerror = r; });
  return i.naturalWidth > 0 && e.getBoundingClientRect().width > 0 ? 'ok' : 'yüklenmedi ' + u;
}, sec);

(async () => {
  await seed();
  await yaz('ortak_teklifler', 'L1', { musteri: 'Logo Müşterisi', durum: 'Kaparo Alındı', mobilyaTuru: 'mutfak', toplamNum: 1000, odemeler: [], telefon: '05321112233', timestamp: new Date().toISOString(), durumGecmisi: [] });
  // Dosyalar
  for (const f of ['assets/marka/logo-yatay.svg', 'assets/marka/logo-yatay-beyaz.svg', 'assets/marka/favicon.svg', 'favicon.ico', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png', 'assets/icon-180.png', 'assets/marka/sosyal-paylasim.png'])
    dogrula('Dosya var: ' + f, fs.existsSync(path.join(KOK, f)));
  const svg = fs.readFileSync(path.join(KOK, 'assets/marka/logo-yatay.svg'), 'utf8');
  dogrula('SVG: filtre, gölge, gradyan, gömülü görsel, yazı tipi yok', !/<filter|<linearGradient|<radialGradient|<image|<text|font-family/.test(svg));
  dogrula('SVG: erişilebilir başlık', /<title>Doğançay Mobilya<\/title>/.test(svg) && /role="img"/.test(svg));
  dogrula('SVG boyutu küçük (< 12 KB)', svg.length < 12000, svg.length);
  const man = JSON.parse(fs.readFileSync(path.join(KOK, 'manifest.webmanifest'), 'utf8'));
  dogrula('PWA manifest ikonları mevcut', man.icons.every(i => fs.existsSync(path.join(KOK, i.src))));
  const eski = fs.readdirSync(KOK).filter(f => f.endsWith('.html')).filter(f => /assets\/logo(-ikon|-yatay)?\.jpg/.test(fs.readFileSync(path.join(KOK, f), 'utf8')));
  dogrula('Hiçbir sayfa eski logo dosyasını kullanmıyor', !eski.length, eski.join(','));

  const sayfalar = fs.readdirSync(KOK).filter(f => f.endsWith('.html') && f !== 'panel.html');
  const h = await run(async (p, ctx) => {
    await ctx.route(/firebase-app-compat\.js/, r => r.fulfill({ body: fs.readFileSync(NM + 'firebase-app-compat.js', 'utf8') + OVERRIDE, contentType: 'application/javascript' }));
    for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
      await p.setViewportSize(vp);
      for (const s of sayfalar) {
        await p.goto('http://localhost:5599/' + s); await p.waitForTimeout(250);
        let a = await yuklendi(p, 'header .logo img'), f = await yuklendi(p, 'footer .footer-logo');
        let tasma = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
        let fav = await p.evaluate(() => [...document.querySelectorAll('link[rel=icon]')].map(l => l.getAttribute('href')).join(','));
        dogrula(`${s} (${vp.width}px): üst menü ve alt bilgi logosu, favicon, taşma yok`, a === 'ok' && f === 'ok' && !tasma && /favicon\.svg/.test(fav) && /favicon\.ico/.test(fav), `${a} ${f} taşma:${tasma} ${fav}`);
      }
      await p.goto('http://localhost:5599/index.html');
      if (vp.width === 390) await p.screenshot({ path: '/tmp/logo-index-tel.png', clip: { x: 0, y: 0, width: 390, height: 120 } });
      // Panel giriş ve müşteri takip ekranı
      await p.goto('http://localhost:5599/panel.html'); await p.waitForTimeout(600);
      dogrula(`Panel giriş ekranı logosu (${vp.width}px)`, await yuklendi(p, '#loginScreen .login-logo') === 'ok');
      await p.goto('http://localhost:5599/panel.html?takip=L1'); await p.waitForTimeout(2500);
      dogrula(`Müşteri takip ekranı logosu (${vp.width}px)`, await yuklendi(p, '#customerTrackingScreen .login-logo') === 'ok');
      if (vp.width === 390) await p.screenshot({ path: '/tmp/logo-takip-tel.png', clip: { x: 0, y: 0, width: 390, height: 160 } });
      // Yetkili paneli
      await p.goto('http://localhost:5599/panel.html'); await p.waitForTimeout(500);
      await p.fill('#loginUser', 'yonetici@x.com'); await p.fill('#loginPass', 'sifre1234'); await p.evaluate(() => girisYap());
      await p.waitForFunction(() => typeof aktifRol !== 'undefined' && aktifRol === 'yonetici', null, { timeout: 15000 }); await p.waitForTimeout(1500);
      if (vp.width === 390) {
        dogrula('Panel mobil üst çubuk logosu', await yuklendi(p, '.mobile-header .m-logo') === 'ok');
        await p.screenshot({ path: '/tmp/logo-panel-tel.png', clip: { x: 0, y: 0, width: 390, height: 120 } });
      } else {
        dogrula('Panel koyu yan menü beyaz logosu', await yuklendi(p, '.sidebar .brand-logo') === 'ok' && /beyaz/.test(await p.evaluate(() => getComputedStyle(document.querySelector('.brand-logo')).backgroundImage)));
        await p.screenshot({ path: '/tmp/logo-panel-mas.png', clip: { x: 0, y: 0, width: 400, height: 300 } });
      }
      await p.evaluate(() => cikisYap()); await p.waitForTimeout(1000);
    }
  });
  const hatalar = h.filter(x => !/Failed to load resource|net::ERR/i.test(x));
  dogrula('Sayfa hatası yok', !hatalar.length, hatalar.join(' | '));
  console.log(`\n${gecen} kontrol geçti, ${kalan} kaldı.`);
  process.exit(kalan ? 1 : 0);
})();
