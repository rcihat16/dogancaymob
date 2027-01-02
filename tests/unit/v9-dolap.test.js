// node tests/unit/v9-dolap.test.js
const S = require('../../assets/js/v9-dolap-hesap.js'), D4 = require('../../assets/js/v4-hesap.js'), D5 = require('../../assets/js/v5-hesap.js');
let g = 0, k = 0; const t = (ad, ok, ek) => { if (ok) g++; else { k++; console.log('  ✗', ad, JSON.stringify(ek) || ''); } };
const d = (tip, ek) => Object.assign({ tip, ad: 'D1', adet: 1 }, S.tip(tip).std, ek), par = (r, ad) => r.parcalar.find(p => p.ad === ad);
const o = p => p && [p.boy, p.en, p.adet].join('x');
// elle hesap: 720×600×560 alt dolap
let r = S.dolap(d('alt'), 'mdf');
t('Alt dolap elle hesap', o(par(r, 'Yan')) === '720x560x2' && o(par(r, 'Alt')) === '564x560x1' && o(par(r, 'Kuşak')) === '564x100x2' && o(par(r, 'Raf')) === '563x520x1' && o(par(r, 'Kapak')) === '716x296x2' && o(par(r, 'Arkalık')) === '710x590x1', r.parcalar);
t('Donanım', r.donanim['Menteşe'] === 4 && r.donanim.Kulp === 2 && r.donanim['Ayarlı ayak'] === 4, r.donanim);
r = S.dolap(d('cekmeceli'), 'mdf');
t('Çekmece elle hesap', o(par(r, 'Çekmece önü')) === '596x236x3' && o(par(r, 'Çekmece yanı')) === '500x176x6' && o(par(r, 'Çekmece iç ön / arka')) === '502x176x6' && o(par(r, 'Çekmece tabanı')) === '528x490x3', r.parcalar);
t('Çekmece kutusu + ray payı = iç genişlik', 502 + 36 + 26 === 564);
// modül kütüphanesiyle karşılaştırma (çekmecesiz tipler, alan eşit olmalı)
[['alt', 'alt_kapakli'], ['evye', 'evye'], ['ust', 'ust'], ['boy', 'boy'], ['raf', 'raf'], ['banyo', 'banyo_alt'], ['kose', 'kose']].forEach(([a, b]) => {
  let x = d(a), y = S.dolap(x, 'mdf').parcalar, z = D4.modulHesapla(b, x).parcalar, olc = l => l.flatMap(p => Array(p.adet).fill([Math.floor(Math.max(p.boy, p.en)), Math.floor(Math.min(p.boy, p.en))].join('x'))).sort().join();
  t('Kütüphaneyle aynı: ' + a, olc(y) === olc(z), [olc(y), olc(z)]);
});
r = S.dolap(d('gardirop', { B: 1, G: 1800, K: 4 }), 'mdf');
t('Dikmeli gardırop: gözler toplamı tutar', o(par(r, 'Dikme')) === '2164x600x1' && par(r, 'Raf').boy === 872 && par(r, 'Raf').adet === 4 && (872 + 1) * 2 + 18 === 1764, r.parcalar);
t('Gardırop iç çekmecesi göze sığar', par(r, 'Çekmece iç ön / arka').boy + 36 + 26 + 40 === 873);
let gg = S.dolap(d('gardirop', { B: 2, G: 2400, K: 4, gozler: [{ W: 500, R: 5, C: 0 }, { R: 0, C: 3 }, null] }), 'mdf'), rf = gg.parcalar.filter(p => p.ad === 'Raf');
t('Göz göz ayar: en, raf, çekmece', o(rf[0]) === '499x560x5' && o(rf[1]) === '913x560x2' && par(gg, 'Çekmece önü').adet === 3 && par(gg, 'Çekmece önü').boy === 870 && o(par(gg, 'Arkalık')) === '2190x1195x2' && 500 + 914 * 2 + 18 * 4 === 2400, gg);
t('Göz enleri sığmazsa hata', S.dolap(d('raf', { B: 1, gozler: [{ W: 900 }] }), 'mdf').uyarilar.some(u => u.tur === 'hata'));
t('16 mm gövde', o(par(S.dolap(d('alt'), 'mdf', { govdeKal: 16 }), 'Alt')) === '568x560x1');
t('Dar dolapta bant ön kenarda', (r = par(S.dolap(d('alt', { G: 300, K: 1 }), 'mdf'), 'Alt'), r.boy === 264 && r.bant === '1B'), r);
t('Lake kapakta bant yok', par(S.dolap(d('alt'), 'lake'), 'Kapak').bant === '0');
const h = (x) => S.dolap(x, 'mdf').uyarilar.some(u => u.tur === 'hata');
t('Hatalar', h(d('alt', { G: 60 })) && h(d('cekmeceli', { C: 8 })) && h(d('cekmeceli', { D: 250 })) && h(d('ust', { G: 2900 })) && h(d('kose', { G: 600 })) && h(d('firin', { G: 500 })) && h(d('gardirop', { C: 15 })));
S.TIPLER.forEach(x => { let s = S.dolap(d(x.id), 'mdf'); t('Standart ölçü hatasız: ' + x.id, !s.uyarilar.some(u => u.tur === 'hata') && s.parcalar.every(p => p.boy > 0 && p.en > 0 && D5.BANT_ADLARI[p.bant]), s.uyarilar); });
// iş
let is = { kapakTip: 'mdf', govdeRenk: 'Beyaz', kapakRenk: 'Meşe', damarli: true, dolaplar: [d('alt', { adet: 3 }), d('ust', { ad: 'D2' })], plakaHesap: 'tam', kar: '30', ekGider: '1.500' };
r = S.hesapla(is);
t('Adet çarpılır', r.parcalar.filter(p => p.ad === 'Yan' && p.dolap === 'D1')[0].adet === 6 && r.dolapAdet === 4);
let n = r.gruplar.reduce((a, x) => a + x.plakalar.reduce((b, y) => b + y.placed.length, 0), 0);
t('Her parça plakada bir kez', n === r.parcalar.reduce((a, p) => a + p.adet, 0), n);
t('Yerleşim: taşma, çakışma, damar dönmesi yok', r.gruplar.every(x => x.plakalar.every(y => y.placed.every((p, i) => p.x >= 0 && p.y >= 0 && p.x + p.w <= 2780 && p.y + p.h <= 2080 && !(x.tur !== 'ark' && p.rotated) && y.placed.every((q, j) => i >= j || p.x + p.w + 4 <= q.x || q.x + q.w + 4 <= p.x || p.y + p.h + 4 <= q.y || q.y + q.h + 4 <= p.y)))));
t('Birleştir adedi korur', S.birlestir(r.parcalar).reduce((a, p) => a + p.adet, 0) === n);
let m = S.maliyet(r, is, { tabaka_govde: 1000, bant_mt: 10 }), gp = r.gruplar.find(x => x.tur === 'govde').plakalar.length;
t('Maliyet toplamı ve eksikler', Math.abs(m.toplam - (gp * 1000 + Math.round(r.bantMt * 100) / 100 * 10 + 1500)) < .02 && m.eksik.includes('Menteşe') && Math.abs(m.satis - m.toplam * 1.3) < .01, m);
t('Fiyat 0 eksik sayılmaz', !S.maliyet(r, is, { montaj: 0 }).eksik.includes('Montaj'));
let tek = S.hesapla({ kapakTip: 'ayni', dolaplar: [d('alt')] }), al = S.maliyet(tek, { kapakTip: 'ayni', plakaHesap: 'alan', fire: 15 }, {}), gm = tek.parcalar.filter(p => p.grup !== 'ark').reduce((a, p) => a + p.boy * p.en * p.adet / 1e6, 0);
t('Alan hesabı + aynı malzemede tek grup', tek.gruplar.length === 2 && Math.abs(al.satirlar.find(x => x.k === 'tabaka_govde').miktar - gm * 1.15 / 5.88) < .01, al.satirlar);
t('Sayı okuma', S.sayi('3.000') === 3000 && S.sayi('12,5') === 12.5 && S.sayi('12.5') === 12.5 && S.sayi('1.250.000,50') === 1250000.5 && S.sayi('') === null && S.sayi('abc') === null && S.sayi('0') === 0);
const U = require('../../assets/js/v9-dolap-3b.js');
S.TIPLER.forEach(x => [true, false].forEach(ic => { let c = d(x.id), l = U.kutular(c, {}, ic); t('3B kutular dolabın içinde: ' + x.id, l.length > 4 && l.every(q => q.w > 0 && q.h > 0 && q.d > 0 && q.x >= 0 && q.y >= 0 && q.x + q.w <= c.G + .01 && q.y + q.h <= c.Y + .01 && q.z >= -8 && q.z + q.d <= c.D + 41), l); }));
let b = Date.now(); let bu = S.hesapla({ kapakTip: 'mdf', dolaplar: Array.from({ length: 25 }, (_, i) => d(i % 2 ? 'cekmeceli' : 'alt', { ad: 'x' + i, G: 400 + i * 13 })) });
console.log(`25 dolap, ${bu.parcalar.reduce((a, p) => a + p.adet, 0)} parça: ${Date.now() - b} ms`);
console.log(`${g} kontrol geçti, ${k} kaldı.`); process.exit(k ? 1 : 0);
