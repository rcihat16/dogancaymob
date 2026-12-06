// ============================================================================
// Montaj ve Teslimat + Kalite Kontrol
// montajlar/{siparisId}: tarih, saat, adres, sorumlu, ekip, eksikler[], fotoLinkleri[], notlar, durum, teslim{}
// kalite/{siparisId}: uretimKontrol{}, montajKontrol{}, kontrolEden, kontrolZamani
// ============================================================================
(function () {
  'use strict';
  const URETIM_KONTROL = ['Ölçüler çizim ve kesim listesine uygun', 'Kesim ve kenar bandı temiz, kalkma yok', 'Boya / yüzeyde akma, çizik, leke yok',
    'Delikler ve bağlantılar doğru yerde', 'Menteşe, ray, kulp ve aksesuarlar eksiksiz', 'Parçalar etiketli ve koruyucuyla paketlendi'];
  const MONTAJ_KONTROL = ['Kapaklar hizalı ve ayarlı', 'Çekmeceler ve raylar sorunsuz çalışıyor', 'Frenli menteşeler çalışıyor', 'Kulplar sağlam takıldı',
    'Yüzeylerde çizik / hasar yok', 'Duvara sabitleme ve terazi kontrol edildi', 'Silikon / derz işleri temiz', 'Alan temizlendi, atıklar alındı',
    'Müşteriye kullanım ve bakım bilgisi verildi'];
  let montajlar = {}, kalite = {};
  let dinleyiciler = [];

  function baslat() {
    if (dinleyiciler.length) return;
    dinleyiciler.push(db.collection('montajlar').onSnapshot(snap => {
      montajlar = {}; snap.forEach(d => montajlar[d.id] = d.data()); ciz();
      if (DM.kontrolYenile) DM.kontrolYenile();
    }, err => console.warn('Montajlar okunamadı:', err.message)));
    dinleyiciler.push(db.collection('kalite').onSnapshot(snap => {
      kalite = {}; snap.forEach(d => kalite[d.id] = d.data()); ciz();
    }, err => console.warn('Kalite kayıtları okunamadı:', err.message)));
  }
  DM.montajlar = () => montajlar;
  DM.kalite = () => kalite;

  function adresBul(s) {
    let m = montajlar[s.id];
    if (m && m.adres) return m.adres;
    let k = (typeof musteriKartlari !== 'undefined' && musteriKartlari[telAnahtar(s.telefon, s.musteri)]) || {};
    return k.adres || '';
  }
  function kontrolSay(obj, liste) { let n = liste.filter(x => obj && obj[x]).length; return n + '/' + liste.length; }

  function ciz() {
    let kutu = document.getElementById('mtListe');
    if (!kutu || !siparisSnapshot) return;
    let bugun = DM.bugunIso();
    let isler = siparisleriListele().filter(s => { let b = durumBilgi(s.durum); return b.sira >= 9 && b.sira <= 12; });
    let tamam = siparisleriListele().filter(s => durumBilgi(s.durum).sira === 13 && montajlar[s.id]).slice(0, 10);
    let satir = s => {
      let m = montajlar[s.id] || {};
      let k = kalite[s.id] || {};
      let eksik = (m.eksikler || []).filter(e => !e.tamam).length;
      let tarih = m.tarih || '';
      let gec = tarih && tarih < bugun && durumBilgi(s.durum).sira < 13;
      return `<div class="dm-fis" onclick="DM.montajAc('${esc(s.id)}')">
        <b>${esc(s.musteri)}</b>
        <small>${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${esc(durumBilgi(s.durum).ad)}</small>
        <small class="${gec ? 'gecikti' : ''}">📅 ${tarih ? DM.tarihYaz(tarih) + (m.saat ? ' ' + esc(m.saat) : '') : 'Montaj tarihi verilmedi'}${m.sorumlu ? ' · 👷 ' + esc(m.sorumlu) : ''}</small>
        ${adresBul(s) ? `<small>📍 ${esc(adresBul(s))}</small>` : ''}
        ${eksik ? `<span class="dm-etiket kirmizi">${eksik} eksik malzeme</span>` : ''}
        <span class="dm-etiket">Üretim KK ${kontrolSay(k.uretimKontrol, URETIM_KONTROL)}</span>
        <span class="dm-etiket">Montaj KK ${kontrolSay(k.montajKontrol, MONTAJ_KONTROL)}</span>
      </div>`;
    };
    isler.sort((a, b) => ((montajlar[a.id] || {}).tarih || '9999') < ((montajlar[b.id] || {}).tarih || '9999') ? -1 : 1);
    let gruplar = {};
    isler.forEach(s => { let t = (montajlar[s.id] || {}).tarih || 'Tarih verilmedi'; (gruplar[t] = gruplar[t] || []).push(s); });
    kutu.innerHTML = Object.entries(gruplar).map(([t, l]) => `<h4 class="mt-gun ${t !== 'Tarih verilmedi' && t < bugun ? 'gecikti' : ''}">${t === 'Tarih verilmedi' ? t : (isoTarih(t).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + goreceliGun(isoTarih(t)))}</h4>${l.map(satir).join('')}`).join('')
      || '<div class="dm-bos">Montaj bekleyen iş yok. İmalattaki ve montaja hazır işler burada görünür.</div>';
    document.getElementById('mtTamam').innerHTML = tamam.map(satir).join('') || '<div class="dm-bos">Henüz yok.</div>';
    let bugunSay = isler.filter(s => (montajlar[s.id] || {}).tarih === bugun).length;
    let eksikToplam = isler.reduce((t, s) => t + ((montajlar[s.id] || {}).eksikler || []).filter(e => !e.tamam).length, 0);
    document.getElementById('mtOzet').innerHTML = `<span>Montaj bekleyen: <b>${isler.length}</b></span><span>Bugün: <b>${bugunSay}</b></span>
      <span>Tarihsiz: <b>${(gruplar['Tarih verilmedi'] || []).length}</b></span><span>Eksik malzeme: <b style="${eksikToplam ? 'color:#b91c1c' : ''}">${eksikToplam}</b></span>`;
  }

  function kontrolHtml(ad, liste, obj, yazabilir) {
    return liste.map((x, i) => `<label class="dm-kontrol"><input type="checkbox" class="${ad}" data-m="${esc(x)}" ${obj && obj[x] ? 'checked' : ''} ${yazabilir ? '' : 'disabled'}> ${esc(x)}</label>`).join('');
  }

  DM.montajAc = function (id) {
    let s = DM.siparis(id); if (!s) return;
    let m = montajlar[id] || {}, k = kalite[id] || {};
    let yaz = DM.yetkili('yonetici', 'ortak', 'personel', 'atolye');
    let eksikler = (m.eksikler || []).map((e, i) => `<label class="dm-kontrol"><input type="checkbox" class="mtEksik" data-i="${i}" ${e.tamam ? 'checked' : ''} ${yaz ? '' : 'disabled'}> <span style="${e.tamam ? 'text-decoration:line-through;color:var(--text-muted)' : ''}">${esc(e.ad)}</span></label>`).join('');
    let fotolar = (m.fotoLinkleri || []).map(u => `<a href="${esc(u)}" target="_blank" rel="noopener" class="dm-etiket">🖼️ ${esc(u.replace(/^https?:\/\//, '').slice(0, 32))}…</a>`).join(' ');
    let wa = waNumara(s.telefon);
    let tamamlandi = durumBilgi(s.durum).sira === 13;
    DM.pencere('Montaj: ' + esc(s.musteri), `
      <p style="font-size:13px; color:var(--text-muted); margin:0 0 10px">${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${esc(durumBilgi(s.durum).ad)} · ☎ ${esc(s.telefon || '-')}</p>
      <div class="dm-form-grid">
        <div class="form-group"><label>Montaj tarihi</label><input id="mtTarih" type="date" value="${esc(m.tarih || s.tahminiTeslimat || '')}"></div>
        <div class="form-group"><label>Saat</label><input id="mtSaat" type="time" value="${esc(m.saat || '09:00')}"></div>
        <div class="form-group"><label>Sorumlu personel</label><input id="mtSorumlu" value="${esc(m.sorumlu || '')}"></div>
        <div class="form-group"><label>Ekip</label><input id="mtEkip" placeholder="Örn: Ali, Veli" value="${esc(m.ekip || '')}"></div>
        <div class="form-group tam"><label>Adres</label><input id="mtAdres" value="${esc(adresBul(s))}"></div>
        <div class="form-group tam"><label>Montaj notu</label><textarea id="mtNot" rows="2">${esc(m.notlar || '')}</textarea></div>
      </div>
      <h4 class="mt-h">Eksik malzemeler</h4>
      <div id="mtEksikler">${eksikler || '<div class="dm-bos" style="padding:4px 0">Eksik yok.</div>'}</div>
      ${yaz ? `<div class="dm-ust-arac" style="margin-top:6px"><input id="mtYeniEksik" placeholder="Örn: 2 adet menteşe, sol kapak kulbu"><button class="aj-btn" onclick="DM.montajEksikEkle('${esc(id)}')">+ Ekle</button></div>` : ''}
      <h4 class="mt-h">Fotoğraflar <small>(Google Drive / Fotoğraflar bağlantısı)</small></h4>
      <div>${fotolar || '<span class="dm-bos">Henüz yok.</span>'}</div>
      ${yaz ? `<div class="dm-ust-arac" style="margin-top:6px"><input id="mtFoto" placeholder="https://drive.google.com/..."><button class="aj-btn" onclick="DM.montajFotoEkle('${esc(id)}')">+ Bağlantı</button></div>` : ''}
      <h4 class="mt-h">Üretim kalite kontrolü <small>${kontrolSay(k.uretimKontrol, URETIM_KONTROL)}</small></h4>${kontrolHtml('kkUretim', URETIM_KONTROL, k.uretimKontrol, yaz)}
      <h4 class="mt-h">Montaj sonrası kontrol <small>${kontrolSay(k.montajKontrol, MONTAJ_KONTROL)}</small></h4>${kontrolHtml('kkMontaj', MONTAJ_KONTROL, k.montajKontrol, yaz)}
      <h4 class="mt-h">Teslim</h4>
      <div class="dm-form-grid">
        <div class="form-group"><label>Teslim alan (müşteri)</label><input id="mtTeslimAlan" value="${esc((m.teslim || {}).teslimAlan || s.musteri || '')}"></div>
        <div class="form-group"><label>Teslim tarihi</label><input id="mtTeslimTarih" type="date" value="${esc((m.teslim || {}).tarih || DM.bugunIso())}"></div>
        <div class="form-group tam"><label>Müşterinin notu / itirazı</label><input id="mtTeslimNot" value="${esc((m.teslim || {}).not || '')}"></div>
      </div>
      ${m.musteriOnay ? `<p class="dm-etiket yesil">✓ Müşteri dijital olarak onayladı: ${DM.tarihYaz(m.musteriOnay)}</p>` : ''}`,
      `${wa ? `<a class="btn dm-ikincil" href="https://wa.me/${wa}?text=${encodeURIComponent(`Merhaba ${s.musteri || ''}, Doğançay Mobilya montaj ekibimiz ${m.tarih ? DM.tarihYaz(m.tarih) + ' ' + (m.saat || '') : 'yakında'} adresinize gelecek. Sipariş takibi: ${takipLinki(id)}`)}" target="_blank" rel="noopener">💬 Müşteriye bildir</a>` : ''}
       <button class="btn dm-ikincil" onclick="DM.teslimTutanagi('${esc(id)}')">🖨️ Teslim tutanağı</button>
       ${yaz ? `<button class="btn dm-ikincil" onclick="DM.montajKaydet('${esc(id)}', false)">Kaydet</button>` : ''}
       ${yaz && !tamamlandi ? `<button class="btn btn-primary" onclick="DM.montajKaydet('${esc(id)}', true)">✓ Montaj tamamlandı</button>` : ''}`);
  };

  function formuOku(id) {
    let m = montajlar[id] || {};
    let eksikler = (m.eksikler || []).map((e, i) => { let c = document.querySelector(`.mtEksik[data-i="${i}"]`); return { ad: e.ad, tamam: c ? c.checked : !!e.tamam }; });
    let kk = sinif => { let o = {}; document.querySelectorAll('.' + sinif).forEach(c => { o[c.dataset.m] = c.checked; }); return o; };
    return {
      montaj: { tarih: DM.deger('mtTarih'), saat: DM.deger('mtSaat'), sorumlu: DM.deger('mtSorumlu'), ekip: DM.deger('mtEkip'), adres: DM.deger('mtAdres'),
        notlar: DM.deger('mtNot'), eksikler, teslim: { teslimAlan: DM.deger('mtTeslimAlan'), tarih: DM.deger('mtTeslimTarih'), not: DM.deger('mtTeslimNot') },
        guncelleme: DM.zaman(), guncelleyen: DM.kullanici() },
      kalite: { uretimKontrol: kk('kkUretim'), montajKontrol: kk('kkMontaj'), kontrolEden: DM.kullanici(), kontrolZamani: DM.zaman() }
    };
  }
  DM.montajKaydet = function (id, bitir) {
    let f = formuOku(id);
    let s = DM.siparis(id);
    if (bitir) {
      let eksik = f.montaj.eksikler.filter(e => !e.tamam).length;
      let mk = Object.values(f.kalite.montajKontrol).filter(Boolean).length;
      if (eksik && !confirm(eksik + ' eksik malzeme kapanmadı. Yine de tamamlansın mı?')) return;
      if (mk < MONTAJ_KONTROL.length && !confirm('Montaj sonrası kontrol listesi eksik (' + mk + '/' + MONTAJ_KONTROL.length + '). Yine de tamamlansın mı?')) return;
      f.montaj.durum = 'tamamlandi';
      if (!f.montaj.teslim.tarih) f.montaj.teslim.tarih = DM.bugunIso();
    }
    let b = db.batch();
    b.set(db.collection('montajlar').doc(id), f.montaj, { merge: true });
    b.set(db.collection('kalite').doc(id), f.kalite, { merge: true });
    if (bitir) b.update(db.collection('ortak_teklifler').doc(id), { durum: 'Tamamlandı' });
    else if (s && DM.yetkili('yonetici', 'ortak', 'personel') && f.montaj.tarih && f.montaj.tarih !== s.tahminiTeslimat) b.update(db.collection('ortak_teklifler').doc(id), { tahminiTeslimat: f.montaj.tarih });
    b.commit().then(() => { DM.pencereKapat(); if (bitir && confirm('Teslim tutanağını şimdi yazdırmak ister misiniz?')) DM.teslimTutanagi(id); }).catch(DM.hata);
  };
  DM.montajEksikEkle = function (id) {
    let ad = DM.deger('mtYeniEksik'); if (!ad) return;
    let f = formuOku(id);
    f.montaj.eksikler.push({ ad, tamam: false });
    db.collection('montajlar').doc(id).set(f.montaj, { merge: true }).then(() => setTimeout(() => DM.montajAc(id), 150)).catch(DM.hata);
  };
  DM.montajFotoEkle = function (id) {
    let u = DM.deger('mtFoto');
    if (!/^https:\/\//i.test(u)) { alert('https:// ile başlayan bir bağlantı yapıştırın.'); return; }
    let f = formuOku(id);
    f.montaj.fotoLinkleri = ((montajlar[id] || {}).fotoLinkleri || []).concat([u]);
    db.collection('montajlar').doc(id).set(f.montaj, { merge: true }).then(() => setTimeout(() => DM.montajAc(id), 150)).catch(DM.hata);
  };

  // Teslim tutanağı (müşteriye verilir: fiyat dışında maliyet ya da kâr bilgisi içermez)
  DM.teslimTutanagi = function (id) {
    let s = DM.siparis(id); if (!s) return;
    let m = montajlar[id] || {}, k = kalite[id] || {};
    let t = m.teslim || {};
    let liste = MONTAJ_KONTROL.map(x => `<tr><td>${esc(x)}</td><td style="text-align:center">${k.montajKontrol && k.montajKontrol[x] ? '✓' : '☐'}</td></tr>`).join('');
    let eksik = (m.eksikler || []).filter(e => !e.tamam).map(e => `<li>${esc(e.ad)}</li>`).join('');
    let garantiYil = (DM.genelAyar && DM.genelAyar().garantiYil) || 2;
    let qr = DM.qrSvg ? DM.qrSvg(takipLinki(id), 3) : '';
    let html = `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Teslim Tutanağı – ${esc(s.musteri)}</title><style>
      body{font-family:Inter,Arial,sans-serif;margin:28px;color:#1c1b19;font-size:13px}h1{font-size:20px;margin:0}table{width:100%;border-collapse:collapse;margin-top:8px}
      td,th{border:1px solid #bbb;padding:6px 8px;text-align:left}.ust{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1c1b19;padding-bottom:12px;margin-bottom:14px}
      .imza{display:flex;gap:40px;margin-top:50px}.imza div{flex:1;border-top:1px solid #1c1b19;padding-top:6px;text-align:center}small{color:#666}@media print{button{display:none}}</style></head><body>
      <div class="ust"><div><h1>Doğançay Mobilya</h1><small>Montaj ve Teslim Tutanağı</small></div><div style="text-align:right">${qr}<br><small>Sipariş: ${esc(id)}</small></div></div>
      <table><tr><th style="width:30%">Müşteri</th><td>${esc(s.musteri)}</td></tr><tr><th>Telefon</th><td>${esc(s.telefon || '')}</td></tr>
      <tr><th>Adres</th><td>${esc(m.adres || adresBul(s))}</td></tr><tr><th>Ürün</th><td>${esc(TUR_ADLARI[s.mobilyaTuru] || '')} – ${esc(s.detaylar || '')}</td></tr>
      <tr><th>Montaj tarihi</th><td>${DM.tarihYaz(m.tarih)} ${esc(m.saat || '')}</td></tr><tr><th>Montaj ekibi</th><td>${esc(m.sorumlu || '')}${m.ekip ? ', ' + esc(m.ekip) : ''}</td></tr>
      <tr><th>Teslim tarihi</th><td>${DM.tarihYaz(t.tarih)}</td></tr><tr><th>Garanti</th><td>Teslim tarihinden itibaren ${garantiYil} yıl</td></tr></table>
      <h3 style="font-size:14px;margin-top:18px">Montaj sonrası kontrol</h3><table>${liste}</table>
      ${eksik ? `<h3 style="font-size:14px;margin-top:18px">Teslimde eksik kalanlar</h3><ul>${eksik}</ul>` : ''}
      <h3 style="font-size:14px;margin-top:18px">Müşteri notu</h3><p>${esc(t.not || '—')}</p>
      <p style="margin-top:14px">Yukarıda belirtilen ürünler eksiksiz ve hasarsız olarak teslim alınmıştır${eksik ? ' (eksik kalanlar hariç)' : ''}.</p>
      <div class="imza"><div>Teslim eden<br><small>${esc(m.sorumlu || 'Doğançay Mobilya')}</small></div><div>Teslim alan<br><small>${esc(t.teslimAlan || s.musteri || '')}</small></div></div>
      <button onclick="print()" style="margin-top:24px;padding:10px 18px">Yazdır / PDF</button></body></html>`;
    let w = window.open('', '_blank');
    if (!w) { alert('Tarayıcı yeni pencereyi engelledi. Açılır pencerelere izin verin.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  };

  DM.modul({
    id: 'montajView', baslik: 'Montaj ve Teslimat', kisa: 'Montaj', sonra: 'planView',
    ikon: 'M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9 1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici'],
    html: `
      <div class="card">
        <div class="card-header"><h2 class="card-title">🚚 Montaj ve Teslimat Takvimi</h2></div>
        <div class="dm-ozet" id="mtOzet"></div>
        <div id="mtListe"><div class="dm-bos">Yükleniyor…</div></div>
      </div>
      <div class="card"><h3 class="gd-h">✅ Son tamamlanan montajlar</h3><div id="mtTamam"></div></div>`,
    baslat, ac: ciz
  });
  DM.siparisDinle(ciz);
})();
