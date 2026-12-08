// ============================================================================
// V6 – Hızlı teklif sihirbazı (telefon öncelikli, ~5 dakikada teklif)
// 1) Mobilya türü  2) Ölçüler (cm)  3) Malzeme  4) Fiyat  5) Müşteri → kaydet
// Hesap: assets/js/v6-hizli-hesap.js (DMH6) – modül kütüphanesi (DMH) + V5 fiyat kuralı (DMH5).
// Yazdığı belgeler (yeni koleksiyon yok, güvenlik kuralı değişmez):
//   ortak_teklifler/{id}  satış fiyatı ve müşteriye görünen özet (maliyet YOK); inputState.hizli sihirbaz girdileri
//   teklif_maliyet/{id}   yalnız yönetici/ortak kaydında: maliyet dökümü (V5 fiyat onayı penceresi buradan dolar)
//   bom/{id}              modüllerin parça ve donanım listesi (kesim ve üretim için)
// Maliyet, minimum ve hedef fiyat yalnız yönetici/ortak ekranında hesaplanır ve gösterilir.
// ============================================================================
(function () {
  'use strict';
  const H = window.DMH6;
  const patron = () => DM.yetkili('yonetici', 'ortak');
  let durum = null;   // { tur, girdi{}, secim{}, fiyat, fiyatElle, duzenlenen, kayitli }

  function sifirla(tur) {
    durum = { tur: tur || 'mutfak', girdi: Object.assign({}, H.VARSAYILAN[tur || 'mutfak']), secim: Object.assign({}, H.SECIM_VARSAYILAN), fiyat: 0, fiyatElle: false, duzenlenen: null, musteri: {} };
  }
  const fiyatListesi = () => (typeof dynamicPrices !== 'undefined' ? dynamicPrices : {});
  function gizli() {
    if (!patron()) return null;
    let mo = typeof maliyetOranlari !== 'undefined' ? maliyetOranlari : {};
    return { kalemler: mo.kalemler || {}, oranlar: mo, kural: DM.fiyatKurali ? DM.fiyatKurali() : null };
  }
  function hesap() {
    let yer = H.yerlesim(durum.tur, durum.girdi);
    let r = H.hesapla(durum.tur, yer, durum.secim, fiyatListesi(), gizli());
    if (!durum.fiyatElle) durum.fiyat = r.onerilen;
    return { yer, r };
  }
  const tl = n => (Math.round(+n || 0)).toLocaleString('tr-TR') + ' ₺';
  const sec = (id, liste, deger, ek) => `<select id="${id}" data-s="${id.replace('ht_', '')}" ${ek || ''}>${liste.map(([k, a]) => `<option value="${k}" ${k === deger ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>`;
  const sayiAlan = (k, etiket, deger, ek) => `<label>${etiket}<input type="number" inputmode="decimal" data-g="${k}" value="${esc(deger)}" min="0" ${ek || ''}></label>`;
  const evetHayir = (k, etiket, deger) => `<label class="ht-onay"><input type="checkbox" data-g="${k}" ${deger ? 'checked' : ''}> ${etiket}</label>`;

  // ---------------------------------------------------------------- çizim
  function ciz() {
    let k = document.getElementById('htGovde'); if (!k) return;
    if (!durum) sifirla();
    let g = durum.girdi, s = durum.secim, t = durum.tur;
    let olcu = {
      mutfak: sayiAlan('alt', 'Alt dolap hattı (cm)', g.alt) + sayiAlan('ust', 'Üst dolap hattı (cm)', g.ust) + sayiAlan('ustY', 'Üst dolap boyu (cm)', g.ustY)
        + sayiAlan('cekmeceli', 'Çekmeceli dolap (adet)', g.cekmeceli, 'max="6"') + sayiAlan('boy', 'Boy dolap (adet)', g.boy, 'max="4"')
        + evetHayir('evye', 'Evye dolabı', g.evye) + evetHayir('firin', 'Ankastre fırın dolabı', g.firin),
      gardirop: sayiAlan('G', 'Genişlik (cm)', g.G) + sayiAlan('Y', 'Yükseklik (cm)', g.Y) + sayiAlan('D', 'Derinlik (cm)', g.D) + sayiAlan('cekmece', 'İç çekmece (adet)', g.cekmece, 'max="12"'),
      banyo: sayiAlan('G', 'Genişlik (cm)', g.G) + evetHayir('ayna', 'Aynalı üst dolap', g.ayna),
      raf: sayiAlan('G', 'Genişlik (cm)', g.G) + sayiAlan('Y', 'Yükseklik (cm)', g.Y) + sayiAlan('D', 'Derinlik (cm)', g.D)
    }[t];
    let personel = document.getElementById('staffName');
    k.innerHTML = `
      ${durum.duzenlenen ? `<div class="ht-bant">✏️ <b>${esc(durum.musteri.ad || '')}</b> teklifini düzenliyorsunuz. <button class="btn dm-ikincil" onclick="DM.htYeni()">Vazgeç</button></div>` : ''}
      <div class="card"><h3 class="ht-adim"><span>1</span> Ne yapılacak?</h3>
        <div class="ht-turler">${H.TURLER.map(x => `<button class="ht-tur ${x.id === t ? 'secili' : ''}" onclick="DM.htTur('${x.id}')"><i>${x.ikon}</i>${esc(x.ad)}</button>`).join('')}</div></div>
      <div class="card"><h3 class="ht-adim"><span>2</span> Ölçüler</h3><div class="ht-izgara" id="htOlcu">${olcu}</div>
        <p class="ht-not">${t === 'mutfak' ? 'Alt hat duvar boyunca dolapların toplam uzunluğudur; evye, fırın, çekmeceli ve boy dolaplar bu uzunluğun içindedir. Kalan kısım kapaklı dolaplarla doldurulur.' : 'Toplam ölçüyü girin; modüllere otomatik bölünür.'}</p></div>
      <div class="card"><h3 class="ht-adim"><span>3</span> Malzeme</h3><div class="ht-izgara" id="htSecim">
        ${t !== 'raf' ? `<label>Kapak${sec('ht_kapak', H.KAPAKLAR.filter(x => x[0] !== 'kapaksiz'), s.kapak)}</label>` : ''}
        ${t === 'mutfak' || t === 'gardirop' ? `<label>Çekmece rayı${sec('ht_ray', H.RAYLAR, s.ray)}</label>` : ''}
        ${t !== 'raf' && t !== 'banyo' ? `<label>Menteşe${sec('ht_mentese', H.MENTESELER, s.mentese)}</label>` : ''}
        ${t === 'mutfak' ? `<label>Tezgah${sec('ht_tezgah', H.TEZGAHLAR, s.tezgah)}</label>` : ''}
        ${t !== 'raf' ? `<label>Kulp adet fiyatı (₺)<input type="number" inputmode="decimal" data-s="kulpFiyat" min="0" value="${esc(s.kulpFiyat)}"></label>` : ''}
        <label>Nakliye (₺, isteğe bağlı)<input type="number" inputmode="decimal" data-s="nakliye" min="0" value="${esc(s.nakliye)}"></label></div></div>
      <div class="card" id="htSonuc"></div>
      <div class="card" id="htMusteriKart"><h3 class="ht-adim"><span>5</span> Müşteri</h3><div class="ht-izgara">
        <label>Ad soyad<input id="htAd" maxlength="80" autocomplete="off" value="${esc(durum.musteri.ad || '')}"></label>
        <label>Telefon<input id="htTel" type="tel" inputmode="tel" maxlength="20" value="${esc(durum.musteri.tel || '')}" placeholder="05xx xxx xx xx"></label>
        <label>Tahmini teslim<input id="htTeslim" type="date" value="${esc(durum.musteri.teslim || DM.isoEkle(DM.bugunIso(), 25))}"></label>
        <label>Teklifi veren<select id="htUsta">${personel ? personel.innerHTML : ''}</select></label></div>
        <div class="crm-aksiyon"><button class="koyu" id="htKaydet" onclick="DM.htKaydet()">💾 ${durum.duzenlenen ? 'Değişiklikleri kaydet' : 'Teklifi kaydet'}</button>
          <button onclick="DM.htYeni()">Temizle</button></div>
        <div id="htKayitSonuc"></div></div>`;
    if (durum.musteri.usta) { let u = document.getElementById('htUsta'); if (u) u.value = durum.musteri.usta; }
    k.querySelectorAll('[data-g]').forEach(i => i.addEventListener(i.type === 'checkbox' ? 'change' : 'input', () => { durum.girdi[i.dataset.g] = i.type === 'checkbox' ? i.checked : i.value; durum.fiyatElle = false; sonucCiz(); }));
    k.querySelectorAll('[data-s]').forEach(i => i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'input', () => { durum.secim[i.dataset.s] = i.value; durum.fiyatElle = false; sonucCiz(); }));
    sonucCiz();
  }

  function sonucCiz() {
    let k = document.getElementById('htSonuc'); if (!k) return;
    let { r } = hesap(), s = r.satis;
    let mal = r.maliyet;
    let kalemler = [['Dolap gövdesi ve kapaklar', s.dolap, `${r.olcu.cepheM2.toLocaleString('tr-TR')} m² ön yüz`], ['Arkalık', s.arkalik], ['Çekmece rayları', s.cekmece, r.adet.ray ? r.adet.ray + ' takım' : ''],
      ['Menteşeler', s.mentese, r.adet.mentese ? r.adet.mentese + ' adet' : ''], ['Tezgah', s.tezgah, r.olcu.altM ? r.olcu.altM.toLocaleString('tr-TR') + ' m' : ''], ['Ayna', s.ayna], ['Kulplar', s.kulp, r.adet.kulp ? r.adet.kulp + ' adet' : ''],
      ['Montaj', s.montaj], ['Nakliye', s.nakliye]].filter(x => x[1]);
    let modulOzet = {};
    r.satirlar.forEach(x => { let a = `${x.konum === 'Gövde' ? '' : x.konum + ' · '}${(DMH.MODULLER.find(m => m.id === x.modulId) || {}).ad} ${x.G / 10}×${x.Y / 10} cm`; modulOzet[a] = (modulOzet[a] || 0) + 1; });
    let dur = mal ? DMH5.fiyatDurumu(durum.fiyat, mal) : null;
    let renk = dur ? { hedef: '#15803d', uygun: '#b45309', altinda: '#b91c1c', bilinmiyor: '#64748b' }[dur.durum] : '';
    let karsilastir = H.malzemeKarsilastir(durum.tur, H.yerlesim(durum.tur, durum.girdi), durum.secim, fiyatListesi());
    k.innerHTML = `<h3 class="ht-adim"><span>4</span> Teklif</h3>
      <div class="ht-moduller">${Object.entries(modulOzet).map(([a, n]) => `<span>${n > 1 ? n + ' × ' : ''}${esc(a)}</span>`).join('') || '<span>—</span>'}</div>
      ${r.uyarilar.map(u => `<div class="mk-uyari ${u.tur === 'bilgi' ? '' : u.tur}">${u.tur === 'hata' ? '⛔' : u.tur === 'uyari' ? '⚠' : 'ℹ️'} ${esc(u.metin)}</div>`).join('')}
      <table class="dm-tablo ht-kalem"><tbody>${kalemler.map(([a, v, d]) => `<tr><td>${esc(a)}${d ? `<small>${esc(d)}</small>` : ''}</td><td class="sag">${tl(v)}</td></tr>`).join('')}
        <tr class="ht-toplam"><td>Liste fiyatı</td><td class="sag">${tl(r.liste)}</td></tr></tbody></table>
      <label class="ht-fiyat">Teklif fiyatı (müşteriye)<input id="htFiyat" type="number" inputmode="numeric" min="0" step="100" value="${durum.fiyat}"></label>
      ${durum.fiyatElle ? `<button class="btn dm-ikincil" style="margin-top:6px" onclick="DM.htFiyatSifirla()">Liste fiyatına dön (${tl(r.onerilen)})</button>` : ''}
      ${mal ? `<div class="ht-gizli" id="htGizli"><b>🔒 Yalnız yönetici/ortak görür</b>
        <div class="dm-ozet" style="margin:6px 0"><span>Tahmini maliyet: <b>${tl(mal.maliyet)}</b></span><span>Minimum (%${mal.minKar}): <b>${tl(mal.minFiyat)}</b></span><span>Hedef (%${mal.hedefKar}): <b>${tl(mal.hedefFiyat)}</b></span></div>
        <div class="ht-durum" style="border-color:${renk};color:${renk}">Kâr ${dur.karOrani == null ? '—' : '%' + dur.karOrani} · ${{ hedef: 'Hedef kârın üzerinde', uygun: 'Minimumun üzerinde, hedefin altında', altinda: '⚠️ Minimum fiyatın ' + tl(-dur.fark) + ' altında', bilinmiyor: 'Maliyet hesaplanamadı' }[dur.durum]}</div>
        <div class="crm-aksiyon" style="margin-top:8px"><button onclick="DM.htFiyatAyarla(${mal.hedefFiyat})">Hedef fiyatı uygula (${tl(Math.ceil(mal.hedefFiyat / 100) * 100)})</button></div>
        <small>${mal.kuralVar ? '' : 'Fiyat kuralı kaydedilmemiş; başlangıç oranları (%' + mal.minKar + ' / %' + mal.hedefKar + ') kullanıldı. '}${mal.oranlaHesaplanan.length ? 'Alış fiyatı girilmemiş kalemler satış × maliyet oranıyla tahmin edildi (' + mal.oranlaHesaplanan.map(x => H.DETAY_ADLARI[x]).join(', ') + '). Ayarlar → Maliyet kalemlerinden alış fiyatlarını girerseniz hesap netleşir.' : 'Maliyet, alış fiyatlarınızdan hesaplandı.'} Tabaka: gövde ${mal.tabaka.govde}, kapak ${mal.tabaka.kapak}, arkalık ${mal.tabaka.arkalik}.</small></div>` : ''}
      ${karsilastir.length ? `<details class="ht-karsi"><summary>Diğer kapak seçenekleriyle fiyat</summary>${karsilastir.map(x => `<div><span>${esc(x.ad)}</span><b>${tl(x.fiyat)}</b></div>`).join('')}</details>` : ''}
      <details class="ht-karsi"><summary>Parça listesi (${r.parcalar.length} satır, ${r.donanim.length} donanım)</summary>
        <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Parça</th><th>Malzeme</th><th class="sag">En</th><th class="sag">Boy</th><th class="sag">Adet</th></tr></thead>
        <tbody>${r.parcalar.map(p => `<tr><td>${esc(p.ad)}</td><td>${esc(p.malzeme)} ${p.kalinlik}</td><td class="sag">${p.en}</td><td class="sag">${p.boy}</td><td class="sag">${p.adet}</td></tr>`).join('')}</tbody></table></div>
        <div class="dm-ozet">${r.donanim.map(d => `<span>${esc(d.ad)}: <b>${d.adet}</b></span>`).join('')}</div></details>`;
    let f = document.getElementById('htFiyat');
    f.addEventListener('input', () => { durum.fiyat = Math.max(0, Math.round(parseFloat(f.value) || 0)); durum.fiyatElle = true; durumYenile(); });
    let b = document.getElementById('htKaydet'); if (b && !b.dataset.kilit) b.disabled = !r.gecerli;
  }
  // Fiyat elle yazılırken yalnız kâr durumu yenilenir (odak kaybolmaz)
  function durumYenile() {
    let { r } = hesap(), g = document.querySelector('#htGizli .ht-durum');
    if (!g || !r.maliyet) return;
    let d = DMH5.fiyatDurumu(durum.fiyat, r.maliyet), renk = { hedef: '#15803d', uygun: '#b45309', altinda: '#b91c1c', bilinmiyor: '#64748b' }[d.durum];
    g.style.borderColor = renk; g.style.color = renk;
    g.textContent = `Kâr ${d.karOrani == null ? '—' : '%' + d.karOrani} · ` + { hedef: 'Hedef kârın üzerinde', uygun: 'Minimumun üzerinde, hedefin altında', altinda: '⚠️ Minimum fiyatın ' + tl(-d.fark) + ' altında', bilinmiyor: 'Maliyet hesaplanamadı' }[d.durum];
  }

  DM.htTur = function (t) { let m = Object.assign({}, durum.musteri, musteriOku()); let d = durum.duzenlenen; let sc = durum.secim; sifirla(t); durum.musteri = m; durum.duzenlenen = d; durum.secim = Object.assign({}, sc); ciz(); };
  DM.htFiyatAyarla = function (v) { durum.fiyat = Math.ceil(v / 100) * 100; durum.fiyatElle = true; sonucCiz(); };
  DM.htFiyatSifirla = function () { durum.fiyatElle = false; sonucCiz(); };
  DM.htYeni = function () { sifirla(durum ? durum.tur : 'mutfak'); ciz(); };
  function musteriOku() {
    let v = id => { let e = document.getElementById(id); return e ? e.value.trim() : undefined; };
    let m = {}; [['ad', 'htAd'], ['tel', 'htTel'], ['teslim', 'htTeslim'], ['usta', 'htUsta']].forEach(([k, id]) => { let x = v(id); if (x !== undefined) m[k] = x; });
    return m;
  }

  // ---------------------------------------------------------------- kayıt
  DM.htKaydet = function () {
    if (!DM.yetkili('yonetici', 'ortak', 'personel')) { alert('Teklif kaydetme yetkiniz yok.'); return; }
    Object.assign(durum.musteri, musteriOku());
    let m = durum.musteri, { yer, r } = hesap();
    if ((m.ad || '').length < 2) { alert('Müşteri adını yazın.'); document.getElementById('htAd').focus(); return; }
    if (!r.gecerli) { alert('Bu ölçülerle teklif kaydedilemez:\n' + r.uyarilar.filter(u => u.tur === 'hata').map(u => '• ' + u.metin).join('\n')); return; }
    let fiyat = Math.round(durum.fiyat);
    if (!(fiyat > 0)) { alert('Teklif fiyatını girin.'); return; }
    if (r.maliyet) { let d = DMH5.fiyatDurumu(fiyat, r.maliyet); if (d.durum === 'altinda' && !confirm(`${tl(fiyat)} minimum fiyatın (${tl(r.maliyet.minFiyat)}) altında. Yine de kaydedilsin mi?\n(Kesin siparişe geçerken gerekçeli fiyat onayı istenir.)`)) return; }
    let tur = H.TURLER.find(x => x.id === durum.tur);
    let ozet = H.ozetMetni(durum.tur, yer.girdi, r);
    let inputState = Object.assign(H.eskiAlanlar(durum.tur, yer.girdi, r, fiyat), {
      hizli: { surum: 1, tur: durum.tur, girdi: yer.girdi, secim: r.secim, liste: r.liste, moduller: r.satirlar.map(x => ({ modulId: x.modulId, konum: x.konum, G: x.G, Y: x.Y, D: x.D, K: x.K, C: x.C, R: x.R })) },
      customerPhone: m.tel || '', customerDeliveryDate: m.teslim, chkUseSheetCosting: false,
      ek_kulp_adet: r.satis.kulp ? r.adet.kulp : 0, ek_kulp_fiyat: r.satis.kulp ? +r.secim.kulpFiyat : 0, ek_aksesuar: 0, ek_nakliye: r.satis.nakliye, ek_not: ''
    });
    let ortak = { musteri: m.ad.slice(0, 80), telefon: (m.tel || '').slice(0, 20), tahminiTeslimat: m.teslim || DM.isoEkle(DM.bugunIso(), 25), personel: m.usta || '',
      m2: r.olcu.cepheM2.toFixed(2), kapakAdet: r.adet.kapak, kapak: durum.tur === 'raf' ? 'Kapaksız' : H.ad(H.KAPAKLAR, r.secim.kapak), ray: r.adet.ray ? H.ad(H.RAYLAR, r.secim.ray) : 'Ray Yok',
      toplamNum: fiyat, toplam: fiyat.toLocaleString('tr-TR') + ' ₺', mobilyaTuru: tur.kayitTuru, detaylar: ozet, inputState };
    let id = durum.duzenlenen, kayit;
    if (id) {
      let ref = db.collection('ortak_teklifler').doc(id);
      kayit = db.runTransaction(tr => tr.get(ref).then(d => {
        if (!d.exists) throw new Error('Sipariş bulunamadı.');
        let alinan = (d.data().odemeler || []).reduce((t, o) => t + (parseFloat(o.tutar) || 0), 0);
        tr.update(ref, Object.assign({}, ortak, { kaparoNum: alinan, kalanNum: fiyat - alinan, kaparo: alinan.toLocaleString('tr-TR') + ' ₺', kalan: (fiyat - alinan).toLocaleString('tr-TR') + ' ₺' }));
      })).then(() => id);
    } else {
      let ref = db.collection('ortak_teklifler').doc();
      kayit = ref.set(Object.assign({}, ortak, { durum: 'Teklif Verildi', durumGecmisi: [{ durum: 'Teklif Verildi', tarih: new Date().toISOString(), kim: DM.kullanici() }],
        tarih: new Date().toLocaleDateString('tr-TR'), timestamp: firebase.firestore.FieldValue.serverTimestamp(),
        kaparoNum: 0, kalanNum: fiyat, kaparo: '0 ₺', kalan: fiyat.toLocaleString('tr-TR') + ' ₺', odemeler: [] })).then(() => ref.id);
    }
    DM5.kilitle('htKaydet', () => kayit.then(sid => {
      let isler = [bomYaz(sid, r, !!id)];
      if (r.maliyet) isler.push(db.collection('teklif_maliyet').doc(sid).set({ satis: fiyat, maliyet: r.maliyet.maliyet, kar: Math.round((fiyat - r.maliyet.maliyet) * 100) / 100, detay: H.maliyetDetayi(r.maliyet),
        ekMaliyet: 0, oranlar: typeof maliyetOranlari !== 'undefined' ? maliyetOranlari : {}, kaynak: 'hizli_teklif', guncelleme: DM.zaman() }));
      return Promise.all(isler.map(p => p.catch(e => console.warn('Ek kayıt yazılamadı:', e.message)))).then(() => sid);
    })).then(sid => {
      if (!id && DM.teklifKaydedildi) DM.teklifKaydedildi(sid);
      durum.kayitli = sid;
      DM5.bildir(id ? 'Teklif güncellendi.' : 'Teklif kaydedildi.');
      kayitSonuc(sid, fiyat, !!id);
    }).catch(DM.hata);
  };
  // Parça listesi üretim için siparişin BOM'una yazılır. Düzenlemede yalnız sihirbazın yazdığı BOM yenilenir (atölyenin listesi korunur).
  function bomYaz(sid, r, duzenleme) {
    let b = H.bomVerisi(r), ref = db.collection('bom').doc(sid);
    let veri = { parcalar: b.parcalar, donanim: b.donanim, moduller: b.moduller, siparisId: sid, kaynak: 'hizli_teklif', guncelleme: DM.zaman(), guncelleyen: DM.kullanici() };
    if (!duzenleme) return ref.set(veri);
    return ref.get().then(d => (!d.exists || d.data().kaynak === 'hizli_teklif') ? ref.set(veri) : null);
  }
  function kayitSonuc(sid, fiyat, guncelleme) {
    let k = document.getElementById('htKayitSonuc'); if (!k) return;
    k.innerHTML = `<div class="ht-tamam">✅ <b>${esc(durum.musteri.ad)}</b> · ${tl(fiyat)} ${guncelleme ? 'güncellendi' : 'teklif olarak kaydedildi'}.
      <div class="crm-aksiyon">
        ${DM.siparisDosyasiAc ? `<button onclick="DM.siparisDosyasiAc('${esc(sid)}')">📁 Sipariş dosyası</button>` : ''}
        ${patron() && DM.fiyatOnayAc ? `<button onclick="DM.fiyatOnayAc('${esc(sid)}')">✔️ Fiyatı onayla</button>` : ''}
        <button onclick="switchTab('takipView', null)">📋 Teklif listesi</button>
        <button class="koyu" onclick="DM.htYeni()">➕ Yeni hızlı teklif</button></div></div>`;
    k.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ---------------------------------------------------------------- düzenleme: sihirbazla kaydedilen teklif sihirbazda açılır
  DM.htAc = function (id) {
    return db.collection('ortak_teklifler').doc(id).get().then(d => {
      if (!d.exists) { alert('Sipariş bulunamadı.'); return; }
      let x = d.data(), h = x.inputState && x.inputState.hizli;
      if (!h) return;
      sifirla(h.tur);
      Object.assign(durum.girdi, h.girdi || {}); Object.assign(durum.secim, h.secim || {});
      durum.fiyat = x.toplamNum || 0; durum.fiyatElle = true; durum.duzenlenen = id;
      durum.musteri = { ad: x.musteri || '', tel: x.telefon || '', teslim: x.tahminiTeslimat || '', usta: x.personel || '' };
      switchTab('hizliTeklifView', null);
    }).catch(DM.hata);
  };
  const eskiDuzenle = window.teklifDuzenle;
  if (eskiDuzenle) window.teklifDuzenle = function (id) {
    let s = DM.siparis(id);
    if (s && s.inputState && s.inputState.hizli && DM.yetkili('yonetici', 'ortak', 'personel')) return DM.htAc(id);
    return eskiDuzenle.apply(this, arguments);
  };

  // Klasik teklif ekranına kısayol
  function kisayol() {
    let h = document.querySelector('#teklifView .card-header');
    if (!h || document.getElementById('htKisayol')) return;
    let b = document.createElement('button');
    b.id = 'htKisayol'; b.className = 'btn btn-primary'; b.type = 'button'; b.textContent = '⚡ Hızlı teklif';
    b.onclick = () => switchTab('hizliTeklifView', null);
    h.appendChild(b);
  }

  const css = document.createElement('style');
  css.textContent = `#hizliTeklifView .card{margin-bottom:12px}
    .ht-adim{display:flex;align-items:center;gap:8px;font-size:15px;margin:0 0 10px}.ht-adim span{display:inline-flex;width:24px;height:24px;border-radius:99px;background:#1c1b19;color:#fff;font-size:12px;align-items:center;justify-content:center}
    .ht-turler{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}@media(max-width:600px){.ht-turler{grid-template-columns:repeat(2,1fr)}}
    .ht-tur{display:flex;flex-direction:column;align-items:center;gap:4px;padding:14px 6px;border:1px solid var(--border);border-radius:14px;background:#fff;font:inherit;font-weight:600;font-size:14px;cursor:pointer;min-height:72px}
    .ht-tur i{font-style:normal;font-size:24px}.ht-tur.secili{border-color:#1c1b19;box-shadow:0 0 0 2px rgba(0,0,0,.12);background:#faf7f2}
    .ht-izgara{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
    .ht-izgara label,.ht-fiyat{display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:600}
    .ht-izgara input,.ht-izgara select,.ht-fiyat input{font-size:16px;padding:10px;border:1px solid var(--border);border-radius:10px;width:100%;box-sizing:border-box;background:#fff}
    .ht-izgara label.ht-onay{flex-direction:row;align-items:center;gap:8px;padding:10px;border:1px solid var(--border);border-radius:10px;font-size:14px}.ht-onay input{width:20px;height:20px}
    .ht-not{font-size:12px;color:var(--text-muted);margin:8px 0 0}
    .ht-moduller{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.ht-moduller span{font-size:12.5px;background:var(--bg-dark,#f1f5f9);border-radius:99px;padding:4px 10px}
    .ht-kalem{width:100%}.ht-kalem td small{display:block;color:var(--text-muted);font-size:11.5px}.ht-kalem .ht-toplam td{font-weight:700;border-top:2px solid var(--border)}
    .ht-fiyat{margin-top:12px;font-size:14px}.ht-fiyat input{font-size:22px;font-weight:700}
    .ht-gizli{margin-top:12px;padding:10px 12px;border:1px dashed #b45309;border-radius:12px;background:#fffbeb;font-size:13px}.ht-gizli small{display:block;color:var(--text-muted);margin-top:6px;font-size:11.5px}
    .ht-durum{font-size:14px;padding:8px 10px;border-radius:10px;border:2px solid}
    .ht-karsi{margin-top:10px;font-size:13px}.ht-karsi summary{cursor:pointer;font-weight:600;padding:6px 0}.ht-karsi>div{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--border)}
    .ht-bant{background:rgba(2,132,199,.08);border:1px solid #0284c7;color:#0369a1;padding:10px 12px;border-radius:10px;margin-bottom:12px;font-size:13px;display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}
    .ht-tamam{margin-top:12px;padding:12px;border-radius:12px;background:#f0fdf4;border:1px solid #86efac;font-size:14px}`;
  document.head.appendChild(css);

  DM.modul({
    id: 'hizliTeklifView', baslik: 'Hızlı Teklif', kisa: 'Hızlı', sonra: 'teklifView',
    ikon: 'M7 2v11h3v9l7-12h-4l4-8z',
    roller: ['yonetici', 'ortak', 'personel'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">⚡ Hızlı Teklif Sihirbazı</h2></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0">Ölçüyü girin, malzemeyi seçin: dolaplar modül kütüphanesinden otomatik yerleşir, fiyat fiyat listenizden çıkar. Kaydedince parça listesi siparişin üretim listesine (BOM) eklenir.</p></div>
      <div id="htGovde"></div>`,
    baslat() { kisayol(); },
    ac() { if (!durum) sifirla(); ciz(); }
  });
})();
