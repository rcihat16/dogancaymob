// ============================================================================
// V4 – İş bazlı çalışma süresi (üretim maliyetini doğru hesaplamak için)
// is_sureleri/{id}: siparisId, asama, personel (e-posta), baslangic, bitis (sunucu saati), durum 'aktif'|'bitti', not
//   Süre sunucu saatlerinden hesaplanır; yönetici düzeltmesi sureDk + duzeltme alanıyla yapılır.
// sure_kilit/{e-posta}: { aktif: kayıt kimliği | '' } → bir kişinin aynı anda iki açık süresi olamaz (kural zorunlu kılar).
// Tahmini süre: ayarlar_ic/sure_tahmin (aşama → cephe m² başına dakika). Saat ücreti: ayarlar_gizli/iscilik (yalnız yönetici/ortak).
// Bu ekran personel gözetimi için değildir: çalışan yalnız kendi kayıtlarını görür; raporlar sipariş ve aşama bazındadır.
// ============================================================================
(function () {
  'use strict';
  let kayitlar = [], kilit = null, tahmin = {}, saatUcret = 0;
  let d = [];
  const ASAMA = Object.fromEntries(DMH.SURE_ASAMALARI);
  const patron = () => DM.yetkili('yonetici', 'ortak');
  let sayac = null;

  function baslat() {
    if (d.length) return;
    let ben = DM.kullanici();
    let sinir = new Date(Date.now() - 120 * 86400000);
    let q = patron() ? db.collection('is_sureleri').where('baslangic', '>=', sinir) : db.collection('is_sureleri').where('personel', '==', ben);
    d.push(q.onSnapshot(sn => { kayitlar = []; sn.forEach(x => kayitlar.push({ id: x.id, ...x.data() })); ciz(); }, e => console.warn('Süreler okunamadı:', e.message)));
    d.push(db.collection('sure_kilit').doc(ben).onSnapshot(x => { kilit = x.exists ? x.data() : null; ciz(); }, e => console.warn(e.message)));
    d.push(db.collection('ayarlar_ic').doc('sure_tahmin').onSnapshot(x => { tahmin = x.exists ? x.data() : {}; ciz(); }, e => console.warn(e.message)));
    if (patron()) d.push(db.collection('ayarlar_gizli').doc('iscilik').onSnapshot(x => { saatUcret = x.exists ? +x.data().saatUcret || 0 : 0; ciz(); }, e => console.warn(e.message)));
    sayac = setInterval(() => { let e = document.getElementById('szSayac'); if (e) e.textContent = gecen(); }, 1000);
  }
  DM.saatUcret = () => (patron() ? saatUcret : 0);
  const aktifKayit = () => kilit && kilit.aktif ? kayitlar.find(k => k.id === kilit.aktif) || { id: kilit.aktif } : null;
  function gecen() {
    let a = aktifKayit(); let b = a && DMH.tarihAl(a.baslangic); if (!b) return '00:00:00';
    let s = Math.max(0, Math.floor((Date.now() - b) / 1000));
    return [Math.floor(s / 3600), Math.floor(s % 3600 / 60), s % 60].map(x => String(x).padStart(2, '0')).join(':');
  }
  const m2 = s => parseFloat(String((s && s.m2) || 0).replace(',', '.')) || 0;
  DM.sureOzetSiparis = function (siparisId) {
    let s = DM.siparis(siparisId) || {};
    return DMH.sureOzet(kayitlar.filter(k => k.siparisId === siparisId), m2(s), tahmin, patron() ? saatUcret : 0);
  };

  function ciz() {
    let k = document.getElementById('szAktif'); if (!k) return;
    let a = aktifKayit();
    if (a) {
      let s = DM.siparis(a.siparisId) || {};
      k.innerHTML = `<div class="sz-aktif"><small>Şu an çalışılan iş</small><b>${esc(s.musteri || a.siparisId || '')}</b><span>${esc(ASAMA[a.asama] || a.asama || '')}</span>
        <div class="sz-sayac" id="szSayac">${gecen()}</div>
        <input id="szNot" maxlength="200" placeholder="Not (isteğe bağlı)"><button class="btn sz-dur" onclick="DM.sureBitir()">■ Bitir</button></div>`;
    } else {
      let l = siparisSnapshot ? siparisleriListele().filter(s => { let x = durumBilgi(s.durum).sira; return x >= 6 && x <= 12; }) : [];
      k.innerHTML = `<div class="dm-form-grid"><div class="form-group tam"><label>Sipariş</label><select id="szSiparis" style="font-size:16px;padding:12px">${l.map(s => `<option value="${esc(s.id)}">${esc(s.musteri)} · ${esc(TUR_ADLARI[s.mobilyaTuru] || '')}</option>`).join('')}</select></div>
        <div class="form-group tam"><label>İş</label><div class="sz-asamalar">${DMH.SURE_ASAMALARI.map(([x, ad], i) => `<label><input type="radio" name="szAsama" value="${x}" ${i === 1 ? 'checked' : ''}><span>${esc(ad)}</span></label>`).join('')}</div></div></div>
        <button class="btn btn-primary sz-basla" onclick="DM.sureBaslat()" ${l.length ? '' : 'disabled'}>▶ Başlat</button>
        ${l.length ? '' : '<p class="dm-bos">Üretimde sipariş yok.</p>'}`;
    }
    let ben = DM.kullanici(), bugun = DM.bugunIso();
    let benim = kayitlar.filter(x => x.personel === ben && x.baslangic && DMH.isoGun(DMH.tarihAl(x.baslangic)) === bugun).sort((x, y) => DMH.tarihAl(y.baslangic) - DMH.tarihAl(x.baslangic));
    document.getElementById('szBugun').innerHTML = benim.map(x => { let s = DM.siparis(x.siparisId) || {};
      return `<div class="mk-dokum"><span>${esc(s.musteri || x.siparisId)} <small>${esc(ASAMA[x.asama] || '')}${x.durum === 'aktif' ? ' · devam ediyor' : ''}</small></span><b style="font-weight:500">${DMH.sureYaz(DMH.kayitDakika(x))}</b></div>`; }).join('')
      || '<div class="dm-bos">Bugün kayıt yok.</div>';
    raporCiz();
  }

  function raporCiz() {
    let k = document.getElementById('szRapor'); if (!k) return;
    if (!patron()) { k.closest('.card').style.display = 'none'; return; }
    k.closest('.card').style.display = '';
    let ids = [...new Set(kayitlar.map(x => x.siparisId))];
    let satir = ids.map(id => ({ s: DM.siparis(id) || { id, musteri: id }, o: DM.sureOzetSiparis(id) })).sort((a, b) => b.o.gercek - a.o.gercek);
    k.innerHTML = satir.map(({ s, o }) => `<tr onclick="DM.siparisDosyasiAc('${esc(s.id)}','sure')" style="cursor:pointer"><td><b>${esc(s.musteri)}</b><br><small style="color:var(--text-muted)">${m2(s)} m²</small></td>
      <td class="sag">${DMH.sureYaz(o.tahmin)}</td><td class="sag">${DMH.sureYaz(o.gercek)}</td><td class="sag" style="color:${o.fark > 0 ? '#b45309' : '#15803d'}">${o.fark > 0 ? '+' : ''}${DMH.sureYaz(Math.abs(o.fark)).replace(/^/, o.fark < 0 ? '−' : '')}</td>
      <td class="sag">${o.verimlilik == null ? '-' : o.verimlilik + '%'}</td><td class="sag">${o.iscilikMaliyeti == null ? '<small>ücret girilmedi</small>' : tl(o.iscilikMaliyeti)}</td></tr>`).join('')
      || '<tr><td colspan="6" class="dm-bos">Henüz süre kaydı yok.</td></tr>';
    let acik = kayitlar.filter(x => x.durum === 'aktif');
    document.getElementById('szAcik').innerHTML = acik.map(x => { let s = DM.siparis(x.siparisId) || {}; let dk = DMH.kayitDakika(x);
      return `<div class="mk-dokum"><span>${esc(x.personel)} <small>${esc(s.musteri || '')} · ${esc(ASAMA[x.asama] || '')}</small></span><b style="font-weight:500;${dk > 600 ? 'color:#b91c1c' : ''}">${DMH.sureYaz(dk)} <button class="aj-btn" onclick="DM.sureDuzelt('${esc(x.id)}')">Düzelt</button></b></div>`; }).join('')
      || '<div class="dm-bos">Açık süre yok.</div>';
    document.getElementById('szUcret').textContent = saatUcret ? tl(saatUcret) + ' / saat' : 'girilmedi';
  }

  DM.sureBaslat = function () {
    let siparisId = DM.deger('szSiparis'), asama = (document.querySelector('input[name=szAsama]:checked') || {}).value;
    if (!siparisId || !asama) { alert('Sipariş ve iş seçin.'); return; }
    let ben = DM.kullanici(), kRef = db.collection('sure_kilit').doc(ben), ref = db.collection('is_sureleri').doc();
    db.runTransaction(tr => tr.get(kRef).then(k => {
      if (k.exists && k.data().aktif) throw new Error('Zaten açık bir iş süreniz var. Önce onu bitirin.');
      tr.set(ref, { siparisId, asama, personel: ben, durum: 'aktif', baslangic: DM.zaman() });
      tr.set(kRef, { aktif: ref.id, guncelleme: DM.zaman() });
    })).catch(DM.hata);
  };
  DM.sureBitir = function () {
    let a = aktifKayit(); if (!a) return;
    let ben = DM.kullanici();
    let b = db.batch();
    b.update(db.collection('is_sureleri').doc(a.id), { durum: 'bitti', bitis: DM.zaman(), not: DM.deger('szNot').slice(0, 200) });
    b.set(db.collection('sure_kilit').doc(ben), { aktif: '', guncelleme: DM.zaman() });
    b.commit().catch(DM.hata);
  };
  // Yönetici/ortak: unutulan süreyi kapatır ya da süreyi düzeltir
  DM.sureDuzelt = function (id) {
    let x = kayitlar.find(k => k.id === id); if (!x) return;
    DM.pencere('Süre düzelt', `<p style="font-size:13px;margin:0 0 8px">${esc(x.personel)} · ${esc(ASAMA[x.asama] || '')} · ölçülen ${DMH.sureYaz(DMH.kayitDakika(x))}</p>
      <div class="form-group"><label>Gerçek çalışma süresi (dakika)</label><input id="szDk" type="number" min="0" max="1439" value="${Math.min(DMH.kayitDakika(x), 600)}"></div>`,
      `<button class="btn btn-primary" onclick="DM.sureDuzeltKaydet('${esc(id)}')">Kaydet</button>`);
  };
  DM.sureDuzeltKaydet = function (id) {
    let x = kayitlar.find(k => k.id === id); if (!x) return;
    let dk = Math.round(DM.sayi('szDk')); if (!(dk >= 0 && dk < 24 * 60)) { alert('Geçerli bir dakika girin.'); return; }
    let b = db.batch();
    b.update(db.collection('is_sureleri').doc(id), { durum: 'bitti', bitis: x.bitis || DM.zaman(), sureDk: dk, duzelten: DM.kullanici() });
    if (x.durum === 'aktif') b.set(db.collection('sure_kilit').doc(x.personel), { aktif: '', guncelleme: DM.zaman() });
    b.commit().then(() => DM.pencereKapat()).catch(DM.hata);
  };
  DM.sureAyarAc = function () {
    DM.pencere('Süre ve işçilik ayarları', `<p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Tahmini süre, siparişin cephe m²'si başına dakika olarak girilir. Başlangıç değerleri örnektir; kendi atölyenizin ölçümlerine göre düzeltin.</p>
      <div class="dm-form-grid">${DMH.SURE_ASAMALARI.map(([x, ad]) => `<div class="form-group"><label>${esc(ad)} (dk / m²)</label><input class="szT" data-k="${x}" type="number" min="0" value="${esc(tahmin[x] != null ? tahmin[x] : DMH.SURE_TAHMIN_VARSAYILAN[x])}"></div>`).join('')}
      <div class="form-group tam"><label>Saatlik işçilik maliyeti (₺, yalnız yönetici ve ortak görür)</label><input id="szUcretG" type="number" min="0" value="${esc(saatUcret || '')}"></div></div>`,
      `<button class="btn btn-primary" onclick="DM.sureAyarKaydet()">Kaydet</button>`);
  };
  DM.sureAyarKaydet = function () {
    let t = {}; document.querySelectorAll('.szT').forEach(i => t[i.dataset.k] = Math.max(0, parseFloat(i.value) || 0));
    let b = db.batch();
    b.set(db.collection('ayarlar_ic').doc('sure_tahmin'), Object.assign(t, { guncelleyen: DM.kullanici() }));
    b.set(db.collection('ayarlar_gizli').doc('iscilik'), { saatUcret: Math.max(0, DM.sayi('szUcretG')), guncelleyen: DM.kullanici() }, { merge: true });
    b.commit().then(() => DM.pencereKapat()).catch(DM.hata);
  };

  // Sipariş dosyası: Süre sekmesi
  DM.sdEkSekmeler.push({ k: 'sure', ad: 'Süre', roller: ['yonetici', 'ortak'], ciz(g, s) {
    let o = DM.sureOzetSiparis(s.id);
    g.innerHTML = `<p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Tahmin: cephe ${m2(s)} m² × aşama dakikası. Gerçek: atölyede başlatılıp bitirilen süreler.</p>
      <div class="dm-ozet"><span>Tahmini: <b>${DMH.sureYaz(o.tahmin)}</b></span><span>Gerçek: <b>${DMH.sureYaz(o.gercek)}</b></span><span>Fark: <b>${o.fark > 0 ? '+' : ''}${o.fark} dk</b></span><span>Verimlilik: <b>${o.verimlilik == null ? '-' : o.verimlilik + '%'}</b></span><span>İşçilik maliyeti: <b>${o.iscilikMaliyeti == null ? '-' : tl(o.iscilikMaliyeti)}</b></span></div>
      <table class="dm-tablo"><thead><tr><th>Aşama</th><th class="sag">Tahmini</th><th class="sag">Gerçek</th><th class="sag">Fark</th></tr></thead><tbody>
      ${Object.values(o.asamalar).map(a => `<tr><td>${esc(a.ad)}</td><td class="sag">${DMH.sureYaz(a.tahmin)}</td><td class="sag">${DMH.sureYaz(a.gercek)}</td><td class="sag" style="color:${a.fark > 0 ? '#b45309' : 'inherit'}">${a.fark > 0 ? '+' : ''}${a.fark} dk</td></tr>`).join('')}</tbody></table>`;
  } });

  // Kontrol merkezi: 10 saati geçen açık süre (unutulmuş olabilir)
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => {
    let ben = DM.kullanici();
    return kayitlar.filter(x => x.durum === 'aktif' && DMH.kayitDakika(x) > 600 && (patron() || x.personel === ben))
      .map(x => ({ o: 2, h: gorev('⏱', `Açık kalmış süre: ${esc(x.personel)}`, `${DMH.sureYaz(DMH.kayitDakika(x))} · ${esc(ASAMA[x.asama] || '')}`, `switchTab('sureView', null)`) }));
  });

  const css = document.createElement('style');
  css.textContent = `.sz-aktif{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:12px}.sz-aktif b{font-size:18px}
    .sz-sayac{font-size:44px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:1px;margin:6px 0}
    .sz-aktif input{width:100%;max-width:420px;font-size:16px;padding:12px;border:1px solid var(--border);border-radius:12px;box-sizing:border-box}
    .sz-dur{width:100%;max-width:420px;min-height:56px;font-size:18px;background:#b91c1c;color:#fff;border:0;border-radius:14px}
    .sz-basla{width:100%;min-height:56px;font-size:18px}
    .sz-asamalar{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
    .sz-asamalar label{display:block}.sz-asamalar input{display:none}
    .sz-asamalar span{display:block;padding:14px 10px;border:1px solid var(--border);border-radius:12px;text-align:center;font-weight:600;cursor:pointer;background:#fff}
    .sz-asamalar input:checked+span{background:var(--primary,#1c1b19);color:#fff;border-color:transparent}`;
  document.head.appendChild(css);

  DM.siparisDinle(ciz);
  DM.modul({
    id: 'sureView', baslik: 'İş Süreleri', kisa: 'Süre', sonra: 'uretimView',
    ikon: 'M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8.03-6.61 1.42-1.42c-.43-.51-.9-.99-1.41-1.41l-1.42 1.42A8.962 8.962 0 0 0 12 4c-4.97 0-9 4.03-9 9s4.02 9 9 9 9-4.03 9-9c0-2.12-.74-4.07-1.97-5.61zM12 20c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">⏱ İş Süreleri</h2></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">İşe başlarken "Başlat", bitince "Bitir". Amaç üretim maliyetini doğru hesaplamaktır; herkes yalnız kendi kayıtlarını görür.</p>
      <div id="szAktif"></div></div>
      <div class="card"><h3 class="gd-h">Bugünkü kayıtlarım</h3><div id="szBugun"></div></div>
      <div class="card"><div class="card-header"><h3 class="gd-h" style="margin:0">📊 Sipariş bazında süre ve işçilik</h3><button class="btn dm-ikincil" onclick="DM.sureAyarAc()">Ayarlar</button></div>
        <p style="font-size:12.5px;color:var(--text-muted);margin:4px 0 8px">Saat ücreti: <b id="szUcret"></b>. Verimlilik = tahmini süre / gerçek süre.</p>
        <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Sipariş</th><th class="sag">Tahmini</th><th class="sag">Gerçek</th><th class="sag">Fark</th><th class="sag">Verimlilik</th><th class="sag">İşçilik</th></tr></thead><tbody id="szRapor"></tbody></table></div>
        <h4 style="font-size:13px;margin:12px 0 4px">Açık süreler</h4><div id="szAcik"></div></div>`,
    baslat, ac: ciz
  });
})();
