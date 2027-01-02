// ============================================================================
// Dolap Sihirbazı – ekran (dolap.html). Kayıt: yalnız bu tarayıcı (localStorage), sunucuya veri gitmez.
// dolap_isler: {sira, secili, isler:{id:{kod, ad, dolaplar, ...}}} · dolap_fiyat: {anahtar: sayı} · dolap_ayar: {...}
// Panel "Dolap Sihirbazı" ekranı (v9-dolap.js) bu kayıtları okuyup siparişin ölçü listesine ekler.
// ============================================================================
(function () {
  'use strict';
  const S = window.DS, $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const oku = (k, y) => { try { return JSON.parse(localStorage.getItem(k)) || y; } catch (e) { return y; } };
  let yazHata = false;
  const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { if (!yazHata) { yazHata = true; alert('Bu tarayıcı kayıt yapamıyor. Gizli pencerede olabilirsiniz; sayfayı kapatınca iş kaybolur.'); } } };
  const para = n => Math.round(n).toLocaleString('tr-TR') + ' ₺', sayiYaz = (n, b) => n.toLocaleString('tr-TR', { maximumFractionDigits: b == null ? 2 : b });
  const YENI = no => ({ kod: 'DS-' + no, ad: 'İş ' + no, dolaplar: [], kapakTip: 'mdf', govdeRenk: 'Beyaz MDF-Lam', kapakRenk: '', damarli: false, duvar: '', plakaHesap: 'tam', fire: 15, kar: '', ekGider: '' });
  let kayit = oku('dolap_isler', null), fiyat = oku('dolap_fiyat', {}), ayar = Object.assign({}, S.AYAR, oku('dolap_ayar', {}));
  if (!kayit || !kayit.isler || !kayit.isler[kayit.secili]) { let n = ((kayit && kayit.sira) || 0) + 1; kayit = { sira: n, secili: 'i' + n, isler: Object.assign({}, kayit && kayit.isler) }; kayit.isler['i' + n] = YENI(n); }
  let sek = 'ciz', secili = -1, goz = 0, icGoster = false, birlesik = true, geri = [], sonuc = null, surukle = null, uc = null, ucAcik = oku('dolap_3b', false);
  const is = () => kayit.isler[kayit.secili], dolap = () => is().dolaplar[secili];
  const hesap = () => sonuc || (sonuc = S.hesapla(is(), ayar));
  const kaydet = () => { sonuc = null; yaz('dolap_isler', kayit); };
  const aniSakla = () => { geri.push(JSON.stringify(is())); if (geri.length > 40) geri.shift(); $('geriAl').disabled = false; };

  // ------------------------------------------------------------------ çizim (SVG, mm ölçeğinde)
  const R = (x, y, w, h, f, ek) => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" fill="${f}" stroke="#5b5346" vector-effect="non-scaling-stroke" ${ek || ''}/>`;
  const C = (a, b, c, d, ek) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="#5b5346" vector-effect="non-scaling-stroke" ${ek || ''}/>`;
  const RENK = { govde: '#efe6d3', kapak: '#d9c29a', ic: '#fbf7ee', cek: '#cdb07d' };
  const nn = (d, k) => { let T = S.tip(d.tip); return T.alan.includes(k) ? Math.max(0, Math.round(+d[k] || 0)) : (T.std[k] || 0); };
  // Dolabın önden görünüşü; (x, y) sol üst köşe. ic: kapaksız iç görünüş
  function onden(d, x, y, ic, secGoz) {
    let T = S.tip(d.tip), G = +d.G || 0, Y = +d.Y || 0, t = ayar.govdeKal, baz = T.baza ? 100 : 0, s = R(x, y, G, Y, RENK.govde), K = nn(d, 'K'), c = nn(d, 'C');
    if (!(G > 0 && Y > 0)) return '';
    const kapak = (a, b, w, h, sol) => R(a, b, w, h, RENK.kapak) + C(sol ? a + w - 40 : a + 40, b + h / 2 - 60, sol ? a + w - 40 : a + 40, b + h / 2 + 60, 'stroke-width="2"');
    if (T.id === 'cekmeceli' || T.id === 'firin') {
      if (T.id === 'firin') { s += R(x + 20, y + 20, G - 40, 560, '#3a3d40') + R(x + 60, y + 150, G - 120, 330, '#74797d'); if (Y > 634) s += R(x + 2, y + 602, G - 4, Y - 604, RENK.kapak); return s; }
      let h = (Y - 4 - (c - 1) * 3) / (c || 1); for (let i = 0; i < c; i++) s += R(x + 2, y + 2 + i * (h + 3), G - 4, h, RENK.kapak) + C(x + G / 2 - 70, y + 42 + i * (h + 3), x + G / 2 + 70, y + 42 + i * (h + 3), 'stroke-width="2"');
      return s;
    }
    if (ic || !K) {
      let gz = S.gozler(d, G - 2 * t, t), a = x + t, icY = Y - 2 * t - baz;
      gz.forEach((g, i) => {
        s += R(a, y + t, g.w, icY, secGoz === i && gz.length > 1 ? '#fff0cc' : RENK.ic, secGoz == null ? '' : `class="goz" data-goz="${i}"`);
        let cy = Math.min(g.C * 183, icY); for (let j = 0; j < g.C; j++) s += R(a + 3, y + t + icY - (j + 1) * 183 + 3, g.w - 6, 177, RENK.cek, 'pointer-events="none"');
        let bos = icY - cy; if (T.id === 'boy') s += R(a, y + Y / 2 - 9, g.w, t, RENK.govde);
        for (let j = 1; j <= g.R; j++) s += R(a, y + t + bos * j / (g.R + (g.C ? 0 : 1)) - (g.C && j === g.R ? t : 0), g.w, t, RENK.govde, 'pointer-events="none"');
        if (T.boru) s += C(a, y + t + 70, a + g.w, y + t + 70, 'stroke-width="3" pointer-events="none"');
        a += g.w + t;
      });
    } else if (T.id === 'kose') { let w = G - (+d.D) - 4; s += R(x + 2, y + 2, +d.D - 4, Y - 4, '#e6d7b8') + kapak(x + +d.D + 2, y + 2, w, Y - 4); }
    else { let w = (G - 4 - (K - 1) * 3) / K; for (let i = 0; i < K; i++) { let a = x + 2 + i * (w + 3), sol = i % 2 === 0; if (T.id === 'boy') { let h = (Y - 7) / 2; s += kapak(a, y + 2, w, h, sol) + kapak(a, y + 5 + h, w, h, sol); } else s += kapak(a, y + 2, w, Y - 4 - baz, sol); } }
    if (baz) s += R(x, y + Y - baz, G, baz, RENK.govde);
    return s;
  }
  // Duvar yerleşimi: alt sıra zeminde, üst dolaplar 145 cm'den başlar ve boy dolapların önüne gelmez
  const UST_ALT = 1450;
  function yerlestir() {
    let x = 0, yer = [], uzun = [];
    is().dolaplar.forEach((d, i) => { if (d.tip === 'ust') return; let T = S.tip(d.tip), a = T.ayak ? 100 : d.tip === 'banyo' ? 300 : 0; for (let n = 0; n < (+d.adet || 1); n++) { yer.push({ i, x, alt: a }); if (a + +d.Y > UST_ALT - 50) uzun.push([x, x + +d.G]); x += +d.G || 0; } });
    let u = 0;
    is().dolaplar.forEach((d, i) => { if (d.tip !== 'ust') return; for (let n = 0; n < (+d.adet || 1); n++) { let c; while ((c = uzun.find(z => u < z[1] && u + +d.G > z[0]))) u = c[1]; yer.push({ i, x: u, alt: UST_ALT }); u += +d.G || 0; } });
    return { yer, altW: x, ustW: u };
  }
  function duvarCiz() {
    let k = $('duvar'); if (!k) return;
    let l = is().dolaplar, y = yerlestir(), duvar = S.sayi(is().duvar) || 0, W = Math.max(y.altW, y.ustW, duvar, 2400), H = Math.max(2400, ...y.yer.map(p => p.alt + (+l[p.i].Y || 0)));
    let px = Math.max((W + 200) / (k.clientWidth || 800), (H + 420) / (k.clientHeight || 400)), f = 12.5 * px;
    let s = C(-60, H, W + 60, H, 'stroke-width="3"'), tut = '';
    if (duvar) s += `<rect x="0" y="0" width="${duvar}" height="${H}" fill="none" stroke="#9a9488" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/>`;
    y.yer.forEach(p => {
      let d = l[p.i], ust = H - p.alt - d.Y, T = S.tip(d.tip), sec = p.i === secili;
      s += `<g class="dolap" data-i="${p.i}">` + onden(d, p.x, ust, icGoster);
      if (T.ayak) s += R(p.x + 20, H - 100, d.G - 40, 100, '#b9b2a3');
      if (sec) s += `<rect x="${p.x}" y="${ust}" width="${d.G}" height="${d.Y}" fill="none" stroke="#b4501e" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
      if (+d.G > f * 3) s += `<text x="${p.x + d.G / 2}" y="${ust - f * .4}" text-anchor="middle" font-size="${f}" ${sec ? 'font-weight="700"' : ''}>${esc(d.G)}</text>`;
      s += '</g>';
      if (sec) tut = `<rect class="tut" data-tut="${p.i}" x="${p.x + +d.G - 9 * px}" y="${ust + d.Y / 2 - 22 * px}" width="${18 * px}" height="${44 * px}" rx="${4 * px}" fill="#b4501e"/>`;
    });
    if (uc) uc.yukle(y.yer.map(p => { let d = l[p.i], T = S.tip(d.tip), k = DS3.kutular(d, ayar, icGoster); if (T.ayak) k.push({ x: 20, y: -100, z: 30, w: d.G - 40, h: 100, d: Math.max(10, d.D - 90), renk: [.7, .67, .62] }); return { i: p.i, x: p.x, alt: p.alt, sec: p.i === secili, kutular: k, G: +d.G, Y: +d.Y, D: +d.D }; }), { en: W, boy: H });
    if (!l.length) s += `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="${16 * px}">Soldan bir dolap seçin, buraya eklenir.</text>`;
    let yazi = `Alt sıra ${sayiYaz(y.altW)} mm` + (y.ustW ? ` · Üst sıra ${sayiYaz(y.ustW)} mm` : '');
    if (duvar) { let en = Math.max(y.altW, y.ustW); yazi += en > duvar ? ` · Duvardan ${sayiYaz(en - duvar)} mm taşıyor!` : ` · Duvarda boş kalan ${sayiYaz(duvar - y.altW)} mm`; }
    $('duvarYazi').textContent = yazi;
    k.setAttribute('viewBox', `-100 -${f * 2} ${W + 200} ${H + f * 3}`); k.innerHTML = s + tut; k.dataset.olcek = px;
  }
  function tekCiz() {
    let k = $('tek'), d = dolap(); if (!k || !d) return;
    let G = +d.G || 1, Y = +d.Y || 1, D = Math.min(+d.D || 0, 1200), e = D * .35, px = Math.max((G + e + 40) / 290, (Y + e + 40) / 200), f = 12 * px;
    let pol = p => `<polygon points="${p}" fill="#ddd0b4" stroke="#5b5346" vector-effect="non-scaling-stroke"/>`;
    k.innerHTML = `<svg viewBox="${-f * 3.2} ${-e - f} ${G + e + f * 6} ${Y + e + f * 3}" role="img" aria-label="${esc(d.ad)} çizimi">` + pol(`0,0 ${e},${-e} ${G + e},${-e} ${G},0`) + pol(`${G},0 ${G + e},${-e} ${G + e},${Y - e} ${G},${Y}`) + onden(d, 0, 0, true, goz) +
      `<text x="${G / 2}" y="${Y + f * 1.3}" text-anchor="middle" font-size="${f}">En ${esc(d.G)}</text><text transform="translate(${-f * .6} ${Y / 2}) rotate(-90)" text-anchor="middle" font-size="${f}">Boy ${esc(d.Y)}</text><text x="${G + e * .5 + f * .5}" y="${Y - e * .5 + f}" font-size="${f}">D ${esc(d.D)}</text></svg>`;
  }
  const uyariHtml = l => l.map(u => `<div class="uy ${u.tur === 'hata' ? 'hata' : ''}">${u.tur === 'hata' ? 'Hata: ' : 'Dikkat: '}${esc(u.metin)}</div>`).join('');
  function uyariCiz() { let k = $('uyarilar'), d = dolap(); if (k) k.innerHTML = d ? uyariHtml(S.dolap(d, is().kapakTip, ayar).uyarilar) : ''; }

  // ------------------------------------------------------------------ sekme 1: çizim
  const inp = (k, v, ad, ek) => `<label ${ek || ''}>${ad}<input type="text" inputmode="numeric" data-d="${k}" value="${esc(v)}"></label>`;
  function ozellikCiz() {
    let k = $('ozellik'); if (!k) return; let d = dolap();
    if (!d) { k.innerHTML = '<h2>Dolap özellikleri</h2><p class="not">Değiştirmek için çizimde bir dolaba tıklayın.</p>'; return; }
    let T = S.tip(d.tip), gz = S.gozler(d, d.G - 2 * ayar.govdeKal, ayar.govdeKal); if (goz >= gz.length) goz = 0;
    let g = (d.gozler && d.gozler[goz]) || {}, cok = gz.length > 1;
    k.innerHTML = `<h2>${esc(T.ad)}</h2><div id="tek"></div><div class="alan" style="margin-top:8px"><label class="iki">Dolabın adı<input type="text" maxlength="40" data-d="ad" value="${esc(d.ad)}"></label>${inp('adet', d.adet, 'Kaç tane')}
      ${inp('Y', d.Y, 'Boy (mm)')}${inp('G', d.G, 'En (mm)')}${inp('D', d.D, 'Derinlik')}${T.alan.filter(a => !(cok && (a === 'R' || a === 'C'))).map(a => inp(a, d[a] || 0, S.ALANLAR[a])).join('')}</div>
      ${cok ? `<div class="goz-kutu"><b>${goz + 1}. göz</b> <span class="not">(çizimde göze tıklayın)</span><div class="alan" style="margin-top:6px"><label>Göz eni<input type="text" inputmode="numeric" data-g="W" placeholder="${Math.floor(gz[goz].w)}" value="${esc(g.W || '')}"></label><label>Raf<input type="text" inputmode="numeric" data-g="R" value="${gz[goz].R}"></label><label>Çekmece<input type="text" inputmode="numeric" data-g="C" value="${gz[goz].C}"></label></div></div>` : ''}
      <div id="uyarilar"></div><div class="arac" style="margin:10px 0 0"><button data-e="sol" aria-label="Sola taşı">◀</button><button data-e="sag" aria-label="Sağa taşı">▶</button><button data-e="kopya">Kopyala</button><button data-e="sil">Sil</button></div>`;
    tekCiz(); uyariCiz();
  }
  function gozEni() { let g = document.querySelector('[data-g=W]'), d = dolap(); if (g) g.placeholder = Math.floor(S.gozler(d, d.G - 2 * ayar.govdeKal, ayar.govdeKal)[goz].w); }
  const KUCUK = { alt: { G: 600 }, serbest: { G: 900 } };
  function cizSekme() {
    let i = is();
    uc = null;
    $('ana').innerHTML = `<div class="ciz"><div class="kart"><h2>Dolap ekle</h2><div class="tipler">${S.TIPLER.map(T => { let d = Object.assign({ tip: T.id }, T.std, KUCUK[T.id]); return `<button data-tip="${T.id}"><svg viewBox="-20 -20 ${d.G + 40} ${d.Y + 40}" aria-hidden="true">${onden(d, 0, 0, false)}</svg>${esc(T.ad)}</button>`; }).join('')}</div></div>
      <div class="kart"><div class="arac"><label>Duvar eni (mm) <input type="text" inputmode="numeric" data-is="duvar" value="${esc(i.duvar)}" placeholder="boş"></label><label><input type="checkbox" id="icGoster" ${icGoster ? 'checked' : ''}> Dolapların içini göster</label><span class="bos"></span><button data-e="onden" aria-pressed="${!ucAcik}">Önden</button><button data-e="ucboyut" aria-pressed="${!!ucAcik}">3B</button></div>
      <svg id="duvar" role="group" aria-label="Duvar görünüşü"></svg>${ucAcik ? '<canvas id="tuval" role="img" aria-label="3B görünüm"></canvas><div class="arac" style="margin:8px 0 0"><button data-e="ucSol">⟲ Çevir</button><button data-e="ucSag">Çevir ⟳</button><button data-e="ucYakin">Yakınlaş</button><button data-e="ucUzak">Uzaklaş</button></div>' : ''}<p id="duvarYazi" style="margin:8px 0 0;font-weight:600"></p><p class="not" style="margin:4px 0 0">${ucAcik ? 'Sürükleyince döner, tekerlekle yakınlaşır. Dolaba tıklayınca seçilir. Bilgisayar yavaşlarsa Önden görünüşe geçin.' : 'Dolabı tutup sağa sola taşıyın. Turuncu tutamaçla enini değiştirin.'}</p></div>
      <div class="kart" id="ozellik"></div></div>`;
    if (ucAcik) {
      uc = DS3.kur($('tuval'), i => { secili = i; goz = 0; duvarCiz(); ozellikCiz(); });
      if (uc) $('duvar').style.display = 'none'; else { ucAcik = false; cizSekme(); alert('Bu tarayıcı 3B çizemiyor, önden görünüşle devam edebilirsiniz.'); return; }
    }
    duvarCiz(); ozellikCiz();
  }
  const ILK = { K: 4, C: 6, R: 12, B: 8 };     // sayı alanlarının üst sınırı
  function deger(k, v) { if (k === 'ad') return v; let n = Math.round(S.sayi(v) || 0); return k === 'adet' ? Math.min(50, Math.max(1, n)) : ILK[k] ? Math.min(ILK[k], n) : Math.min(9999, n); }
  const hepsiniCiz = () => { kaydet(); duvarCiz(); ozellikCiz(); };
  function yeniAd(T) { let n = 1, a = T.kisa || T.ad, l = is().dolaplar.map(d => d.ad); while (l.includes(a + ' ' + n)) n++; return a + ' ' + n; }
  function tasi(i, j) { let l = is().dolaplar; if (j < 0 || j >= l.length || i === j) return; l.splice(j, 0, l.splice(i, 1)[0]); secili = j; }
  const ustMu = d => d.tip === 'ust';
  function komsu(i, yon) { let l = is().dolaplar; for (let j = i + yon; j >= 0 && j < l.length; j += yon) if (ustMu(l[j]) === ustMu(l[i])) return j; return -1; }

  // ------------------------------------------------------------------ sekme 2: kesim listesi
  const malzemeForm = () => { let i = is(); return `<div class="kart"><h2>Malzeme</h2><div class="alan" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr))"><label>Gövde rengi / malzemesi<input type="text" maxlength="40" data-is="govdeRenk" value="${esc(i.govdeRenk)}"></label>
    <label>Kapak<select data-is="kapakTip">${S.KAPAKLAR.map(x => `<option value="${x[0]}" ${x[0] === i.kapakTip ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></label>${i.kapakTip === 'ayni' ? '' : `<label>Kapak rengi<input type="text" maxlength="40" data-is="kapakRenk" value="${esc(i.kapakRenk)}"></label>`}
    <label class="tik" style="display:flex"><input type="checkbox" data-is="damarli" ${i.damarli ? 'checked' : ''}> Ağaç desenli (damar boyuna kalsın)</label></div></div>`; };
  const BASLIK = ['Dolap', 'Parça', 'Boy', 'En', 'Adet', 'Kalınlık', 'Malzeme', 'Kenar bandı', 'Damar'];
  const satirlar = () => (birlesik ? S.birlestir(hesap().parcalar) : hesap().parcalar).map(p => [p.dolap, p.ad, p.boy, p.en, p.adet, p.kalinlik, p.malzeme, S.BANT[p.bant] || p.bant, p.damar ? 'Boyuna' : '-']);
  const tablo = () => `<table><thead><tr>${BASLIK.map((b, i) => `<th class="${i > 1 && i < 6 ? 's' : ''}">${b}</th>`).join('')}</tr></thead><tbody>${satirlar().map(r => `<tr>${r.map((x, i) => `<td class="${i > 1 && i < 6 ? 's' : ''}">${i === 2 || i === 3 ? '<b>' + x + '</b>' : esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const plakalar = r => r.gruplar.map(g => `<h2>${esc(g.malzeme)} ${g.kalinlik} mm <small>${g.plakalar.length} plaka · %${Math.round(g.dolu * 100)} dolu</small></h2>` + g.plakalar.map((p, i) => `<div class="plaka">${i + 1}. plaka<svg viewBox="0 0 ${ayar.plakaBoy} ${ayar.plakaEn}">${p.placed.map(q => { let x = q.x + ayar.kenarPay, y = q.y + ayar.kenarPay, f = Math.min(70, q.h * .6, q.w / 6), dik = q.h > q.w && q.w < 400, ff = dik ? Math.min(70, q.w * .6, q.h / 6) : f;
    return R(x, y, q.w, q.h, '#fff') + `<text transform="translate(${x + q.w / 2} ${y + q.h / 2}) ${dik ? 'rotate(-90)' : ''}" dy=".35em" text-anchor="middle" font-size="${ff}">${q.rotated ? q.h + '×' + q.w : q.w + '×' + q.h}</text>`; }).join('')}</svg></div>`).join('')).join('');
  const donanimHtml = r => Object.keys(r.donanim).map(k => `<tr><td>${esc(k)}</td><td class="s">${sayiYaz(r.donanim[k])}</td></tr>`).join('');
  const bosMu = () => is().dolaplar.length ? '' : '<div class="kart">Önce 1. Çizim sekmesinden dolap ekleyin.</div>';
  function listeSekme() {
    let r = hesap(), n = r.parcalar.reduce((t, p) => t + p.adet, 0);
    $('ana').innerHTML = bosMu() || malzemeForm() + uyariHtml(r.uyarilar) + `<div class="kart"><h2>Kesim listesi <small>${n} parça · ölçüler mm, önce boy sonra en</small></h2><div class="arac"><button class="koyu" data-e="yazdir" ${r.hatali ? 'disabled' : ''}>Yazdır / PDF</button><button data-e="csv" ${r.hatali ? 'disabled' : ''}>Excel indir</button><label><input type="checkbox" id="birlesik" ${birlesik ? 'checked' : ''}> Aynı ölçüleri birleştir</label></div><div class="kaydir" id="tablo">${tablo()}</div>
      <p class="not">Ölçüler bitmiş parça ölçüsüdür, bant kalınlığı düşülmemiştir.</p></div><div class="kart"><h2>Donanım</h2><table style="max-width:420px">${donanimHtml(r)}</table></div>${r.hatali ? '' : `<details class="kart"><summary><b>Plaka kesim planı</b> (${r.gruplar.reduce((t, g) => t + g.plakalar.length, 0)} plaka)</summary><div id="planlar"></div></details>`}`;
    let d = document.querySelector('details'); if (d) d.addEventListener('toggle', () => { if (d.open && !$('planlar').innerHTML) $('planlar').innerHTML = plakalar(r); });
  }
  const isBaslik = () => `<h1>Kesim listesi</h1><div>İş no: <b>${esc(is().kod)}</b> · ${new Date().toLocaleDateString('tr-TR')} · ${hesap().parcalar.reduce((t, p) => t + p.adet, 0)} parça · Ölçüler mm, bitmiş ölçü</div><br>`;   // müşteri adı ve fiyat çıktıya yazılmaz
  function yazdir() { $('cikti').innerHTML = isBaslik() + tablo() + '<br><h2>Donanım</h2><table>' + donanimHtml(hesap()) + '</table><br>' + plakalar(hesap()); window.print(); }
  function csv() {
    let h = x => { x = String(x); if (/^[=+\-@]/.test(x) && x !== '-') x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
    let b = new Blob(['\ufeff' + [BASLIK].concat(satirlar()).map(r => r.map(h).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = 'kesim-listesi-' + is().kod + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // ------------------------------------------------------------------ sekme 3: maliyet
  function ozetHtml() {
    let r = hesap(), m = S.maliyet(r, is(), fiyat);
    return { m, html: `<h2>Toplam maliyet</h2><div class="toplam">${para(m.toplam)}</div>${m.eksik.length ? `<div class="uy">Bu toplam eksik. Fiyatı yazılmamış: ${m.eksik.map(esc).join(', ')}. Ödemediğiniz kaleme 0 yazın.</div>` : ''}${m.satis === null ? '<p class="not">Satış fiyatını görmek için kâr yüzdesini yazın.</p>' : `<h2 style="margin-top:14px">Satış fiyatı</h2><div class="toplam">${para(m.satis)}</div><p class="not">Kâr ${para(m.satis - m.toplam)}. KDV eklenmedi.</p>`}` };
  }
  function paraSekme() {
    let r = hesap(), i = is(); if (bosMu()) { $('ana').innerHTML = bosMu(); return; }
    if (r.hatali) { $('ana').innerHTML = uyariHtml(r.uyarilar) + '<div class="kart">Hatalı ölçüyü 1. Çizim sekmesinde düzeltince maliyet çıkar.</div>'; return; }
    let o = ozetHtml();
    $('ana').innerHTML = `<div class="iki-s"><div class="kart"><h2>Maliyet kalemleri <small>birim fiyatı bir kez yazın, sonraki işlerde hazır gelir</small></h2><div class="kaydir"><table><thead><tr><th>Kalem</th><th class="s">Miktar</th><th class="s">Birim fiyat (₺)</th><th class="s">Tutar</th></tr></thead><tbody>${o.m.satirlar.map(x => `<tr><td>${esc(x.ad)}</td><td class="s">${sayiYaz(x.miktar)} ${x.birim}</td><td class="s">${x.k === 'ek' ? '' : `<input type="text" inputmode="decimal" data-f="${x.k}" aria-label="${esc(x.ad)} birim fiyatı" value="${x.fiyat === null ? '' : sayiYaz(x.fiyat)}" placeholder="yazın">`}</td><td class="s" id="t_${x.k}">${x.tutar === null ? '-' : para(x.tutar)}</td></tr>`).join('')}</tbody></table></div></div>
      <div><div class="kart" id="ozet">${o.html}</div><div class="kart"><div class="alan" style="grid-template-columns:1fr 1fr"><label>Kâr (maliyetin %'si)<input type="text" inputmode="decimal" data-is="kar" value="${esc(i.kar)}"></label><label>Diğer gider (₺)<input type="text" inputmode="decimal" data-is="ekGider" value="${esc(i.ekGider)}" placeholder="tezgah, ayna…"></label>
      <label class="tam">Plaka hesabı<select data-is="plakaHesap"><option value="tam">Açılan plakanın tamamı</option><option value="alan" ${i.plakaHesap === 'alan' ? 'selected' : ''}>Kullanılan kadar + fire</option></select></label>${i.plakaHesap === 'alan' ? `<label class="tam">Fire (%)<input type="text" inputmode="decimal" data-is="fire" value="${esc(i.fire)}"></label>` : ''}</div></div></div></div>`;
  }
  function paraYenile() { let o = ozetHtml(); $('ozet').innerHTML = o.html; o.m.satirlar.forEach(x => { let t = $('t_' + x.k); if (t) t.textContent = x.tutar === null ? '-' : para(x.tutar); }); }

  const AYARLAR = [['govdeKal', 'Gövde kalınlığı (mm)', 8, 40], ['kapakKal', 'Kapak kalınlığı (mm)', 8, 40], ['arkKal', 'Arkalık kalınlığı (mm)', 3, 18], ['kapakBosluk', 'Kapak kenar boşluğu, her yan (mm)', 0, 10], ['kapakAra', 'İki kapak arası (mm)', 0, 10], ['rayPay', 'Çekmece rayı payı, iki yan toplam (mm)', 0, 60],
    ['plakaBoy', 'Plaka boyu (mm)', 1000, 4200], ['plakaEn', 'Plaka eni (mm)', 1000, 4200], ['kerf', 'Testere payı (mm)', 0, 10], ['kenarPay', 'Plaka kenar temizleme (mm)', 0, 50], ['bantFire', 'Kenar bandı firesi (%)', 0, 50]];
  function ayarSekme() {
    $('ana').innerHTML = `<div class="kart" style="max-width:760px"><h2>Hesap ayarları <small>bütün işlerde geçerli</small></h2><div class="alan" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr))">${AYARLAR.map(x => `<label>${x[1]}<input type="text" inputmode="numeric" data-a="${x[0]}" value="${ayar[x[0]]}"></label>`).join('')}</div><p class="not">Alt ve üst parça yanların arasına girer. Arkalık arkadan çakılır. Çekmece rayının boyu derinliğe göre seçilir.</p><button data-e="ayarSifir">Başlangıç değerlerine dön</button></div>
      <div class="kart" style="max-width:760px"><h2>İş bilgisi</h2><div class="alan"><label class="iki">İşin adı<input type="text" maxlength="60" data-is="ad" value="${esc(is().ad)}"></label></div><p class="not">İşler yalnız bu bilgisayarın tarayıcısında durur. Yedek dosyasını ara sıra indirin.</p><div class="arac"><button data-e="yedek">Yedek indir</button><label class="tik">Yedekten yükle <input type="file" id="yedekYukle" accept=".json" style="padding-top:5px"></label></div></div>`;
  }

  // ------------------------------------------------------------------ genel
  const SEKMELER = { ciz: cizSekme, liste: listeSekme, para: paraSekme, ayar: ayarSekme };
  function isSecCiz() {
    $('isSec').innerHTML = Object.keys(kayit.isler).map(k => `<option value="${esc(k)}" ${k === kayit.secili ? 'selected' : ''}>${esc(kayit.isler[k].ad)} (${esc(kayit.isler[k].kod)})</option>`).join('');
  }
  function ciz() {
    document.querySelectorAll('[data-sek]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.sek === sek)));
    isSecCiz();
    $('geriAl').disabled = !geri.length; SEKMELER[sek]();
  }
  const EYLEM = {
    sol() { let j = komsu(secili, -1); if (j >= 0) { aniSakla(); tasi(secili, j); hepsiniCiz(); } }, sag() { let j = komsu(secili, 1); if (j >= 0) { aniSakla(); tasi(secili, j); hepsiniCiz(); } },
    kopya() { aniSakla(); let y = JSON.parse(JSON.stringify(dolap())); y.ad = yeniAd(S.tip(y.tip)); is().dolaplar.splice(++secili, 0, y); hepsiniCiz(); },
    sil() { aniSakla(); is().dolaplar.splice(secili, 1); secili = -1; hepsiniCiz(); },
    onden() { ucAcik = false; yaz('dolap_3b', false); cizSekme(); }, ucboyut() { ucAcik = true; yaz('dolap_3b', true); cizSekme(); },
    ucSol() { uc.don(-.3); }, ucSag() { uc.don(.3); }, ucYakin() { uc.yakin(.85); }, ucUzak() { uc.yakin(1.18); },
    yazdir, csv, ayarSifir() { ayar = Object.assign({}, S.AYAR); yaz('dolap_ayar', ayar); sonuc = null; ciz(); },
    yedek() { let a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ tur: 'dolap-sihirbazi', kayit, fiyat, ayar })], { type: 'application/json' })); a.download = 'dolap-sihirbazi-yedek.json'; a.click(); }
  };
  document.addEventListener('click', e => {
    let b = e.target.closest('button,[data-goz]'); if (!b) return; let v = b.dataset;
    if (v.sek) { sek = v.sek; ciz(); }
    else if (v.tip) { aniSakla(); let T = S.tip(v.tip); is().dolaplar.push(Object.assign({ tip: T.id, ad: yeniAd(T), adet: 1 }, T.std)); secili = is().dolaplar.length - 1; goz = 0; hepsiniCiz(); }
    else if (v.goz != null) { goz = +v.goz; ozellikCiz(); }
    else if (v.e) EYLEM[v.e]();
    else if (b.id === 'isYeni') { let n = ++kayit.sira; kayit.secili = 'i' + n; kayit.isler['i' + n] = YENI(n); geri = []; secili = -1; sek = 'ciz'; kaydet(); ciz(); }
    else if (b.id === 'isSil') { if (!confirm(is().ad + ' silinsin mi? Bu geri alınamaz.')) return; delete kayit.isler[kayit.secili]; let k = Object.keys(kayit.isler); if (!k.length) { let n = ++kayit.sira; kayit.isler['i' + n] = YENI(n); k = ['i' + n]; } kayit.secili = k[k.length - 1]; geri = []; secili = -1; kaydet(); ciz(); }
    else if (b.id === 'geriAl' && geri.length) { kayit.isler[kayit.secili] = JSON.parse(geri.pop()); if (secili >= is().dolaplar.length) secili = -1; kaydet(); ciz(); }
  });
  let odakAn = null;   // bir alana her girişte tek geri alma adımı
  document.addEventListener('focusin', e => { odakAn = e.target.matches('[data-d],[data-g],[data-is]') ? JSON.stringify(is()) : null; });
  document.addEventListener('input', e => {
    let t = e.target, v = t.dataset;
    if (odakAn && odakAn !== 'x' && (v.d || v.g || v.is)) { geri.push(odakAn); odakAn = null; $('geriAl').disabled = false; }
    if (v.d) { dolap()[v.d] = deger(v.d, t.value); kaydet(); duvarCiz();
      if (v.d === 'B') { ozellikCiz(); let y = document.querySelector('[data-d=B]'); y.focus(); y.setSelectionRange(9, 9); } else { tekCiz(); uyariCiz(); gozEni(); } }
    else if (v.g) { let d = dolap(); d.gozler = d.gozler || []; for (let i = 0; i <= goz; i++) d.gozler[i] = d.gozler[i] || {}; d.gozler[goz][v.g] = t.value.trim() === '' && v.g === 'W' ? '' : v.g === 'W' ? deger('W', t.value) : deger(v.g, t.value); kaydet(); duvarCiz(); tekCiz(); uyariCiz(); }
    else if (v.f) { let n = S.sayi(t.value); if (n === null) delete fiyat[v.f]; else fiyat[v.f] = n; yaz('dolap_fiyat', fiyat); paraYenile(); }
    else if (v.is && t.type === 'text') { is()[v.is] = t.value; kaydet(); if (v.is === 'duvar') duvarCiz(); else if (sek === 'para') paraYenile(); }
  });
  document.addEventListener('change', e => {
    let t = e.target, v = t.dataset;
    if (t.id === 'isSec') { kayit.secili = t.value; geri = []; secili = -1; kaydet(); ciz(); }
    else if (t.id === 'icGoster') { icGoster = t.checked; duvarCiz(); }
    else if (t.id === 'birlesik') { birlesik = t.checked; ciz(); }
    // panel burada yeniden çizilmez: alandan çıkarken basılan düğmenin tıklaması kaybolmasın
    else if (v.d === 'ad') { if (!t.value.trim()) { t.value = dolap().ad = yeniAd(S.tip(dolap().tip)); kaydet(); } }
    else if (v.d) t.value = dolap()[v.d];
    else if (v.g) t.value = v.g === 'W' ? dolap().gozler[goz].W || '' : dolap().gozler[goz][v.g];
    else if (v.is && t.type === 'text' && sek === 'liste') { $('tablo').innerHTML = tablo(); if ($('planlar') && $('planlar').innerHTML) $('planlar').innerHTML = plakalar(hesap()); }
    else if (v.is === 'ad') { if (!t.value.trim()) { t.value = is().ad = is().kod; kaydet(); } isSecCiz(); }
    else if (v.is && t.type === 'checkbox' || t.tagName === 'SELECT' && v.is) { is()[v.is] = t.type === 'checkbox' ? t.checked : t.value; kaydet(); ciz(); }
    else if (v.a) { let x = AYARLAR.find(y => y[0] === v.a), n = S.sayi(t.value); if (n !== null && n >= x[2] && n <= x[3]) { ayar[v.a] = n; yaz('dolap_ayar', ayar); sonuc = null; } else { t.value = ayar[v.a]; alert(x[1] + ': ' + x[2] + ' ile ' + x[3] + ' arasında olmalı.'); } }
    else if (t.id === 'yedekYukle' && t.files[0]) {
      let r = new FileReader(); r.onload = () => {
        let y = null; try { y = JSON.parse(r.result); } catch (x) { }
        let tamam = y && y.tur === 'dolap-sihirbazi' && y.kayit && y.kayit.isler && y.kayit.isler[y.kayit.secili] && Object.values(y.kayit.isler).every(i => Array.isArray(i.dolaplar) && i.dolaplar.every(d => S.tip(d.tip)));
        if (!tamam) { alert('Bu dosya dolap sihirbazı yedeği değil.'); return; } if (!confirm('Bu bilgisayardaki işlerin yerine yedekteki işler gelsin mi?')) return;
        kayit = y.kayit; fiyat = y.fiyat || {}; ayar = Object.assign({}, S.AYAR, y.ayar); yaz('dolap_fiyat', fiyat); yaz('dolap_ayar', ayar); geri = []; secili = -1; sek = 'ciz'; kaydet(); ciz();
      }; r.readAsText(t.files[0]);
    }
  });
  // sürükleme: dolabı sırada taşır ya da tutamaçla enini değiştirir
  let bekle = false;
  const sonra = f => { if (bekle) return; bekle = true; requestAnimationFrame(() => { bekle = false; f(); }); };
  document.addEventListener('pointerdown', e => {
    let t = e.target.closest('#duvar [data-tut]'), g = e.target.closest('#duvar [data-i]'); if (!t && !g) { if (e.target.id === 'duvar') { secili = -1; duvarCiz(); ozellikCiz(); } return; }
    if (e.button) return; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    let i = +(t ? t.dataset.tut : g.dataset.i);
    if (i !== secili) { secili = i; goz = 0; duvarCiz(); ozellikCiz(); }
    surukle = { en: !!t, x: e.clientX, G: +dolap().G, olcek: +$('duvar').dataset.olcek, an: JSON.stringify(is()), basladi: false }; if (t) e.preventDefault();
  });
  document.addEventListener('pointermove', e => {
    if (!surukle) return; let fark = (e.clientX - surukle.x) * surukle.olcek;
    if (!surukle.basladi) { if (Math.abs(e.clientX - surukle.x) < 6) return; surukle.basladi = true; geri.push(surukle.an); $('geriAl').disabled = false; }
    sonra(() => {
      if (!surukle) return;
      if (surukle.en) { dolap().G = Math.max(150, Math.min(3600, Math.round((surukle.G + fark) / 10) * 10)); duvarCiz(); tekCiz(); return; }
      let yon = fark > 0 ? 1 : -1, j = komsu(secili, yon); if (j < 0) return;
      let yol = is().dolaplar[j].G * is().dolaplar[j].adet; if (Math.abs(fark) > yol / 2 + 20) { tasi(secili, j); surukle.x += yon * yol / surukle.olcek; duvarCiz(); }
    });
  });
  const birak = () => { if (!surukle) return; let b = surukle.basladi; surukle = null; if (b) hepsiniCiz(); };
  document.addEventListener('pointerup', birak); document.addEventListener('pointercancel', birak);
  window.addEventListener('resize', () => sonra(() => { duvarCiz(); if (uc) uc.ciz(); }));
  // başka sekmede (panelden fiyat alma) değişen fiyatlar
  window.addEventListener('storage', e => { if (e.key === 'dolap_fiyat') { fiyat = oku('dolap_fiyat', {}); if (sek === 'para') ciz(); } });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  ciz();
})();
