// ============================================================================
// V5-1 – Akıllı fiyat ve minimum kâr koruması
// ayarlar_gizli/fiyat_kurali {hedefKar, minKar, fireYuzde, beklenmeyenYuzde, surum}  + fiyat_kurali_gecmis/v{surum}  (yalnız yönetici/ortak)
// fiyat_onaylari/{siparisId}  {satisFiyat, durum: uygun|istisna, gerekce, onaylayan, zaman, kuralSurum, no}   (ofis okur, maliyet içermez)
// fiyat_onay_maliyet/{siparisId}  {bilesenler (10 kalem), maliyet, minFiyat, hedefFiyat, ...}               (yalnız yönetici/ortak)
// fiyat_onay_gecmisi/{siparisId}_{no}  her onayın değiştirilemez kopyası
// Güvenlik kuralı: personel/atölye fiyat onayı olmadan teklifi kesin siparişe (7+) geçiremez; onaylanan fiyat siparişteki tutarla aynı olmalı.
// Eski teklif_maliyet kayıtları değiştirilmez; onay anındaki döküm ayrı belgede saklanır.
// ============================================================================
(function () {
  'use strict';
  const H = window.DMH5;
  let kural = null, onaylar = {}, dinleyiciler = [];
  const patron = () => DM.yetkili('yonetici', 'ortak');
  const BILESEN = H.MALIYET_BILESENLERI;

  function baslat() {
    if (dinleyiciler.length) return;
    dinleyiciler.push(db.collection('fiyat_onaylari').onSnapshot(sn => { onaylar = {}; sn.forEach(d => onaylar[d.id] = d.data()); ciz(); if (DM.kontrolYenile) DM.kontrolYenile(); }, e => console.warn('Fiyat onayları okunamadı:', e.message)));
    if (patron()) dinleyiciler.push(db.collection('ayarlar_gizli').doc('fiyat_kurali').onSnapshot(d => { kural = d.exists ? d.data() : null; ciz(); try { rozetCiz(sonV); } catch (e) {} }, e => console.warn(e.message)));
  }
  DM.fiyatOnayi = id => onaylar[id] || null;
  DM.fiyatKurali = () => kural;
  const bekleyenler = () => siparisSnapshot ? siparisleriListele().filter(s => H.TEKLIF_EVRESI.includes(s.durum || 'Teklif Verildi') && (+s.toplamNum || 0) > 0 && !H.onayGecerli(onaylar[s.id], s.toplamNum) && !s.iptal) : [];
  DM.fiyatOnayBekleyenler = bekleyenler;

  // ---------------------------------------------------------------- ekran
  function ciz() {
    let k = document.getElementById('fyBekleyen'); if (!k || !siparisSnapshot) return;
    let l = bekleyenler();
    k.innerHTML = l.map(s => {
      let o = onaylar[s.id];
      return `<div class="dm-fis" ${patron() ? `onclick="DM.fiyatOnayAc('${esc(s.id)}')"` : ''}><b>${esc(s.musteri)}</b>
        <small>${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${esc(durumBilgi(s.durum).ad)} · Teklif: <b>${tl(s.toplamNum)}</b></small>
        ${o ? `<small style="color:#b45309">Onaylanan fiyat ${tl(o.satisFiyat)}; teklif tutarı değişmiş, yeniden onay gerekir.</small>` : ''}
        <span class="dm-etiket sari">${patron() ? 'Fiyatı incele ve onayla' : 'Yönetici onayı bekleniyor'}</span></div>`;
    }).join('') || '<div class="dm-bos">Onay bekleyen teklif yok. Teklif kaydedildiğinde ve tutarı değiştiğinde burada görünür.</div>';
    let son = Object.entries(onaylar).sort((a, b) => ((b[1].zaman && b[1].zaman.seconds) || 0) - ((a[1].zaman && a[1].zaman.seconds) || 0)).slice(0, 15);
    document.getElementById('fySon').innerHTML = son.map(([id, o]) => {
      let s = DM.siparis(id) || {};
      return `<div class="dm-fis" ${patron() ? `onclick="DM.fiyatGecmisi('${esc(id)}')"` : ''}><b>${esc(s.musteri || id)}</b>
        <small>${tl(o.satisFiyat)} · ${esc(o.onaylayan || '')} · ${DM.tarihYaz(o.zaman)} · onay no ${o.no || 1}</small>
        <span class="dm-etiket ${o.durum === 'istisna' ? 'kirmizi' : 'yesil'}">${o.durum === 'istisna' ? 'İstisna (minimumun altında)' : 'Uygun'}</span>
        ${o.durum === 'istisna' && patron() ? `<small>Gerekçe: ${esc(o.gerekce || '')}</small>` : ''}</div>`;
    }).join('') || '<div class="dm-bos">Henüz fiyat onayı yok.</div>';
    let kk = document.getElementById('fyKural');
    if (kk && patron()) {
      let v = kural || H.FIYAT_KURALI_VARSAYILAN;
      kk.innerHTML = `${kural ? `<p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Sürüm ${kural.surum} · ${esc(kural.guncelleyen || '')} · ${DM.tarihYaz(kural.guncelleme)}</p>` : '<p style="font-size:13px;color:#b45309;margin:0 0 8px">Fiyat kuralı henüz kaydedilmedi. Aşağıdaki başlangıç değerlerini kendi rakamlarınızla kaydedin; onay verebilmek için kural gerekir.</p>'}
        <div class="dm-form-grid">
          <div class="form-group"><label>Hedef kâr (satış içindeki %)</label><input id="fkHedef" type="number" inputmode="decimal" min="0" max="89" value="${v.hedefKar}"></div>
          <div class="form-group"><label>Minimum kâr (%)</label><input id="fkMin" type="number" inputmode="decimal" min="0" max="89" value="${v.minKar}"></div>
          <div class="form-group"><label>Fire payı (levha + bant, %)</label><input id="fkFire" type="number" inputmode="decimal" min="0" max="89" value="${v.fireYuzde}"></div>
          <div class="form-group"><label>Beklenmeyen gider (%)</label><input id="fkBek" type="number" inputmode="decimal" min="0" max="89" value="${v.beklenmeyenYuzde}"></div>
        </div>
        <p style="font-size:12px;color:var(--text-muted)">Kâr oranı satış fiyatı içindeki paydır: minimum fiyat = maliyet ÷ (1 − minimum kâr). Kural değişince <b>yalnız yeni onaylar</b> yeni kuralla hesaplanır; eski teklifler ve onaylar değişmez.</p>
        <div class="crm-aksiyon"><button class="btn btn-primary" id="fkKaydet" onclick="DM.fiyatKuraliKaydet()">Kuralı kaydet (yeni sürüm)</button></div>`;
    }
  }

  DM.fiyatKuraliKaydet = function () {
    if (!patron()) return;
    let v = { hedefKar: DM.sayi('fkHedef'), minKar: DM.sayi('fkMin'), fireYuzde: DM.sayi('fkFire'), beklenmeyenYuzde: DM.sayi('fkBek') };
    let h = H.kuralDogrula(v); if (h.length) { alert(h.join('\n')); return; }
    let surum = ((kural && kural.surum) || 0) + 1;
    Object.assign(v, { surum, guncelleyen: DM.kullanici(), guncelleme: DM.zaman() });
    let b = db.batch();
    b.set(db.collection('ayarlar_gizli').doc('fiyat_kurali'), v);
    b.set(db.collection('fiyat_kurali_gecmis').doc('v' + surum), Object.assign({}, v));
    DM5.kilitle('fkKaydet', () => b.commit()).then(() => DM5.bildir('Fiyat kuralı kaydedildi (sürüm ' + surum + ').')).catch(DM.hata);
  };

  // ---------------------------------------------------------------- onay penceresi
  let acik = null;
  DM.fiyatOnayAc = function (id, sonra) {
    if (!patron()) { alert('Fiyat onayı yalnız yönetici veya ortak tarafından verilir.'); return; }
    if (!kural) { alert('Önce "Fiyat kuralı" bölümünden hedef ve minimum kâr oranını kaydedin.'); switchTab('fiyatOnayView', null); return; }
    let s = DM.siparis(id); if (!s) return;
    Promise.all([db.collection('teklif_maliyet').doc(id).get(), db.collection('fiyat_onay_maliyet').doc(id).get()]).then(([tm, om]) => {
      let onceki = om.exists ? om.data() : null;
      let bas = onceki && onceki.bilesenler ? onceki.bilesenler : (tm.exists ? H.detaydanBilesenler(tm.data().detay || {}) : {});
      if (!onceki && tm.exists && !Object.keys(tm.data().detay || {}).length && tm.data().maliyet) bas = { levha: tm.data().maliyet };
      acik = { id, sonra, satis: +s.toplamNum || 0 };
      DM.pencere('Fiyat onayı: ' + esc(s.musteri), `
        <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">🔒 İşletme içi. ${tm.exists ? 'Kalemler teklif anındaki maliyet dökümünden dolduruldu; gerekirse düzeltin.' : 'Bu teklifte kayıtlı maliyet dökümü yok; kalemleri girin.'} Fire ve beklenmeyen gider boş bırakılırsa kural yüzdesiyle hesaplanır.</p>
        <div class="dm-form-grid">${BILESEN.map(([k, ad]) => `<div class="form-group"><label>${esc(ad)} (₺)</label><input class="fyB" data-k="${k}" type="number" inputmode="decimal" min="0" value="${bas[k] && !(onceki == null && (k === 'fire' || k === 'beklenmeyen') && !bas[k]) ? bas[k] : ''}" oninput="DM.fiyatOnayHesap()"></div>`).join('')}</div>
        <div id="fyHesap" class="fy-hesap"></div>
        <div class="form-group" id="fyGerekceKutu" style="display:none"><label>İstisna gerekçesi (zorunlu, en az 10 karakter)</label><textarea id="fyGerekce" rows="2" maxlength="500" placeholder="Örn: Referans müşteri, iş ortağı projesi, sezon sonu"></textarea></div>`,
        `<button class="btn dm-ikincil" onclick="DM.pencereKapat()">Vazgeç</button><button class="btn btn-primary" id="fyOnayBtn" onclick="DM.fiyatOnayKaydet()">Onayla</button>`);
      DM.fiyatOnayHesap();
    }).catch(DM.hata);
  };
  function formHesap() {
    let b = {}; document.querySelectorAll('.fyB').forEach(i => { let v = parseFloat(String(i.value).replace(',', '.')); b[i.dataset.k] = isNaN(v) ? 0 : v; });
    return H.fiyatHesapla(b, kural);
  }
  DM.fiyatOnayHesap = function () {
    if (!acik) return;
    let h = formHesap(), d = H.fiyatDurumu(acik.satis, h);
    let renk = { hedef: '#15803d', uygun: '#b45309', altinda: '#b91c1c', bilinmiyor: '#64748b' }[d.durum];
    document.getElementById('fyHesap').innerHTML = `<div class="dm-ozet" style="margin:6px 0">
      <span>Maliyet: <b>${tl(h.maliyet)}</b></span><span>Minimum fiyat (%${h.minKar}): <b>${tl(h.minFiyat)}</b></span><span>Hedef fiyat (%${h.hedefKar}): <b>${tl(h.hedefFiyat)}</b></span></div>
      <div style="font-size:15px;padding:10px 12px;border-radius:10px;border:2px solid ${renk};color:${renk}"><b>Teklif tutarı ${tl(acik.satis)}</b> · kâr ${d.karOrani == null ? '—' : '%' + d.karOrani} ·
      ${{ hedef: 'Hedef kârın üzerinde', uygun: 'Minimumun üzerinde, hedefin altında', altinda: '⚠️ Minimum fiyatın ' + tl(-d.fark) + ' altında – istisna gerekir', bilinmiyor: 'Maliyet girilmedi' }[d.durum]}</div>
      ${h.otomatik.fire || h.otomatik.beklenmeyen ? `<small style="color:var(--text-muted)">${h.otomatik.fire ? 'Fire %' + kural.fireYuzde + ' = ' + tl(h.bilesenler.fire) + '. ' : ''}${h.otomatik.beklenmeyen ? 'Beklenmeyen %' + kural.beklenmeyenYuzde + ' = ' + tl(h.bilesenler.beklenmeyen) + '.' : ''}</small>` : ''}`;
    document.getElementById('fyGerekceKutu').style.display = d.durum === 'altinda' ? '' : 'none';
    let btn = document.getElementById('fyOnayBtn');
    btn.textContent = d.durum === 'altinda' ? 'Gerekçeyle istisna ver' : 'Onayla';
    btn.disabled = d.durum === 'bilinmiyor';
  };
  DM.fiyatOnayKaydet = function () {
    if (!acik || !kural) return;
    let h = formHesap(), d = H.fiyatDurumu(acik.satis, h);
    if (d.durum === 'bilinmiyor') { alert('Maliyet kalemlerini girin.'); return; }
    let gerekce = DM.deger('fyGerekce');
    if (d.durum === 'altinda' && gerekce.length < 10) { alert('Minimumun altındaki fiyat için en az 10 karakterlik gerekçe yazın.'); return; }
    if (d.durum === 'altinda' && !confirm(`${tl(acik.satis)} fiyatı minimumun (${tl(h.minFiyat)}) altında. Adınızla istisna olarak kaydedilsin mi?`)) return;
    let id = acik.id, e = DM.kullanici(), no = ((onaylar[id] && onaylar[id].no) || 0) + 1;
    let mal = { siparisId: id, bilesenler: h.bilesenler, maliyet: h.maliyet, minFiyat: h.minFiyat, hedefFiyat: h.hedefFiyat, minKar: h.minKar, hedefKar: h.hedefKar, kuralSurum: kural.surum, guncelleyen: e, zaman: DM.zaman() };
    let on = { siparisId: id, satisFiyat: acik.satis, durum: d.durum === 'altinda' ? 'istisna' : 'uygun', onaylayan: e, zaman: DM.zaman(), kuralSurum: kural.surum, no };
    if (on.durum === 'istisna') on.gerekce = gerekce;
    let b = db.batch();
    b.set(db.collection('fiyat_onay_maliyet').doc(id), mal);
    b.set(db.collection('fiyat_onaylari').doc(id), on);
    b.set(db.collection('fiyat_onay_gecmisi').doc(id + '_' + no), Object.assign({}, on, { maliyet: h.maliyet, minFiyat: h.minFiyat, bilesenler: h.bilesenler }));
    let sonra = acik.sonra;
    DM5.kilitle('fyOnayBtn', () => b.commit()).then(() => { DM.pencereKapat(); acik = null; DM5.bildir('Fiyat onayı kaydedildi.'); if (sonra) sonra(); }).catch(DM.hata);
  };
  DM.fiyatGecmisi = function (id) {
    if (!patron()) return;
    db.collection('fiyat_onay_gecmisi').where('siparisId', '==', id).get().then(sn => {
      let l = []; sn.forEach(d => l.push(d.data())); l.sort((a, b) => (b.no || 0) - (a.no || 0));
      let s = DM.siparis(id) || {};
      DM.pencere('Fiyat onay geçmişi: ' + esc(s.musteri || id), l.map(o => `<div class="dm-fis"><b>#${o.no} · ${tl(o.satisFiyat)}</b>
        <small>${esc(o.onaylayan)} · ${o.zaman && o.zaman.toDate ? o.zaman.toDate().toLocaleString('tr-TR') : ''} · kural sürüm ${o.kuralSurum}</small>
        <small>Maliyet ${tl(o.maliyet)} · minimum ${tl(o.minFiyat)}</small>
        <span class="dm-etiket ${o.durum === 'istisna' ? 'kirmizi' : 'yesil'}">${o.durum === 'istisna' ? 'İstisna' : 'Uygun'}</span>${o.gerekce ? `<small>Gerekçe: ${esc(o.gerekce)}</small>` : ''}</div>`).join('') || '<div class="dm-bos">Kayıt yok.</div>');
    }).catch(DM.hata);
  };

  // ---------------------------------------------------------------- aşama geçişi kancası
  // Teklif evresinden kesin siparişe geçerken: yönetici/ortak için onay penceresi açılır; personel/atölyeye açıklama gösterilir.
  // (Asıl engel güvenlik kuralındadır; bu kanca yalnız anlaşılır mesaj içindir.)
  function kapi(docId, yeniDurum, devam) {
    let s = DM.siparis(docId);
    if (!s || !H.fiyatOnayiGerekir(s.durum, yeniDurum) || H.onayGecerli(onaylar[docId], s.toplamNum)) return devam();
    if (patron()) {
      if (!confirm('Bu teklifin fiyatı henüz onaylanmadı. Kesin siparişe geçmeden önce minimum kâr kontrolü yapılsın mı?\n(İptal: kontrol yapmadan geç)')) return devam();
      return DM.fiyatOnayAc(docId, devam);
    }
    alert('Bu teklif için yönetici veya ortak fiyat onayı gerekiyor. Onaydan sonra kesin siparişe geçirebilirsiniz.\n(Menü: Fiyat Onayı)');
    if (typeof renderTakip === 'function') try { renderTakip(); } catch (e) {}
  }
  const eskiDurum = window.durumGuncelle;
  if (eskiDurum) window.durumGuncelle = function (docId, yeniDurum) { if (!yeniDurum) return; kapi(docId, yeniDurum, () => eskiDurum(docId, yeniDurum)); };
  const eskiIlerlet = window.uretimAsamaIlerlet;
  if (eskiIlerlet) window.uretimAsamaIlerlet = function (docId, yeniDurum) { kapi(docId, yeniDurum, () => eskiIlerlet(docId, yeniDurum)); };

  // ---------------------------------------------------------------- teklif ekranı rozeti (yalnız yönetici/ortak)
  let sonV = null;
  function rozetCiz(v) {
    let k = document.getElementById('v5FiyatRozet');
    if (!k) { let kutu = document.querySelector('.maliyet-kutu'); if (!kutu) return; k = document.createElement('div'); k.id = 'v5FiyatRozet'; kutu.appendChild(k); }
    if (!patron() || !v || !kural) { k.innerHTML = patron() && !kural ? '<div class="fy-rozet">Minimum fiyat kontrolü için Fiyat Onayı ekranından kuralı kaydedin.</div>' : ''; return; }
    let h = H.fiyatHesapla(H.detaydanBilesenler(v.maliyetDetay || {}), kural), d = H.fiyatDurumu(v.toplam, h);
    let renk = { hedef: '#15803d', uygun: '#b45309', altinda: '#b91c1c', bilinmiyor: '#64748b' }[d.durum];
    k.innerHTML = `<div class="fy-rozet" style="border-color:${renk};color:${renk}"><b>${{ hedef: '✓ Hedef kâr sağlanıyor', uygun: 'Minimumun üzerinde', altinda: '⚠️ Minimum fiyatın altında', bilinmiyor: 'Maliyet hesaplanamadı' }[d.durum]}</b>
      <span>Minimum ${tl(h.minFiyat)} · Hedef ${tl(h.hedefFiyat)} <small>(fire ve beklenmeyen gider dahil, kural sürüm ${kural.surum})</small></span></div>`;
  }
  const eskiHesap = window.hesaplaVeCiz;
  if (eskiHesap) window.hesaplaVeCiz = function () { let v = eskiHesap.apply(this, arguments); sonV = v; try { rozetCiz(v); } catch (e) { console.warn(e); } return v; };

  // ---------------------------------------------------------------- kontrol merkezi ve sipariş dosyası
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => {
    if (!patron()) return [];
    let l = bekleyenler().filter(s => durumBilgi(s.durum).sira >= 5);
    return l.length ? [{ o: 2, h: gorev('🏷', `Fiyat onayı bekleyen ${l.length} teklif`, l.slice(0, 3).map(s => esc(s.musteri)).join(', '), `switchTab('fiyatOnayView', null)`) }] : [];
  });
  DM.sdEkSekmeler.push({ k: 'fiyat', ad: 'Fiyat onayı', roller: ['yonetici', 'ortak', 'personel'], ciz(g, s) {
    let o = onaylar[s.id], gecerli = H.onayGecerli(o, s.toplamNum);
    g.innerHTML = `<p style="font-size:13px">${o ? `Onaylanan fiyat: <b>${tl(o.satisFiyat)}</b> · ${esc(o.onaylayan)} · ${DM.tarihYaz(o.zaman)} <span class="dm-etiket ${o.durum === 'istisna' ? 'kirmizi' : 'yesil'}">${o.durum === 'istisna' ? 'İstisna' : 'Uygun'}</span>` : 'Bu sipariş için fiyat onayı yok.'}</p>
      ${o && !gecerli ? '<p style="font-size:13px;color:#b45309">Sipariş tutarı onaydan sonra değişmiş; yeniden onay gerekir.</p>' : ''}
      ${patron() ? `<div class="crm-aksiyon"><button class="btn btn-primary" onclick="DM.fiyatOnayAc('${esc(s.id)}')">${gecerli ? 'Yeniden değerlendir' : 'Fiyatı incele ve onayla'}</button>${o ? `<button class="btn dm-ikincil" onclick="DM.fiyatGecmisi('${esc(s.id)}')">Onay geçmişi</button>` : ''}</div>` : ''}`;
  } });

  const css = document.createElement('style');
  css.textContent = `.fy-rozet{margin-top:10px;padding:10px 12px;border:2px solid #cbd5e1;border-radius:10px;font-size:13px;display:flex;flex-direction:column;gap:2px;background:#fff}
    .fy-hesap{margin:8px 0}`;
  document.head.appendChild(css);

  DM.siparisDinle(ciz);
  DM.modul({
    id: 'fiyatOnayView', baslik: 'Fiyat Onayı', kisa: 'Fiyat', sonra: 'teklifView',
    ikon: 'M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41s-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z',
    roller: ['yonetici', 'ortak', 'personel'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">🏷 Fiyat Onayı ve Minimum Kâr</h2></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Teklif kesin siparişe (Kaparo Alındı ve sonrası) geçmeden önce fiyatı yönetici veya ortak onaylar. Minimumun altındaki fiyat yalnız gerekçeli istisna ile geçer; kim, ne zaman, hangi fiyatı onayladı kaydedilir.</p>
      <h3 class="gd-h">Onay bekleyen teklifler</h3><div id="fyBekleyen"></div></div>
      <div class="card yalniz-patron"><h3 class="gd-h">🔒 Fiyat kuralı</h3><div id="fyKural"></div></div>
      <div class="card"><h3 class="gd-h">Son onaylar</h3><div id="fySon"></div></div>`,
    baslat, ac: ciz
  });
})();
