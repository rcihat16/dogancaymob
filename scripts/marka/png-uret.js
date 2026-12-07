// SVG logolardan PNG üretir (şeffaf arka plan). Kullanım: node scripts/marka/png-uret.js
// Gerekli: playwright (Chromium). Sonra favicon.ico için: python3 scripts/marka/ico-uret.py
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const KOK = path.resolve(__dirname, '..', '..');
const M = p => path.join(KOK, 'assets', 'marka', p);
const A = p => path.join(KOK, 'assets', p);

// [kaynak svg, çıktı, genişlik, yükseklik]
const IS = [
  ['logo-yatay.svg', M('logo-yatay.png'), 0, 240],
  ['logo-yatay-beyaz.svg', M('logo-yatay-beyaz.png'), 0, 240],
  ['logo-yatay-siyah.svg', M('logo-yatay-siyah.png'), 0, 240],
  ['logo-dikey.svg', M('logo-dikey.png'), 900, 0],
  ['logo-dikey-beyaz.svg', M('logo-dikey-beyaz.png'), 900, 0],
  ['sembol.svg', M('sembol.png'), 512, 512],
  ['sosyal-paylasim.svg', M('sosyal-paylasim.png'), 1200, 630],
  ['ikon.svg', A('icon-512.png'), 512, 512],
  ['ikon.svg', A('icon-192.png'), 192, 192],
  ['ikon.svg', A('icon-180.png'), 180, 180],
  ['ikon-maskable.svg', A('icon-maskable-512.png'), 512, 512],
  ['favicon.svg', M('favicon-16.png'), 16, 16],
  ['favicon.svg', M('favicon-32.png'), 32, 32],
  ['favicon.svg', M('favicon-48.png'), 48, 48],
];

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [svg, cikti, w0, h0] of IS) {
    const metin = fs.readFileSync(M(svg), 'utf8');
    const vb = metin.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
    const oran = vb[2] / vb[3];
    const w = Math.round(w0 || h0 * oran), h = Math.round(h0 || w0 / oran);
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<html><body style="margin:0;background:transparent">${metin.replace('<svg ', `<svg width="${w}" height="${h}" style="display:block" `)}</body></html>`);
    await p.screenshot({ path: cikti, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
    console.log(path.relative(KOK, cikti), w + '×' + h);
  }
  await b.close();
})();
