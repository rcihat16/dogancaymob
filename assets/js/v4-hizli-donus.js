// ============================================================================
// V4 – Müşteriye hızlı dönüş
// Yeni müşteri adayına ilk dönüş süresini ölçer. Veri adaylar belgesinde tutulur:
//   ilkIletisim (sunucu saati), iletisimDurum: 'gorusuldu' | 'ulasilamadi', denemeler[{tarih, sonuc, kim, kanal}]
// Başlangıç saati: web formundan gelenlerde talep saati (talepZamani), diğerlerinde kayıt saati (olusturma).
// Hedefler: ayarlar_ic/donus { hedefDk, uyariDk, kritikDk, mesajlar[] } (yalnız yönetici/ortak değiştirir).
// ============================================================================
(function () {
  'use strict';
  let ayar = Object.assign({}, DMH.DONUS_VARSAYILAN);
  let dinleyici = null;
  const VARSAYILAN_MESAJLAR = [
    'Merhaba {ad}, Doğançay Mobilya\'dan yazıyoruz. {ilgi} talebiniz bize ulaştı. Size uygun bir saatte arayıp ölçü ve keşif için gün belirleyelim mi?',
    'Merhaba {ad}, az önce sizi aradık ama ulaşamadık. Müsait olduğunuz bir saati yazarsanız geri dönelim. Doğançay Mobilya',
    'Merhaba {ad}, ücretsiz keşif için bu hafta uygun olduğunuz günü ve semtinizi yazabilir misiniz? Doğançay Mobilya – Nilüfer/Bursa'
  ];
  const mesajlar = () => (ayar.mesajlar && ayar.mesajlar.length ? ayar.mesajlar : VARSAYILAN_MESAJLAR);

  function baslat() {
    if (dinleyici) return;
    dinleyici = db.collection('ayarlar_ic').doc('donus').onSnapshot(d => { ayar = Object.assign({}, DMH.DONUS_VARSAYILAN, d.exists ? d.data() : {}); ciz(); }, e => console.warn(e.message));
    // Süreler dakikada bir yenilenir (okuma yapılmaz, yalnız ekran)
    setInterval(() => { if (document.getElementById('donusView') && document.getElementById('donusView').classList.contains('active')) ciz(); }, 60000);
  }
  DM.donusAyar = () => ayar;
  const adaylar = () => (DM.adaylar ? DM.adaylar() : []);
  const baslangic = a => DMH.tarihAl(a.talepZamani || a.olusturma);
  const RENK = { zamaninda: '#15803d', uyari: '#b45309', gecikti: '#c2410c', kritik: '#b91c1c' };

  function ciz() {
    let k = document.getElementById('dnListe'); if (!k) return;
    let oz = DMH.donusOzet(adaylar(), ayar);
    let tekrar = adaylar().filter(a => a.iletisimDurum === 'ulasilamadi' && !['Kazanıldı', 'Kaybedildi'].includes(a.asama) && !['Görüşüldü'].includes(a.asama));
    document.getElementById('dnOzet').innerHTML = `
      <span>Bekleyen: <b>${oz.bekleyen.length}</b></span>
      <span>Hedefi geçen: <b style="${oz.geciken.length ? 'color:#b91c1c' : ''}">${oz.geciken.length}</b></span>
      <span>Ortalama (medyan) dönüş: <b>${DMH.sureYaz(oz.medyan)}</b></span>
      <span>${ayar.hedefDk} dk içinde dönülen: <b>${oz.hedefOrani == null ? '-' : oz.hedefOrani + '%'}</b></span>`;
    k.innerHTML = oz.bekleyen.map(({ a, dk }) => satir(a, dk)).join('') || '<div class="dm-bos">Dönüş bekleyen yeni müşteri yok. 👍</div>';
    document.getElementById('dnTekrar').innerHTML = tekrar.map(a => satir(a, null)).join('') || '<div class="dm-bos">Tekrar aranacak müşteri yok.</div>';
    let son = adaylar().filter(a => a.ilkIletisim).sort((x, y) => DMH.tarihAl(y.ilkIletisim) - DMH.tarihAl(x.ilkIletisim)).slice(0, 15);
    document.getElementById('dnSon').innerHTML = son.map(a => { let dk = DMH.dakikaFark(baslangic(a), a.ilkIletisim); let s = DMH.donusSinifi(dk, ayar);
      return `<tr><td>${esc(a.ad)}<br><small style="color:var(--text-muted)">${esc(a.kanal || '')}</small></td><td>${esc(DMH.tarihAl(a.ilkIletisim).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }))}</td><td class="sag"><b style="color:${RENK[s] || 'inherit'}">${DMH.sureYaz(dk)}</b></td><td>${a.iletisimDurum === 'ulasilamadi' ? 'Ulaşılamadı' : 'Görüşüldü'}</td></tr>`; }).join('')
      || '<tr><td colspan="4" class="dm-bos">Henüz ölçüm yok.</td></tr>';
  }
  function satir(a, dk) {
    let s = dk == null ? '' : DMH.donusSinifi(dk, ayar);
    let tel = String(a.telefon || '').replace(/[^0-9+]/g, '');
    let deneme = (a.denemeler || []).length;
    return `<div class="dm-fis" style="border-left:4px solid ${RENK[s] || '#94a3b8'}">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${esc(a.ad || 'İsimsiz')}${a.webFormu ? ' <span class="dm-etiket yesil">web</span>' : ''}</b>
      ${dk != null ? `<b style="color:${RENK[s]}">⏱ ${DMH.sureYaz(dk)}</b>` : `<small>${deneme} deneme · son: ${esc(((a.denemeler || []).slice(-1)[0] || {}).tarih || '')}</small>`}</div>
      <small>${esc(a.ilgi || '')}${a.kanal ? ' · ' + esc(a.kanal) : ''}${a.telefon ? ' · ' + esc(a.telefon) : ''}</small>
      <div class="crm-aksiyon" style="margin-top:8px">
        ${tel ? `<a class="btn btn-primary" style="padding:10px 14px" href="tel:${esc(tel)}">📞 Ara</a>` : ''}
        <button class="btn dm-ikincil" style="padding:10px 14px" onclick="DM.donusWa('${esc(a.id)}')">💬 WhatsApp</button>
        <button class="btn dm-ikincil" style="padding:10px 14px" onclick="DM.donusKaydet('${esc(a.id)}','gorusuldu')">✓ Görüşüldü</button>
        <button class="btn dm-ikincil" style="padding:10px 14px" onclick="DM.donusKaydet('${esc(a.id)}','ulasilamadi')">✗ Ulaşılamadı</button>
      </div></div>`;
  }
  function doldur(m, a) { return m.replace(/\{ad\}/g, (a.ad || '').split(' ')[0]).replace(/\{ilgi\}/g, a.ilgi && a.ilgi !== 'Diğer' ? a.ilgi : 'Mobilya'); }
  DM.donusWa = function (id) {
    let a = adaylar().find(x => x.id === id); if (!a) return;
    let wa = waNumara(a.telefon);
    if (!wa) { alert('Bu adayın telefon numarası WhatsApp için uygun değil.'); return; }
    DM.pencere('WhatsApp mesajı: ' + esc(a.ad), mesajlar().map((m, i) => {
      let t = doldur(m, a);
      return `<div class="dm-fis"><small style="white-space:pre-line">${esc(t)}</small><div class="crm-aksiyon" style="margin-top:6px"><a class="btn btn-primary" href="https://wa.me/${wa}?text=${encodeURIComponent(t)}" target="_blank" rel="noopener" onclick="DM.donusKaydet('${esc(id)}','whatsapp',true)">Gönder</a></div></div>`;
    }).join('') + '<p style="font-size:12px;color:var(--text-muted)">Mesajı gönderdiğinizde ilk dönüş saati kaydedilir.</p>');
  };
  // sonuc: 'gorusuldu' | 'ulasilamadi' | 'whatsapp'
  DM.donusKaydet = function (id, sonuc, sessiz) {
    let a = adaylar().find(x => x.id === id); if (!a) return;
    let veri = { denemeler: firebase.firestore.FieldValue.arrayUnion({ tarih: new Date().toLocaleString('tr-TR'), sonuc, kim: DM.kullanici() }), guncelleme: DM.zaman(), guncelleyen: DM.kullanici() };
    if (!a.ilkIletisim) veri.ilkIletisim = DM.zaman();
    if (sonuc === 'gorusuldu') {
      veri.iletisimDurum = 'gorusuldu';
      if ((a.asama || 'Yeni kayıt') === 'Yeni kayıt') { veri.asama = 'Görüşüldü'; veri.gecmis = (a.gecmis || []).concat([{ asama: 'Görüşüldü', tarih: new Date().toLocaleString('tr-TR'), kim: DM.kullanici() }]); }
      if (a.sonrakiAdim === 'Web talebi: geri ara') { veri.sonrakiAdim = 'Keşif günü belirle'; veri.sonrakiTarih = DM.isoEkle(DM.bugunIso(), 1); }
    } else if (sonuc === 'ulasilamadi') {
      if (a.iletisimDurum !== 'gorusuldu') veri.iletisimDurum = 'ulasilamadi';
      veri.sonrakiAdim = 'Tekrar ara'; veri.sonrakiTarih = DM.bugunIso();
    } else if (!a.iletisimDurum) veri.iletisimDurum = 'ulasilamadi';
    db.collection('adaylar').doc(id).update(veri).then(() => { if (!sessiz) DM.pencereKapat(); }).catch(DM.hata);
  };

  DM.donusAyarAc = function () {
    DM.pencere('Dönüş hedefleri', `
      <div class="dm-form-grid">
        <div class="form-group"><label>Hedef (dakika)</label><input id="dnHedef" type="number" min="1" value="${ayar.hedefDk}"></div>
        <div class="form-group"><label>Uyarı (dakika)</label><input id="dnUyari" type="number" min="1" value="${ayar.uyariDk}"></div>
        <div class="form-group"><label>Kritik (dakika)</label><input id="dnKritik" type="number" min="1" value="${ayar.kritikDk}"></div>
      </div>
      <p style="font-size:12px;color:var(--text-muted)">Örnek: 15 dakika hedef, 60 dakika uyarı, 1440 dakika (24 saat) kritik. Hazır mesajlarda {ad} ve {ilgi} müşterinin adı ve ilgi alanıyla değişir.</p>
      ${mesajlar().map((m, i) => `<div class="form-group"><label>Hazır mesaj ${i + 1}</label><textarea class="dnMesaj" rows="3" maxlength="600">${esc(m)}</textarea></div>`).join('')}`,
      `<button class="btn btn-primary" onclick="DM.donusAyarKaydet()">Kaydet</button>`);
  };
  DM.donusAyarKaydet = function () {
    let h = Math.round(DM.sayi('dnHedef')), u = Math.round(DM.sayi('dnUyari')), k = Math.round(DM.sayi('dnKritik'));
    if (!(h > 0 && u >= h && k >= u)) { alert('Süreler sıralı olmalı: hedef ≤ uyarı ≤ kritik.'); return; }
    let m = Array.from(document.querySelectorAll('.dnMesaj')).map(x => x.value.trim()).filter(Boolean);
    db.collection('ayarlar_ic').doc('donus').set({ hedefDk: h, uyariDk: u, kritikDk: k, mesajlar: m, guncelleyen: DM.kullanici() }, { merge: true })
      .then(() => DM.pencereKapat()).catch(DM.hata);
  };

  // Kontrol merkezi: hedef süreyi geçen ve hiç dönülmemiş adaylar
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => {
    if (!DM.yetkili('yonetici', 'ortak', 'personel')) return [];
    return DMH.donusOzet(adaylar(), ayar).geciken.slice(0, 10)
      .map(({ a, dk }) => ({ o: DMH.donusSinifi(dk, ayar) === 'kritik' ? 0 : 1, h: gorev('⏱', `Dönüş bekliyor: ${esc(a.ad || '')}`, `${DMH.sureYaz(dk)} geçti`, `switchTab('donusView', null)`, true) }));
  });

  DM.siparisDinle(ciz);
  DM.modul({
    id: 'donusView', baslik: 'Hızlı Dönüş', kisa: 'Dönüş', sonra: 'satisView',
    ikon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10.4V7h-2v6l5 3 1-1.6-4-2z',
    roller: ['yonetici', 'ortak', 'personel'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">⏱ Müşteriye Hızlı Dönüş</h2><button class="btn dm-ikincil" id="dnAyarBtn" onclick="DM.donusAyarAc()">Hedefler</button></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Yeni gelen ve henüz dönülmemiş müşteriler, bekleme süresine göre sıralanır. Aradığınızda ya da WhatsApp'tan yazdığınızda ilk dönüş saati kaydedilir.</p>
      <div class="dm-ozet" id="dnOzet"></div><div id="dnListe"></div></div>
      <div class="card"><h3 class="gd-h">📵 Ulaşılamayanlar (tekrar aranacak)</h3><div id="dnTekrar"></div></div>
      <div class="card"><h3 class="gd-h">Son dönüşler</h3><div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Müşteri</th><th>İlk dönüş</th><th class="sag">Süre</th><th>Sonuç</th></tr></thead><tbody id="dnSon"></tbody></table></div></div>`,
    baslat(rol) { baslat(); if (!['yonetici', 'ortak'].includes(rol)) { let b = document.getElementById('dnAyarBtn'); if (b) b.style.display = 'none'; } },
    ac: ciz
  });
  // Adaylar değişince ekranı yenile (satış hunisi dinleyicisini kullanır, ek okuma yapmaz)
  const eskiKontrol = DM.kontrolYenile;
  if (eskiKontrol) DM.kontrolYenile = function () { eskiKontrol(); ciz(); };
})();
