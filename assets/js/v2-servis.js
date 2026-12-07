// ============================================================================
// Servis, Şikâyet ve Garanti
// servis_kayitlari/{id}: siparisId, musteri, tip (sikayet|servis|garanti), aciklama, durum (acik|islemde|kapandi), sorumlu, cozum, tarih
// V5: kaynak (whatsapp|telefon|yuz|panel), telefon, kategori, uygunZaman, oncelik (dusuk|normal|yuksek|acil), sorumlu = atanan kişi,
//   ilkDonus (ISO zaman), cozumTarihi (ISO zaman), durum yeni|acik|islemde|bekliyor|kapandi. Müşteri veritabanına yazmaz: servis.html
//   WhatsApp mesajı hazırlar, ekip mesajı buraya yapıştırıp kaydı açar.
// Garanti başlangıcı: montajlar/{siparisId}.teslim.tarih; süre: ayarlar_ic/genel.garantiYil (varsayılan 2)
// ============================================================================
(function () {
  'use strict';
  const TIP = { sikayet: 'Şikâyet', servis: 'Servis talebi', garanti: 'Garanti' };
  const H5 = window.DMH5;
  const DURUM = Object.fromEntries(H5.SERVIS_DURUMLARI);
  const ONCELIK = Object.fromEntries(H5.SERVIS_ONCELIK);
  const KAYNAK = Object.fromEntries(H5.SERVIS_KAYNAK);
  const yerelZaman = iso => { if (!iso) return ''; let d = new Date(iso); if (isNaN(d)) return ''; d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
  const zamanYaz = iso => { let d = iso ? new Date(iso) : null; return d && !isNaN(d) ? d.toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'; };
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
        <small>${esc(TIP[k.tip] || k.tip)} · ${DM.tarihYaz(k.tarih)}${k.sorumlu ? ' · 👷 ' + esc(k.sorumlu) : ''}${k.kaynak ? ' · ' + esc(KAYNAK[k.kaynak] || k.kaynak) : ''}</small>
        ${k.oncelik && k.oncelik !== 'normal' ? `<span class="dm-etiket ${k.oncelik === 'acil' || k.oncelik === 'yuksek' ? 'kirmizi' : ''}">Öncelik: ${esc(ONCELIK[k.oncelik] || k.oncelik)}</span>` : ''}
        ${k.durum !== 'kapandi' && !k.ilkDonus ? '<span class="dm-etiket sari">Dönüş yapılmadı</span>' : ''}
        <small>${esc((k.aciklama || '').slice(0, 120))}</small>
        <span class="dm-etiket ${k.durum === 'kapandi' ? 'yesil' : (k.durum === 'islemde' || k.durum === 'bekliyor' ? 'sari' : 'kirmizi')}">${DURUM[k.durum] || k.durum}</span>
        ${g ? `<span class="dm-etiket ${g.devam ? 'yesil' : ''}">${g.devam ? 'Garanti ' + g.bitis.toLocaleDateString('tr-TR') + "'e kadar" : 'Garanti bitti'}</span>` : ''}</div>`;
    }).join('') || '<div class="dm-bos">Kayıt yok.</div>';
    let oz = H5.servisOzeti(kayitlar), acik = oz.acik;
    document.getElementById('svOzet').innerHTML = `<span>Açık kayıt: <b style="${acik ? 'color:#b91c1c' : ''}">${acik}</b></span><span>Toplam: <b>${kayitlar.length}</b></span>
      <span>Ort. ilk dönüş: <b>${oz.ortIlkDonusSaat == null ? '-' : oz.ortIlkDonusSaat + ' saat'}</b></span><span>Ort. çözüm: <b>${oz.ortCozumGun == null ? '-' : oz.ortCozumGun + ' gün'}</b></span>
      <span>24 saati geçip dönüş bekleyen: <b style="${oz.donusBekleyen24 ? 'color:#b91c1c' : ''}">${oz.donusBekleyen24}</b></span><span>Garanti süresi: <b>${genel.garantiYil} yıl</b></span>`;
    document.querySelectorAll('.sv-sekme').forEach(b => b.classList.toggle('active', b.dataset.f === filtre));
  }
  DM.svFiltre = f => { filtre = f; ciz(); };

  DM.servisAc = function (id, siparisId) {
    let k = id ? kayitlar.find(x => x.id === id) : { tip: 'servis', durum: 'acik', oncelik: 'normal', kaynak: 'panel', siparisId: siparisId || '', tarih: DM.bugunIso() };
    k = k || {};
    let yaz = DM.yetkili('yonetici', 'ortak', 'personel', 'atolye');
    let g = k.siparisId ? garanti(k.siparisId) : null;
    let sec = (idd, nesne, v) => `<select id="${idd}">${Object.entries(nesne).map(([a, ad]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${esc(ad)}</option>`).join('')}</select>`;
    let tel = String(k.telefon || '').replace(/\D/g, '');
    DM.pencere(id ? 'Servis kaydı' : 'Yeni servis / şikâyet kaydı', `
      ${id ? '' : `<details class="sv-yapistir"><summary>📋 WhatsApp mesajından doldur</summary><textarea id="svMesaj" rows="4" placeholder="Müşterinin servis sayfasından gönderdiği mesajı buraya yapıştırın" oninput="DM.servisMesajDoldur()"></textarea></details>`}
      <div class="dm-form-grid" data-v5-form>
        <div class="form-group tam"><label>Sipariş</label><select id="svSiparis"><option value="">— siparişe bağlı değil —</option>${DM.siparisSecenekleri(s => durumBilgi(s.durum).sira >= 7)}</select></div>
        <div class="form-group"><label>Tür</label><select id="svTip">${Object.entries(TIP).map(([v, a]) => `<option value="${v}" ${k.tip === v ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
        <div class="form-group"><label>Durum</label>${sec('svDurum', DURUM, k.durum)}</div>
        <div class="form-group"><label>Öncelik</label>${sec('svOncelik', ONCELIK, k.oncelik || 'normal')}</div>
        <div class="form-group"><label>Nereden geldi</label>${sec('svKaynak', KAYNAK, k.kaynak || 'panel')}</div>
        <div class="form-group"><label>Müşteri adı (siparişsiz kayıtta)</label><input id="svMusteri" maxlength="80" value="${esc(k.siparisId ? '' : (k.musteri === 'Siparişsiz kayıt' ? '' : k.musteri || ''))}"></div>
        <div class="form-group"><label>Telefon</label><input id="svTelefon" type="tel" maxlength="20" value="${esc(k.telefon || '')}"></div>
        <div class="form-group"><label>Konu</label><input id="svKategori" maxlength="60" value="${esc(k.kategori || '')}" placeholder="Örn: Çekmece / ray"></div>
        <div class="form-group"><label>Müşteri için uygun zaman</label><input id="svUygun" maxlength="60" value="${esc(k.uygunZaman || '')}"></div>
        <div class="form-group"><label>Tarih</label><input id="svTarih" type="date" value="${esc(k.tarih || DM.bugunIso())}"></div>
        <div class="form-group"><label>Atanan kişi</label><input id="svSorumlu" maxlength="60" value="${esc(k.sorumlu || '')}"></div>
        <div class="form-group"><label>İlk dönüş zamanı</label><div style="display:flex;gap:6px"><input id="svIlkDonus" type="datetime-local" value="${esc(yerelZaman(k.ilkDonus))}" style="flex:1;min-width:0"><button type="button" class="btn dm-ikincil" onclick="DM.servisSimdi()">Şimdi</button></div></div>
        <div class="form-group"><label>Çözüm zamanı</label><input id="svCozumTarihi" type="datetime-local" value="${esc(yerelZaman(k.cozumTarihi))}"></div>
        <div class="form-group tam"><label>Müşterinin bildirdiği sorun</label><textarea id="svAciklama" rows="3">${esc(k.aciklama || '')}</textarea></div>
        <div class="form-group tam"><label>Yapılan işlem / çözüm</label><textarea id="svCozum" rows="2">${esc(k.cozum || '')}</textarea></div>
      </div>
      ${tel.length >= 10 ? `<p><a class="btn dm-ikincil" target="_blank" rel="noopener" href="https://wa.me/${esc(waNumara(k.telefon))}">💬 Müşteriye WhatsApp'tan yaz</a></p>` : ''}
      ${g ? `<p class="dm-etiket ${g.devam ? 'yesil' : ''}">Teslim: ${g.baslangic.toLocaleDateString('tr-TR')} · Garanti ${g.devam ? 'devam ediyor (' + g.bitis.toLocaleDateString('tr-TR') + ')' : 'bitti'}</p>` : ''}`,
      `${id && DM.yetkili('yonetici') ? `<button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.servisSil('${esc(id)}')">Sil</button>` : ''}${yaz ? `<button class="btn btn-primary" id="svKaydetBtn" onclick="DM.servisKaydet(${id ? `'${esc(id)}'` : 'null'})">Kaydet</button>` : ''}`);
    let ss = document.getElementById('svSiparis'); if (ss && k.siparisId) ss.value = k.siparisId;
  };
  DM.servisKaydet = function (id) {
    let sid = DM.deger('svSiparis'); let s = sid ? DM.siparis(sid) : null;
    let aciklama = DM.deger('svAciklama'); if (!aciklama) { alert('Sorunu yazın.'); return; }
    let eski = id ? (kayitlar.find(x => x.id === id) || {}) : {};
    let zamanIso = v => { if (!v) return ''; let d = new Date(v); return isNaN(d) ? '' : d.toISOString(); };
    let veri = { siparisId: sid || null, musteri: s ? s.musteri : (DM.deger('svMusteri') || eski.musteri || ''), telefon: DM.deger('svTelefon') || (s ? (s.telefon || '') : ''),
      oncelik: DM.deger('svOncelik') || 'normal', kaynak: DM.deger('svKaynak') || 'panel', kategori: DM.deger('svKategori'), uygunZaman: DM.deger('svUygun'),
      // Alan dakika hassasiyetinde gösterilir; değiştirilmediyse kayıtlı tam zaman korunur
      ilkDonus: DM.deger('svIlkDonus') === yerelZaman(eski.ilkDonus) ? (eski.ilkDonus || '') : zamanIso(DM.deger('svIlkDonus')),
      cozumTarihi: DM.deger('svCozumTarihi') === yerelZaman(eski.cozumTarihi) ? (eski.cozumTarihi || '') : zamanIso(DM.deger('svCozumTarihi')),
      tip: DM.deger('svTip'), durum: DM.deger('svDurum'), tarih: DM.deger('svTarih'), sorumlu: DM.deger('svSorumlu'), aciklama, cozum: DM.deger('svCozum'),
      guncelleme: DM.zaman(), guncelleyen: DM.kullanici() };
    if (!veri.musteri) veri.musteri = 'Siparişsiz kayıt';
    let simdi = new Date().toISOString();
    // İlk dönüş: kayıt "yeni" durumundan çıkınca ya da kapatılınca boşsa şimdiki zaman yazılır
    if (!veri.ilkDonus && veri.durum !== 'yeni' && id && (eski.durum === 'yeni' || veri.durum === 'kapandi')) veri.ilkDonus = simdi;
    if (veri.durum === 'kapandi') { veri.kapanis = eski.kapanis || DM.bugunIso(); if (!veri.cozumTarihi) veri.cozumTarihi = simdi; if (!veri.ilkDonus) veri.ilkDonus = simdi; }
    if (veri.durum !== 'kapandi' && eski.durum === 'kapandi' && !DM.deger('svCozumTarihi')) veri.cozumTarihi = '';
    DM5.kilitle('svKaydetBtn', () => id ? db.collection('servis_kayitlari').doc(id).set(veri, { merge: true }) : db.collection('servis_kayitlari').add(Object.assign(veri, { olusturma: DM.zaman(), olusturan: DM.kullanici() })))
      .then(() => { DM.pencereKapat(true); DM5.bildir('Servis kaydı kaydedildi.'); }).catch(DM.hata);
  };
  DM.servisSimdi = () => { let e = document.getElementById('svIlkDonus'); if (e) e.value = yerelZaman(new Date().toISOString()); };
  DM.servisMesajDoldur = function () {
    let m = H5.servisMesajCoz(DM.deger('svMesaj')); if (!Object.keys(m).length) return;
    let koy = (idd, v) => { let e = document.getElementById(idd); if (e && v) e.value = v; };
    koy('svMusteri', m.ad); koy('svTelefon', m.telefon); koy('svKategori', m.konu); koy('svAciklama', m.aciklama); koy('svUygun', m.zaman);
    koy('svKaynak', 'whatsapp'); koy('svDurum', 'yeni');
    if (m.ref && DM.siparis(m.ref)) koy('svSiparis', m.ref);
    else if (m.telefon) {
      // Telefonla eşleşen tek kesin sipariş varsa seçilir; birden çoksa personel seçer (yanlış siparişe bağlanmasın)
      let t = m.telefon.replace(/\D/g, '').slice(-10), l = siparisleriListele().filter(x => String(x.telefon || '').replace(/\D/g, '').slice(-10) === t && durumBilgi(x.durum).sira >= 7);
      if (l.length === 1) koy('svSiparis', l[0].id);
      else if (l.length > 1) DM5.bildir('Bu telefonla ' + l.length + ' sipariş var; doğru siparişi seçin.', 'uyari');
    }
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
