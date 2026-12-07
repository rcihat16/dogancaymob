// ============================================================================
// V5-4 – Müşteri malzeme ve tasarım seçim panosu
// malzeme_katalogu/{id}: kategori, ad, kod, gorsel (assets/... ya da https bağlantısı – Storage YOK), aciklama, aktif   → ekip okur, ofis yazar (fiyat alanı kuralla yasak)
// malzeme_secimleri/{siparisId}: secimler[{kategori, katalogId, ad, kod, durum: secildi|beklemede|alternatif, musteriNotu, icNot}],
//   onay{onaylayan, zaman} (yalnız yönetici/ortak), sayfaAnahtari, uretimeAktarim{kim, tarih}
// secim_gecmisi/{id}: siparisId, islem, ozet, kullanici, zaman   (değiştirilemez geçmiş; listede sınırsız dizi tutulmaz)
// secim_sayfalari/{anahtar}: müşteri görüntüleme kopyası (iç not, fiyat, başka müşteri verisi yok; müşteri yazamaz)
// ============================================================================
(function () {
  'use strict';
  const H = window.DMH5;
  const KAT = Object.fromEntries(H.SECIM_KATEGORILERI);
  const DUR = Object.fromEntries(H.SECIM_DURUMLARI);
  const patron = () => DM.yetkili('yonetici', 'ortak');
  const ofis = () => DM.yetkili('yonetici', 'ortak', 'personel');
  let katalog = [], secimler = {}, dinleyiciler = [];
  let sekme = 'proje', secili = null, katFiltre = '', arama = '', sayfaBoyu = 40;
  let taslak = null;   // açık siparişin düzenlenen seçim listesi

  function baslat() {
    if (dinleyiciler.length) return;
    dinleyiciler.push(db.collection('malzeme_katalogu').onSnapshot(sn => { katalog = []; sn.forEach(d => katalog.push({ id: d.id, ...d.data() })); katalog.sort((a, b) => String(a.ad).localeCompare(String(b.ad), 'tr')); ciz(); }, e => console.warn('Katalog okunamadı:', e.message)));
    dinleyiciler.push(db.collection('malzeme_secimleri').onSnapshot(sn => { secimler = {}; sn.forEach(d => secimler[d.id] = d.data()); if (!taslakDegisti()) taslak = null; ciz(); if (DM.kontrolYenile) DM.kontrolYenile(); }, e => console.warn('Seçimler okunamadı:', e.message)));
  }
  DM.malzemeSecimleri = id => secimler[id] || null;
  const taslakDegisti = () => taslak && secili && JSON.stringify(taslak) !== JSON.stringify((secimler[secili] || {}).secimler || []);
  const sayfaLinki = k => location.origin + location.pathname.replace(/panel\.html$/, '') + 'secim.html?k=' + encodeURIComponent(k);
  const gorsel = (u, alt) => u && H.gorselGuvenli(u) ? `<img src="${esc(u)}" alt="${esc(alt || '')}" loading="lazy">` : '<div class="sc-gorselyok">Görsel yok</div>';

  function ciz() {
    let k = document.getElementById('scGovde'); if (!k) return;
    document.querySelectorAll('.sc-sekme').forEach(b => b.classList.toggle('active', b.dataset.s === sekme));
    if (sekme === 'katalog') return katalogCiz(k);
    projeCiz(k);
  }

  // ---------------------------------------------------------------- katalog
  function katalogCiz(k) {
    let q = arama.toLocaleLowerCase('tr-TR');
    let l = katalog.filter(x => (!katFiltre || x.kategori === katFiltre) && (!q || (x.ad + ' ' + (x.kod || '')).toLocaleLowerCase('tr-TR').includes(q)));
    k.innerHTML = `<div class="dm-ust-arac" style="margin-bottom:10px"><select id="scKatFiltre" onchange="DM.scFiltre()"><option value="">Tüm kategoriler</option>${H.SECIM_KATEGORILERI.map(([a, ad]) => `<option value="${a}" ${a === katFiltre ? 'selected' : ''}>${esc(ad)}</option>`).join('')}</select>
      <input id="scAra" type="search" placeholder="Ara: ad veya kod" value="${esc(arama)}" oninput="DM.scAra()">${ofis() ? `<button class="btn btn-primary" onclick="DM.katalogAc(null)">+ Ürün</button>` : ''}</div>
      <div class="sc-izgara">${l.slice(0, sayfaBoyu).map(x => `<div class="sc-kart ${x.aktif === false ? 'pasif' : ''}" ${ofis() ? `onclick="DM.katalogAc('${esc(x.id)}')"` : ''}>${gorsel(x.gorsel, x.ad)}<b>${esc(x.ad)}</b><small>${esc(KAT[x.kategori] || x.kategori)}${x.kod ? ' · ' + esc(x.kod) : ''}</small>${x.aktif === false ? '<span class="dm-etiket">Pasif</span>' : ''}</div>`).join('')
        || `<div class="dm-bos">${katalog.length ? 'Aramaya uygun ürün yok.' : 'Katalog boş. Kapak renkleri, kulplar, tezgâhlar gibi ürünleri görselleriyle ekleyin (görsel: assets/ klasörü ya da güvenli bağlantı).'}</div>`}</div>
      ${l.length > sayfaBoyu ? `<div class="crm-aksiyon"><button class="btn dm-ikincil" onclick="DM.scDaha()">Daha fazla göster (${l.length - sayfaBoyu})</button></div>` : ''}`;
    let a = document.getElementById('scAra'); if (a && document.activeElement !== a && arama) { a.focus(); a.setSelectionRange(arama.length, arama.length); }
  }
  DM.scFiltre = () => { katFiltre = DM.deger('scKatFiltre'); sayfaBoyu = 40; ciz(); };
  const araGecikmeli = DM5.arama(() => { ciz(); let a = document.getElementById('scAra'); if (a) { a.focus(); a.setSelectionRange(a.value.length, a.value.length); } }, 300);
  DM.scAra = () => { arama = DM.deger('scAra'); sayfaBoyu = 40; araGecikmeli(); };
  DM.scDaha = () => { sayfaBoyu += 40; ciz(); };
  function gorselSecenekleri(secim) {
    let l = ((window.SITE_AYARLARI || {}).projeler || []).map(p => p.sonra).filter(x => typeof x === 'string');
    return `<option value="">— seç —</option>` + l.map(u => `<option value="${esc(u)}" ${u === secim ? 'selected' : ''}>${esc(u.split('/').pop())}</option>`).join('');
  }
  DM.katalogAc = function (id) {
    if (!ofis()) return;
    let x = id ? katalog.find(y => y.id === id) : { kategori: katFiltre || 'kapakRengi', aktif: true };
    DM.pencere(id ? 'Katalog ürünü' : 'Yeni katalog ürünü', `<div data-v5-form class="dm-form-grid">
      <div class="form-group"><label>Kategori</label><select id="kaKat">${H.SECIM_KATEGORILERI.map(([a, ad]) => `<option value="${a}" ${a === x.kategori ? 'selected' : ''}>${esc(ad)}</option>`).join('')}</select></div>
      <div class="form-group"><label>Ad</label><input id="kaAd" maxlength="80" value="${esc(x.ad || '')}" placeholder="Örn: Antrasit mat lake"></div>
      <div class="form-group"><label>Kod / renk kodu</label><input id="kaKod" maxlength="40" value="${esc(x.kod || '')}"></div>
      <div class="form-group"><label>Görsel (assets/projeler)</label><select onchange="document.getElementById('kaGorsel').value=this.value">${gorselSecenekleri(x.gorsel)}</select></div>
      <div class="form-group tam"><label>ya da görsel yolu / bağlantısı</label><input id="kaGorsel" maxlength="400" value="${esc(x.gorsel || '')}" placeholder="assets/katalog/antrasit.jpg veya https://..."></div>
      <div class="form-group tam"><label>Açıklama</label><input id="kaAciklama" maxlength="200" value="${esc(x.aciklama || '')}"></div>
      <label class="dm-kontrol"><input type="checkbox" id="kaAktif" ${x.aktif !== false ? 'checked' : ''}> Seçime açık (aktif)</label></div>`,
      `<button class="btn btn-primary" id="kaKaydetBtn" onclick="DM.katalogKaydet(${id ? `'${esc(id)}'` : 'null'})">Kaydet</button>`);
  };
  DM.katalogKaydet = function (id) {
    let v = { kategori: DM.deger('kaKat'), ad: DM.deger('kaAd'), kod: DM.deger('kaKod'), gorsel: DM.deger('kaGorsel'), aciklama: DM.deger('kaAciklama'), aktif: document.getElementById('kaAktif').checked };
    if (v.ad.length < 2) { alert('Ürün adını yazın.'); return; }
    if (v.gorsel && !H.gorselGuvenli(v.gorsel)) { alert('Görsel, assets/ klasöründen ya da https:// ile başlayan bir bağlantı olmalı.'); return; }
    if (!id && katalog.some(y => y.kategori === v.kategori && y.ad.toLocaleLowerCase('tr-TR') === v.ad.toLocaleLowerCase('tr-TR'))) { alert('Bu kategoride aynı adlı ürün zaten var.'); return; }
    let ref = id ? db.collection('malzeme_katalogu').doc(id) : db.collection('malzeme_katalogu').doc();
    Object.assign(v, id ? { guncelleyen: DM.kullanici(), guncelleme: DM.zaman() } : { olusturan: DM.kullanici(), olusturma: DM.zaman() });
    DM5.kilitle('kaKaydetBtn', () => ref.set(v, { merge: true })).then(() => { DM.pencereKapat(true); DM5.bildir('Katalog ürünü kaydedildi.'); }).catch(DM.hata);
  };

  // ---------------------------------------------------------------- proje seçimleri
  function projeCiz(k) {
    if (!siparisSnapshot) return;
    let l = siparisleriListele().filter(s => durumBilgi(s.durum).sira >= 3 && durumBilgi(s.durum).sira <= 12);
    if (secili && !l.some(s => s.id === secili)) l.unshift(DM.siparis(secili) || { id: secili, musteri: secili });
    let kayit = secili ? (secimler[secili] || {}) : {};
    if (secili && !taslak) taslak = JSON.parse(JSON.stringify(kayit.secimler || []));
    let oz = H.secimOzeti(taslak || []);
    let duzenle = ofis();
    k.innerHTML = `<div class="dm-ust-arac" style="margin-bottom:10px"><select id="scSiparis" onchange="DM.scSiparisSec()"><option value="">— Sipariş seçin —</option>${l.map(s => `<option value="${esc(s.id)}" ${s.id === secili ? 'selected' : ''}>${esc(s.musteri)} · ${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${esc(durumBilgi(s.durum).ad)}${secimler[s.id] ? ' ✓' : ''}</option>`).join('')}</select></div>
      ${!secili ? '<div class="dm-bos">Seçim listesini görmek için bir sipariş seçin.</div>' : `
      <div class="v5-adim"><span class="${(taslak || []).length ? 'tamam' : 'aktif'}">1. Seçimler</span><span class="${kayit.onay ? 'tamam' : ((taslak || []).length ? 'aktif' : '')}">2. Yönetici onayı</span><span class="${kayit.sayfaAnahtari ? 'tamam' : ''}">3. Müşteriye gösterim</span><span class="${kayit.uretimeAktarim ? 'tamam' : (kayit.onay ? 'aktif' : '')}">4. Üretime aktarım</span></div>
      <div class="dm-ozet"><span>Seçildi: <b>${oz.secildi}</b></span><span>Beklemede: <b>${oz.beklemede}</b></span><span>Alternatif: <b>${oz.alternatif}</b></span>
        ${kayit.onay ? `<span class="dm-etiket yesil">Onaylı · ${esc(kayit.onay.onaylayan)} · ${DM.tarihYaz(kayit.onay.zaman)}</span>` : '<span class="dm-etiket sari">Onay bekliyor</span>'}
        ${kayit.uretimeAktarim ? `<span class="dm-etiket yesil">Üretim dosyasında</span>` : ''}</div>
      ${oz.eksikKategori.length ? `<p style="font-size:12.5px;color:#b45309">Seçilmemiş ana kategori: ${oz.eksikKategori.map(esc).join(', ')}</p>` : ''}
      ${H.SECIM_KATEGORILERI.map(([kat, ad]) => {
        let l2 = (taslak || []).map((x, i) => Object.assign({ _i: i }, x)).filter(x => x.kategori === kat);
        return `<div class="sc-grup"><div class="sc-grup-ust"><b>${esc(ad)}</b>${duzenle ? `<button class="btn dm-ikincil" onclick="DM.scEkleAc('${kat}')">+ Ekle</button>` : ''}</div>
          ${l2.map(x => { let kk = katalog.find(y => y.id === x.katalogId) || {}; return `<div class="sc-satir">${gorsel(kk.gorsel, x.ad)}<div class="sc-bilgi"><b>${esc(kk.ad || x.ad)}</b><small>${esc(kk.kod || '')}</small>
            ${duzenle ? `<select onchange="DM.scDurum(${x._i}, this.value)">${H.SECIM_DURUMLARI.map(([d, a]) => `<option value="${d}" ${d === x.durum ? 'selected' : ''}>${a}</option>`).join('')}</select>
            <input placeholder="Müşteriye not" maxlength="200" value="${esc(x.musteriNotu || '')}" onchange="DM.scNot(${x._i}, 'musteriNotu', this.value)">
            <input placeholder="İç not (müşteri görmez)" maxlength="200" value="${esc(x.icNot || '')}" onchange="DM.scNot(${x._i}, 'icNot', this.value)">
            <button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.scCikar(${x._i})">Çıkar</button>` : `<span class="dm-etiket">${esc(DUR[x.durum] || x.durum)}</span>${x.musteriNotu ? `<small>${esc(x.musteriNotu)}</small>` : ''}`}</div></div>`; }).join('') || '<small style="color:var(--text-muted)">—</small>'}</div>`;
      }).join('')}
      ${duzenle ? `<div class="crm-aksiyon v5-buyuk">
        <button class="btn btn-primary" id="scKaydetBtn" onclick="DM.scKaydet()" ${taslakDegisti() ? '' : 'disabled'}>Değişiklikleri kaydet</button>
        ${patron() && !kayit.onay && (kayit.secimler || []).length && !taslakDegisti() ? `<button class="btn btn-primary" id="scOnayBtn" onclick="DM.scOnayla()">✓ Seçimleri onayla</button>` : ''}
        ${(kayit.secimler || []).length && !taslakDegisti() ? `<button class="btn dm-ikincil" id="scSayfaBtn" onclick="DM.scSayfa()">Müşteri sayfası</button>` : ''}
        ${kayit.onay && !kayit.uretimeAktarim && !taslakDegisti() ? `<button class="btn dm-ikincil" id="scUretimBtn" onclick="DM.scUretimeAktar()">Üretim dosyasına aktar</button>` : ''}
        <button class="btn dm-ikincil" onclick="DM.scGecmis()">Geçmiş</button></div>` : ''}`}`;
  }
  DM.scSekme = s => { sekme = s; ciz(); };
  DM.scSiparisSec = function () {
    if (taslakDegisti() && !confirm('Kaydedilmemiş seçim değişiklikleri var. Başka siparişe geçilsin mi?')) { ciz(); return; }
    secili = DM.deger('scSiparis') || null; taslak = null; ciz();
  };
  DM.secimPanosuAc = function (id) { switchTab('secimView', null); sekme = 'proje'; secili = id; taslak = null; ciz(); };
  DM.scDurum = (i, d) => { taslak[i].durum = d; ciz(); };
  DM.scNot = (i, a, v) => { taslak[i][a] = String(v).slice(0, 200); ciz(); };
  DM.scCikar = i => { if (!confirm('Bu seçim listeden çıkarılsın mı?')) return; taslak.splice(i, 1); ciz(); };
  DM.scEkleAc = function (kat) {
    let l = katalog.filter(x => x.kategori === kat && x.aktif !== false);
    DM.pencere('Ekle: ' + esc(KAT[kat]), `<div class="sc-izgara">${l.map(x => `<div class="sc-kart" onclick="DM.scEkle('${esc(x.id)}')">${gorsel(x.gorsel, x.ad)}<b>${esc(x.ad)}</b><small>${esc(x.kod || '')}</small></div>`).join('')
      || '<div class="dm-bos">Bu kategoride katalog ürünü yok. Önce Katalog sekmesinden ekleyin.</div>'}</div>`);
  };
  DM.scEkle = function (katId) {
    let x = katalog.find(y => y.id === katId); if (!x) return;
    if (taslak.some(y => y.katalogId === katId)) { alert('Bu ürün listede zaten var.'); return; }
    if (taslak.length >= 60) { alert('Bir siparişte en fazla 60 seçim olabilir.'); return; }
    let ilk = !taslak.some(y => y.kategori === x.kategori && y.durum === 'secildi');
    taslak.push({ kategori: x.kategori, katalogId: x.id, ad: x.ad, kod: x.kod || '', durum: ilk ? 'secildi' : 'alternatif', musteriNotu: '', icNot: '' });
    DM.pencereKapat(true); ciz();
  };
  function gecmis(b, islem, ozet) {
    b.set(db.collection('secim_gecmisi').doc(), { siparisId: secili, islem, ozet: String(ozet || '').slice(0, 300), kullanici: DM.kullanici(), zaman: DM.zaman() });
  }
  DM.scKaydet = function () {
    if (!secili || !taslakDegisti()) return;
    let kayit = secimler[secili], ref = db.collection('malzeme_secimleri').doc(secili);
    let v = { siparisId: secili, secimler: taslak, guncelleyen: DM.kullanici(), guncelleme: DM.zaman() };
    if (!kayit) Object.assign(v, { olusturan: DM.kullanici(), olusturma: DM.zaman() });
    if (kayit && kayit.onay) { if (!confirm('Seçimler onaylanmıştı. Değişiklik kaydedilince onay kalkar ve yeniden onay gerekir. Devam edilsin mi?')) return; v.onay = firebase.firestore.FieldValue.delete(); v.uretimeAktarim = firebase.firestore.FieldValue.delete(); }
    let b = db.batch(); b.set(ref, v, { merge: true });
    let oz = H.secimOzeti(taslak);
    gecmis(b, kayit && kayit.onay ? 'güncellendi (onay kalktı)' : 'güncellendi', `${oz.secildi} seçildi, ${oz.beklemede} beklemede, ${oz.alternatif} alternatif`);
    DM5.kilitle('scKaydetBtn', () => b.commit()).then(() => { taslak = null; DM5.bildir('Seçimler kaydedildi.'); return sayfaGuncelle(); }).catch(DM.hata);
  };
  DM.scOnayla = function () {
    if (!patron() || !secili) return;
    let kayit = secimler[secili] || {}, oz = H.secimOzeti(kayit.secimler || []);
    if (oz.beklemede && !confirm(oz.beklemede + ' seçim hâlâ "beklemede". Yine de onaylansın mı?')) return;
    let b = db.batch();
    b.update(db.collection('malzeme_secimleri').doc(secili), { onay: { onaylayan: DM.kullanici(), zaman: DM.zaman() } });
    gecmis(b, 'onaylandı', `${oz.secildi} seçim onaylandı`);
    DM5.kilitle('scOnayBtn', () => b.commit()).then(() => { DM5.bildir('Seçimler onaylandı.'); return sayfaGuncelle(); }).catch(DM.hata);
  };
  DM.scUretimeAktar = function () {
    let kayit = secimler[secili] || {}; if (!kayit.onay) { alert('Önce seçimlerin yönetici tarafından onaylanması gerekir.'); return; }
    let b = db.batch();
    b.update(db.collection('malzeme_secimleri').doc(secili), { uretimeAktarim: { kim: DM.kullanici(), tarih: DM.bugunIso() } });
    gecmis(b, 'üretime aktarıldı', '');
    DM5.kilitle('scUretimBtn', () => b.commit()).then(() => DM5.bildir('Seçimler üretim dosyasına eklendi.')).catch(DM.hata);
  };
  // Müşteri görüntüleme sayfası: maliyetsiz, iç notsuz kopya
  function sayfaGuncelle() {
    let kayit = secimler[secili] || {};
    if (!kayit.sayfaAnahtari) return Promise.resolve();
    let s = DM.siparis(secili) || {};
    return db.collection('secim_sayfalari').doc(kayit.sayfaAnahtari).set({ musteriAdi: String(s.musteri || '').replace(/^Tasarım:\s*/, '').slice(0, 80), baslik: (TUR_ADLARI[s.mobilyaTuru] || 'Proje') + ' malzeme ve tasarım seçimleri',
      secimler: H.musteriSecimleri(kayit.secimler || [], katalog), onayli: !!kayit.onay, aktif: true, guncelleme: DM.zaman() }).catch(e => console.warn('Müşteri sayfası güncellenemedi:', e.message));
  }
  DM.scSayfa = function () {
    let kayit = secimler[secili] || {}, s = DM.siparis(secili) || {};
    let goster = k => { let link = sayfaLinki(k), wa = waNumara(s.telefon);
      DM.pencere('Müşteri seçim sayfası', `<p style="font-size:13px">Müşteri bu bağlantıdan seçimlerini görüntüler; değişiklik yapamaz. İç notlar ve fiyatlar sayfada yoktur.</p><input id="scLink" readonly value="${esc(link)}" onclick="this.select()" style="width:100%">`,
        `${wa ? `<a class="btn btn-primary" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent('Merhaba ' + (s.musteri || '') + ', projenizin malzeme ve renk seçimleri: ' + link)}">💬 WhatsApp</a>` : ''}
         <button class="btn dm-ikincil" onclick="DM.scSayfaKapat()">Bağlantıyı kapat</button>`); };
    if (kayit.sayfaAnahtari) return sayfaGuncelle().then(() => goster(kayit.sayfaAnahtari));
    let k = H.erisimAnahtari(), b = db.batch();
    b.update(db.collection('malzeme_secimleri').doc(secili), { sayfaAnahtari: k });
    b.set(db.collection('secim_sayfalari').doc(k), { musteriAdi: String(s.musteri || '').replace(/^Tasarım:\s*/, '').slice(0, 80), baslik: (TUR_ADLARI[s.mobilyaTuru] || 'Proje') + ' malzeme ve tasarım seçimleri',
      secimler: H.musteriSecimleri(kayit.secimler || [], katalog), onayli: !!kayit.onay, aktif: true, guncelleme: DM.zaman() });
    gecmis(b, 'müşteri sayfası açıldı', '');
    DM5.kilitle('scSayfaBtn', () => b.commit()).then(() => goster(k)).catch(DM.hata);
  };
  DM.scSayfaKapat = function () {
    let kayit = secimler[secili] || {}; if (!kayit.sayfaAnahtari) return;
    if (!confirm('Müşteri bağlantısı kapatılsın mı? Eski bağlantı artık açılmaz.')) return;
    let b = db.batch();
    b.set(db.collection('secim_sayfalari').doc(kayit.sayfaAnahtari), { aktif: false }, { merge: true });
    b.update(db.collection('malzeme_secimleri').doc(secili), { sayfaAnahtari: firebase.firestore.FieldValue.delete() });
    gecmis(b, 'müşteri sayfası kapatıldı', '');
    b.commit().then(() => { DM.pencereKapat(true); DM5.bildir('Bağlantı kapatıldı.'); }).catch(DM.hata);
  };
  DM.scGecmis = function () {
    db.collection('secim_gecmisi').where('siparisId', '==', secili).get().then(sn => {
      let l = []; sn.forEach(d => l.push(d.data())); l.sort((a, b) => ((b.zaman && b.zaman.seconds) || 0) - ((a.zaman && a.zaman.seconds) || 0));
      DM.pencere('Seçim geçmişi', l.map(x => `<div class="dm-fis" style="cursor:default"><b>${esc(x.islem)}</b><small>${esc(x.kullanici)} · ${x.zaman && x.zaman.toDate ? x.zaman.toDate().toLocaleString('tr-TR') : ''}</small>${x.ozet ? `<small>${esc(x.ozet)}</small>` : ''}</div>`).join('') || '<div class="dm-bos">Kayıt yok.</div>');
    }).catch(DM.hata);
  };

  // Üretim dosyasına bölüm (yalnız onaylı ve aktarılmış seçimler)
  (DM.uretimDosyasiEk = DM.uretimDosyasiEk || []).push(s => {
    let k = secimler[s.id]; if (!k || !k.uretimeAktarim || !k.onay) return '';
    let l = (k.secimler || []).filter(x => x.durum === 'secildi');
    return `<h2>Malzeme ve tasarım seçimleri (onaylı)</h2><table><thead><tr><th>Kategori</th><th>Seçim</th><th>Kod</th><th>Not</th></tr></thead><tbody>
      ${l.map(x => `<tr><td>${esc(KAT[x.kategori] || x.kategori)}</td><td>${esc(x.ad)}</td><td>${esc(x.kod || '')}</td><td>${esc([x.musteriNotu, x.icNot].filter(Boolean).join(' · '))}</td></tr>`).join('')}</tbody></table>
      <p style="font-size:11px">Onaylayan: ${esc(k.onay.onaylayan)} · ${DM.tarihYaz(k.onay.zaman)}</p>`;
  });
  DM.sdEkSekmeler.push({ k: 'secim', ad: 'Malzeme seçimi', ciz(g, s) {
    let k = secimler[s.id], l = (k && k.secimler) || [];
    g.innerHTML = `${l.length ? `<div class="dm-ozet">${H.SECIM_KATEGORILERI.filter(([a]) => l.some(x => x.kategori === a && x.durum === 'secildi')).map(([a, ad]) => `<span>${esc(ad)}: <b>${esc(l.filter(x => x.kategori === a && x.durum === 'secildi').map(x => x.ad).join(', '))}</b></span>`).join('')}</div>
      <p style="font-size:13px">${k.onay ? '✓ Onaylı' : 'Onay bekliyor'}${k.uretimeAktarim ? ' · üretim dosyasında' : ''}</p>` : '<div class="dm-bos">Bu sipariş için malzeme seçimi yok.</div>'}
      <div class="crm-aksiyon"><button class="btn btn-primary" onclick="DM.pencereKapat(); DM.secimPanosuAc('${esc(s.id)}')">Seçim panosunu aç</button></div>`;
  } });
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => {
    if (!DM.yetkili('yonetici', 'ortak')) return [];
    return Object.entries(secimler).filter(([id, k]) => !k.onay && (k.secimler || []).length && DM.siparis(id) && durumBilgi(DM.siparis(id).durum).sira >= 7).slice(0, 4)
      .map(([id]) => ({ o: 3, h: gorev('🎨', `Malzeme seçimi onay bekliyor: ${esc(DM.siparis(id).musteri)}`, 'Üretime geçmeden onaylayın', `DM.secimPanosuAc('${esc(id)}')`) }));
  });

  const css = document.createElement('style');
  css.textContent = `.sc-izgara{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}
    .sc-kart{border:1px solid var(--border);border-radius:12px;padding:8px;background:#fff;cursor:pointer;display:flex;flex-direction:column;gap:3px;font-size:13px;min-width:0;overflow-wrap:anywhere}
    .sc-kart.pasif{opacity:.5}.sc-kart img,.sc-gorselyok{width:100%;height:96px;object-fit:cover;border-radius:8px;background:#F5F4F0;display:flex;align-items:center;justify-content:center;font-size:11px;color:#94a3b8}
    .sc-grup{border-top:1px solid var(--border);padding:8px 0}.sc-grup-ust{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}
    .sc-satir{display:grid;grid-template-columns:72px 1fr;gap:10px;align-items:start;margin:6px 0}.sc-satir img,.sc-satir .sc-gorselyok{width:72px;height:72px;object-fit:cover;border-radius:8px}
    .sc-bilgi{display:flex;flex-direction:column;gap:4px;min-width:0}.sc-bilgi select,.sc-bilgi input{min-height:40px;width:100%}
    .sc-sekmeler{display:flex;gap:6px;margin-bottom:10px}.sc-sekme{min-height:44px;padding:8px 14px;border-radius:10px;border:1px solid var(--border);background:#fff}.sc-sekme.active{background:#202326;color:#F5F4F0}`;
  document.head.appendChild(css);

  DM.siparisDinle(() => { let v = document.getElementById('secimView'); if (v && v.classList.contains('active')) ciz(); });
  DM.modul({
    id: 'secimView', baslik: 'Malzeme Seçimi', kisa: 'Seçim', sonra: 'alternatifView',
    ikon: 'M12 3a9 9 0 000 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm3-4a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm5 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm3 4a1.5 1.5 0 110-3 1.5 1.5 0 010 3z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">🎨 Malzeme ve Tasarım Seçimi</h2></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Kapak, gövde, tezgâh, kulp, menteşe, ray ve aksesuar seçimleri. Yönetici onayından sonra üretim dosyasına aktarılır; müşteri özel bağlantıdan yalnız görüntüler.</p>
      <div class="sc-sekmeler"><button class="sc-sekme" data-s="proje" onclick="DM.scSekme('proje')">Proje seçimleri</button><button class="sc-sekme" data-s="katalog" onclick="DM.scSekme('katalog')">Katalog</button></div>
      <div id="scGovde"></div></div>`,
    baslat, ac: ciz
  });
})();
