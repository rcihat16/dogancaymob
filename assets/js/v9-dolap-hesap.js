// ============================================================================
// Dolap Sihirbazı – saf hesap (DOM ve Firebase kullanmaz). Tarayıcıda window.DS, Node'da require().
// Dolap ölçüsü → parça listesi, donanım, plaka sayısı, maliyet. Test: tests/unit/v9-dolap.test.js
// Ölçüler mm. Parçada "boy" damar yönüdür (kapakta ve yanda yükseklik); bant kodu nB nE (boy / en kenarı).
// Kurallar modül kütüphanesiyle (v4-hesap.js) aynıdır; gövde kalınlığı ve paylar ayarlanabilir.
// ============================================================================
(function (kok) {
  'use strict';
  const plan = typeof module !== 'undefined' && module.exports ? require('./kesim-hesap.js').enIyiKesimPlani : (a, b, c, d) => kok.enIyiKesimPlani(a, b, c, d);
  const S = {};
  const B = v => Math.floor(v + 1e-6);
  // alan: formda sorulan sayılar. raf: rafın derinlikten geri payı
  S.TIPLER = [
    { id: 'alt', ad: 'Alt dolap', std: { Y: 720, G: 600, D: 560, K: 2, R: 1 }, alan: ['K', 'R'], ustu: 'kusak', ark: 1, ayak: 1, raf: 40 },
    { id: 'cekmeceli', ad: 'Çekmeceli dolap', std: { Y: 720, G: 600, D: 560, C: 3 }, alan: ['C'], ustu: 'kusak', ark: 1, ayak: 1 },
    { id: 'evye', ad: 'Evye dolabı', std: { Y: 720, G: 800, D: 560, K: 2 }, alan: ['K'], ustu: 'kusak', ayak: 1 },
    { id: 'firin', ad: 'Fırın dolabı', std: { Y: 720, G: 600, D: 560 }, alan: [], ustu: 'kusak', ayak: 1 },
    { id: 'kose', ad: 'Köşe dolap', std: { Y: 720, G: 1000, D: 560, K: 1, R: 1 }, alan: ['R'], ustu: 'kusak', ark: 1, ayak: 1, raf: 40 },
    { id: 'ust', ad: 'Üst dolap', std: { Y: 720, G: 600, D: 320, K: 2, R: 1 }, alan: ['K', 'R'], ark: 1, aski: 1, raf: 20 },
    { id: 'boy', ad: 'Boy dolap', std: { Y: 2100, G: 600, D: 560, K: 1, R: 4 }, alan: ['K', 'R'], ark: 1, ayak: 1, raf: 40 },
    { id: 'gardirop', ad: 'Gardırop', std: { Y: 2300, G: 900, D: 600, K: 2, C: 2, R: 2, B: 0 }, alan: ['K', 'B', 'R', 'C'], baza: 1, ark: 1, raf: 40, boru: 1 },
    { id: 'raf', ad: 'Kitaplık / raf', std: { Y: 1800, G: 800, D: 300, R: 4, B: 0 }, alan: ['B', 'R'], ark: 1, raf: 10 },
    { id: 'banyo', ad: 'Banyo dolabı', std: { Y: 550, G: 800, D: 450, K: 2, R: 0 }, alan: ['K', 'R'], ustu: 'kusak', aski: 1, raf: 60 },
    { id: 'serbest', ad: 'Diğer (TV, vestiyer)', kisa: 'Dolap', std: { Y: 500, G: 1600, D: 400, K: 3, C: 0, R: 1, B: 2 }, alan: ['K', 'B', 'R', 'C'], ark: 1, raf: 20 }
  ];
  S.tip = id => S.TIPLER.find(t => t.id === id);
  S.ALANLAR = { Y: 'Boy (yükseklik)', G: 'En (genişlik)', D: 'Derinlik', K: 'Kapak sayısı', C: 'Çekmece sayısı', R: 'Raf sayısı', B: 'Ara dikme' };
  S.AYAR = { govdeKal: 18, kapakKal: 18, arkKal: 8, kapakBosluk: 2, kapakAra: 3, rayPay: 26, plakaBoy: 2800, plakaEn: 2100, kerf: 4, kenarPay: 10, bantFire: 10 };
  S.KAPAKLAR = [['ayni', 'Gövdeyle aynı malzeme'], ['mdf', 'MDF-Lam, farklı renk'], ['lake', 'Lake (ham MDF + boya)'], ['hazir', 'Hazır kapak (m² ile alınan)']];
  S.BANT = { '0': '-', '1B': '1 boy', '2B': '2 boy', '1E': '1 en', '2E': '2 en', '1B1E': '1 boy + 1 en', '2B1E': '2 boy + 1 en', '1B2E': '1 boy + 2 en', '2B2E': '4 kenar' };
  S.rayBoyu = D => [600, 550, 500, 450, 400, 350, 300, 250].find(x => x <= D - 30) || 0;
  S.mentese = boy => boy <= 900 ? 2 : boy <= 1600 ? 3 : boy <= 2000 ? 4 : 5;
  // "3.000" → 3000, "12,5" → 12.5, "12.5" → 12.5, boş → null, bozuk → null
  S.sayi = v => {
    let s = String(v == null ? '' : v).replace(/[₺\s]/g, ''); if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return /^\d+(\.\d+)?$/.test(s) ? +s : null;
  };

  // Dikmelerle ayrılan gözler: [{w, R, C, sabit}]. d.gozler[i] = {W, R, C} tek gözü değiştirir; W boşsa kalan genişlik eşit bölünür.
  // Elle ayarlanmayan gözde raf sayısı d.R; çekmeceler (d.C) ilk gözdedir.
  S.gozler = function (d, ic, t) {
    let T = S.tip(d.tip), n = k => T.alan.includes(k) ? Math.max(0, Math.round(+d[k] || 0)) : (T.std[k] || 0), dik = n('B'), l = [];
    for (let i = 0; i <= dik; i++) {
      let o = (dik && d.gozler && d.gozler[i]) || {}, v = (k, y) => o[k] == null || o[k] === '' ? y : Math.max(0, Math.round(+o[k] || 0));
      l.push({ R: v('R', n('R')), C: T.id === 'cekmeceli' ? 0 : v('C', i ? 0 : n('C')), W: v('W', 0) });
    }
    if (l.every(x => x.W)) l[dik].W = 0;      // en az bir göz kalanı alır
    let bosta = l.filter(x => !x.W).length, kalan = ic - dik * t - l.reduce((a, x) => a + x.W, 0);
    return l.map(x => ({ R: x.R, C: x.C, sabit: !!x.W, w: x.W || kalan / bosta }));
  };

  // Tek dolap. d: {tip, ad, Y, G, D, K, C, R, B, adet}; kapakTip bantı belirler (lake / hazır kapakta bant yok)
  S.dolap = function (d, kapakTip, ayar) {
    let a = Object.assign({}, S.AYAR, ayar), T = S.tip(d.tip), t = a.govdeKal, p = [], h = {}, u = [];
    let n = k => T.alan.includes(k) ? Math.max(0, Math.round(+d[k] || 0)) : (T.std[k] || 0);
    let Y = Math.round(+d.Y || 0), G = Math.round(+d.G || 0), D = Math.round(+d.D || 0), K = n('K'), C = n('C'), dik = n('B');
    const hata = m => u.push({ tur: 'hata', metin: m }), uyari = m => u.push({ tur: 'uyari', metin: m });
    const don = (ad, x) => { if (x > 0) h[ad] = (h[ad] || 0) + x; };
    const ekle = (bilesen, ad, boy, en, adet, grup, bant) => { if (!(adet > 0)) return; let x = p.find(y => y.ad === ad && y.boy === B(boy) && y.en === B(en) && y.grup === grup); if (x) x.adet += adet; else p.push({ bilesen, ad, boy: B(boy), en: B(en), adet, grup, kalinlik: grup === 'kapak' ? a.kapakKal : grup === 'ark' ? a.arkKal : t, bant }); };
    if (!(Y >= 200 && Y <= 3600 && G >= 150 && G <= 3600 && D >= 100 && D <= 1200)) {
      hata('Ölçüleri mm yazın: boy ve en 150–3600, derinlik 100–1200. Örnek: 60 cm için 600.');
      return { parcalar: [], donanim: {}, uyarilar: u };
    }
    let kBant = kapakTip === 'lake' || kapakTip === 'hazir' ? '0' : '2B2E', baz = T.baza ? 100 : 0, ic = G - 2 * t, icY = Y - 2 * t - baz;
    let bos = a.kapakBosluk * 2, gz = S.gozler(d, ic, t);
    // gövde
    ekle('Gövde', 'Yan', Y, D, 2, 'govde', T.id === 'banyo' ? '2B1E' : '1B');
    ekle('Gövde', 'Alt', ic, D, 1, 'govde', '1B');
    if (T.ustu === 'kusak') ekle('Gövde', 'Kuşak', ic, 100, 2, 'govde', '0'); else ekle('Gövde', 'Üst', ic, D, 1, 'govde', '1B');
    ekle('Gövde', 'Dikme', icY, D, dik, 'govde', '1B');
    if (baz) ekle('Baza', 'Baza', ic, 100, 2, 'govde', '1B');
    if (T.id === 'boy') ekle('Gövde', 'Sabit raf', ic, D - 20, 1, 'govde', '1B');
    if (T.id === 'firin') ekle('Gövde', 'Fırın rafı', ic, D - 50, 1, 'govde', '1B');
    if (gz.some(x => x.w < 100)) hata('Gözlerden biri ' + B(Math.min.apply(null, gz.map(x => x.w))) + ' mm kalıyor. Dikme sayısını ya da göz enlerini azaltın.');
    let rafli = gz.filter(x => x.R), genis = Math.max.apply(null, rafli.map(x => x.w).concat([0]));
    rafli.forEach(x => { ekle('Raf', 'Raf', x.w - 1, D - (T.raf || 20), x.R, 'govde', '1B'); don('Raf pimi', x.R * 4); });
    if (T.ark) {          // plakaya sığmayan arkalık dikey eklerle bölünür
      let kisa = Math.min(a.plakaBoy, a.plakaEn) - 2 * a.kenarPay, uzun = Math.max(a.plakaBoy, a.plakaEn) - 2 * a.kenarPay, ab = Y - 10 - baz, ae = G - 10;
      let sigar = Math.min(ab, ae) <= kisa && Math.max(ab, ae) <= uzun, bol = sigar ? 1 : Math.ceil(ae / (ab <= kisa ? uzun : kisa));
      ekle('Arkalık', 'Arkalık', ab, ae / bol, bol, 'ark', '0');
      if (bol > 1) uyari('Arkalık ' + bol + ' parçaya bölündü; ek yeri bir dikmeye gelsin, gerekirse dikme yerini ayarlayın.');
    }
    if (t <= 18 && genis > 900) uyari('Raf açıklığı ' + B(genis) + ' mm, raf sarkabilir. Ara dikme ekleyin.');
    // kapaklar
    const kapak = (ad, boy, en, adet) => {
      ekle('Kapak', ad, boy, en, adet, 'kapak', kBant); don('Menteşe', adet * S.mentese(boy)); don('Kulp', adet);
      if (en < 100) hata(ad + ' eni ' + B(en) + ' mm, çok dar. Kapak sayısını azaltın.');
      else if (en > 600) uyari(ad + ' eni ' + B(en) + ' mm. 600 mm üstü kapak sarkabilir, kapak sayısını artırın.');
      if (boy > 2200) uyari(ad + ' boyu ' + B(boy) + ' mm. Kapak düzeltici kullanın.');
    };
    if (T.id === 'kose') {
      if (G - D - bos < 100) hata('Köşe dolabın eni, derinlikten en az 110 mm büyük olmalı.');
      else { kapak('Kapak', Y - bos, G - D - bos, 1); ekle('Kapak', 'Kör panel', Y - bos, D - bos, 1, 'kapak', kBant === '0' ? '0' : '1B'); }
    } else if (K) {
      let en = (G - bos - (K - 1) * a.kapakAra) / K;
      if (T.id === 'boy') { let b = (Y - bos - a.kapakAra) / 2; kapak('Alt kapak', b, en, K); kapak('Üst kapak', b, en, K); } else kapak('Kapak', Y - bos - baz, en, K);
    }
    // çekmeceler
    const cekmece = (adet, onEn, onBoy, aciklik, kutu, grup) => {
      let ray = S.rayBoyu(D), w = aciklik - a.rayPay;
      if (!ray) return hata('Derinlik çekmece rayı için az; en az 280 mm olmalı.');
      if (onBoy < 120) return hata('Çekmece önü ' + B(onBoy) + ' mm kalıyor, çok küçük. Çekmece sayısını azaltın.');
      if (w - 2 * t < 100) return hata('Çekmece için göz çok dar.');
      ekle('Çekmece', 'Çekmece önü', onEn, onBoy, adet, grup, grup === 'kapak' ? kBant : '2B2E');
      ekle('Çekmece', 'Çekmece yanı', ray, kutu, adet * 2, 'govde', '1B');
      ekle('Çekmece', 'Çekmece iç ön / arka', w - 2 * t, kutu, adet * 2, 'govde', '1B');
      ekle('Çekmece', 'Çekmece tabanı', w - 10, ray - 10, adet, 'ark', '0');
      don('Çekmece rayı ' + ray / 10 + ' cm (takım)', adet);
    };
    if (T.id === 'cekmeceli') {
      if (!C) hata('Çekmece sayısını yazın.');
      else { let b = (Y - bos - (C - 1) * a.kapakAra) / C; cekmece(C, G - bos, b, ic, Math.min(250, b - 60), 'kapak'); don('Kulp', C); }
    } else if (T.id === 'firin') {
      let b = Y - 600 - bos;
      if (ic < 560) hata('Fırın için iç genişlik en az 560 mm olmalı.');
      if (b < 0) hata('Fırın dolabının boyu en az 620 mm olmalı.');
      else if (b < 120) { if (b >= 30) ekle('Kapak', 'Ön kapama', G - bos, b, 1, 'kapak', kBant); } else { cekmece(1, G - bos, b, ic, Math.min(250, b - 60), 'kapak'); don('Kulp', 1); }
    } else gz.forEach(x => {          // gözün içindeki çekmeceler; kapak varsa menteşe için 40 mm pay
      if (!x.C) return;
      let o = x.w - (K ? 40 : 0);
      if (x.C * 183 > icY) return hata('Bu boya ' + x.C + ' çekmece sığmaz.');
      cekmece(x.C, o - 4, 180, o, 140, K ? 'govde' : 'kapak'); if (!K) don('Kulp', x.C);
    });
    if (T.ayak) don('Ayarlı ayak', G > 900 ? 6 : 4);
    if (T.aski) don('Dolap askısı', 2);
    if (T.boru) don('Askı borusu (m)', ic / 1000);
    don('Gövde bağlantısı (minifix vb.)', 8 + dik * 4);
    // plakaya sığma
    let L = a.plakaBoy - 2 * a.kenarPay, W = a.plakaEn - 2 * a.kenarPay;
    p.forEach(x => {
      if (x.grup === 'kapak' && kapakTip === 'hazir') return;
      if (!(x.boy > 0 && x.en > 0)) hata(x.ad + ' ölçüsü sıfırın altına düşüyor.');
      else if (Math.max(x.boy, x.en) > Math.max(L, W) || Math.min(x.boy, x.en) > Math.min(L, W)) hata(x.ad + ' ' + x.boy + ' × ' + x.en + ' mm, plakadan büyük. Dolabı bölün.');
    });
    return { parcalar: p, donanim: h, uyarilar: u };
  };

  // Tüm iş. is: {dolaplar:[...], kapakTip, govdeRenk, kapakRenk, damarli}
  S.hesapla = function (is, ayar) {
    let a = Object.assign({}, S.AYAR, ayar), parcalar = [], donanim = {}, uyarilar = [], dolapAdet = 0;
    let malz = { govde: is.govdeRenk || 'Gövde', kapak: is.kapakTip === 'ayni' ? (is.govdeRenk || 'Gövde') : is.kapakTip === 'lake' ? 'Lake MDF' + (is.kapakRenk ? ' ' + is.kapakRenk : '') : is.kapakRenk || (is.kapakTip === 'hazir' ? 'Hazır kapak' : 'Kapak'), ark: 'Arkalık' };
    (is.dolaplar || []).forEach(d => {
      let r = S.dolap(d, is.kapakTip, a), n = Math.max(1, Math.round(+d.adet || 1)); dolapAdet += n;
      r.uyarilar.forEach(u => uyarilar.push({ tur: u.tur, metin: d.ad + ': ' + u.metin }));
      r.parcalar.forEach(p => parcalar.push(Object.assign({}, p, { dolap: d.ad, adet: p.adet * n, malzeme: malz[p.grup], damar: !!is.damarli && p.grup !== 'ark' && !(p.grup === 'kapak' && is.kapakTip === 'lake') })));
      Object.keys(r.donanim).forEach(k => donanim[k] = Math.round(((donanim[k] || 0) + r.donanim[k] * n) * 100) / 100);
    });
    let hatali = uyarilar.some(u => u.tur === 'hata');
    let alan = l => l.reduce((t, p) => t + p.boy * p.en * p.adet, 0) / 1e6;
    let bant = parcalar.reduce((t, p) => { let m = k => +((p.bant.match(new RegExp('(\\d)' + k)) || [0, 0])[1]); return t + (m('B') * p.boy + m('E') * p.en) * p.adet / 1000; }, 0);
    // plaka grupları: aynı malzeme + kalınlık birlikte kesilir
    let gruplar = {};
    if (!hatali) parcalar.forEach(p => {
      if (p.grup === 'kapak' && is.kapakTip === 'hazir') return;
      let tur = p.grup === 'kapak' && is.kapakTip === 'ayni' ? 'govde' : p.grup, k = tur + '|' + p.kalinlik;
      (gruplar[k] = gruplar[k] || { tur, kalinlik: p.kalinlik, malzeme: p.malzeme, parcalar: [] }).parcalar.push(p);
    });
    let L = a.plakaBoy - 2 * a.kenarPay, W = a.plakaEn - 2 * a.kenarPay;
    gruplar = Object.keys(gruplar).map(k => {
      let g = gruplar[k], duz = [];
      g.parcalar.forEach(p => { for (let i = 0; i < p.adet; i++) duz.push({ name: p.ad, w: p.boy, h: p.en, rotate: !p.damar }); });
      g.plakalar = plan(duz, L, W, a.kerf); g.m2 = alan(g.parcalar);
      if (!g.plakalar) { hatali = true; uyarilar.push({ tur: 'hata', metin: g.malzeme + ': damar yönü korunursa bir parça plakaya sığmıyor.' }); g.plakalar = []; }
      g.dolu = g.plakalar.length ? g.m2 / (g.plakalar.length * a.plakaBoy * a.plakaEn / 1e6) : 0;
      return g;
    });
    return { parcalar, donanim, uyarilar, hatali, gruplar, bantMt: bant * (1 + a.bantFire / 100), dolapAdet, kapakM2: alan(parcalar.filter(p => p.grup === 'kapak')), ayar: a };
  };

  // Aynı ölçüler tek satır
  S.birlestir = function (parcalar) {
    let m = {}, l = [];
    parcalar.forEach(p => {
      let k = [p.ad, p.boy, p.en, p.kalinlik, p.malzeme, p.bant, p.damar].join('|');
      if (!m[k]) l.push(m[k] = Object.assign({}, p, { adet: 0, dolaplar: [] }));
      m[k].adet += p.adet; if (!m[k].dolaplar.includes(p.dolap)) m[k].dolaplar.push(p.dolap);
    });
    return l.map(x => Object.assign(x, { dolap: x.dolaplar.join(', ') })).sort((x, y) => y.kalinlik - x.kalinlik || x.malzeme.localeCompare(y.malzeme, 'tr') || y.boy - x.boy || y.en - x.en);
  };

  S.FIYATLAR = [
    ['tabaka_govde', 'Gövde plakası', 'plaka'], ['tabaka_kapak', 'MDF-Lam kapak plakası (farklı renk)', 'plaka'], ['tabaka_lake', 'Lake için ham MDF plaka', 'plaka'], ['tabaka_ark', 'Arkalık plakası', 'plaka'],
    ['hazir_m2', 'Hazır kapak', 'm²'], ['boya_m2', 'Lake boya + CNC', 'm²'], ['kesim', 'Kesim ücreti', 'plaka'], ['bant_mt', 'Kenar bandı + bantlama', 'metre'],
    ['mentese', 'Menteşe', 'adet'], ['ray', 'Çekmece rayı', 'takım'], ['kulp', 'Kulp', 'adet'], ['ufak', 'Ufak hırdavat (vida, minifix, ayak, pim)', 'dolap'],
    ['iscilik', 'Atölye işçiliği', 'dolap'], ['montaj', 'Montaj', 'iş'], ['nakliye', 'Nakliye', 'iş']];
  // fiyat: {anahtar: sayı|null}. plakaHesap 'tam': açılan plakanın tamamı, 'alan': kullanılan alan + fire
  S.maliyet = function (r, is, fiyat) {
    let a = r.ayar, pl = a.plakaBoy * a.plakaEn / 1e6, fire = 1 + (is.fire == null ? 15 : +is.fire || 0) / 100;
    let q = {}, ek = (k, n) => q[k] = (q[k] || 0) + n, toplamPlaka = 0;
    r.gruplar.forEach(g => {
      let n = is.plakaHesap === 'alan' ? g.m2 * fire / pl : g.plakalar.length; toplamPlaka += n;
      ek(g.tur === 'govde' ? 'tabaka_govde' : g.tur === 'ark' ? 'tabaka_ark' : is.kapakTip === 'lake' ? 'tabaka_lake' : 'tabaka_kapak', n);
    });
    ek('kesim', toplamPlaka); ek('bant_mt', r.bantMt);
    if (is.kapakTip === 'hazir') ek('hazir_m2', r.kapakM2); if (is.kapakTip === 'lake') ek('boya_m2', r.kapakM2);
    Object.keys(r.donanim).forEach(k => { if (k === 'Menteşe') ek('mentese', r.donanim[k]); else if (/^Çekmece rayı/.test(k)) ek('ray', r.donanim[k]); else if (k === 'Kulp') ek('kulp', r.donanim[k]); });
    if (r.dolapAdet) { ek('ufak', r.dolapAdet); ek('iscilik', r.dolapAdet); ek('montaj', 1); ek('nakliye', 1); }
    let satirlar = S.FIYATLAR.filter(f => q[f[0]] > 0).map(([k, ad, birim]) => {
      let n = Math.round(q[k] * 100) / 100, f = typeof fiyat[k] === 'number' ? fiyat[k] : null;
      return { k, ad, birim, miktar: n, fiyat: f, tutar: f === null ? null : Math.round(n * f * 100) / 100 };
    });
    let ekstra = S.sayi(is.ekGider) || 0; if (ekstra) satirlar.push({ k: 'ek', ad: 'Diğer gider (tezgah, ayna vb.)', birim: 'iş', miktar: 1, fiyat: ekstra, tutar: ekstra });
    let toplam = satirlar.reduce((t, x) => t + (x.tutar || 0), 0), kar = S.sayi(is.kar);
    return { satirlar, toplam, eksik: satirlar.filter(x => x.fiyat === null).map(x => x.ad), satis: kar === null ? null : toplam * (1 + kar / 100) };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = S; else kok.DS = S;
})(typeof window !== 'undefined' ? window : this);
