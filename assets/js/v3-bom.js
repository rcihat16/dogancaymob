// ============================================================================
// V3 – Parça listesi ve BOM (malzeme listesi)
// parca_sablonlari/{id}: ad, tur, parcalar[{ bilesen, ad, en, boy, adet (formül), malzeme, kalinlik, bant, damar }]
//   Formüllerde: G genişlik, Y yükseklik, D derinlik (mm), K kapak, C çekmece, R raf adedi. Örn: "G-36", "Y-80", "R*2"
// bom/{siparisId}: parcalar[{ bilesen, ad, malzeme, kalinlik, en, boy, adet, bant, damar }]
// Kesim planı ve üretim emri, sipariş için BOM varsa onu kullanır.
// ============================================================================
(function () {
  'use strict';
  const BILESENLER = ['Gövde', 'Kapak', 'Raf', 'Arkalık', 'Baza', 'Çekmece', 'Tezgah', 'Diğer'];
  const BANTLAR = window.DMH5.BANT_ADLARI;
  const HAZIR = [
    { id: 'hazir_gardirop', ad: 'Gardırop gövdesi (standart)', tur: 'gardırop', parcalar: [
      ['Gövde', 'Yan dikme', 'D', 'Y', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Tavan / taban', 'D', 'G-36', '2', 'Gövde', 18, '1U', 1],
      ['Gövde', 'Ara dikme', 'D-20', 'Y-136', 'K/2-1', 'Gövde', 18, '1U', 1], ['Raf', 'Raf', 'D-30', '(G-36-(K/2-1)*18)/(K/2)', 'R', 'Gövde', 18, '1U', 0],
      ['Baza', 'Baza', '100', 'G-36', '2', 'Gövde', 18, '1U', 0], ['Arkalık', 'Arkalık', 'G-10', 'Y-110', '1', 'Arkalık', 8, '0', 0],
      ['Kapak', 'Kapak', 'G/K-4', 'Y-104', 'K', 'Kapak', 18, '2U2K', 1]] },
    { id: 'hazir_mutfak_alt', ad: 'Mutfak alt modül', tur: 'mutfak', parcalar: [
      ['Gövde', 'Yan', '560', '720', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Taban', '560', 'G-36', '1', 'Gövde', 18, '1U', 1],
      ['Gövde', 'Kuşak', '100', 'G-36', '2', 'Gövde', 18, '0', 0], ['Raf', 'Raf', '520', 'G-38', 'R', 'Gövde', 18, '1U', 0],
      ['Arkalık', 'Arkalık', 'G-10', '710', '1', 'Arkalık', 8, '0', 0], ['Kapak', 'Kapak', 'G/K-4', '716', 'K', 'Kapak', 18, '2U2K', 1],
      ['Çekmece', 'Çekmece önü', 'G-4', '176', 'C', 'Kapak', 18, '2U2K', 1]] },
    { id: 'hazir_mutfak_ust', ad: 'Mutfak üst modül', tur: 'mutfak', parcalar: [
      ['Gövde', 'Yan', '320', 'Y', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Tavan / taban', '320', 'G-36', '2', 'Gövde', 18, '1U', 1],
      ['Raf', 'Raf', '300', 'G-38', 'R', 'Gövde', 18, '1U', 0], ['Arkalık', 'Arkalık', 'G-10', 'Y-10', '1', 'Arkalık', 8, '0', 0],
      ['Kapak', 'Kapak', 'G/K-4', 'Y-4', 'K', 'Kapak', 18, '2U2K', 1]] },
    { id: 'hazir_banyo', ad: 'Banyo alt dolap', tur: 'banyo', parcalar: [
      ['Gövde', 'Yan', 'D', 'Y', '2', 'Gövde', 18, '1U', 1], ['Gövde', 'Taban', 'D', 'G-36', '1', 'Gövde', 18, '1U', 1],
      ['Gövde', 'Kuşak', '100', 'G-36', '2', 'Gövde', 18, '0', 0], ['Kapak', 'Kapak', 'G/K-4', 'Y-4', 'K', 'Kapak', 18, '2U2K', 1],
      ['Çekmece', 'Çekmece önü', 'G-4', '(Y-4)/2', 'C', 'Kapak', 18, '2U2K', 1]] }
  ].map(s => ({ ...s, hazir: true, parcalar: s.parcalar.map(([bilesen, ad, en, boy, adet, malzeme, kalinlik, bant, damar]) => ({ bilesen, ad, en, boy, adet, malzeme, kalinlik, bant, damar: !!damar })) }));

  let bomlar = {}, sablonlar = [];
  let d1 = null, d2 = null;
  let taslak = null, taslakId = null, taslakDonanim = [];   // açık düzenleyici

  function baslat() {
    if (d1) return;
    d1 = db.collection('bom').onSnapshot(sn => { bomlar = {}; sn.forEach(d => bomlar[d.id] = d.data()); listeCiz(); if (DM.ebatYenile) DM.ebatYenile(); }, e => console.warn('BOM okunamadı:', e.message));
    d2 = db.collection('parca_sablonlari').onSnapshot(sn => { sablonlar = []; sn.forEach(d => sablonlar.push({ id: d.id, ...d.data() })); listeCiz(); }, e => console.warn(e.message));
  }
  const tumSablonlar = () => sablonlar.concat(HAZIR.filter(h => !sablonlar.some(s => s.id === h.id)));

  // ---------------- Güvenli formül hesabı (yalnız sayı, + - * / ( ) ve G Y D K C R) ----------------
  function hesapla(formul, v) {
    let s = String(formul == null ? '' : formul).replace(/,/g, '.').replace(/\s+/g, '').toUpperCase();
    if (!s) return 0;
    if (!/^[0-9.+\-*/()GYDKCR]+$/.test(s)) throw new Error('Geçersiz formül: ' + formul);
    let i = 0;
    const ifade = () => { let x = terim(); while (s[i] === '+' || s[i] === '-') { let o = s[i++]; let y = terim(); x = o === '+' ? x + y : x - y; } return x; };
    const terim = () => { let x = carpan(); while (s[i] === '*' || s[i] === '/') { let o = s[i++]; let y = carpan(); x = o === '*' ? x * y : (y ? x / y : 0); } return x; };
    const carpan = () => {
      if (s[i] === '-') { i++; return -carpan(); }
      if (s[i] === '(') { i++; let x = ifade(); if (s[i] !== ')') throw new Error('Parantez kapanmadı: ' + formul); i++; return x; }
      if ('GYDKCR'.includes(s[i])) return +(v[s[i++]] || 0);
      let m = s.slice(i).match(/^\d+(\.\d+)?/); if (!m) throw new Error('Geçersiz formül: ' + formul);
      i += m[0].length; return parseFloat(m[0]);
    };
    let x = ifade(); if (i !== s.length) throw new Error('Geçersiz formül: ' + formul);
    return x;
  }
  DM.bomFormul = hesapla;

  function bilesenTahmin(ad) {
    let a = (ad || '').toLocaleLowerCase('tr-TR');
    if (/kapak|ön/.test(a)) return 'Kapak'; if (/raf/.test(a)) return 'Raf'; if (/arkal/.test(a)) return 'Arkalık';
    if (/baza|süpürge/.test(a)) return 'Baza'; if (/çekmece/.test(a)) return 'Çekmece'; if (/tezgah/.test(a)) return 'Tezgah';
    return 'Gövde';
  }
  DM.bomParcalari = function (id) {
    let b = bomlar[id]; if (!b || !(b.parcalar || []).length) return null;
    return b.parcalar.filter(p => p.en > 0 && p.boy > 0 && p.adet > 0)
      // elle / sihirbazla yazılan listede damar boyunadır; kesim planında damar plakanın uzun kenarına (w) gelir
      .map(p => { if (!p.damar || !(p.damar === 'boy' || b.kaynak === 'elle') || +p.boy <= +p.en) return p; let k = DMH5.bantCoz(p.bant, p.en, p.boy); return Object.assign({}, p, { en: p.boy, boy: p.en, bant: DMH5.bantKodu(k.en, k.boy) }); })
      .map(p => ({ name: `${p.bilesen} – ${p.ad}`, w: +p.en, h: +p.boy, qty: +p.adet, rotate: !p.damar, bant: p.bant || '0', malzeme: [p.malzeme, p.kalinlik ? p.kalinlik + ' mm' : ''].filter(Boolean).join(' ') }));
  };
  DM.bomKayit = id => bomlar[id] || null;
  DM.bomTaslakBirak = id => { if (taslakId === id) taslakId = null; };   // liste başka ekrandan değişti: düzenleyici yeniden yüklensin
  DM.bomVar = id => !!(bomlar[id] && (bomlar[id].parcalar || []).length);
  // Malzeme özeti: malzemeye göre m², kenar bandı metresi
  DM.bomOzet = function (parcalar) {
    let mal = {}, bant = {}, adet = 0;
    (parcalar || []).forEach(p => {
      let n = +p.adet || 0, m2 = (+p.en || 0) * (+p.boy || 0) * n / 1e6; adet += n;
      let k = (p.malzeme || 'Belirtilmedi') + (p.kalinlik ? ' ' + p.kalinlik + ' mm' : '');
      mal[k] = (mal[k] || 0) + m2;
      if (p.bant && p.bant !== '0' && typeof bantMetre === 'function') { let bk = (p.malzeme || '') + ' bandı'; bant[bk] = (bant[bk] || 0) + bantMetre(+p.en || 0, +p.boy || 0, p.bant) * n; }
    });
    return { mal, bant, adet };
  };

  // ---------------- Düzenleyici (sipariş dosyası sekmesi) ----------------
  function satirHtml(p, i) {
    return `<tr data-i="${i}">
      <td><select class="bmA" data-a="bilesen">${BILESENLER.map(b => `<option ${b === p.bilesen ? 'selected' : ''}>${b}</option>`).join('')}</select></td>
      <td><input class="bmA" data-a="ad" value="${esc(p.ad || '')}" style="min-width:110px"></td>
      <td><input class="bmA" data-a="malzeme" value="${esc(p.malzeme || '')}" style="width:90px"></td>
      <td><input class="bmA" data-a="kalinlik" type="number" value="${esc(p.kalinlik || '')}" style="width:52px"></td>
      <td><input class="bmA" data-a="en" type="number" value="${esc(p.en || '')}" style="width:66px"></td>
      <td><input class="bmA" data-a="boy" type="number" value="${esc(p.boy || '')}" style="width:66px"></td>
      <td><input class="bmA" data-a="adet" type="number" value="${esc(p.adet || '')}" style="width:50px"></td>
      <td><select class="bmA" data-a="bant">${Object.entries(BANTLAR).map(([k, a]) => `<option value="${k}" ${k === (p.bant || '0') ? 'selected' : ''}>${a}</option>`).join('')}</select></td>
      <td style="text-align:center"><input class="bmA" data-a="damar" type="checkbox" ${p.damar ? 'checked' : ''} title="Damar yönü sabit"></td>
      <td><button class="aj-btn" onclick="DM.bomSatirSil(${i})">✕</button></td></tr>`;
  }
  function oku() {
    document.querySelectorAll('#bmTablo tr[data-i]').forEach(tr => {
      let p = taslak[+tr.dataset.i]; if (!p) return;
      tr.querySelectorAll('.bmA').forEach(e => { let a = e.dataset.a; p[a] = e.type === 'checkbox' ? e.checked : (['en', 'boy', 'adet', 'kalinlik'].includes(a) ? (parseFloat(e.value) || 0) : e.value); });
    });
    return taslak;
  }
  function editorCiz(g, s) {
    if (taslakId !== s.id) { taslakId = s.id; taslak = JSON.parse(JSON.stringify((bomlar[s.id] || {}).parcalar || [])); taslakDonanim = JSON.parse(JSON.stringify((bomlar[s.id] || {}).donanim || [])); }
    let saha = DM.yetkili('yonetici', 'ortak', 'personel', 'atolye');
    let oz = DM.bomOzet(taslak);
    g.innerHTML = `<p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Üretimde kullanılacak kesin parça listesi. Kaydedilince kesim planı ve üretim emri bu listeyi kullanır. Ölçüler mm.</p>
      ${saha ? `<div class="crm-aksiyon" style="margin-top:0">
        <button onclick="DM.bomOtomatik()">⚙️ Teklif hesabından oluştur</button>
        <select id="bmSablon"><option value="">Şablondan ekle…</option>${tumSablonlar().map(t => `<option value="${esc(t.id)}">${esc(t.ad)}</option>`).join('')}</select>
        <button onclick="DM.bomSatirEkle()">+ Satır</button>${DM.modulSec ? '<button onclick="DM.modulSec()">📚 Modül kütüphanesi</button>' : ''}</div>` : ''}
      <div style="overflow-x:auto"><table class="dm-tablo" id="bmTablo"><thead><tr><th>Bileşen</th><th>Parça</th><th>Malzeme</th><th>Kal.</th><th>En</th><th>Boy</th><th>Adet</th><th>Bant</th><th>Damar</th><th></th></tr></thead>
      <tbody>${taslak.map(satirHtml).join('') || '<tr><td colspan="10" class="dm-bos">Liste boş. Teklif hesabından ya da şablondan oluşturun.</td></tr>'}</tbody></table></div>
      <div class="dm-ozet" style="margin-top:8px"><span>Parça: <b>${oz.adet}</b></span>${Object.entries(oz.mal).map(([k, v]) => `<span>${esc(k)}: <b>${v.toFixed(2)} m²</b></span>`).join('')}${Object.entries(oz.bant).map(([k, v]) => `<span>${esc(k)}: <b>${v.toFixed(1)} m</b></span>`).join('')}</div>
      ${taslakDonanim.length ? `<h4 style="font-size:13px;margin:10px 0 4px">🔩 Donanım listesi</h4><div class="dm-ozet">${taslakDonanim.map(d => `<span>${esc(d.ad)}: <b>${+d.adet}</b></span>`).join('')}${saha ? '<span><button class="aj-btn" onclick="DM.bomDonanimTemizle()">Temizle</button></span>' : ''}</div>` : ''}
      ${saha ? `<div class="crm-aksiyon"><button class="koyu" onclick="DM.bomKaydet()">💾 Kaydet</button>
        <button onclick="DM.bomKaydet(true)">✂️ Kaydet ve kesime aktar</button>
        ${DM.uretimDosyasi ? `<button onclick="DM.uretimDosyasi('${esc(s.id)}')">📄 Üretim dosyası</button>` : ''}</div>` : ''}
      ${bomlar[s.id] ? `<small style="color:var(--text-muted)">Son kayıt: ${esc(bomlar[s.id].guncelleyen || '')} · ${bomlar[s.id].guncelleme && bomlar[s.id].guncelleme.toDate ? bomlar[s.id].guncelleme.toDate().toLocaleString('tr-TR') : ''}</small>` : ''}`;
    let sec = document.getElementById('bmSablon'); if (sec) sec.onchange = () => { if (sec.value) DM.bomSablonUygula(sec.value); };
    g.querySelectorAll('#bmTablo .bmA').forEach(e => e.addEventListener('change', () => { oku(); }));
  }
  const yenile = () => DM.sdYenile();
  DM.bomSatirEkle = () => { oku(); taslak.push({ bilesen: 'Gövde', ad: '', malzeme: 'Gövde', kalinlik: 18, en: 0, boy: 0, adet: 1, bant: '1U', damar: false }); yenile(); };
  DM.bomSatirSil = i => { oku(); taslak.splice(i, 1); yenile(); };
  // Modül kütüphanesinden gelen parça ve donanımı açık listeye ekler (kaydetmek kullanıcıya kalır)
  DM.bomEkle = function (parcalar, donanim) {
    if (!taslak) return false;
    oku();
    (parcalar || []).forEach(p => taslak.push({ bilesen: p.bilesen, ad: p.ad, malzeme: p.malzeme, kalinlik: p.kalinlik, en: p.en, boy: p.boy, adet: p.adet, bant: p.bant || '0', damar: !!p.damar }));
    (donanim || []).forEach(d => { let x = taslakDonanim.find(y => y.ad === d.ad); if (x) x.adet = Math.round((+x.adet + +d.adet) * 100) / 100; else taslakDonanim.push({ ad: d.ad, adet: +d.adet }); });
    yenile(); return true;
  };
  DM.bomAcikSiparis = () => taslakId;
  DM.bomDonanimTemizle = () => { if (confirm('Donanım listesi temizlensin mi?')) { oku(); taslakDonanim = []; yenile(); } };
  DM.bomOtomatik = function () {
    let s = DM.siparis(taslakId); if (!s) return;
    let l = []; try { l = kayittanParcaListesi(s) || []; } catch (e) { l = []; }
    if (!l.length) { alert('Bu siparişin teklif hesabından parça çıkarılamadı. Şablondan ekleyin ya da elle girin.'); return; }
    oku();
    if (taslak.length && !confirm('Mevcut liste silinip teklif hesabındaki parçalarla değiştirilsin mi?')) return;
    taslak = l.map(p => { let b = bilesenTahmin(p.name); return { bilesen: b, ad: p.name, malzeme: b === 'Kapak' ? (s.kapak || 'Kapak') : (b === 'Arkalık' ? 'Arkalık' : 'Gövde'), kalinlik: b === 'Arkalık' ? 8 : 18, en: Math.round(p.w), boy: Math.round(p.h), adet: p.qty, bant: b === 'Kapak' ? '2U2K' : (b === 'Arkalık' ? '0' : '1U'), damar: !p.rotate }; });
    yenile();
  };
  DM.bomSablonUygula = function (sid) {
    let t = tumSablonlar().find(x => x.id === sid); if (!t) return;
    let s = DM.siparis(taslakId) || {}; let st = s.inputState || {};
    let tahmin = { G: Math.round((st.g_width || st.v_width || st.b_width || 1) * 1000), Y: Math.round((st.g_height || st.v_height || st.b_height || 0.72) * 1000), D: 600, K: st.g_doors || 2, C: st.g_drawers || st.k_drawers || 0, R: 3 };
    let cevap = prompt(`"${t.ad}" ölçüleri (mm). Biçim: G Y D K C R\nG genişlik, Y yükseklik, D derinlik, K kapak, C çekmece, R raf adedi`, [tahmin.G, tahmin.Y, tahmin.D, tahmin.K, tahmin.C, tahmin.R].join(' '));
    if (!cevap) return;
    let [G, Y, D, K, C, R] = cevap.split(/[\s;,]+/).map(x => parseFloat(x) || 0);
    let v = { G, Y, D, K, C, R };
    oku();
    try {
      t.parcalar.forEach(p => {
        let adet = Math.round(hesapla(p.adet, v)); if (adet <= 0) return;
        taslak.push({ bilesen: p.bilesen, ad: p.ad + (t.parcalar.length ? '' : ''), malzeme: p.malzeme, kalinlik: p.kalinlik, en: Math.round(hesapla(p.en, v)), boy: Math.round(hesapla(p.boy, v)), adet, bant: p.bant, damar: !!p.damar });
      });
    } catch (e) { alert(e.message); return; }
    yenile();
  };
  DM.bomKaydet = function (kesime) {
    oku();
    let hata = taslak.findIndex(p => !(p.en > 0 && p.boy > 0 && p.adet > 0));
    if (hata >= 0 && !confirm(`${hata + 1}. satırda ölçü ya da adet eksik. Yine de kaydedilsin mi?`)) return;
    let id = taslakId;
    db.collection('bom').doc(id).set({ parcalar: taslak, donanim: taslakDonanim, siparisId: id, guncelleme: DM.zaman(), guncelleyen: DM.kullanici() })
      .then(() => { if (kesime) { DM.pencereKapat(); setTimeout(() => uretimKesimeAktar(id), 300); } })
      .catch(DM.hata);
  };
  DM.sdEkSekmeler.push({ k: 'bom', ad: 'BOM', ciz: editorCiz });

  // ---------------- Şablon yönetimi ----------------
  DM.sablonAc = function (id) {
    let t = id ? tumSablonlar().find(x => x.id === id) : { ad: '', tur: 'gardırop', parcalar: [] };
    t = JSON.parse(JSON.stringify(t));
    let satir = (p, i) => `<tr data-i="${i}">${['bilesen', 'ad', 'en', 'boy', 'adet', 'malzeme', 'kalinlik'].map(a => a === 'bilesen'
      ? `<td><select class="sbA" data-a="bilesen">${BILESENLER.map(b => `<option ${b === p.bilesen ? 'selected' : ''}>${b}</option>`).join('')}</select></td>`
      : `<td><input class="sbA" data-a="${a}" value="${esc(p[a] == null ? '' : p[a])}" style="width:${a === 'ad' ? 110 : 70}px"></td>`).join('')}
      <td><select class="sbA" data-a="bant">${Object.entries(BANTLAR).map(([k, a]) => `<option value="${k}" ${k === (p.bant || '0') ? 'selected' : ''}>${a}</option>`).join('')}</select></td>
      <td><input type="checkbox" class="sbA" data-a="damar" ${p.damar ? 'checked' : ''}></td></tr>`;
    DM.pencere(id ? 'Şablon: ' + esc(t.ad) : 'Yeni parça şablonu', `
      <div class="dm-form-grid"><div class="form-group"><label>Şablon adı</label><input id="sbAd" value="${esc(t.ad)}"></div>
      <div class="form-group"><label>Mobilya türü</label><select id="sbTur">${Object.entries(TUR_ADLARI).map(([k, a]) => `<option value="${k}" ${k === t.tur ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></div></div>
      <p style="font-size:12px;color:var(--text-muted)">En, boy ve adet alanlarına sayı ya da formül yazın. Değişkenler: <b>G</b> genişlik, <b>Y</b> yükseklik, <b>D</b> derinlik (mm), <b>K</b> kapak, <b>C</b> çekmece, <b>R</b> raf adedi. Örnek: <code>G-36</code>, <code>(Y-80)/2</code>, <code>K*2</code>. Satırı silmek için adını boşaltın.</p>
      <div style="overflow-x:auto"><table class="dm-tablo" id="sbTablo"><thead><tr><th>Bileşen</th><th>Parça</th><th>En</th><th>Boy</th><th>Adet</th><th>Malzeme</th><th>Kal.</th><th>Bant</th><th>Damar</th></tr></thead><tbody>${t.parcalar.concat([{ bilesen: 'Gövde', bant: '1U' }, { bilesen: 'Gövde', bant: '1U' }]).map(satir).join('')}</tbody></table></div>
      ${t.hazir ? '<p style="font-size:12px;color:var(--text-muted)">Bu hazır şablon; kaydederseniz sizin sürümünüz olarak saklanır.</p>' : ''}`,
      `${id && !t.hazir && DM.yetkili('yonetici') ? `<button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.sablonSil('${esc(id)}')">Sil</button>` : ''}
       <button class="btn btn-primary" onclick="DM.sablonKaydet('${esc(id || '')}')">Kaydet</button>`);
    document.querySelector('#dmPencere .dm-pencere').classList.add('genis');
  };
  DM.sablonKaydet = function (id) {
    let ad = DM.deger('sbAd'); if (!ad) { alert('Şablon adı girin.'); return; }
    let parcalar = [];
    document.querySelectorAll('#sbTablo tr[data-i]').forEach(tr => {
      let p = {}; tr.querySelectorAll('.sbA').forEach(e => p[e.dataset.a] = e.type === 'checkbox' ? e.checked : e.value.trim());
      if (!p.ad) return;
      p.kalinlik = parseFloat(p.kalinlik) || 18; parcalar.push(p);
    });
    try { parcalar.forEach(p => ['en', 'boy', 'adet'].forEach(a => hesapla(p[a], { G: 1000, Y: 1000, D: 500, K: 2, C: 1, R: 2 }))); } catch (e) { alert(e.message); return; }
    let ref = id ? db.collection('parca_sablonlari').doc(id) : db.collection('parca_sablonlari').doc();
    ref.set({ ad, tur: DM.deger('sbTur'), parcalar, guncelleme: DM.zaman(), guncelleyen: DM.kullanici() }).then(() => DM.pencereKapat()).catch(DM.hata);
  };
  DM.sablonSil = id => { if (confirm('Şablon silinsin mi?')) db.collection('parca_sablonlari').doc(id).delete().then(() => DM.pencereKapat()).catch(DM.hata); };

  function listeCiz() {
    let k = document.getElementById('bmSiparisler'); if (!k || !siparisSnapshot) return;
    let aktif = siparisleriListele().filter(s => { let b = durumBilgi(s.durum).sira; return b >= 6 && b <= 11; });
    k.innerHTML = aktif.map(s => { let b = bomlar[s.id]; let oz = b ? DM.bomOzet(b.parcalar) : null;
      return `<tr onclick="DM.siparisDosyasiAc('${esc(s.id)}','bom')" style="cursor:pointer"><td><b>${esc(s.musteri)}</b><br><small style="color:var(--text-muted)">${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${esc(durumBilgi(s.durum).ad)}</small></td>
        <td>${b ? `<span class="dm-etiket yesil">${oz.adet} parça</span>` : '<span class="dm-etiket sari">BOM yok</span>'}</td><td>${oz ? Object.entries(oz.mal).map(([m, v]) => esc(m) + ': ' + v.toFixed(1) + ' m²').join('<br>') : ''}</td></tr>`; }).join('')
      || '<tr><td colspan="3" class="dm-bos">Üretim sırasındaki sipariş yok.</td></tr>';
    let ks = document.getElementById('bmSablonlar');
    if (ks) ks.innerHTML = tumSablonlar().map(t => `<div class="dm-fis" onclick="DM.sablonAc('${esc(t.id)}')"><b>${esc(t.ad)} ${t.hazir ? '<span class="dm-etiket">hazır</span>' : ''}</b><small>${esc(TUR_ADLARI[t.tur] || t.tur)} · ${t.parcalar.length} parça satırı</small></div>`).join('');
  }
  DM.siparisDinle(listeCiz);
  DM.modul({
    id: 'bomView', baslik: 'Parça Listesi (BOM)', kisa: 'BOM', sonra: 'uretimView',
    ikon: 'M4 4h16v4H4zm0 6h10v4H4zm0 6h16v4H4z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">🧩 Parça Listesi ve Malzeme (BOM)</h2></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Onaylanan ve üretimdeki siparişler. Bir siparişe dokunarak parça listesini oluşturun ya da düzenleyin.</p>
      <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Sipariş</th><th>Durum</th><th>Malzeme</th></tr></thead><tbody id="bmSiparisler"></tbody></table></div></div>
      <div class="card"><div class="card-header"><h3 class="gd-h" style="margin:0">📐 Parça şablonları</h3><button class="btn dm-ikincil" id="bmYeniSablon" onclick="DM.sablonAc(null)">+ Yeni şablon</button></div><div id="bmSablonlar"></div></div>`,
    baslat(rol) { baslat(); if (rol === 'atolye') { let b = document.getElementById('bmYeniSablon'); if (b) b.style.display = 'none'; } },
    ac: listeCiz
  });
})();
