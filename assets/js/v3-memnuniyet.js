// ============================================================================
// V3 – Müşteri memnuniyeti, Google yorumu, fotoğraf izni ve referans takibi
// memnuniyet/{siparisId}: tesekkur{tarih,kim}, google{tarih,kim}, fotoIzni ('evet'|'hayir'), fotoIzniTarih, fotoIzniKim, not
// Müşteri puanı: reviews/{siparisId} (takip ekranındaki değerlendirme formu)
// Referans: adaylar.referansAd (Satış Hunisi'nde "Tavsiye" kanalı seçilince sorulur)
// Fotoğraf izni "evet" olmayan projenin fotoğrafı web sitesinde yayımlanmaz.
// ============================================================================
(function () {
  'use strict';
  let kayit = {}, yorumlar = {};
  let d1 = null, d2 = null;
  const A = () => window.SITE_AYARLARI || {};
  const googleLink = () => A().googleYorumLinki || A().haritaLinki || 'https://www.google.com/maps/search/?api=1&query=Do%C4%9Fan%C3%A7ay+Mobilya+Dekorasyon';

  function baslat() {
    if (d1) return;
    d1 = db.collection('memnuniyet').onSnapshot(sn => { kayit = {}; sn.forEach(d => kayit[d.id] = d.data()); ciz(); }, e => console.warn('Memnuniyet:', e.message));
    d2 = db.collection('reviews').onSnapshot(sn => { yorumlar = {}; sn.forEach(d => yorumlar[d.id] = d.data()); ciz(); }, e => console.warn(e.message));
  }
  DM.fotoIzni = id => (kayit[id] || {}).fotoIzni || '';

  function teslimTarihi(s) {
    let g = (s.durumGecmisi || []).slice().reverse().find(x => x.durum === 'Tamamlandı');
    let m = DM.montajlar ? (DM.montajlar()[s.id] || {}) : {};
    return (g && g.tarih ? g.tarih.slice(0, 10) : '') || (m.teslim && m.teslim.tarih) || m.tarih || s.tahminiTeslimat || '';
  }
  function mesaj(s, tur) {
    let ad = (s.musteri || '').split(' ')[0];
    if (tur === 'tesekkur') return `Merhaba ${ad}, ${TUR_ADLARI[s.mobilyaTuru] || 'mobilya'} projenizde bizi tercih ettiğiniz için çok teşekkür ederiz. Memnun kalmanız bizim için en önemli şey. Birkaç saniyenizi ayırıp hizmetimizi buradan puanlarsanız çok seviniriz: ${takipLinki(s.id)}\nHerhangi bir ayar veya sorun olursa bize her zaman yazabilirsiniz. Doğançay Mobilya`;
    return `Merhaba ${ad}, memnun kaldıysanız Google'da birkaç cümlelik bir yorum yazmanız küçük bir atölye olarak bize çok yardımcı olur: ${googleLink()}\nTeşekkür ederiz! Doğançay Mobilya`;
  }
  function ciz() {
    let k = document.getElementById('mmListe'); if (!k || !siparisSnapshot) return;
    let l = siparisleriListele().filter(s => durumBilgi(s.durum).sira === 13).sort((a, b) => teslimTarihi(b).localeCompare(teslimTarihi(a))).slice(0, 80);
    k.innerHTML = l.map(s => {
      let m = kayit[s.id] || {}, y = yorumlar[s.id], wa = waNumara(s.telefon);
      let adim = (ok, ad) => `<span class="dm-etiket ${ok ? 'yesil' : ''}">${ok ? '✓' : '○'} ${ad}</span>`;
      return `<div class="dm-fis" style="cursor:default"><b>${esc(s.musteri)} <span class="dm-etiket">${esc(TUR_ADLARI[s.mobilyaTuru] || '')}</span> ${y ? `<span class="dm-etiket yesil">${'★'.repeat(Math.max(0, Math.min(5, y.rating || 0)))}</span>` : ''}</b>
        <small>Teslim: ${DM.tarihYaz(teslimTarihi(s))}${y && y.comment ? ' · "' + esc(String(y.comment).slice(0, 90)) + '"' : ''}</small>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">${adim(m.tesekkur, 'Teşekkür + puan')}${adim(m.google, 'Google yorumu istendi')}${adim(m.fotoIzni === 'evet', m.fotoIzni === 'hayir' ? 'Foto izni YOK' : 'Foto izni')}</div>
        <div class="crm-aksiyon">
          ${wa ? `<a class="btn dm-ikincil" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent(mesaj(s, 'tesekkur'))}" onclick="DM.mmIsaretle('${esc(s.id)}','tesekkur')">💬 Teşekkür mesajı</a>
            <a class="btn dm-ikincil" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent(mesaj(s, 'google'))}" onclick="DM.mmIsaretle('${esc(s.id)}','google')">⭐ Google yorumu iste</a>` : '<small>Telefon yok</small>'}
          <button onclick="DM.mmFotoIzni('${esc(s.id)}')">📷 Fotoğraf izni</button>
        </div></div>`;
    }).join('') || '<div class="dm-bos">Tamamlanan sipariş yok.</div>';
    let puanlar = Object.values(yorumlar).map(y => y.rating || 0).filter(Boolean);
    document.getElementById('mmOzet').innerHTML = `<span>Ortalama puan: <b>${puanlar.length ? (puanlar.reduce((a, b) => a + b, 0) / puanlar.length).toFixed(1) + ' ★' : '-'}</b> (${puanlar.length})</span>
      <span>Teşekkür gönderilen: <b>${l.filter(s => (kayit[s.id] || {}).tesekkur).length}/${l.length}</b></span>
      <span>Foto izni olan: <b>${l.filter(s => (kayit[s.id] || {}).fotoIzni === 'evet').length}</b></span>`;
    referansCiz();
  }
  function referansCiz() {
    let k = document.getElementById('mmReferans'); if (!k) return;
    if (!DM.adaylar || !DM.yetkili('yonetici', 'ortak', 'personel')) { k.closest('.card').style.display = 'none'; return; }
    let r = {};
    DM.adaylar().filter(a => a.referansAd || a.kanal === 'Tavsiye (eski müşteri)').forEach(a => {
      let x = a.referansAd || 'Belirtilmedi'; r[x] = r[x] || { t: 0, k: 0, tutar: 0, ad: [] };
      r[x].t++; r[x].ad.push(a.ad); if (a.asama === 'Kazanıldı') { r[x].k++; r[x].tutar += parseFloat(a.tahminiTutar) || 0; }
    });
    k.innerHTML = Object.entries(r).sort((a, b) => b[1].t - a[1].t).map(([x, v]) => `<tr><td><b>${esc(x)}</b><br><small style="color:var(--text-muted)">${v.ad.slice(0, 4).map(esc).join(', ')}</small></td><td class="sag">${v.t}</td><td class="sag">${v.k}</td>${DM.yetkili('yonetici', 'ortak') ? `<td class="sag">${v.tutar ? tl(v.tutar) : '-'}</td>` : '<td></td>'}</tr>`).join('')
      || '<tr><td colspan="4" class="dm-bos">Henüz referansla gelen aday yok. Satış Hunisi\'nde kanal "Tavsiye" seçilince "Kim önerdi?" sorulur.</td></tr>';
  }
  DM.mmIsaretle = function (id, alan) {
    db.collection('memnuniyet').doc(id).set({ [alan]: { tarih: new Date().toISOString(), kim: DM.kullanici() }, guncelleme: DM.zaman() }, { merge: true }).catch(e => console.warn(e.message));
  };
  DM.mmFotoIzni = function (id) {
    let s = DM.siparis(id); let m = kayit[id] || {};
    DM.pencere('Fotoğraf paylaşım izni', `<p style="font-size:13.5px">${esc(s ? s.musteri : '')} projesinin fotoğrafları web sitesinde ve sosyal medyada paylaşılabilir mi? Müşterinin açık izni olmadan paylaşmayın.</p>
      <div class="form-group"><label>İzin</label><select id="mmIzin"><option value="">Sorulmadı</option><option value="evet" ${m.fotoIzni === 'evet' ? 'selected' : ''}>Evet, izin verdi</option><option value="hayir" ${m.fotoIzni === 'hayir' ? 'selected' : ''}>Hayır, izin vermedi</option></select></div>
      <div class="form-group"><label>Nasıl alındı? (ör. "WhatsApp'tan yazılı onay, 12.12.2026")</label><input id="mmIzinNot" value="${esc(m.fotoIzniNot || '')}"></div>`,
      `<button class="btn btn-primary" onclick="DM.mmFotoKaydet('${esc(id)}')">Kaydet</button>`);
  };
  DM.mmFotoKaydet = function (id) {
    let izin = DM.deger('mmIzin'), not = DM.deger('mmIzinNot');
    if (izin === 'evet' && not.length < 5) { alert('İznin nasıl alındığını yazın (ileride sorulursa kanıt olur).'); return; }
    db.collection('memnuniyet').doc(id).set({ fotoIzni: izin, fotoIzniNot: not, fotoIzniTarih: new Date().toISOString(), fotoIzniKim: DM.kullanici(), guncelleme: DM.zaman() }, { merge: true })
      .then(() => DM.pencereKapat()).catch(DM.hata);
  };

  // Teslimden sonraki gün teşekkür hatırlatması (kontrol merkezi)
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push((gorev, bugun) => {
    if (!siparisSnapshot) return [];
    let dun = DM.isoEkle(bugun, -1), sinir = DM.isoEkle(bugun, -14);
    return siparisleriListele().filter(s => durumBilgi(s.durum).sira === 13 && !(kayit[s.id] || {}).tesekkur)
      .filter(s => { let t = teslimTarihi(s); return t && t <= dun && t >= sinir; })
      .map(s => ({ o: 3, h: gorev('🙏', 'Teşekkür ve puan iste: ' + esc(s.musteri), 'Teslim ' + DM.tarihYaz(teslimTarihi(s)), "switchTab('memnuniyetView', null)") }));
  });

  DM.siparisDinle(ciz);
  DM.modul({
    id: 'memnuniyetView', baslik: 'Memnuniyet ve Referans', kisa: 'Memnuniyet', sonra: 'servisView',
    ikon: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">💛 Memnuniyet ve Referans</h2></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Teslimden sonra teşekkür mesajı (takip linkinden puan verir), Google yorum isteği ve fotoğraf izni. Fotoğraf izni olmayan projeler sitede yayımlanmaz.</p>
      <div class="dm-ozet" id="mmOzet"></div><div id="mmListe"></div></div>
      <div class="card"><h3 class="gd-h">🤝 Referansla gelen müşteriler</h3>
      <table class="dm-tablo"><thead><tr><th>Öneren müşteri</th><th class="sag">Aday</th><th class="sag">Kazanılan</th><th class="sag">Tutar</th></tr></thead><tbody id="mmReferans"></tbody></table></div>`,
    baslat, ac: ciz
  });
})();
