// ============================================================================
// V4 + V5 – Parça bazlı QR etiketleme ve okutma
// parca_takip/{siparisId}: parcalar[{kod, ad, modul, en, boy, kalinlik, malzeme, bant, damar}] (BOM'dan etiket anındaki kopya),
//   durumlar{ kod: { a: aşama, t: ISO zaman, k: e-posta } }, sonKod, olusturma, olusturan
// parca_hareketleri/{kod}_{aşama}: kod, siparisId, onceki, yeni, kullanici, zaman, istasyon   (değiştirilemez okutma kaydı)
// Parça kodu: {siparisId}-{001}. QR → panel.html?parca=KOD: yalnız giriş yapmış ekip üyesi açar (kural: ekip okur).
// V5: 9 aşama (kesim bekliyor → … → paketlendi). Saha ekibi tek parçayı yalnız ileri aşamaya alır ve aynı işlemde
//   hareket kaydı yazılır; aynı okutma ikinci kez kayıt oluşturmaz (belge kimliği sabit). Toplu işlem, geri alma ve
//   etiketleri yeniden oluşturma yalnız yönetici/ortak (Firestore kuralı da böyle).
// ============================================================================
(function () {
  'use strict';
  const H5 = window.DMH5;
  let takip = {};
  let dinleyici = null;
  let secili = null;
  let istasyon = '', yalnizSecili = true, hareketler = [], hareketDinleyici = null, hareketSiparis = null;
  const ASAMALAR = H5.PARCA_ASAMALARI_V5;
  const ASAMA = Object.fromEntries(ASAMALAR);
  const SIRA = ASAMALAR.map(x => x[0]);
  const BANT = Object.assign({}, H5.BANT_ADLARI, { '0': 'Bant yok', '1U': '1 uzun', '2U': '2 uzun', '1U1K': '1U+1K', '2U1K': '2U+1K', '2U2K': '4 kenar' });
  const patron = () => DM.yetkili('yonetici', 'ortak');
  const sahaRol = () => DM.yetkili('yonetici', 'ortak', 'personel', 'atolye');
  const ilerleme = t => H5.parcaIlerlemeV5(t.durumlar, t.parcalar.map(p => p.kod));

  function baslat() {
    if (dinleyici) return;
    dinleyici = db.collection('parca_takip').onSnapshot(sn => { takip = {}; sn.forEach(d => takip[d.id] = d.data()); ciz(); parcaPencereYenile(); if (DM.kontrolYenile) DM.kontrolYenile(); if (DM.atolyeYenile) DM.atolyeYenile(); if (DM.ebatYenile) DM.ebatYenile(); }, e => console.warn('Parça takibi okunamadı:', e.message));
  }
  const parcaLinki = kod => location.origin + location.pathname + '?parca=' + encodeURIComponent(kod);
  DM.parcaTakip = id => takip[id] || null;

  function hareketDinle(id) {
    if (hareketSiparis === id) return;
    if (hareketDinleyici) hareketDinleyici();
    hareketSiparis = id; hareketler = [];
    if (!id) return;
    hareketDinleyici = db.collection('parca_hareketleri').where('siparisId', '==', id).onSnapshot(sn => {
      hareketler = []; sn.forEach(d => hareketler.push(d.data()));
      hareketler.sort((a, b) => ((b.zaman && b.zaman.seconds) || 0) - ((a.zaman && a.zaman.seconds) || 0)); gunlukCiz();
    }, e => console.warn('Okutma kayıtları okunamadı:', e.message));
  }
  function gunlukCiz() {
    let k = document.getElementById('pqGunluk'); if (!k) return;
    k.innerHTML = hareketler.slice(0, 15).map(h => `<div class="pq-hareket"><code>${esc(h.kod)}</code> ${esc(ASAMA[h.onceki] || h.onceki)} → <b>${esc(ASAMA[h.yeni] || h.yeni)}</b><small>${esc(h.kullanici)} · ${h.zaman && h.zaman.toDate ? h.zaman.toDate().toLocaleString('tr-TR') : ''}${h.istasyon ? ' · ' + esc(h.istasyon) : ''}</small></div>`).join('')
      || '<small style="color:var(--text-muted)">Bu siparişte henüz okutma yok.</small>';
  }

  function ciz() {
    let k = document.getElementById('pqSiparis'); if (!k || !siparisSnapshot) return;
    let l = siparisleriListele().filter(s => { let x = durumBilgi(s.durum).sira; return (x >= 6 && x <= 12) || takip[s.id]; });
    if (!secili || !l.some(s => s.id === secili)) secili = (l[0] || {}).id || null;
    k.innerHTML = l.map(s => `<option value="${esc(s.id)}" ${s.id === secili ? 'selected' : ''}>${esc(s.musteri)} · ${esc(TUR_ADLARI[s.mobilyaTuru] || '')}${takip[s.id] ? ' · ' + ilerleme(takip[s.id]).yuzde + '%' : ''}</option>`).join('');
    let ist = document.getElementById('pqIstasyon'); if (ist && ist.value !== istasyon) ist.value = istasyon;
    let g = document.getElementById('pqGovde');
    hareketDinle(secili);
    if (!secili) { g.innerHTML = '<div class="dm-bos">Üretimde sipariş yok.</div>'; return; }
    let t = takip[secili];
    let bomVar = DM.bomVar ? DM.bomVar(secili) : false;
    if (!t) {
      g.innerHTML = `<p style="font-size:13px">${bomVar ? 'Bu siparişin parça listesi (BOM) hazır. Etiketleri oluşturunca her parçaya benzersiz kod verilir.' : 'Önce siparişin parça listesini (BOM) oluşturun.'}</p>
        <div class="crm-aksiyon">${bomVar && sahaRol() ? `<button class="btn btn-primary" id="pqOlusturBtn" onclick="DM.etiketOlustur('${esc(secili)}')">🏷 Etiketleri oluştur</button>` : ''}
        <button class="btn dm-ikincil" onclick="DM.siparisDosyasiAc('${esc(secili)}','bom')">BOM'u aç</button></div>`;
      return;
    }
    let il = ilerleme(t);
    g.innerHTML = `<div class="dm-ozet">${ASAMALAR.filter(([a]) => il.say[a]).map(([a, ad]) => `<span>${esc(ad)}: <b>${il.say[a]}</b></span>`).join('')}<span>Tamamlanan: <b>${il.yuzde}%</b></span></div>
      <div class="pq-cubuk"><i style="width:${il.yuzde}%"></i></div>
      <div class="crm-aksiyon"><button class="btn btn-primary" onclick="DM.etiketYazdir('${esc(secili)}')">🖨 Etiketleri yazdır (A4)</button>
        ${patron() ? `<select id="pqToplu"><option value="">Tümünü şu aşamaya al…</option>${ASAMALAR.map(([a, ad]) => `<option value="${a}">${esc(ad)}</option>`).join('')}</select>
        <button class="btn dm-ikincil" onclick="DM.etiketOlustur('${esc(secili)}', true)">↻ BOM'dan yeniden oluştur</button>` : ''}</div>
      <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Kod</th><th>Parça</th><th>Ölçü (boy × en)</th><th>Aşama</th></tr></thead><tbody>
      ${t.parcalar.map(p => { let d = (t.durumlar || {})[p.kod] || {}; return `<tr onclick="DM.parcaAc('${esc(p.kod)}')" style="cursor:pointer"><td><code>${esc(p.kod)}</code></td><td>${esc(p.ad)}<br><small style="color:var(--text-muted)">${esc([p.malzeme, p.kalinlik ? p.kalinlik + ' mm' : ''].filter(Boolean).join(' '))}</small></td><td>${p.boy}×${p.en}</td><td><span class="dm-etiket ${d.a === 'paket' ? 'yesil' : d.a ? 'sari' : ''}">${esc(ASAMA[d.a || 'bekliyor'] || d.a)}</span></td></tr>`; }).join('')}</tbody></table></div>
      <h3 style="font-size:14px;margin:14px 0 6px">Son okutmalar</h3><div id="pqGunluk"></div>`;
    gunlukCiz();
    let tp = document.getElementById('pqToplu'); if (tp) tp.onchange = () => { if (tp.value) DM.parcaTopluAsama(secili, tp.value); };
  }
  DM.pqSec = function () { secili = DM.deger('pqSiparis'); ciz(); };
  DM.pqIstasyon = function () { istasyon = DM.deger('pqIstasyon'); };
  DM.pqYalnizSecili = function (v) { yalnizSecili = !!v; };

  DM.etiketOlustur = function (id, yeniden) {
    if (yeniden && !patron()) { alert('Etiketleri yeniden oluşturma yetkisi yalnız yönetici ve ortaktadır.'); return; }
    if (!yeniden && takip[id]) { alert('Bu siparişin etiketleri zaten oluşturulmuş.'); return; }
    let bomDoc = null;
    DM5.kilitle('pqOlusturBtn', () => db.collection('bom').doc(id).get().then(d => {
      bomDoc = d.exists ? d.data() : null;
      let l = H5.parcaEtiketleriV5(id, ((bomDoc || {}).parcalar || []).filter(p => p.en > 0 && p.boy > 0 && p.adet > 0));
      if (!l.length) { alert('Parça listesi (BOM) boş.'); return; }
      if (l.length > 600) { alert('Bu siparişte ' + l.length + ' parça var; en fazla 600 etiket oluşturulabilir.'); return; }
      if (yeniden && !confirm('Etiketler BOM\'dan yeniden oluşturulsun mu? Aynı koddaki parçaların aşaması korunur; BOM değiştiyse kodlar kayabilir, eski etiketleri atın.')) return;
      let eski = takip[id] || {};
      let durumlar = {};
      if (yeniden) l.forEach(p => { if ((eski.durumlar || {})[p.kod]) durumlar[p.kod] = eski.durumlar[p.kod]; });
      return db.collection('parca_takip').doc(id).set({ siparisId: id, parcalar: l, durumlar, ...(eski.ebat ? { ebat: eski.ebat } : {}), olusturma: DM.zaman(), olusturan: DM.kullanici() });
    })).catch(DM.hata);
  };

  // A4 etiket sayfası: 3 sütun × 8 satır (70 × 37 mm), her etikette QR
  DM.etiketYazdir = function (id, kodlar) {
    let t = takip[id]; if (!t) return;
    let l = t.parcalar.filter(p => !kodlar || kodlar.includes(p.kod));
    let w = window.open('', '_blank'); if (!w) { alert('Açılır pencereye izin verin.'); return; }
    w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Parça etiketleri – ${esc(id)}</title><style>
      @page{size:A4;margin:8mm 0 0 0} body{margin:0;font-family:Arial,Helvetica,sans-serif}
      .sayfa{display:grid;grid-template-columns:repeat(3,70mm);grid-auto-rows:37mm;width:210mm;page-break-after:always}
      .e{box-sizing:border-box;padding:2mm 2.5mm;display:flex;gap:2mm;align-items:center;overflow:hidden;border:0.2mm dashed #bbb}
      .e svg{width:24mm;height:24mm;flex:none} .m{font-size:7pt;line-height:1.22;min-width:0}
      .m b{display:block;font-size:7.5pt} .m .k{font-size:9.5pt;font-weight:700;letter-spacing:.3px} .m .i{font-size:6.3pt;color:#333}
      @media print{.yaz{display:none}} .yaz{position:fixed;right:10px;top:10px;padding:10px 16px}</style></head><body>
      <button class="yaz" onclick="print()">Yazdır</button>
      ${Array.from({ length: Math.ceil(l.length / 24) }, (_, sy) => `<div class="sayfa">${l.slice(sy * 24, sy * 24 + 24).map(p => `<div class="e">${DM.qrSvg(parcaLinki(p.kod), 2)}<div class="m">
        <span class="i">DOĞANÇAY MOBİLYA</span><span class="k">${esc(p.kod)}</span><b>${esc(p.ad)}</b>${p.boy} × ${p.en} mm${p.kalinlik ? ' · K ' + p.kalinlik + ' mm' : ''}<br>${esc(p.malzeme || '')}<br>Bant: ${esc(BANT[p.bant] || p.bant || '-')}${p.damar ? ' · Damar: ' + (p.damar === 'en' ? 'enine' : 'boyuna') : ''}<br>
        <span class="i">Sipariş: ${esc(id)}${p.modul ? ' · ' + esc(p.modul) : ''}</span></div></div>`).join('')}</div>`).join('')}
      </body></html>`);
    w.document.close();
  };

  // Tek parça ekranı (QR okutulunca)
  let acikKod = null;
  DM.parcaAc = function (kod) {
    let c = DMH.parcaKodCoz(kod); if (!c) { alert('Geçersiz parça kodu.'); return; }
    acikKod = kod;
    let t = takip[c.siparisId], p = t && t.parcalar.find(x => x.kod === kod);
    if (!p) { DM.pencere('Parça bulunamadı', `<p>${esc(kod)} kodlu parça kayıtlı değil. Etiketler yeniden oluşturulmuş olabilir.</p>`); return; }
    let d = (t.durumlar || {})[kod] || {};
    let s = DM.siparis(c.siparisId) || {};
    let simdiki = SIRA.indexOf(d.a || 'bekliyor');
    let sonraki = H5.sonrakiParcaAsamasi(d.a);
    DM.pencere('Parça ' + esc(kod), `<div id="pqParca"><p style="margin:0 0 6px;font-size:18px"><b>${esc(p.ad)}</b></p>
      <div class="dm-ozet"><span>Ölçü: <b>${p.boy} × ${p.en}${p.kalinlik ? ' × ' + p.kalinlik : ''} mm</b></span><span>Malzeme: <b>${esc(p.malzeme || '-')}</b></span><span>Bant: <b>${esc(BANT[p.bant] || p.bant)}</b></span>${p.damar ? `<span>Damar: <b>${p.damar === 'en' ? 'Enine' : 'Boyuna'}</b></span>` : ''}${p.modul ? `<span>Modül: <b>${esc(p.modul)}</b></span>` : ''}</div>
      <p style="font-size:13px;margin:6px 0">Sipariş: <b>${esc(s.musteri || c.siparisId)}</b> · ${esc(TUR_ADLARI[s.mobilyaTuru] || '')}</p>
      <p style="font-size:13px;margin:6px 0">Şu anki aşama: <b>${esc(ASAMA[d.a || 'bekliyor'] || d.a)}</b>${d.t ? ` <small style="color:var(--text-muted)">(${esc(new Date(d.t).toLocaleString('tr-TR'))} · ${esc(d.k || '')})</small>` : ''}</p>
      ${sahaRol() ? (sonraki ? `<button class="btn btn-primary pq-ileri" id="pqIleriBtn" onclick="DM.parcaAsama('${esc(kod)}','${sonraki}')">→ ${esc(ASAMA[sonraki])}</button>` : '<p class="dm-etiket yesil">✓ Parça paketlendi</p>')
        + `<details style="margin-top:8px"><summary style="font-size:13px">Başka aşama seç</summary><div class="pq-asamalar">${ASAMALAR.map(([a, ad], i) => {
          let geri = i <= simdiki; if (geri && !patron()) return '';
          return `<button class="btn ${geri ? 'dm-ikincil' : 'dm-ikincil'}" ${geri ? 'style="opacity:.6"' : ''} onclick="DM.parcaAsama('${esc(kod)}','${a}')">${geri ? '↶ ' : ''}${esc(ad)}</button>`; }).join('')}</div>
          ${patron() ? '' : '<small style="color:var(--text-muted)">Geri alma yalnız yönetici/ortak tarafından yapılır.</small>'}</details>` : ''}</div>`,
      `<button class="btn dm-ikincil" onclick="DM.siparisDosyasiAc('${esc(c.siparisId)}','bom')">Sipariş dosyası</button>`);
  };
  function parcaPencereYenile() { if (acikKod && document.getElementById('pqParca')) DM.parcaAc(acikKod); }

  // Tek parçanın aşamasını değiştir. İleri: parça kaydı + değiştirilemez hareket kaydı aynı işlemde.
  DM.parcaAsama = function (kod, a, kaynak) {
    let c = DMH.parcaKodCoz(kod); if (!c || !SIRA.includes(a)) return Promise.resolve(false);
    let t = takip[c.siparisId]; if (!t) return Promise.resolve(false);
    let onceki = ((t.durumlar || {})[kod] || {}).a || 'bekliyor';
    if (!SIRA.includes(onceki)) onceki = 'bekliyor';
    let ileri = SIRA.indexOf(a) > SIRA.indexOf(onceki);
    if (!ileri && !patron()) { alert('Parça geri aşamaya yalnız yönetici/ortak tarafından alınabilir.'); return Promise.resolve(false); }
    if (a === onceki) { DM5.bildir('Parça zaten bu aşamada.', 'uyari'); return Promise.resolve(false); }
    let alan = new firebase.firestore.FieldPath('durumlar', kod);
    let ref = db.collection('parca_takip').doc(c.siparisId);
    let deger = { a, t: new Date().toISOString(), k: DM.kullanici() };
    let is;
    if (ileri) {
      let b = db.batch();
      b.update(ref, alan, deger, 'sonKod', kod, 'guncelleme', DM.zaman());
      b.set(db.collection('parca_hareketleri').doc(H5.hareketId(kod, a)), { kod, siparisId: c.siparisId, onceki, yeni: a, kullanici: DM.kullanici(), zaman: DM.zaman(), istasyon: String(kaynak || istasyon || '').slice(0, 40) });
      is = DM5.kilitle('parca:' + kod, () => b.commit());
    } else is = ref.update(alan, deger, 'guncelleme', DM.zaman());
    return is.then(() => { DM5.bildir(`${kod}: ${ASAMA[a]}`); return true; })
      .catch(e => { if (e && e.code === 'permission-denied') alert('Bu okutma kaydedilemedi. Parça başka biri tarafından az önce ilerletilmiş ya da bu aşamaya daha önce alınmış olabilir.'); else DM.hata(e); return false; });
  };
  DM.parcaTopluAsama = function (id, a) {
    let t = takip[id]; if (!t) return;
    if (!patron()) { alert('Toplu işlem yalnız yönetici ve ortak içindir.'); return; }
    if (!confirm(`Bu siparişin ${t.parcalar.length} parçasının tümü "${ASAMA[a]}" aşamasına alınsın mı?`)) { ciz(); return; }
    let durumlar = {}, z = new Date().toISOString(), k = DM.kullanici();
    t.parcalar.forEach(p => durumlar[p.kod] = { a, t: z, k });
    db.collection('parca_takip').doc(id).update({ durumlar, guncelleme: DM.zaman() }).catch(DM.hata);
  };

  // Okutma: kamera, el tipi okuyucu (klavye gibi yazar + Enter) ya da elle kod
  function koddanAyikla(metin) {
    let m = String(metin || '').trim();
    try { let u = new URL(m); let p = u.searchParams.get('parca'); if (p) return p.trim(); } catch (e) { /* düz kod */ }
    return m;
  }
  DM.parcaKodAyikla = koddanAyikla;
  DM.parcaOkut = function (metin) {
    let kod = koddanAyikla(metin);
    let karar = H5.okutmaKarari(kod, takip, yalnizSecili && istasyon ? secili : null);
    let sonuc = document.getElementById('pqSonuc');
    let yaz = (sinif, html) => { if (sonuc) { sonuc.className = 'pq-sonuc ' + sinif; sonuc.innerHTML = html; } };
    if (karar.tur === 'gecersiz' || karar.tur === 'bulunamadi') { yaz('hata', '✗ ' + esc(karar.mesaj) + ` <code>${esc(kod)}</code>`); if (navigator.vibrate) navigator.vibrate([80, 60, 80]); return Promise.resolve(karar); }
    if (karar.tur === 'yanlis_siparis') {
      let s = DM.siparis(karar.siparisId) || {};
      yaz('hata', `⚠️ YANLIŞ SİPARİŞ: <code>${esc(kod)}</code> “${esc(s.musteri || karar.siparisId)}” siparişine ait. Seçili sipariş: ${esc((DM.siparis(secili) || {}).musteri || '')}`);
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]); return Promise.resolve(karar);
    }
    if (!istasyon) { DM.parcaAc(kod); yaz('tamam', `<code>${esc(kod)}</code> açıldı.`); return Promise.resolve(karar); }
    // İstasyon modu: parça istasyonun aşamasına alınır
    let simdikiSira = SIRA.indexOf(karar.simdiki || 'bekliyor'), hedefSira = SIRA.indexOf(istasyon);
    if (simdikiSira >= hedefSira) { yaz('uyari', `ℹ️ <code>${esc(kod)}</code> zaten “${esc(ASAMA[karar.simdiki])}” aşamasında; yeni kayıt açılmadı.`); return Promise.resolve({ tur: 'zaten' }); }
    return DM.parcaAsama(kod, istasyon, 'istasyon: ' + ASAMA[istasyon]).then(ok => { if (ok) yaz('tamam', `✓ <code>${esc(kod)}</code> ${esc(karar.parca.ad)} → ${esc(ASAMA[istasyon])}`); return { tur: ok ? 'ilerledi' : 'hata' }; });
  };
  DM.parcaKodGir = function () {
    let v = DM.deger('pqKod'); if (!v) return;
    let kod = koddanAyikla(v);
    if (!DMH.parcaKodCoz(kod)) { alert('Kodu etiketteki gibi yazın (örn. dm_AB12C-007).'); return; }
    let el = document.getElementById('pqKod'); if (el) el.value = '';
    return DM.parcaOkut(kod);
  };
  // Ortak QR kamerası: alan = video alanı, geri(metin) = okununca, durum(açık mı) = açılıp kapanınca.
  // BarcodeDetector yoksa (iPad / Safari, Firefox) jsQR yalnız kamera ilk açıldığında yüklenir.
  let kamera = null;
  async function qrCozucu() {
    if ('BarcodeDetector' in window) {
      try { let f = await window.BarcodeDetector.getSupportedFormats(); if (f.includes('qr_code')) { let d = new window.BarcodeDetector({ formats: ['qr_code'] }); return async v => { let r = await d.detect(v); return r[0] ? r[0].rawValue : ''; }; } } catch (e) { /* jsQR ile devam */ }
    }
    if (!window.jsQR) await new Promise((tamam, hata) => { let s = document.createElement('script'); s.src = 'assets/js/vendor/jsqr.js'; s.onload = tamam; s.onerror = () => hata(new Error('QR okuyucu yüklenemedi')); document.head.appendChild(s); });
    let c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    return async v => {
      if (!v.videoWidth) return '';
      let o = Math.min(1, 800 / v.videoWidth); c.width = Math.round(v.videoWidth * o); c.height = Math.round(v.videoHeight * o);
      x.drawImage(v, 0, 0, c.width, c.height);
      let r = window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' }); return r ? r.data : '';
    };
  }
  DM.qrKameraAc = async function (alan, geri, durum) {
    if (!navigator.mediaDevices) { alert('Bu tarayıcı kamerayı açamıyor. Telefonun kendi kamera uygulamasıyla okutun ya da kodu elle yazın.'); return; }
    DM.qrKameraKapat();
    let k = kamera = { calis: true, alan, durum, akis: null };
    try {
      let coz = await qrCozucu();
      let akis = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (!k.calis) { akis.getTracks().forEach(t => t.stop()); return; }   // izin beklenirken kapatıldı
      k.akis = akis;
      let v = document.createElement('video'); v.muted = true; v.setAttribute('playsinline', ''); v.srcObject = akis; alan.prepend(v); k.video = v; await v.play();
      if (durum) durum(true);
      let son = '', sonZaman = 0;
      const dongu = async () => {
        if (!k.calis) return;
        try { let m = await coz(v); if (m && k.calis && (m !== son || Date.now() - sonZaman > 4000)) { son = m; sonZaman = Date.now(); geri(m); } } catch (e) { /* kare atlandı */ }
        setTimeout(dongu, 350);
      };
      dongu();
    } catch (e) { if (!k.calis) return; DM.qrKameraKapat(); alert('Kamera açılamadı: ' + (e.message || e) + '. Kodu elle yazabilirsiniz.'); }
  };
  DM.qrKameraKapat = function () {
    let k = kamera; if (!k) return; kamera = null; k.calis = false;
    if (k.akis) k.akis.getTracks().forEach(t => t.stop());
    if (k.video) k.video.remove();
    if (k.durum) k.durum(false);
  };
  DM.kameraAc = () => DM.qrKameraAc(document.getElementById('pqKamera'), DM.parcaOkut, acik => {
    let a = document.getElementById('pqKamera'), b = a.querySelector('button');
    if (acik && !b) a.insertAdjacentHTML('beforeend', '<button class="btn dm-ikincil" onclick="DM.kameraKapat()">Kamerayı kapat</button>'); else if (!acik && b) b.remove();
  });
  DM.kameraKapat = DM.qrKameraKapat;

  // QR ile açılış: panel.html?parca=KOD → giriş yapılınca parça ekranı
  let qrKod = new URLSearchParams(location.search).get('parca');
  if (qrKod) {
    let bekle = setInterval(() => {
      if (typeof oturumAcildi !== 'undefined' && oturumAcildi && siparisSnapshot && dinleyici) {
        let c = DMH.parcaKodCoz(qrKod);
        if (c && !takip[c.siparisId]) return;   // veri gelene kadar bekle
        clearInterval(bekle);
        switchTab('parcaView', null);
        DM.parcaAc(qrKod);
        history.replaceState({}, document.title, location.pathname);
      }
    }, 400);
    setTimeout(() => clearInterval(bekle), 10 * 60 * 1000);
  }

  // Kontrol merkezi: tüm parçaları paketlenen sipariş → sevkiyat kontrolü
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => Object.entries(takip).filter(([id, t]) => {
    let s = DM.siparis(id); if (!s || durumBilgi(s.durum).sira >= 10) return false;
    let il = ilerleme(t);
    return il.toplam && il.paket === il.toplam;
  }).map(([id]) => ({ o: 2, h: gorev('📦', `Tüm parçalar paketlendi: ${esc((DM.siparis(id) || {}).musteri || '')}`, 'Sevkiyat kontrolünü tamamlayın', `DM.siparisDosyasiAc('${esc(id)}','kontrol')`) })));

  const css = document.createElement('style');
  css.textContent = `.pq-cubuk{height:10px;background:#f1f5f9;border-radius:6px;overflow:hidden;margin:8px 0}.pq-cubuk i{display:block;height:100%;background:#15803d}
    .pq-asamalar{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.pq-asamalar .btn{min-height:50px;font-size:14px}.pq-ileri{width:100%;min-height:58px;font-size:17px;margin-top:6px}
    .pq-okut{border:1px solid var(--border);border-radius:12px;padding:10px;margin-bottom:10px;background:#fafaf8;display:flex;flex-direction:column;gap:8px}
    .pq-okut .satir{display:flex;gap:6px;flex-wrap:wrap}.pq-okut .satir>*{flex:1;min-width:140px;min-height:46px}
    .pq-sonuc{padding:8px 10px;border-radius:10px;font-size:14px;overflow-wrap:anywhere}.pq-sonuc:empty{display:none}.pq-sonuc.tamam{background:#ecfdf5;color:#166534}.pq-sonuc.hata{background:#fef2f2;color:#991b1b;font-weight:600}.pq-sonuc.uyari{background:#fffbeb;color:#92400e}
    #pqKamera video{width:100%;max-height:280px;border-radius:10px;background:#000}
    .pq-hareket{font-size:12.5px;padding:5px 0;border-bottom:1px solid var(--border);display:flex;flex-wrap:wrap;gap:4px 8px}.pq-hareket small{flex-basis:100%;color:var(--text-muted)}`;
  document.head.appendChild(css);

  DM.siparisDinle(ciz);
  DM.modul({
    id: 'parcaView', baslik: 'Parça Etiketleri (QR)', kisa: 'Parça QR', sonra: 'hataView',
    ikon: 'M3 11h8V3H3v8zm2-6h4v4H5V5zm8-2v8h8V3h-8zm6 6h-4V5h4v4zM3 21h8v-8H3v8zm2-6h4v4H5v-4zm13-2h-2v3h-3v2h3v3h2v-3h3v-2h-3z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">🏷 Parça Etiketleri ve Takibi</h2></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Her parçaya benzersiz kod ve QR. İstasyon seçip okutunca parça o aşamaya alınır; her okutma kim/ne zaman bilgisiyle kaydedilir.</p>
      <div class="dm-ust-arac" style="margin-bottom:10px"><select id="pqSiparis" onchange="DM.pqSec()"></select></div>
      <div class="pq-okut">
        <div class="satir"><select id="pqIstasyon" onchange="DM.pqIstasyon()"><option value="">İstasyon yok: okutunca parçayı aç</option>${ASAMALAR.slice(1).map(([a, ad]) => `<option value="${a}">İstasyon: ${esc(ad)}</option>`).join('')}</select>
          <label class="dm-kontrol" style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" checked onchange="DM.pqYalnizSecili(this.checked)"> Yalnız seçili siparişin parçaları (yanlış sipariş uyarısı)</label></div>
        <div class="satir"><input id="pqKod" placeholder="Parça kodu ya da okuyucu (örn. dm_AB12C-007)" autocomplete="off" onkeydown="if(event.key==='Enter'){event.preventDefault();DM.parcaKodGir();}">
          <button class="btn btn-primary" onclick="DM.parcaKodGir()">Okut</button><button class="btn dm-ikincil" onclick="DM.kameraAc()">📷 Kamera</button></div>
        <div id="pqKamera"></div><div id="pqSonuc" class="pq-sonuc"></div></div>
      <div id="pqGovde"></div></div>`,
    baslat, ac: ciz
  });
})();
