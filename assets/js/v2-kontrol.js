// ============================================================================
// Yönetici Kontrol Merkezi: tek ekranda günün işleri ve işletmenin durumu
// Diğer modüllerin verisini kullanır (DM.adaylar, DM.montajlar, DM.uretimPlani, DM.tedarikOzet, DM.servisKayitlari).
// ============================================================================
(function () {
  'use strict';
  let onaylar = [];
  let onayDinleyici = null;
  let zamanlayici = null;

  function baslat() {
    if (onayDinleyici) return;
    onayDinleyici = db.collection('tasarim_onaylari').onSnapshot(s => { onaylar = []; s.forEach(d => onaylar.push(d.data())); DM.kontrolYenile(); }, e => console.warn(e.message));
  }
  DM.kontrolYenile = function () { clearTimeout(zamanlayici); zamanlayici = setTimeout(ciz, 150); };

  function kart(baslik, deger, alt, sinif, git) {
    return `<div class="gd-kart ${sinif || ''}" ${git ? `onclick="switchTab('${git}', null)" style="cursor:pointer"` : ''}><small>${baslik}</small><b>${deger}</b>${alt ? `<span>${alt}</span>` : ''}</div>`;
  }
  function gorev(ikon, metin, alt, tik, acil) {
    return `<div class="gd-satir" ${tik ? `onclick="${tik}"` : ''}><div class="sol"><b>${ikon} ${metin}</b>${alt ? `<span>${alt}</span>` : ''}</div>${acil ? '<div class="sag"><span class="dm-etiket kirmizi">gecikti</span></div>' : ''}</div>`;
  }

  function ciz() {
    let kutu = document.getElementById('kmKartlar');
    if (!kutu || !siparisSnapshot) return;
    let bugun = DM.bugunIso();
    let bugunT = gunBaslangic(new Date());
    let siparisler = siparisleriListele();
    let gorevler = [];

    // Montajlar
    let montajlar = DM.montajlar ? DM.montajlar() : {};
    siparisler.forEach(s => {
      let m = montajlar[s.id]; let b = durumBilgi(s.durum);
      if (m && m.tarih && b.sira < 13 && m.tarih <= bugun) gorevler.push({ o: m.tarih < bugun ? 0 : 1, h: gorev('🚚', 'Montaj: ' + esc(s.musteri), (m.saat || '') + (m.sorumlu ? ' · ' + esc(m.sorumlu) : '') + (m.adres ? ' · ' + esc(m.adres) : ''), `DM.montajAc('${esc(s.id)}')`, m.tarih < bugun) });
    });
    // Üretim: bugün başlayan / bitmesi gereken
    let plan = DM.uretimPlani ? DM.uretimPlani() : { isler: [], doluluk: 0 };
    plan.isler.forEach(s => {
      if (+s._bit === +plan.bugun) gorevler.push({ o: 2, h: gorev('🏭', 'Bugün bitmeli: ' + esc(s.musteri), esc(s._usta), `DM.planDuzenle('${esc(s.id)}')`) });
      else if (+s._bas === +plan.bugun) gorevler.push({ o: 3, h: gorev('🪚', 'Bugün başlıyor: ' + esc(s.musteri), esc(s._usta) + ' · ' + s._sure + ' gün', `DM.planDuzenle('${esc(s.id)}')`) });
    });
    // Aday takipleri
    let adaylar = DM.adaylar ? DM.adaylar() : [];
    adaylar.filter(a => !['Kazanıldı', 'Kaybedildi'].includes(a.asama) && a.sonrakiTarih && a.sonrakiTarih <= bugun)
      .forEach(a => gorevler.push({ o: a.sonrakiTarih < bugun ? 0 : 2, h: gorev('🎯', esc(a.sonrakiAdim || 'Takip') + ': ' + esc(a.ad), esc(a.asama) + (a.telefon ? ' · ' + esc(a.telefon) : ''), `DM.adayAc('${esc(a.id)}')`, a.sonrakiTarih < bugun) }));
    // Satın alma teslimleri
    let ted = DM.tedarikOzet ? DM.tedarikOzet() : { bekleyenSiparis: [], toplamBorc: 0 };
    ted.bekleyenSiparis.filter(a => a.beklenenTarih && a.beklenenTarih <= bugun)
      .forEach(a => gorevler.push({ o: 2, h: gorev('📦', 'Malzeme teslimi bekleniyor', (a.kalemler || []).map(k => esc(k.ad)).join(', '), `DM.alimAc('${esc(a.id)}')`, a.beklenenTarih < bugun) }));
    // Açık servis kayıtları
    let servis = DM.servisKayitlari ? DM.servisKayitlari().filter(k => k.durum !== 'kapandi') : [];
    servis.slice(0, 5).forEach(k => gorevler.push({ o: 2, h: gorev('🛠️', 'Servis: ' + esc(k.musteri), esc((k.aciklama || '').slice(0, 60)), `DM.servisAc('${esc(k.id)}')`) }));
    // Tasarım yanıtları: revizyon isteyenler
    siparisler.filter(s => s.tasarim && s.tasarim.revNo).forEach(s => {
      let o = onaylar.find(x => x.siparisId === s.id && x.revNo === s.tasarim.revNo);
      if (o && o.karar === 'revizyon') gorevler.push({ o: 1, h: gorev('✏️', 'Revizyon istendi: ' + esc(s.musteri), esc((o.not || '').slice(0, 80)), `DM.siparisDosyasiAc('${esc(s.id)}','tasarim')`) });
    });
    (DM.kontrolEkGorevler || []).forEach(f => { try { (f(gorev, bugun) || []).forEach(x => gorevler.push(x)); } catch (e) { console.error(e); } });
    gorevler.sort((a, b) => a.o - b.o);
    document.getElementById('kmGorevler').innerHTML = gorevler.map(g => g.h).join('') || '<div class="gd-bos">Bugün için bekleyen görev yok. 👍</div>';

    // Sayılar
    let teklifler = siparisler.filter(s => durumBilgi(s.durum).sira < 7);
    let geciken = siparisler.filter(s => { let t = isoTarih(s.tahminiTeslimat); let b = durumBilgi(s.durum); return t && t < bugunT && b.sira >= 7 && b.sira < 13; });
    let yedi = new Date(bugunT); yedi.setDate(yedi.getDate() + 7);
    let yaklasan = siparisler.filter(s => { let t = isoTarih(s.tahminiTeslimat); let b = durumBilgi(s.durum); return t && t >= bugunT && t <= yedi && b.sira >= 7 && b.sira < 13; });
    let alacak = 0, ayTahsilat = 0;
    siparisler.forEach(s => {
      if (durumBilgi(s.durum).sira < 7) return;
      let od = siparisOdemeleri(s);
      let al = od.reduce((t, o) => t + (parseFloat(o.tutar) || 0), 0);
      alacak += Math.max(0, (s.toplamNum || 0) - al);
      od.forEach(o => { let t = trTarihParse(o.tarih); if (t && t.getMonth() === bugunT.getMonth() && t.getFullYear() === bugunT.getFullYear()) ayTahsilat += parseFloat(o.tutar) || 0; });
    });
    let ayGider = 0;
    if (typeof muhasebeGiderSnap !== 'undefined' && muhasebeGiderSnap) muhasebeGiderSnap.forEach(g => { let t = trTarihParse(g.data().tarih); if (t && t.getMonth() === bugunT.getMonth() && t.getFullYear() === bugunT.getFullYear()) ayGider += parseFloat(g.data().tutar) || 0; });
    let haftaOnce = new Date(bugunT); haftaOnce.setDate(haftaOnce.getDate() - 7);
    let yeniAday = adaylar.filter(a => a.olusturma && a.olusturma.toDate && a.olusturma.toDate() >= haftaOnce).length;
    let yeniSiparis = siparisler.filter(s => { let t = siparisTarihi(s); return t && t >= haftaOnce; }).length;
    let kritik = typeof kritikStoklar === 'function' ? kritikStoklar() : [];
    let riskli = plan.isler.filter(s => s._risk).length;

    kutu.innerHTML = [
      kart('Geciken sipariş', geciken.length, 'Teslim tarihi geçmiş', geciken.length ? 'uyari' : '', 'ajandaView'),
      kart('Yaklaşan teslimat', yaklasan.length, '7 gün içinde', '', 'montajView'),
      kart('Bekleyen teklif', teklifler.length, tl(teklifler.reduce((t, s) => t + (s.toplamNum || 0), 0)), '', 'takipView'),
      kart('Yeni müşteri (7 gün)', yeniAday + yeniSiparis, yeniAday + ' aday · ' + yeniSiparis + ' kayıt', '', 'satisView'),
      kart('Üretim doluluğu', '%' + (plan.doluluk || 0), plan.isler.length + ' iş · ' + riskli + ' riskli', riskli ? 'uyari' : '', 'planView'),
      kart('Stok uyarısı', kritik.length, 'Minimumun altında', kritik.length ? 'uyari' : '', 'tedarikView'),
      kart('Bekleyen tahsilat', tl(alacak), 'Henüz tahsil edilmedi', 'vurgu', 'ajandaView'),
      kart('Bu ay tahsilat', tl(ayTahsilat), 'Gider ' + tl(ayGider) + ' · Net ' + tl(ayTahsilat - ayGider), '', 'muhasebeView'),
      kart('Tedarikçi borcu', tl(ted.toplamBorc || 0), ted.bekleyenSiparis.length + ' bekleyen satın alma', '', 'tedarikView'),
      kart('Açık servis', servis.length, 'Şikâyet / servis / garanti', servis.length ? 'uyari' : '', 'servisView')
    ].join('');
    document.getElementById('kmTarih').innerText = new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    document.getElementById('kmGeciken').innerHTML = geciken.slice(0, 8).map(s => gorev('⏰', esc(s.musteri), esc(durumBilgi(s.durum).ad) + ' · ' + goreceliGun(isoTarih(s.tahminiTeslimat)), `DM.siparisDosyasiAc('${esc(s.id)}')`)).join('') || '<div class="gd-bos">Geciken sipariş yok.</div>';
    document.getElementById('kmKritik').innerHTML = kritik.slice(0, 8).map(k => gorev('📉', esc(k.ad), (k.miktar || 0) + ' / min ' + k.minimum + ' ' + esc(k.birim || ''), `switchTab('tedarikView', null)`)).join('') || '<div class="gd-bos">Stok uyarısı yok.</div>';
  }

  DM.modul({
    id: 'kontrolView', baslik: 'Kontrol Merkezi', kisa: 'Kontrol', basa: true,
    ikon: 'M13 2.05v3.03c3.39.49 6 3.39 6 6.92 0 .9-.18 1.75-.48 2.54l2.6 1.53c.56-1.24.88-2.62.88-4.07 0-5.18-3.95-9.45-9-9.95zM12 19c-3.87 0-7-3.13-7-7 0-3.53 2.61-6.43 6-6.92V2.05c-5.06.5-9 4.76-9 9.95 0 5.52 4.47 10 9.99 10 3.31 0 6.24-1.61 8.06-4.09l-2.6-1.53C16.17 17.98 14.21 19 12 19z',
    roller: ['yonetici', 'ortak'],
    html: `
      <div class="card">
        <div class="card-header"><h2 class="card-title">🧭 Kontrol Merkezi</h2><span id="kmTarih" style="font-size:12px;color:var(--text-muted)"></span></div>
        <div class="gd-grid" id="kmKartlar"></div>
      </div>
      <div class="card"><h3 class="gd-h">📋 Bugünkü görevler</h3><div id="kmGorevler" class="gd-list"></div></div>
      <div class="gd-two">
        <div class="card"><h3 class="gd-h">⏰ Geciken siparişler</h3><div id="kmGeciken" class="gd-list"></div></div>
        <div class="card"><h3 class="gd-h">📉 Stok uyarıları</h3><div id="kmKritik" class="gd-list"></div></div>
      </div>`,
    baslat, ac: ciz
  });
  DM.siparisDinle(DM.kontrolYenile);
})();
