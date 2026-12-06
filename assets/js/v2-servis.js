// ============================================================================
// Servis, Şikâyet ve Garanti
// servis_kayitlari/{id}: siparisId, musteri, tip (sikayet|servis|garanti), aciklama, durum (acik|islemde|kapandi), sorumlu, cozum, tarih
// Garanti başlangıcı: montajlar/{siparisId}.teslim.tarih; süre: ayarlar_ic/genel.garantiYil (varsayılan 2)
// ============================================================================
(function () {
  'use strict';
  const TIP = { sikayet: 'Şikâyet', servis: 'Servis talebi', garanti: 'Garanti' };
  const DURUM = { acik: 'Açık', islemde: 'İşlemde', kapandi: 'Kapandı' };
  let kayitlar = [], genel = { garantiYil: 2 };
  let dinleyiciler = [];
  let filtre = 'acik';

  function baslat() {
    if (dinleyiciler.length) return;
    dinleyiciler.push(db.collection('servis_kayitlari').orderBy('olusturma', 'desc').onSnapshot(s => {
      kayitlar = []; s.forEach(d => kayitlar.push({ id: d.id, ...d.data() })); ciz(); if (DM.kontrolYenile) DM.kontrolYenile();
    }, e => console.warn(e.message)));
    dinleyiciler.push(db.collection('ayarlar_ic').doc('genel').onSnapshot(d => { if (d.exists) genel = Object.assign(genel, d.data()); ciz(); }, e => console.warn(e.message)));
  }
  DM.genelAyar = () => genel;
  DM.servisKayitlari = () => kayitlar;

  function garanti(siparisId) {
    let m = DM.montajlar ? DM.montajlar()[siparisId] : null;
    let t = m && m.teslim && isoTarih(m.teslim.tarih);
    if (!t) return null;
    let bit = new Date(t); bit.setFullYear(bit.getFullYear() + (genel.garantiYil || 2));
    return { baslangic: t, bitis: bit, devam: bit >= new Date() };
  }
  DM.garanti = garanti;

  function ciz() {
    let kutu = document.getElementById('svListe');
    if (!kutu) return;
    let liste = kayitlar.filter(k => filtre === 'hepsi' || (filtre === 'acik' ? k.durum !== 'kapandi' : k.durum === 'kapandi'));
    kutu.innerHTML = liste.map(k => {
      let g = k.siparisId ? garanti(k.siparisId) : null;
      return `<div class="dm-fis" onclick="DM.servisAc('${esc(k.id)}')"><b>${esc(k.musteri || '')}</b>
        <small>${esc(TIP[k.tip] || k.tip)} · ${DM.tarihYaz(k.tarih)}${k.sorumlu ? ' · 👷 ' + esc(k.sorumlu) : ''}</small>
        <small>${esc((k.aciklama || '').slice(0, 120))}</small>
        <span class="dm-etiket ${k.durum === 'kapandi' ? 'yesil' : (k.durum === 'islemde' ? 'sari' : 'kirmizi')}">${DURUM[k.durum] || k.durum}</span>
        ${g ? `<span class="dm-etiket ${g.devam ? 'yesil' : ''}">${g.devam ? 'Garanti ' + g.bitis.toLocaleDateString('tr-TR') + "'e kadar" : 'Garanti bitti'}</span>` : ''}</div>`;
    }).join('') || '<div class="dm-bos">Kayıt yok.</div>';
    let acik = kayitlar.filter(k => k.durum !== 'kapandi').length;
    document.getElementById('svOzet').innerHTML = `<span>Açık kayıt: <b style="${acik ? 'color:#b91c1c' : ''}">${acik}</b></span><span>Toplam: <b>${kayitlar.length}</b></span><span>Garanti süresi: <b>${genel.garantiYil} yıl</b></span>`;
    document.querySelectorAll('.sv-sekme').forEach(b => b.classList.toggle('active', b.dataset.f === filtre));
  }
  DM.svFiltre = f => { filtre = f; ciz(); };

  DM.servisAc = function (id, siparisId) {
    let k = id ? kayitlar.find(x => x.id === id) : { tip: 'servis', durum: 'acik', siparisId: siparisId || '', tarih: DM.bugunIso() };
    k = k || {};
    let yaz = DM.yetkili('yonetici', 'ortak', 'personel', 'atolye');
    let g = k.siparisId ? garanti(k.siparisId) : null;
    DM.pencere(id ? 'Servis kaydı' : 'Yeni servis / şikâyet kaydı', `
      <div class="dm-form-grid">
        <div class="form-group tam"><label>Sipariş</label><select id="svSiparis"><option value="">— siparişe bağlı değil —</option>${DM.siparisSecenekleri(s => durumBilgi(s.durum).sira >= 7)}</select></div>
        <div class="form-group"><label>Tür</label><select id="svTip">${Object.entries(TIP).map(([v, a]) => `<option value="${v}" ${k.tip === v ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
        <div class="form-group"><label>Durum</label><select id="svDurum">${Object.entries(DURUM).map(([v, a]) => `<option value="${v}" ${k.durum === v ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
        <div class="form-group"><label>Tarih</label><input id="svTarih" type="date" value="${esc(k.tarih || DM.bugunIso())}"></div>
        <div class="form-group"><label>Sorumlu</label><input id="svSorumlu" value="${esc(k.sorumlu || '')}"></div>
        <div class="form-group tam"><label>Müşterinin bildirdiği sorun</label><textarea id="svAciklama" rows="3">${esc(k.aciklama || '')}</textarea></div>
        <div class="form-group tam"><label>Yapılan işlem / çözüm</label><textarea id="svCozum" rows="2">${esc(k.cozum || '')}</textarea></div>
      </div>
      ${g ? `<p class="dm-etiket ${g.devam ? 'yesil' : ''}">Teslim: ${g.baslangic.toLocaleDateString('tr-TR')} · Garanti ${g.devam ? 'devam ediyor (' + g.bitis.toLocaleDateString('tr-TR') + ')' : 'bitti'}</p>` : ''}`,
      `${id && DM.yetkili('yonetici') ? `<button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.servisSil('${esc(id)}')">Sil</button>` : ''}${yaz ? `<button class="btn btn-primary" onclick="DM.servisKaydet(${id ? `'${esc(id)}'` : 'null'})">Kaydet</button>` : ''}`);
    let ss = document.getElementById('svSiparis'); if (ss && k.siparisId) ss.value = k.siparisId;
  };
  DM.servisKaydet = function (id) {
    let sid = DM.deger('svSiparis'); let s = sid ? DM.siparis(sid) : null;
    let aciklama = DM.deger('svAciklama'); if (!aciklama) { alert('Sorunu yazın.'); return; }
    let veri = { siparisId: sid || null, musteri: s ? s.musteri : (id ? (kayitlar.find(x => x.id === id) || {}).musteri || '' : ''), telefon: s ? (s.telefon || '') : '',
      tip: DM.deger('svTip'), durum: DM.deger('svDurum'), tarih: DM.deger('svTarih'), sorumlu: DM.deger('svSorumlu'), aciklama, cozum: DM.deger('svCozum'),
      guncelleme: DM.zaman(), guncelleyen: DM.kullanici() };
    if (!veri.musteri) veri.musteri = 'Siparişsiz kayıt';
    if (veri.durum === 'kapandi') veri.kapanis = DM.bugunIso();
    (id ? db.collection('servis_kayitlari').doc(id).set(veri, { merge: true }) : db.collection('servis_kayitlari').add(Object.assign(veri, { olusturma: DM.zaman(), olusturan: DM.kullanici() })))
      .then(() => DM.pencereKapat()).catch(DM.hata);
  };
  DM.servisSil = id => { if (confirm('Kayıt kalıcı olarak silinsin mi?')) db.collection('servis_kayitlari').doc(id).delete().then(() => DM.pencereKapat()).catch(DM.hata); };
  DM.garantiAyarAc = function () {
    DM.pencere('Garanti süresi', `<div class="form-group"><label>Teslimden itibaren garanti (yıl)</label><input id="gaYil" type="number" min="0" max="20" value="${genel.garantiYil}"></div>`,
      DM.yetkili('yonetici', 'ortak') ? `<button class="btn btn-primary" onclick="DM.garantiAyarKaydet()">Kaydet</button>` : '');
  };
  DM.garantiAyarKaydet = () => db.collection('ayarlar_ic').doc('genel').set({ garantiYil: Math.max(0, Math.round(DM.sayi('gaYil'))) }, { merge: true }).then(() => DM.pencereKapat()).catch(DM.hata);

  DM.modul({
    id: 'servisView', baslik: 'Servis ve Garanti', kisa: 'Servis', sonra: 'montajView',
    ikon: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici'],
    html: `
      <div class="card">
        <div class="card-header"><h2 class="card-title">🛠️ Servis, Şikâyet ve Garanti</h2><div class="dm-ust-arac"><button class="btn dm-ikincil" onclick="DM.garantiAyarAc()">⚙️ Garanti</button><button class="btn btn-primary" onclick="DM.servisAc(null)">+ Yeni kayıt</button></div></div>
        <div class="dm-ozet" id="svOzet"></div>
        <div class="dm-ust-arac" style="margin-bottom:10px">
          <button class="aj-btn sv-sekme" data-f="acik" onclick="DM.svFiltre('acik')">Açık</button>
          <button class="aj-btn sv-sekme" data-f="kapandi" onclick="DM.svFiltre('kapandi')">Kapanan</button>
          <button class="aj-btn sv-sekme" data-f="hepsi" onclick="DM.svFiltre('hepsi')">Tümü</button>
        </div>
        <div class="dm-kart-grid" id="svListe" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))"></div>
      </div>`,
    baslat, ac: ciz
  });
})();
