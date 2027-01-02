// ============================================================================
// Tedarikçi ve Satın Alma (yalnız yönetici ve ortak)
// tedarikciler/{id}: ad, telefon, yetkili, kategori, adres, not
// satin_alma/{id}: tedarikciId, tarih, kalemler[{stokId, ad, miktar, birim, birimFiyat}], toplam, durum (siparis|teslim|iptal), siparisId, stokaIslendi
// tedarikci_odemeleri/{id}: tedarikciId, tutar, tarih, aciklama, giderId
// Borç = teslim alınan alımlar − yapılan ödemeler. Ödeme, istenirse giderlere de "Tedarikçi Ödemesi" olarak işlenir (kasadan çıkan gerçek para).
// ============================================================================
(function () {
  'use strict';
  let tedarikciler = [], alimlar = [], odemeler = [];
  let dinleyiciler = [];
  let secili = null;

  function baslat() {
    if (dinleyiciler.length) return;
    const yenile = () => { ciz(); if (DM.kontrolYenile) DM.kontrolYenile(); };
    dinleyiciler.push(db.collection('tedarikciler').orderBy('ad').onSnapshot(s => { tedarikciler = []; s.forEach(d => tedarikciler.push({ id: d.id, ...d.data() })); yenile(); }, e => console.warn(e.message)));
    dinleyiciler.push(db.collection('satin_alma').orderBy('tarih', 'desc').onSnapshot(s => { alimlar = []; s.forEach(d => alimlar.push({ id: d.id, ...d.data() })); yenile(); }, e => console.warn(e.message)));
    dinleyiciler.push(db.collection('tedarikci_odemeleri').orderBy('tarih', 'desc').onSnapshot(s => { odemeler = []; s.forEach(d => odemeler.push({ id: d.id, ...d.data() })); yenile(); }, e => console.warn(e.message)));
  }
  function bakiye(tid) {
    let alim = alimlar.filter(a => a.tedarikciId === tid && a.durum === 'teslim').reduce((t, a) => t + (a.toplam || 0), 0);
    let odeme = odemeler.filter(o => o.tedarikciId === tid).reduce((t, o) => t + (o.tutar || 0), 0);
    return { alim, odeme, borc: alim - odeme, bekleyen: alimlar.filter(a => a.tedarikciId === tid && a.durum === 'siparis').length };
  }
  function tedAd(id) { let t = tedarikciler.find(x => x.id === id); return t ? t.ad : '(silinmiş tedarikçi)'; }
  DM.tedarikOzet = () => ({ tedarikciler, toplamBorc: tedarikciler.reduce((t, x) => t + Math.max(0, bakiye(x.id).borc), 0), bekleyenSiparis: alimlar.filter(a => a.durum === 'siparis'), alimlar });

  // Bir malzemenin son alış fiyatı ve tedarikçisi
  function sonAlis(stokId, ad) {
    for (let a of alimlar) {
      if (a.durum === 'iptal') continue;
      let k = (a.kalemler || []).find(x => (stokId && x.stokId === stokId) || (!stokId && x.ad === ad));
      if (k) return { fiyat: k.birimFiyat, tedarikciId: a.tedarikciId, tarih: a.tarih };
    }
    return null;
  }

  function ciz() {
    let kutu = document.getElementById('tdListe');
    if (!kutu) return;
    let toplamBorc = 0;
    kutu.innerHTML = tedarikciler.map(t => {
      let b = bakiye(t.id); toplamBorc += Math.max(0, b.borc);
      return `<div class="dm-fis" onclick="DM.tedarikciAc('${esc(t.id)}')"><b>${esc(t.ad)}</b><small>${esc(t.kategori || '')}${t.yetkili ? ' · ' + esc(t.yetkili) : ''}${t.telefon ? ' · ' + esc(t.telefon) : ''}</small>
        <small>Alım: ${tl(b.alim)} · Ödenen: ${tl(b.odeme)}</small>${b.borc > 0 ? `<span class="dm-etiket kirmizi">Borç ${tl(b.borc)}</span>` : '<span class="dm-etiket yesil">Borç yok</span>'}${b.bekleyen ? `<span class="dm-etiket sari">${b.bekleyen} bekleyen sipariş</span>` : ''}</div>`;
    }).join('') || '<div class="dm-bos">Henüz tedarikçi yok.</div>';
    let bekleyen = alimlar.filter(a => a.durum === 'siparis');
    document.getElementById('tdOzet').innerHTML = `<span>Tedarikçi: <b>${tedarikciler.length}</b></span><span>Toplam borç: <b style="${toplamBorc ? 'color:#b91c1c' : ''}">${tl(toplamBorc)}</b></span><span>Teslim bekleyen sipariş: <b>${bekleyen.length}</b></span>`;
    document.getElementById('tdAlimlar').innerHTML = alimlar.slice(0, 30).map(a => `<tr onclick="DM.alimAc('${esc(a.id)}')" style="cursor:pointer">
      <td>${DM.tarihYaz(a.tarih)}</td><td>${esc(tedAd(a.tedarikciId))}</td><td>${(a.kalemler || []).map(k => esc(k.ad) + ' ×' + k.miktar).join(', ')}</td>
      <td class="sag">${tl(a.toplam || 0)}</td><td>${a.durum === 'teslim' ? '<span class="dm-etiket yesil">Teslim alındı</span>' : (a.durum === 'iptal' ? '<span class="dm-etiket">İptal</span>' : '<span class="dm-etiket sari">Sipariş verildi</span>')}</td></tr>`).join('')
      || '<tr><td colspan="5" class="dm-bos">Henüz satın alma yok.</td></tr>';
    oneriCiz();
  }

  // Stok azaldığında satın alma önerisi
  function oneriCiz() {
    let kutu = document.getElementById('tdOneri');
    if (!kutu) return;
    let kritik = (typeof kritikStoklar === 'function') ? kritikStoklar() : [];
    let siparisteki = new Set();
    alimlar.filter(a => a.durum === 'siparis').forEach(a => (a.kalemler || []).forEach(k => k.stokId && siparisteki.add(k.stokId)));
    kutu.innerHTML = kritik.map(s => {
      let oneri = Math.max(1, Math.ceil((s.minimum || 0) * 2 - (s.miktar || 0)));
      let son = sonAlis(s.id, s.ad);
      return `<tr><td><b>${esc(s.ad)}</b><br><small style="color:var(--text-muted)">${esc(s.kategori || '')}</small></td><td class="sag">${s.miktar || 0} ${esc(s.birim || '')}</td><td class="sag">${s.minimum} ${esc(s.birim || '')}</td>
        <td class="sag"><b>${oneri} ${esc(s.birim || '')}</b></td><td>${son ? esc(tedAd(son.tedarikciId)) + '<br><small>' + tl(son.fiyat) + ' / ' + esc(s.birim || 'birim') + '</small>' : '-'}</td>
        <td>${siparisteki.has(s.id) ? '<span class="dm-etiket sari">Siparişte</span>' : `<button class="aj-btn" onclick="DM.oneridenSiparis('${esc(s.id)}', ${oneri})">Sipariş oluştur</button>`}</td></tr>`;
    }).join('') || '<tr><td colspan="6" class="dm-bos">Kritik seviyede malzeme yok. 👍</td></tr>';
  }

  DM.tedarikciAc = function (id) {
    let t = id ? tedarikciler.find(x => x.id === id) : {};
    t = t || {};
    let b = id ? bakiye(id) : null;
    let gecmis = id ? alimlar.filter(a => a.tedarikciId === id).slice(0, 15).map(a => `<div class="mk-dokum"><span>${DM.tarihYaz(a.tarih)} · ${(a.kalemler || []).map(k => esc(k.ad)).join(', ')} <small>${a.durum === 'teslim' ? 'teslim' : a.durum}</small></span><b>${tl(a.toplam || 0)}</b></div>`).join('') : '';
    let odHtml = id ? odemeler.filter(o => o.tedarikciId === id).slice(0, 15).map(o => `<div class="mk-dokum"><span>${DM.tarihYaz(o.tarih)} · ${esc(o.aciklama || 'Ödeme')}</span><b>${tl(o.tutar)}</b></div>`).join('') : '';
    // Alış fiyatları: her malzemenin son fiyatı
    let fiyatlar = {};
    if (id) alimlar.filter(a => a.tedarikciId === id && a.durum !== 'iptal').forEach(a => (a.kalemler || []).forEach(k => { if (!fiyatlar[k.ad]) fiyatlar[k.ad] = { f: k.birimFiyat, b: k.birim, t: a.tarih }; }));
    let wa = waNumara(t.telefon);
    DM.pencere(id ? esc(t.ad) : 'Yeni tedarikçi', `
      <div class="dm-form-grid">
        <div class="form-group"><label>Firma adı</label><input id="tdAd" value="${esc(t.ad || '')}"></div>
        <div class="form-group"><label>Ne satıyor?</label><input id="tdKat" placeholder="Örn: MDF-Lam, menteşe, boya" value="${esc(t.kategori || '')}"></div>
        <div class="form-group"><label>Yetkili kişi</label><input id="tdYetkili" value="${esc(t.yetkili || '')}"></div>
        <div class="form-group"><label>Telefon</label><input id="tdTel" type="tel" value="${esc(t.telefon || '')}"></div>
        <div class="form-group tam"><label>Adres / not</label><input id="tdNot" value="${esc(t.not || '')}"></div>
      </div>
      ${b ? `<div class="dm-ozet" style="margin-top:8px"><span>Toplam alım: <b>${tl(b.alim)}</b></span><span>Ödenen: <b>${tl(b.odeme)}</b></span><span>Borç: <b style="${b.borc > 0 ? 'color:#b91c1c' : ''}">${tl(b.borc)}</b></span></div>
        <h4 class="mt-h">Son alış fiyatları</h4>${Object.entries(fiyatlar).map(([k, v]) => `<div class="mk-dokum"><span>${esc(k)} <small>${DM.tarihYaz(v.t)}</small></span><b>${tl(v.f)} / ${esc(v.b || 'birim')}</b></div>`).join('') || '<div class="dm-bos">—</div>'}
        <h4 class="mt-h">Alış geçmişi</h4>${gecmis || '<div class="dm-bos">—</div>'}
        <h4 class="mt-h">Ödemeler</h4>${odHtml || '<div class="dm-bos">—</div>'}` : ''}`,
      `${id && DM.yetkili('yonetici') ? `<button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.tedarikciSil('${esc(id)}')">Sil</button>` : ''}
       ${wa ? `<a class="btn dm-ikincil" href="https://wa.me/${wa}" target="_blank" rel="noopener">💬</a>` : ''}
       ${id ? `<button class="btn dm-ikincil" onclick="DM.alimAc(null, '${esc(id)}')">+ Satın alma</button><button class="btn dm-ikincil" onclick="DM.odemeAc('${esc(id)}')">+ Ödeme</button>` : ''}
       <button class="btn btn-primary" onclick="DM.tedarikciKaydet(${id ? `'${esc(id)}'` : 'null'})">Kaydet</button>`);
  };
  DM.tedarikciKaydet = function (id) {
    let ad = DM.deger('tdAd'); if (!ad) { alert('Firma adı girin.'); return; }
    let veri = { ad, kategori: DM.deger('tdKat'), yetkili: DM.deger('tdYetkili'), telefon: DM.deger('tdTel'), not: DM.deger('tdNot'), guncelleme: DM.zaman() };
    (id ? db.collection('tedarikciler').doc(id).set(veri, { merge: true }) : db.collection('tedarikciler').add(veri)).then(() => DM.pencereKapat()).catch(DM.hata);
  };
  DM.tedarikciSil = function (id) {
    if (alimlar.some(a => a.tedarikciId === id) && !confirm('Bu tedarikçinin alım kayıtları var. Kayıtlar kalır, yalnız kart silinir. Devam edilsin mi?')) return;
    if (!confirm('Tedarikçi kartı silinsin mi?')) return;
    db.collection('tedarikciler').doc(id).delete().then(() => DM.pencereKapat()).catch(DM.hata);
  };

  // ------------------------------------------------------------------ Satın alma siparişi
  let taslakKalemler = [];
  function kalemSatiri(k, i) {
    let stokSec = (typeof stokVerisi !== 'undefined' ? stokVerisi : []).map(s => `<option value="${esc(s.id)}" ${k.stokId === s.id ? 'selected' : ''}>${esc(s.ad)}</option>`).join('');
    return `<tr><td><select class="saStok" data-i="${i}" onchange="DM.saStokSec(${i}, this.value)"><option value="">— stokta yok / serbest —</option>${stokSec}</select>
      <input class="saAd" data-i="${i}" placeholder="Malzeme adı" value="${esc(k.ad || '')}" style="margin-top:4px"></td>
      <td><input class="saMiktar" data-i="${i}" type="number" min="0" step="any" value="${k.miktar || ''}" style="width:80px"></td>
      <td><input class="saBirim" data-i="${i}" value="${esc(k.birim || 'adet')}" style="width:70px"></td>
      <td><input class="saFiyat" data-i="${i}" type="number" min="0" step="any" value="${k.birimFiyat || ''}" style="width:100px"></td>
      <td><button class="aj-btn" onclick="DM.saKalemSil(${i})">✕</button></td></tr>`;
  }
  function kalemleriOku() {
    return taslakKalemler.map((k, i) => ({
      stokId: (document.querySelector(`.saStok[data-i="${i}"]`) || {}).value || null,
      ad: ((document.querySelector(`.saAd[data-i="${i}"]`) || {}).value || '').trim(),
      miktar: parseFloat((document.querySelector(`.saMiktar[data-i="${i}"]`) || {}).value) || 0,
      birim: ((document.querySelector(`.saBirim[data-i="${i}"]`) || {}).value || '').trim(),
      birimFiyat: parseFloat((document.querySelector(`.saFiyat[data-i="${i}"]`) || {}).value) || 0
    }));
  }
  function kalemTablosu() {
    let t = document.getElementById('saKalemler'); if (!t) return;
    t.innerHTML = taslakKalemler.map(kalemSatiri).join('');
    let top = taslakKalemler.reduce((x, k) => x + (k.miktar || 0) * (k.birimFiyat || 0), 0);
    document.getElementById('saToplam').innerText = tl(top);
  }
  DM.saKalemEkle = function () { taslakKalemler = kalemleriOku(); taslakKalemler.push({ birim: 'adet' }); kalemTablosu(); };
  DM.saKalemSil = function (i) { taslakKalemler = kalemleriOku(); taslakKalemler.splice(i, 1); kalemTablosu(); };
  DM.saStokSec = function (i, stokId) {
    taslakKalemler = kalemleriOku();
    let s = (stokVerisi || []).find(x => x.id === stokId);
    if (s) { taslakKalemler[i].ad = s.ad; taslakKalemler[i].birim = s.birim || 'adet'; let son = sonAlis(s.id, s.ad); if (son && !taslakKalemler[i].birimFiyat) taslakKalemler[i].birimFiyat = son.fiyat; }
    kalemTablosu();
  };
  DM.oneridenSiparis = function (stokId, miktar) {
    let s = (stokVerisi || []).find(x => x.id === stokId);
    let son = s ? sonAlis(s.id, s.ad) : null;
    DM.alimAc(null, son ? son.tedarikciId : null, [{ stokId, ad: s ? s.ad : '', miktar, birim: s ? s.birim : 'adet', birimFiyat: son ? son.fiyat : 0 }]);
  };
  DM.alimAc = function (id, tedarikciId, hazirKalemler) {
    let a = id ? alimlar.find(x => x.id === id) : null;
    a = a || { tedarikciId: tedarikciId || '', tarih: DM.bugunIso(), durum: 'siparis', kalemler: hazirKalemler || [{ birim: 'adet' }] };
    taslakKalemler = JSON.parse(JSON.stringify(a.kalemler || []));
    let kilitli = a.durum === 'teslim';
    DM.pencere(id ? 'Satın alma' : 'Yeni satın alma siparişi', `
      <div class="dm-form-grid">
        <div class="form-group"><label>Tedarikçi</label><select id="saTed"><option value="">Seçin</option>${tedarikciler.map(t => `<option value="${esc(t.id)}" ${a.tedarikciId === t.id ? 'selected' : ''}>${esc(t.ad)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Sipariş tarihi</label><input id="saTarih" type="date" value="${esc(a.tarih || DM.bugunIso())}"></div>
        <div class="form-group"><label>Beklenen teslim</label><input id="saBeklenen" type="date" value="${esc(a.beklenenTarih || '')}"></div>
        <div class="form-group"><label>İlgili müşteri siparişi (varsa)</label><select id="saSiparis"><option value="">— genel stok —</option>${DM.siparisSecenekleri(s => durumBilgi(s.durum).sira >= 7)}</select></div>
      </div>
      <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Malzeme</th><th>Miktar</th><th>Birim</th><th>Birim fiyat</th><th></th></tr></thead><tbody id="saKalemler"></tbody></table></div>
      ${kilitli ? '' : '<button class="aj-btn" style="margin-top:8px" onclick="DM.saKalemEkle()">+ Kalem ekle</button>'}
      <div class="dm-ozet" style="margin-top:10px"><span>Toplam: <b id="saToplam">0 ₺</b></span>${kilitli ? `<span>Teslim alındı: <b>${DM.tarihYaz(a.teslimTarihi)}</b>${a.stokaIslendi ? ' · stoka işlendi' : ''}</span>` : ''}</div>`,
      `${id && DM.yetkili('yonetici') ? `<button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.alimSil('${esc(id)}')">Sil</button>` : ''}
       ${id && a.durum === 'siparis' ? `<button class="btn dm-ikincil" onclick="DM.alimIptal('${esc(id)}')">İptal et</button>` : ''}
       ${!kilitli ? `<button class="btn dm-ikincil" onclick="DM.alimKaydet(${id ? `'${esc(id)}'` : 'null'}, false)">Kaydet (sipariş verildi)</button>
       <button class="btn btn-primary" onclick="DM.alimKaydet(${id ? `'${esc(id)}'` : 'null'}, true)">✓ Teslim alındı, stoka işle</button>` : ''}`);
    let ss = document.getElementById('saSiparis'); if (ss && a.siparisId) ss.value = a.siparisId;
    kalemTablosu();
    document.getElementById('saKalemler').addEventListener('input', () => { taslakKalemler = kalemleriOku(); document.getElementById('saToplam').innerText = tl(taslakKalemler.reduce((x, k) => x + k.miktar * k.birimFiyat, 0)); });
  };
  DM.alimKaydet = function (id, teslim) {
    let ted = DM.deger('saTed'); if (!ted) { alert('Tedarikçi seçin.'); return; }
    let kalemler = kalemleriOku().filter(k => k.ad && k.miktar > 0);
    if (!kalemler.length) { alert('En az bir malzeme ve miktar girin.'); return; }
    let toplam = Math.round(kalemler.reduce((x, k) => x + k.miktar * k.birimFiyat, 0) * 100) / 100;
    let veri = { tedarikciId: ted, tarih: DM.deger('saTarih') || DM.bugunIso(), beklenenTarih: DM.deger('saBeklenen'), siparisId: DM.deger('saSiparis') || null,
      kalemler, toplam, durum: teslim ? 'teslim' : 'siparis', guncelleme: DM.zaman(), guncelleyen: DM.kullanici() };
    let ref = id ? db.collection('satin_alma').doc(id) : db.collection('satin_alma').doc();
    let b = db.batch();
    if (teslim) {
      veri.teslimTarihi = DM.bugunIso(); veri.stokaIslendi = true;
      kalemler.filter(k => k.stokId).forEach(k => {
        b.update(db.collection('stok').doc(k.stokId), { miktar: firebase.firestore.FieldValue.increment(k.miktar) });
        b.set(db.collection('stok_hareket').doc(), { stokId: k.stokId, stokAd: k.ad, tip: 'giris', miktar: k.miktar, aciklama: 'Satın alma: ' + tedAd(ted), siparisId: veri.siparisId, kullanici: DM.kullanici(), zaman: DM.zaman() });
      });
    }
    b.set(ref, veri, { merge: true });
    // Malzeme fiyat geçmişi: teslim alınan her kalemin alış fiyatı tarihiyle saklanır.
    if (teslim) kalemler.filter(k => k.birimFiyat > 0).forEach(k => b.set(db.collection('fiyat_gecmisi').doc(), {
      malzeme: k.ad, stokId: k.stokId || null, birim: k.birim || '', fiyat: k.birimFiyat, tedarikciId: ted, tedarikci: tedAd(ted),
      tarih: veri.teslimTarihi, kaynak: 'satin_alma', alimId: ref.id, kullanici: DM.kullanici(), zaman: DM.zaman() }));
    b.commit().then(() => DM.pencereKapat()).catch(DM.hata);
  };
  DM.alimIptal = function (id) { if (confirm('Sipariş iptal edilsin mi?')) db.collection('satin_alma').doc(id).update({ durum: 'iptal' }).then(() => DM.pencereKapat()).catch(DM.hata); };
  DM.alimSil = function (id) {
    let a = alimlar.find(x => x.id === id);
    if (a && a.stokaIslendi && !confirm('Bu alım stoka işlenmişti; silmek stoğu geri almaz. Devam edilsin mi?')) return;
    if (confirm('Satın alma kaydı kalıcı olarak silinsin mi?')) db.collection('satin_alma').doc(id).delete().then(() => DM.pencereKapat()).catch(DM.hata);
  };

  // ------------------------------------------------------------------ Tedarikçiye ödeme
  DM.odemeAc = function (tid) {
    let b = bakiye(tid);
    DM.pencere('Ödeme: ' + esc(tedAd(tid)), `
      <p style="font-size:13px">Güncel borç: <b>${tl(b.borc)}</b></p>
      <div class="dm-form-grid">
        <div class="form-group"><label>Tutar (₺)</label><input id="toTutar" inputmode="decimal" autocomplete="off" value="${b.borc > 0 ? (Math.round(b.borc * 100) / 100).toLocaleString('tr-TR') : ''}"></div>
        <div class="form-group"><label>Tarih</label><input id="toTarih" type="date" value="${DM.bugunIso()}"></div>
        <div class="form-group tam"><label>Ödeme yöntemi</label><select id="toYontem">${document.getElementById('expYontem').innerHTML}</select></div>
        <div class="form-group tam"><label>Açıklama</label><input id="toAciklama" placeholder="Örn: Ocak ayı hesabı"></div>
        <label class="dm-kontrol tam"><input type="checkbox" id="toGider" checked> Kasadan çıktı olarak Muhasebe giderlerine de işle</label>
      </div>`, `<button class="btn btn-primary" onclick="DM.odemeKaydet('${esc(tid)}')">Ödemeyi kaydet</button>`);
  };
  DM.odemeKaydet = function (tid) {
    let tutar = DMH7.paraOku(DM.deger('toTutar')); if (!(tutar > 0)) { alert('Tutarı rakamla yazın. Örnek: 12.500'); return; }
    let yontem = DM.deger('toYontem'); if (!yontem) { alert('Ödeme yöntemini seçin.'); return; }
    let tarih = DM.deger('toTarih') || DM.bugunIso();
    let aciklama = DM.deger('toAciklama');
    let b = db.batch();
    let odRef = db.collection('tedarikci_odemeleri').doc();
    let veri = { tedarikciId: tid, tutar, tarih, aciklama, yontem, kaydeden: DM.kullanici(), zaman: DM.zaman() };
    if (document.getElementById('toGider').checked) {
      let gRef = db.collection('giderler').doc();
      veri.giderId = gRef.id;
      let t = isoTarih(tarih) || new Date();
      b.set(gRef, { tur: 'Tedarikçi Ödemesi', tutar, aciklama: tedAd(tid) + (aciklama ? ' – ' + aciklama : ''), siparisId: null, yontem, tarih: t.toLocaleDateString('tr-TR'), timestamp: DM.zaman() });
    }
    b.set(odRef, veri);
    b.commit().then(() => DM.pencereKapat()).catch(DM.hata);
  };

  DM.modul({
    id: 'tedarikView', baslik: 'Tedarikçi ve Satın Alma', kisa: 'Satın alma', sonra: 'stokView',
    ikon: 'M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0 0 20 4H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z',
    roller: ['yonetici', 'ortak'],
    html: `
      <div class="card">
        <div class="card-header"><h2 class="card-title">🏭 Tedarikçiler</h2><div class="dm-ust-arac"><button class="btn dm-ikincil" onclick="DM.alimAc(null)">+ Satın alma</button><button class="btn btn-primary" onclick="DM.tedarikciAc(null)">+ Tedarikçi</button></div></div>
        <div class="dm-ozet" id="tdOzet"></div>
        <div class="dm-kart-grid" id="tdListe" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))"></div>
      </div>
      <div class="card">
        <h3 class="gd-h">⚠️ Satın alma önerileri (stok minimumun altında)</h3>
        <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Malzeme</th><th class="sag">Stok</th><th class="sag">Minimum</th><th class="sag">Önerilen</th><th>Son tedarikçi</th><th></th></tr></thead><tbody id="tdOneri"></tbody></table></div>
      </div>
      <div class="card">
        <h3 class="gd-h">🧾 Son satın almalar</h3>
        <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Tarih</th><th>Tedarikçi</th><th>Kalemler</th><th class="sag">Tutar</th><th>Durum</th></tr></thead><tbody id="tdAlimlar"></tbody></table></div>
      </div>`,
    baslat, ac: ciz
  });
})();
