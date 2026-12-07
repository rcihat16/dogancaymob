// ============================================================================
// V3 – Tasarım kilidi, revizyon ve ek iş (değişiklik) yönetimi
// - Müşteri güncel tasarımı onaylayınca ya da sipariş kaparo aşamasına geçince sipariş KİLİTLENİR:
//   teklif düzenlenemez, yeni revizyon yayınlanamaz.
// - Değişiklik "ek iş" olarak açılır: ek_isler/{id} (müşteri fiyatı, süre) + ek_is_maliyet/{id} (yalnız patronlar okur)
// - Müşteri takip linkinden onaylar/reddeder: ek_is_onaylari/{siparisId}_{ekIsId} (kurallar: yalnız o an bekleyen ek iş)
// - Onay olmadan "siparişe dahil et" yapılamaz. Dahil edilince tutar, kalan ve teslim tarihi güncellenir.
// Sipariş belgesinde müşteriye açık özet: ekIsler[{ id, baslik, aciklama, fiyat, ekGun, durum }], ekIsBekleyen
// ============================================================================
(function () {
  'use strict';
  const DURUM_AD = { taslak: 'Taslak', onay_bekliyor: 'Müşteri onayı bekleniyor', onaylandi: 'Müşteri onayladı', reddedildi: 'Müşteri reddetti', dahil: 'Siparişe dahil edildi' };
  let ekIsler = [], onaylar = {}, maliyetler = {};
  let d1 = null, d2 = null, d3 = null;

  function baslat() {
    if (d1) return;
    d1 = db.collection('ek_isler').onSnapshot(sn => { ekIsler = []; sn.forEach(d => ekIsler.push({ id: d.id, ...d.data() })); yenile(); }, e => console.warn('Ek işler:', e.message));
    d2 = db.collection('ek_is_onaylari').onSnapshot(sn => { onaylar = {}; sn.forEach(d => onaylar[d.id] = d.data()); yenile(); }, e => console.warn(e.message));
    if (DM.yetkili('yonetici', 'ortak')) d3 = db.collection('ek_is_maliyet').onSnapshot(sn => { maliyetler = {}; sn.forEach(d => maliyetler[d.id] = d.data()); }, e => console.warn(e.message));
  }
  function yenile() { if (DM.sdAcikId && DM.sdAcikId()) DM.sdYenile(); if (DM.kontrolYenile) DM.kontrolYenile(); }
  DM.ekIsMaliyeti = function (siparisId) {
    return ekIsler.filter(e => e.siparisId === siparisId && e.durum === 'dahil').reduce((t, e) => t + ((maliyetler[e.id] || {}).toplam || 0), 0);
  };

  // ---------------- Tasarım kilidi ----------------
  DM.tasarimKilitli = s => !!(s && (s.tasarimKilit || durumBilgi(s.durum).sira >= 7));
  DM.tasarimKilitDenetle = function (s, tOnaylar) {
    let t = s.tasarim; if (!t || !DM.yetkili('yonetici', 'ortak', 'personel')) return;
    let o = (tOnaylar || []).find(x => x.revNo === t.revNo);
    if (o && o.karar === 'onay' && (!s.tasarimKilit || s.tasarimKilit.revNo !== t.revNo)) {
      db.collection('ortak_teklifler').doc(s.id).update({ tasarimKilit: { revNo: t.revNo, tarih: new Date().toISOString(), kaynak: 'müşteri onayı', revizyonIzni: false } }).catch(e => console.warn(e.message));
    }
  };
  // Kilitli siparişte teklif düzenleme yerine ek iş açılır
  const eskiDuzenle = window.teklifDuzenle;
  window.teklifDuzenle = function (docId) {
    let s = DM.siparis(docId);
    if (s && DM.tasarimKilitli(s)) {
      let neden = s.tasarimKilit ? `müşteri R${s.tasarimKilit.revNo} tasarımını onayladı` : 'sipariş kaparo / üretim aşamasında';
      if (DM.yetkili('yonetici') && confirm(`Bu sipariş kilitli (${neden}).\n\nTamam: fiyatı DEĞİŞTİRMEYECEK bir düzeltme için yine de düzenle (yönetici).\nİptal: değişikliği "ek iş" olarak aç ve müşteri onayına gönder.`)) return eskiDuzenle(docId);
      if (!DM.yetkili('yonetici')) alert(`Bu sipariş kilitli (${neden}). Değişiklikler "Ek iş / değişiklik" kaydıyla ve müşteri onayıyla yapılır.`);
      DM.siparisDosyasiAc(docId, 'ekis');
      return;
    }
    return eskiDuzenle(docId);
  };

  // ---------------- Sipariş dosyası sekmesi ----------------
  function ozetGuncelle(s, ek, durum, ekstra) {
    let liste = (s.ekIsler || []).filter(x => x.id !== ek.id).concat([{ id: ek.id, baslik: ek.baslik, aciklama: ek.aciklama || '', fiyat: ek.fiyat || 0, ekGun: ek.ekGun || 0, durum }]);
    return Object.assign({ ekIsler: liste }, ekstra || {});
  }
  function sekmeCiz(g, s) {
    let liste = ekIsler.filter(e => e.siparisId === s.id).sort((a, b) => (b.olusturma && b.olusturma.seconds || 0) - (a.olusturma && a.olusturma.seconds || 0));
    let kilit = DM.tasarimKilitli(s);
    let para = DM.yetkili('yonetici', 'ortak');
    g.innerHTML = `<div class="dm-fis" style="cursor:default"><b>${kilit ? '🔒 Sipariş kilitli' : '🔓 Sipariş henüz kilitli değil'}</b>
        <small>${s.tasarimKilit ? `Müşteri R${s.tasarimKilit.revNo} tasarımını onayladı (${DM.tarihYaz(s.tasarimKilit.tarih && s.tasarimKilit.tarih.slice(0, 10))}).` : (kilit ? 'Sipariş kaparo/üretim aşamasında.' : 'Tasarım onaylanınca ya da kaparo alınınca kilitlenir; o zamana kadar teklif doğrudan düzenlenebilir.')}
        ${s.tasarimKilit && s.tasarimKilit.revizyonIzni ? ' Onaylı ek iş nedeniyle bir yeni revizyon yayınlanabilir.' : ''}</small></div>
      <div class="crm-aksiyon" style="margin-top:6px"><button class="koyu" onclick="DM.ekIsAc(null,'${esc(s.id)}')">+ Ek iş / değişiklik</button></div>
      ${liste.map(e => { let o = onaylar[s.id + '_' + e.id] || null; let m = maliyetler[e.id];
        let onayli = (o && o.karar === 'onay') || (e.onay && e.onay.karar === 'onay');
        return `<div class="dm-fis" style="cursor:default"><b>${esc(e.baslik)} <span class="dm-etiket ${e.durum === 'dahil' ? 'yesil' : (e.durum === 'reddedildi' ? 'kirmizi' : 'sari')}">${esc(DURUM_AD[e.durum] || e.durum)}</span></b>
          <small>${esc(e.aciklama || '')}</small>
          <small>Müşteri fiyatı: <b>+${tl(e.fiyat || 0)}</b> · Teslim: +${e.ekGun || 0} gün${para && m ? ` · Maliyet: ${tl(m.toplam || 0)} · Kâr: ${tl((e.fiyat || 0) - (m.toplam || 0))}` : ''}</small>
          ${(e.kalemler || []).length ? `<small>Malzeme: ${e.kalemler.map(k => esc(k.ad) + (k.miktar ? ' ×' + esc(k.miktar) : '')).join(', ')}</small>` : ''}
          ${o ? `<small>${o.karar === 'onay' ? '✓ Müşteri online onayladı' : '✗ Müşteri online reddetti'} · ${esc(o.ad || '')} · ${o.zaman && o.zaman.toDate ? o.zaman.toDate().toLocaleString('tr-TR') : ''}${o.not ? ' · "' + esc(o.not) + '"' : ''}</small>` : ''}
          ${e.onay && !o ? `<small>✓ Onay personel tarafından kaydedildi (${esc(e.onay.yol)}): ${esc(e.onay.not || '')} · ${esc(e.onay.kaydeden || '')}</small>` : ''}
          <div class="crm-aksiyon">
            ${e.durum === 'taslak' ? `<button onclick="DM.ekIsAc('${esc(e.id)}','${esc(s.id)}')">✏️ Düzenle</button><button onclick="DM.ekIsOnayaGonder('${esc(e.id)}')">📨 Müşteri onayına gönder</button>` : ''}
            ${e.durum === 'onay_bekliyor' && !o ? (() => { let wa = waNumara(s.telefon); return (wa ? `<a class="btn dm-ikincil" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent('Merhaba ' + (s.musteri || '') + ', siparişinize eklemek istediğiniz değişiklik (' + e.baslik + ') için fiyat ve süre bilgisi hazır. Buradan inceleyip onaylayabilirsiniz: ' + takipLinki(s.id))}">💬 Müşteriye gönder</a>` : '') + `<button onclick="DM.ekIsYuzyuzeOnay('${esc(e.id)}')">✍️ Yüz yüze / telefonda onayladı</button>`; })() : ''}
            ${onayli && e.durum !== 'dahil' && e.durum !== 'reddedildi' ? `<button class="koyu" onclick="DM.ekIsDahilEt('${esc(e.id)}')">➕ Siparişe dahil et</button>` : ''}
            ${o && o.karar === 'red' && e.durum !== 'reddedildi' ? `<button onclick="DM.ekIsKapat('${esc(e.id)}','reddedildi')">Reddedildi olarak kapat</button>` : ''}
            ${['taslak', 'onay_bekliyor'].includes(e.durum) ? `<button onclick="DM.ekIsKapat('${esc(e.id)}','reddedildi')">İptal</button>` : ''}
          </div></div>`; }).join('') || '<div class="dm-bos">Bu siparişte ek iş yok.</div>'}`;
  }
  DM.sdEkSekmeler.push({ k: 'ekis', ad: 'Ek iş', roller: ['yonetici', 'ortak', 'personel'], ciz: sekmeCiz });

  DM.ekIsAc = function (id, siparisId) {
    let e = id ? ekIsler.find(x => x.id === id) : { siparisId, kalemler: [], ekGun: 0 };
    let m = id ? (maliyetler[id] || {}) : {};
    let s = DM.siparis(siparisId);
    DM.pencere(id ? 'Ek iş: ' + esc(e.baslik) : 'Yeni ek iş / değişiklik', `
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">${esc(s ? s.musteri : '')} · Müşteri onaylamadan siparişe eklenmez.</p>
      <div class="dm-form-grid">
        <div class="form-group tam"><label>Başlık</label><input id="eiBaslik" placeholder="Örn: Üst dolaplara cam kapak" value="${esc(e.baslik || '')}"></div>
        <div class="form-group tam"><label>Müşteriye açıklama</label><textarea id="eiAciklama" rows="2">${esc(e.aciklama || '')}</textarea></div>
        <div class="form-group tam"><label>Ek malzemeler (her satıra: malzeme × miktar)</label><textarea id="eiKalem" rows="2" placeholder="Füme cam × 4&#10;Alüminyum çerçeve × 4">${esc((e.kalemler || []).map(k => k.ad + (k.miktar ? ' × ' + k.miktar : '')).join('\n'))}</textarea></div>
        <div class="form-group"><label>Malzeme maliyeti (₺)</label><input id="eiMalzeme" type="number" min="0" value="${esc(m.malzeme || '')}"></div>
        <div class="form-group"><label>İşçilik maliyeti (₺)</label><input id="eiIscilik" type="number" min="0" value="${esc(m.iscilik || '')}"></div>
        <div class="form-group"><label>Diğer (nakliye, montaj…) (₺)</label><input id="eiDiger" type="number" min="0" value="${esc(m.diger || '')}"></div>
        <div class="form-group"><label>Kâr payı (%)</label><input id="eiKar" type="number" min="0" value="${esc(m.karYuzde == null ? 35 : m.karYuzde)}"></div>
        <div class="form-group"><label>Müşteri fiyatı (₺)</label><input id="eiFiyat" type="number" min="0" value="${esc(e.fiyat || '')}"></div>
        <div class="form-group"><label>Teslim süresine ek (gün)</label><input id="eiGun" type="number" min="0" value="${esc(e.ekGun || 0)}"></div>
        <label class="dm-kontrol tam"><input type="checkbox" id="eiTasarim" ${e.tasarimDegisir !== false ? 'checked' : ''}> Tasarım değişiyor (onaydan sonra yeni revizyon yayınlanabilsin)</label>
      </div>
      <div class="dm-ozet" id="eiOzet"></div>
      ${id && !DM.yetkili('yonetici', 'ortak') ? '<p style="font-size:12px;color:var(--text-muted)">Maliyet alanları gizlidir; değiştirmek istemiyorsanız boş bırakın.</p>' : ''}`,
      `<button class="btn btn-primary" onclick="DM.ekIsKaydet(${id ? `'${esc(id)}'` : 'null'}, '${esc(siparisId)}')">Kaydet</button>`);
    const hesap = () => {
      let mal = DM.sayi('eiMalzeme') + DM.sayi('eiIscilik') + DM.sayi('eiDiger');
      let oneri = Math.ceil(mal * (1 + DM.sayi('eiKar') / 100) / 50) * 50;
      document.getElementById('eiOzet').innerHTML = `<span>Maliyet: <b>${tl(mal)}</b></span><span>Önerilen fiyat: <b>${tl(oneri)}</b></span>` + (DM.sayi('eiFiyat') ? `<span>Kâr: <b>${tl(DM.sayi('eiFiyat') - mal)}</b></span>` : '');
      return oneri;
    };
    ['eiMalzeme', 'eiIscilik', 'eiDiger', 'eiKar'].forEach(k => document.getElementById(k).addEventListener('input', () => { let o = hesap(); if (!e.fiyat || document.getElementById('eiFiyat').dataset.oto) { document.getElementById('eiFiyat').value = o || ''; document.getElementById('eiFiyat').dataset.oto = '1'; } }));
    document.getElementById('eiFiyat').addEventListener('input', ev => { delete ev.target.dataset.oto; hesap(); });
    hesap();
  };
  DM.ekIsKaydet = function (id, siparisId) {
    let baslik = DM.deger('eiBaslik'); if (!baslik) { alert('Başlık girin.'); return; }
    let fiyat = DM.sayi('eiFiyat'); if (!(fiyat >= 0)) { alert('Fiyat girin.'); return; }
    let kalemler = DM.deger('eiKalem').split('\n').map(x => x.trim()).filter(Boolean).map(x => { let [ad, miktar] = x.split(/\s*[×x*]\s*(?=[\d.,]+\s*\w*$)/); return { ad: (ad || x).trim(), miktar: (miktar || '').trim() }; });
    let ref = id ? db.collection('ek_isler').doc(id) : db.collection('ek_isler').doc();
    let veri = { siparisId, baslik, aciklama: DM.deger('eiAciklama'), kalemler, fiyat, ekGun: Math.round(DM.sayi('eiGun')), tasarimDegisir: document.getElementById('eiTasarim').checked, guncelleme: DM.zaman(), guncelleyen: DM.kullanici() };
    if (!id) Object.assign(veri, { durum: 'taslak', olusturma: DM.zaman(), olusturan: DM.kullanici() });
    let b = db.batch();
    b.set(ref, veri, { merge: true });
    let mal = DM.sayi('eiMalzeme'), isc = DM.sayi('eiIscilik'), dig = DM.sayi('eiDiger');
    if (!id || mal || isc || dig) b.set(db.collection('ek_is_maliyet').doc(ref.id), { siparisId, malzeme: mal, iscilik: isc, diger: dig, toplam: mal + isc + dig, karYuzde: DM.sayi('eiKar'), guncelleme: DM.zaman() });
    b.commit().then(() => DM.siparisDosyasiAc(siparisId, 'ekis')).catch(DM.hata);
  };
  DM.ekIsOnayaGonder = function (id) {
    let e = ekIsler.find(x => x.id === id); let s = e && DM.siparis(e.siparisId); if (!s) return;
    if (s.ekIsBekleyen && s.ekIsBekleyen !== id) { alert('Bu siparişte müşteri onayı bekleyen başka bir ek iş var. Önce onu sonuçlandırın.'); return; }
    let b = db.batch();
    b.update(db.collection('ek_isler').doc(id), { durum: 'onay_bekliyor', gonderim: DM.zaman() });
    b.update(db.collection('ortak_teklifler').doc(s.id), ozetGuncelle(s, e, 'onay_bekliyor', { ekIsBekleyen: id }));
    b.commit().catch(DM.hata);
  };
  DM.ekIsYuzyuzeOnay = function (id) {
    let not = prompt('Müşteri nasıl onayladı? (ör. "Telefonda onayladı, 12.12 saat 14:00, eşi de yanındaydı")', '');
    if (!not || not.trim().length < 5) { if (not !== null) alert('Lütfen onayın nasıl alındığını kısaca yazın.'); return; }
    db.collection('ek_isler').doc(id).update({ durum: 'onaylandi', onay: { karar: 'onay', yol: 'yüz yüze / telefon', not: not.slice(0, 300), kaydeden: DM.kullanici(), tarih: new Date().toISOString() } }).catch(DM.hata);
  };
  DM.ekIsDahilEt = function (id) {
    let e = ekIsler.find(x => x.id === id); if (!e) return;
    let o = onaylar[e.siparisId + '_' + id];
    let onayli = (o && o.karar === 'onay') || (e.onay && e.onay.karar === 'onay');
    if (!onayli) { alert('Müşteri onayı olmadan ek iş siparişe dahil edilemez.'); return; }
    if (!confirm(`"${e.baslik}" siparişe dahil edilsin mi?\nTutar +${tl(e.fiyat || 0)}, teslim +${e.ekGun || 0} gün.`)) return;
    let ref = db.collection('ortak_teklifler').doc(e.siparisId);
    db.runTransaction(tr => tr.get(ref).then(d => {
      if (!d.exists) throw new Error('Sipariş bulunamadı');
      let s = { id: d.id, ...d.data() };
      if ((s.ekIsler || []).some(x => x.id === id && x.durum === 'dahil')) throw new Error('Bu ek iş zaten dahil edilmiş.');
      let toplam = (parseFloat(s.toplamNum) || 0) + (parseFloat(e.fiyat) || 0);
      let alinan = (s.odemeler || []).reduce((t, x) => t + (parseFloat(x.tutar) || 0), 0);
      let kalan = toplam - alinan;
      let teslim = s.tahminiTeslimat && e.ekGun ? DM.isoEkle(s.tahminiTeslimat, e.ekGun) : s.tahminiTeslimat;
      let veri = ozetGuncelle(s, e, 'dahil', {
        toplamNum: toplam, kalanNum: kalan, toplam: toplam.toLocaleString('tr-TR') + ' ₺', kalan: kalan.toLocaleString('tr-TR') + ' ₺',
        tahminiTeslimat: teslim || '', ekIsBekleyen: firebase.firestore.FieldValue.delete(),
        detaylar: (s.detaylar || '') + `\n+ Ek iş: ${e.baslik}`
      });
      if (e.tasarimDegisir && s.tasarimKilit) veri['tasarimKilit.revizyonIzni'] = true;
      tr.update(ref, veri);
      tr.update(db.collection('ek_isler').doc(id), { durum: 'dahil', dahilTarih: new Date().toISOString(), dahilEden: DM.kullanici() });
    })).catch(DM.hata);
  };
  DM.ekIsKapat = function (id, durum) {
    let e = ekIsler.find(x => x.id === id); let s = e && DM.siparis(e.siparisId); if (!s) return;
    if (!confirm('Ek iş kapatılsın mı? Siparişe eklenmez.')) return;
    let b = db.batch();
    b.update(db.collection('ek_isler').doc(id), { durum });
    let ekstra = s.ekIsBekleyen === id ? { ekIsBekleyen: firebase.firestore.FieldValue.delete() } : {};
    b.update(db.collection('ortak_teklifler').doc(s.id), ozetGuncelle(s, e, durum, ekstra));
    b.commit().catch(DM.hata);
  };

  // Kontrol merkezi: müşteri yanıtı gelen ek işler
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => {
    if (!DM.yetkili('yonetici', 'ortak', 'personel')) return [];
    return ekIsler.filter(e => e.durum === 'onay_bekliyor' && onaylar[e.siparisId + '_' + e.id]).map(e => {
      let o = onaylar[e.siparisId + '_' + e.id], s = DM.siparis(e.siparisId) || {};
      return { o: 1, h: gorev(o.karar === 'onay' ? '✅' : '❌', `Ek iş ${o.karar === 'onay' ? 'onaylandı' : 'reddedildi'}: ${esc(s.musteri || '')}`, esc(e.baslik), `DM.siparisDosyasiAc('${esc(e.siparisId)}','ekis')`) };
    });
  });

  // ---------------- Müşteri takip ekranı ----------------
  DM.takipEkIsCiz = function (id, data) {
    let kart = document.getElementById('trackEkIsKart'); if (!kart) return;
    let liste = (data && data.ekIsler) || [];
    let bekleyen = data && data.ekIsBekleyen ? liste.find(x => x.id === data.ekIsBekleyen) : null;
    let dahil = liste.filter(x => x.durum === 'dahil');
    if (!bekleyen && !dahil.length) { kart.style.display = 'none'; return; }
    kart.style.display = 'block';
    kart.innerHTML = `<h3 style="margin-top:0;font-size:15px;border-bottom:1px solid var(--border);padding-bottom:8px">Ek iş ve değişiklikler</h3>
      ${dahil.map(x => `<div class="mk-dokum"><span>${esc(x.baslik)}</span><b>+${tl(x.fiyat || 0)}</b></div>`).join('')}
      ${bekleyen ? `<div style="margin-top:10px;padding:12px;border:1px solid var(--border);border-radius:12px">
        <b>${esc(bekleyen.baslik)}</b><p style="font-size:13.5px;margin:6px 0">${esc(bekleyen.aciklama || '')}</p>
        <p style="font-size:13.5px;margin:0">Ek tutar: <b>${tl(bekleyen.fiyat || 0)}</b>${bekleyen.ekGun ? ` · Teslim süresine <b>+${bekleyen.ekGun} gün</b> eklenir` : ''}</p>
        <div id="trackEkIsDurum" style="margin-top:10px">Yükleniyor…</div></div>` : ''}`;
    if (!bekleyen) return;
    db.collection('ek_is_onaylari').doc(id + '_' + bekleyen.id).get().then(d => {
      let k = document.getElementById('trackEkIsDurum'); if (!k) return;
      if (d.exists) { let o = d.data(); k.innerHTML = `<div class="dm-etiket ${o.karar === 'onay' ? 'yesil' : 'sari'}" style="font-size:13px;padding:8px 12px">${o.karar === 'onay' ? '✓ Bu değişikliği onayladınız. Siparişinize eklenecek.' : 'Bu değişikliği reddettiniz. Siparişiniz değişmeden devam eder.'}</div>`; return; }
      k.innerHTML = `<div class="form-group"><label>Adınız</label><input id="trackEkIsAd" maxlength="80"></div>
        <div class="form-group"><label>Notunuz (isteğe bağlı)</label><textarea id="trackEkIsNot" rows="2" maxlength="1000"></textarea></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" onclick="DM.takipEkIsYanit('${esc(id)}','${esc(bekleyen.id)}','onay')">✓ Onaylıyorum</button>
        <button class="btn dm-ikincil" onclick="DM.takipEkIsYanit('${esc(id)}','${esc(bekleyen.id)}','red')">İstemiyorum</button></div>`;
    }).catch(() => { let k = document.getElementById('trackEkIsDurum'); if (k) k.textContent = 'Durum okunamadı. Lütfen bizi arayın.'; });
  };
  DM.takipEkIsYanit = function (id, ekId, karar) {
    let ad = (document.getElementById('trackEkIsAd') || {}).value || '';
    if (karar === 'onay' && ad.trim().length < 2) { alert('Onay için adınızı yazın.'); return; }
    if (!confirm(karar === 'onay' ? 'Ek işi ve ek tutarı onaylıyor musunuz?' : 'Bu değişikliği istemediğinizi onaylıyor musunuz?')) return;
    db.collection('ek_is_onaylari').doc(id + '_' + ekId).set({ siparisId: id, ekIsId: ekId, karar, ad: ad.trim().slice(0, 80), not: ((document.getElementById('trackEkIsNot') || {}).value || '').slice(0, 1000), zaman: firebase.firestore.FieldValue.serverTimestamp() })
      .then(() => DM.takipEkIsCiz(id, currentTrackingData)).catch(e => alert('Gönderilemedi: ' + e.message));
  };

  const eskiOturum = window.oturumAc;
  window.oturumAc = function (rol, ad, eposta) {
    let ilk = !oturumAcildi;
    eskiOturum(rol, ad, eposta);
    if (ilk && ['yonetici', 'ortak', 'personel'].includes(rol)) baslat();
  };
})();
