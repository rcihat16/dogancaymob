// ============================================================================
// V4 – Keşif randevusu talepleri
// randevular/{id}: ad, telefon, tur, ilce, adres, tarih (YYYY-AA-GG), aralik, not, kaynak, izin, zaman,
//   durum: 'talep' | 'onaylandi' | 'reddedildi' | 'iptal' | 'tamamlandi', adayId, onaylayan, onayZamani, ofisNotu
// Sitedeki randevu.html formu ya da ofis (telefonla gelen) "talep" olarak ekler.
// Kesin randevu yalnız yönetici/ortak onayıyla oluşur (güvenlik kuralı da bunu zorunlu kılar).
// Talepler otomatik olarak satış hunisine aday olarak düşer (adaylar/rdv_{id}) ve ajandada görünür.
// ============================================================================
(function () {
  'use strict';
  let randevular = [];
  let dinleyici = null;
  const DURUM = { talep: ['Onay bekliyor', 'sari'], onaylandi: ['Onaylandı', 'yesil'], reddedildi: ['Reddedildi', ''], iptal: ['İptal', ''], tamamlandi: ['Keşif yapıldı', 'yesil'] };
  const ILGI = { 'Genç / çocuk odası': 'Çocuk / genç odası', 'Vestiyer / antre': 'Vestiyer', 'Kahve köşesi / vitrin': 'Diğer' };

  function baslat() {
    if (dinleyici) return;
    // Son 120 günün ve gelecekteki randevular (eski kayıtlar okunmaz)
    let sinir = DMH.isoGun(new Date(Date.now() - 120 * 86400000));
    dinleyici = db.collection('randevular').where('tarih', '>=', sinir).onSnapshot(sn => {
      randevular = []; sn.forEach(d => randevular.push({ id: d.id, ...d.data() }));
      randevular.sort((a, b) => (a.tarih + a.aralik).localeCompare(b.tarih + b.aralik));
      randevular.filter(r => !r.adayId && r.durum === 'talep').forEach(adayYap);
      ciz(); ajandaIsle(); if (DM.kontrolYenile) DM.kontrolYenile();
    }, e => console.warn('Randevular okunamadı:', e.message));
  }
  DM.randevular = () => randevular;

  // Talep → aday (kimlik sabit: iki kişi aynı anda açık olsa da tek aday)
  function adayYap(r) {
    let ref = db.collection('adaylar').doc('rdv_' + r.id);
    return db.runTransaction(tr => tr.get(ref).then(d => {
      if (!d.exists) tr.set(ref, {
        ad: r.ad, telefon: r.telefon || '', kanal: r.kaynak ? (DM.talepKanali ? DM.talepKanali(r.kaynak) : 'Google / web sitesi') : 'Telefon',
        ilgi: ILGI[r.tur] || r.tur || 'Diğer', asama: 'Yeni kayıt', adres: [r.adres, r.ilce].filter(Boolean).join(', '),
        not: `Keşif randevusu talebi: ${DM.tarihYaz(r.tarih)} ${r.aralik}${r.not ? '\n' + r.not : ''}`,
        sonrakiAdim: 'Keşif randevusunu onayla', sonrakiTarih: DM.bugunIso(), randevuId: r.id, webFormu: !!r.kaynak, kaynakDetay: r.kaynak || '', kaynakSayfa: r.kaynak ? 'randevu.html' : '',
        talepZamani: r.zaman || null, gecmis: [{ asama: 'Yeni kayıt', tarih: new Date().toLocaleString('tr-TR'), kim: r.kaynak ? 'randevu formu' : DM.kullanici() }],
        olusturma: DM.zaman(), olusturan: r.kaynak ? 'randevu formu' : DM.kullanici()
      });
      tr.update(db.collection('randevular').doc(r.id), { adayId: ref.id, isleyen: DM.kullanici() });
    })).catch(e => console.warn('Randevu adaya aktarılamadı:', e.message));
  }

  const yonetimMi = () => DM.yetkili('yonetici', 'ortak');
  function kart(r) {
    let [ad, renk] = DURUM[r.durum] || [r.durum, ''];
    let cak = r.durum === 'talep' ? DMH.randevuCakisma(randevular, r.tarih, r.aralik, r.id) : [];
    let gec = r.tarih < DM.bugunIso() && r.durum === 'talep';
    return `<div class="dm-fis" onclick="DM.randevuAc('${esc(r.id)}')" style="cursor:pointer">
      <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap"><b>${esc(r.ad)}</b><span class="dm-etiket ${renk}">${esc(ad)}</span></div>
      <small><b>${DM.tarihYaz(r.tarih)} · ${esc(r.aralik)}</b> · ${esc(r.tur || '')} · ${esc(r.ilce || '')}</small>
      ${cak.length ? `<small style="color:#b91c1c">⚠ Aynı saatte onaylı randevu var: ${cak.map(x => esc(x.ad)).join(', ')}</small>` : ''}
      ${gec ? '<small style="color:#b45309">Tarih geçti, yeni gün belirleyin.</small>' : ''}</div>`;
  }
  function ciz() {
    let k = document.getElementById('rdBekleyen'); if (!k) return;
    let bugun = DM.bugunIso();
    let bekleyen = randevular.filter(r => r.durum === 'talep');
    let yaklasan = randevular.filter(r => r.durum === 'onaylandi' && r.tarih >= bugun);
    k.innerHTML = bekleyen.map(kart).join('') || '<div class="dm-bos">Onay bekleyen randevu talebi yok.</div>';
    document.getElementById('rdYaklasan').innerHTML = yaklasan.map(kart).join('') || '<div class="dm-bos">Yaklaşan onaylı keşif yok.</div>';
    document.getElementById('rdOzet').innerHTML = `<span>Onay bekleyen: <b>${bekleyen.length}</b></span><span>Yaklaşan keşif: <b>${yaklasan.length}</b></span><span>Bugün: <b>${yaklasan.filter(r => r.tarih === bugun).length}</b></span>`;
  }

  DM.randevuAc = function (id) {
    let r = id ? randevuBul(id) : { durum: 'talep', tarih: DM.isoEkle(DM.bugunIso(), 1), aralik: DMH.RANDEVU_ARALIKLARI[0] };
    if (!r) return;
    let yeni = !id;
    let cak = r.tarih ? DMH.randevuCakisma(randevular, r.tarih, r.aralik, r.id) : [];
    let wa = waNumara(r.telefon);
    let onayMesaji = `Merhaba ${(r.ad || '').split(' ')[0]}, Doğançay Mobilya keşif randevunuz ${DM.tarihYaz(r.tarih)} ${r.aralik} aralığında onaylandı. Adres: ${r.adres || ''} ${r.ilce || ''}. Görüşmek üzere.`;
    let duzenlenir = yeni || r.durum === 'talep';
    DM.pencere(yeni ? 'Yeni keşif randevusu (telefonla gelen)' : 'Keşif randevusu: ' + esc(r.ad), `
      ${!yeni ? `<p style="margin:0 0 8px"><span class="dm-etiket ${(DURUM[r.durum] || [])[1] || ''}">${esc((DURUM[r.durum] || [r.durum])[0])}</span>${r.onaylayan ? ` <small style="color:var(--text-muted)">Onaylayan: ${esc(r.onaylayan)}</small>` : ''}</p>` : ''}
      <div class="dm-form-grid">
        <div class="form-group"><label>Ad soyad</label><input id="rdAd" maxlength="80" value="${esc(r.ad || '')}" ${duzenlenir ? '' : 'disabled'}></div>
        <div class="form-group"><label>Telefon</label><input id="rdTel" type="tel" maxlength="20" value="${esc(r.telefon || '')}" ${duzenlenir ? '' : 'disabled'}></div>
        <div class="form-group"><label>Proje türü</label><input id="rdTur" maxlength="40" value="${esc(r.tur || '')}" ${duzenlenir ? '' : 'disabled'}></div>
        <div class="form-group"><label>İlçe</label><input id="rdIlce" maxlength="40" value="${esc(r.ilce || '')}" ${duzenlenir ? '' : 'disabled'}></div>
        <div class="form-group tam"><label>Adres</label><input id="rdAdres" maxlength="300" value="${esc(r.adres || '')}" ${duzenlenir ? '' : 'disabled'}></div>
        <div class="form-group"><label>Gün</label><input id="rdTarih" type="date" value="${esc(r.tarih || '')}" ${duzenlenir ? '' : 'disabled'}></div>
        <div class="form-group"><label>Saat aralığı</label><select id="rdAralik" ${duzenlenir ? '' : 'disabled'}>${DMH.RANDEVU_ARALIKLARI.map(a => `<option ${a === r.aralik ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
        <div class="form-group tam"><label>Müşteri notu</label><textarea id="rdNot" rows="2" maxlength="600" ${duzenlenir ? '' : 'disabled'}>${esc(r.not || '')}</textarea></div>
        <div class="form-group tam"><label>Ofis notu</label><input id="rdOfis" maxlength="300" value="${esc(r.ofisNotu || '')}"></div>
      </div>
      <div id="rdCakisma">${cak.length ? `<p style="color:#b91c1c;font-size:13px">⚠ Bu gün ve saat aralığında onaylı keşif var: ${cak.map(x => esc(x.ad) + ' (' + esc(x.ilce || '') + ')').join(', ')}</p>` : ''}</div>
      ${!yeni && !yonetimMi() && r.durum === 'talep' ? '<p style="font-size:12.5px;color:var(--text-muted)">Randevuyu yönetici onaylayınca kesinleşir. Müşteriye kesin saat vermeyin.</p>' : ''}`,
      `${!yeni && r.durum === 'talep' ? `<button class="btn dm-ikincil" onclick="DM.randevuDurum('${esc(id)}','reddedildi')">Reddet</button>` : ''}
       ${!yeni && r.durum === 'onaylandi' ? `<button class="btn dm-ikincil" onclick="DM.randevuDurum('${esc(id)}','iptal')">İptal et</button>${yonetimMi() ? `<button class="btn dm-ikincil" onclick="DM.randevuDurum('${esc(id)}','tamamlandi')">Keşif yapıldı</button>` : ''}` : ''}
       ${!yeni && r.durum === 'onaylandi' && wa ? `<a class="btn dm-ikincil" href="https://wa.me/${wa}?text=${encodeURIComponent(onayMesaji)}" target="_blank" rel="noopener">💬 Onayı bildir</a>` : ''}
       ${!yeni && r.adayId ? `<button class="btn dm-ikincil" onclick="DM.adayAc('${esc(r.adayId)}')">Aday kaydı</button>` : ''}
       ${duzenlenir ? `<button class="btn ${yonetimMi() && !yeni ? 'dm-ikincil' : 'btn-primary'}" onclick="DM.randevuKaydet(${yeni ? 'null' : `'${esc(id)}'`})">Kaydet</button>` : `<button class="btn btn-primary" onclick="DM.randevuKaydet('${esc(id)}')">Notu kaydet</button>`}
       ${!yeni && r.durum === 'talep' && yonetimMi() ? `<button class="btn btn-primary" onclick="DM.randevuOnayla('${esc(id)}')">✓ Onayla</button>` : ''}`);
    ['rdTarih', 'rdAralik'].forEach(x => { let e = document.getElementById(x); if (e) e.onchange = () => {
      let c = DMH.randevuCakisma(randevular, DM.deger('rdTarih'), DM.deger('rdAralik'), id);
      document.getElementById('rdCakisma').innerHTML = c.length ? `<p style="color:#b91c1c;font-size:13px">⚠ Bu gün ve saat aralığında onaylı keşif var: ${c.map(y => esc(y.ad)).join(', ')}</p>` : '';
    }; });
  };
  function randevuBul(id) { return randevular.find(x => x.id === id) || null; }
  function formVerisi() {
    return { ad: DM.deger('rdAd'), telefon: DM.deger('rdTel'), tur: DM.deger('rdTur'), ilce: DM.deger('rdIlce'), adres: DM.deger('rdAdres'),
      tarih: DM.deger('rdTarih'), aralik: DM.deger('rdAralik'), not: DM.deger('rdNot'), ofisNotu: DM.deger('rdOfis') };
  }
  function dogrula(v) {
    if (v.ad.length < 2) return 'Ad soyad girin.';
    if (v.telefon && !DMH.telefonGecerli(v.telefon)) return 'Telefon numarası geçersiz.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.tarih)) return 'Randevu günü seçin.';
    if (!DMH.RANDEVU_ARALIKLARI.includes(v.aralik)) return 'Saat aralığı seçin.';
    return '';
  }
  DM.randevuKaydet = function (id) {
    let r = id ? randevuBul(id) : null;
    if (r && r.durum !== 'talep') { db.collection('randevular').doc(id).update({ ofisNotu: DM.deger('rdOfis') }).then(() => DM.pencereKapat()).catch(DM.hata); return; }
    let v = formVerisi(), h = dogrula(v); if (h) { alert(h); return; }
    if (id) {
      db.collection('randevular').doc(id).update(v).then(() => DM.pencereKapat()).catch(DM.hata);
    } else {
      db.collection('randevular').add(Object.assign(v, { durum: 'talep', izin: true, zaman: DM.zaman(), olusturan: DM.kullanici() })).then(() => DM.pencereKapat()).catch(DM.hata);
    }
  };
  DM.randevuOnayla = function (id) {
    let r = randevuBul(id); if (!r) return;
    let v = formVerisi(), h = dogrula(v); if (h) { alert(h); return; }
    let cak = DMH.randevuCakisma(randevular, v.tarih, v.aralik, id);
    if (cak.length && !confirm(`${DM.tarihYaz(v.tarih)} ${v.aralik} aralığında zaten onaylı keşif var (${cak.map(x => x.ad).join(', ')}). Yine de onaylansın mı?`)) return;
    if (v.tarih < DM.bugunIso()) { alert('Geçmiş bir güne randevu onaylanamaz. Günü değiştirin.'); return; }
    let b = db.batch();
    b.update(db.collection('randevular').doc(id), Object.assign(v, { durum: 'onaylandi', onaylayan: DM.kullanici(), onayZamani: DM.zaman(), cakismaOnayi: cak.length > 0 }));
    if (r.adayId) b.set(db.collection('adaylar').doc(r.adayId), { asama: 'Keşif', sonrakiAdim: `Keşif: ${v.aralik}`, sonrakiTarih: v.tarih, guncelleme: DM.zaman(), guncelleyen: DM.kullanici(),
      gecmis: firebase.firestore.FieldValue.arrayUnion({ asama: 'Keşif', tarih: new Date().toLocaleString('tr-TR'), kim: DM.kullanici() }) }, { merge: true });
    b.commit().then(() => setTimeout(() => DM.randevuAc(id), 300)).catch(DM.hata);
  };
  DM.randevuDurum = function (id, durum) {
    let soru = { reddedildi: 'Randevu talebi reddedilsin mi?', iptal: 'Onaylı randevu iptal edilsin mi?', tamamlandi: 'Keşif yapıldı olarak işaretlensin mi?' }[durum];
    if (!confirm(soru)) return;
    db.collection('randevular').doc(id).update({ durum, durumDegistiren: DM.kullanici() }).then(() => DM.pencereKapat()).catch(DM.hata);
  };

  // ---------------- Ajanda: keşif randevuları takvimde ----------------
  function ajandaIsle() {
    let takvim = document.getElementById('ajTakvim'); if (!takvim) return;
    takvim.querySelectorAll('.nokta.kesif, .nokta.kesif-talep').forEach(n => n.remove());
    randevular.filter(r => r.durum === 'onaylandi' || r.durum === 'talep').forEach(r => {
      let b = takvim.querySelector(`button[onclick="ajandaGunSec('${r.tarih}')"] .aj-noktalar`);
      if (b) { let i = document.createElement('i'); i.className = 'nokta ' + (r.durum === 'onaylandi' ? 'kesif' : 'kesif-talep'); i.title = 'Keşif: ' + r.ad; b.appendChild(i); b.parentNode.classList.add('dolu'); }
    });
    let liste = document.getElementById('ajSeciliListe'); if (!liste) return;
    let kutu = document.getElementById('ajKesifler');
    if (!kutu) { kutu = document.createElement('div'); kutu.id = 'ajKesifler'; liste.parentNode.insertBefore(kutu, liste.nextSibling); }
    let gun = typeof ajandaSeciliGun !== 'undefined' ? ajandaSeciliGun : null;
    let bugun = DM.bugunIso(), son = DM.isoEkle(bugun, 7);
    let l = randevular.filter(r => (r.durum === 'onaylandi' || r.durum === 'talep') && (gun ? r.tarih === gun : r.tarih >= bugun && r.tarih <= son));
    kutu.innerHTML = l.length ? `<h4 style="font-size:13px;margin:12px 0 6px">📏 Keşif randevuları</h4>` + l.map(r => `<div class="gd-satir aj-satir" onclick="DM.randevuAc('${esc(r.id)}')" style="cursor:pointer">
      <div class="sol"><b>${esc(r.ad)}</b><span>${esc(r.tur || '')} · ${esc(r.ilce || '')}</span></div>
      <div class="sag"><b>${esc(r.aralik)}</b><br><span class="dm-etiket ${r.durum === 'onaylandi' ? 'yesil' : 'sari'}">${r.durum === 'onaylandi' ? 'Onaylı' : 'Onay bekliyor'}</span><br><span style="color:var(--text-muted)">${DM.tarihYaz(r.tarih)}</span></div></div>`).join('') : '';
  }
  if (typeof window.ajandaCiz === 'function') {
    const eski = window.ajandaCiz;
    window.ajandaCiz = function () { eski.apply(this, arguments); try { ajandaIsle(); } catch (e) { console.error(e); } };
  }
  const css = document.createElement('style');
  css.textContent = '.aj-noktalar .nokta.kesif{background:#7c3aed}.aj-noktalar .nokta.kesif-talep{background:transparent;border:1.5px solid #7c3aed}';
  document.head.appendChild(css);

  // Kontrol merkezi: onay bekleyen randevu talepleri
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => {
    if (!DM.yetkili('yonetici', 'ortak', 'personel')) return [];
    let l = randevular.filter(r => r.durum === 'talep').map(r => ({ o: 1, h: gorev('📏', `Keşif randevusu onayı: ${esc(r.ad)}`, `${DM.tarihYaz(r.tarih)} ${esc(r.aralik)} · ${esc(r.ilce || '')}`, `DM.randevuAc('${esc(r.id)}')`, true) }));
    let bugun = DM.bugunIso();
    return l.concat(randevular.filter(r => r.durum === 'onaylandi' && r.tarih === bugun).map(r => ({ o: 2, h: gorev('🚗', `Bugün keşif: ${esc(r.ad)}`, `${esc(r.aralik)} · ${esc(r.adres || '')} ${esc(r.ilce || '')}`, `DM.randevuAc('${esc(r.id)}')`) })));
  });

  DM.modul({
    id: 'randevuView', baslik: 'Keşif Randevuları', kisa: 'Randevu', sonra: 'donusView',
    ikon: 'M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zM7 12h5v5H7z',
    roller: ['yonetici', 'ortak', 'personel'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">📏 Keşif Randevuları</h2><button class="btn btn-primary" onclick="DM.randevuAc(null)">+ Telefonla gelen</button></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Sitedeki randevu formundan gelen talepler burada ve satış hunisinde görünür. Kesin randevu yönetici onayıyla oluşur; aynı saat aralığında başka onaylı keşif varsa uyarı çıkar.</p>
      <div class="dm-ozet" id="rdOzet"></div><h3 class="gd-h">Onay bekleyen talepler</h3><div id="rdBekleyen"></div></div>
      <div class="card"><h3 class="gd-h">Yaklaşan onaylı keşifler</h3><div id="rdYaklasan"></div></div>`,
    baslat, ac: ciz
  });
  // Atölye ve izleyici ajandada randevu görmez (okuma yetkileri yok); yalnız ofis rolleri dinler.
})();
