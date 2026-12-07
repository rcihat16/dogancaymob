// ============================================================================
// V3 – Dijital keşif (ölçü) formu
// kesifler/{id}: tur, musteri, telefon, adres, tarih, olcen, olcenEposta, adayId, siparisId,
//   olculer{}, tesisat{}, secimler{}, fotolar[], aciklama, eksikler[], durum ('eksik' | 'tamam')
// Mutfak, gardırop, banyo ve TV ünitesi için ayrı şablon; zorunlu alan boşsa uyarı verir.
// ============================================================================
(function () {
  'use strict';
  // [anahtar, etiket, zorunlu, tür ('cm' sayı | 'metin')]
  const SABLON = {
    mutfak: { ad: 'Mutfak', olcu: [['duvarA', 'A duvarı uzunluğu', 1, 'cm'], ['duvarB', 'B duvarı (L / U ise)', 0, 'cm'], ['duvarC', 'C duvarı (U ise)', 0, 'cm'],
        ['tavan', 'Tavan yüksekliği', 1, 'cm'], ['tezgah', 'Tezgah yüksekliği', 1, 'cm'], ['pencere', 'Pencere konumu ve ölçüsü', 0, 'metin'], ['kolon', 'Kolon / kiriş / niş', 0, 'metin'], ['sakul', 'Duvar şakul / gönye farkı', 0, 'metin']],
      tesisat: [['su', 'Su ve lavabo noktası (soldan)', 1, 'metin'], ['gider', 'Gider noktası', 1, 'metin'], ['dogalgaz', 'Doğalgaz noktası', 1, 'metin'], ['ocakElektrik', 'Ocak / fırın elektriği', 1, 'metin'],
        ['davlumbaz', 'Davlumbaz bacası', 0, 'metin'], ['bulasik', 'Bulaşık makinesi yeri', 0, 'metin'], ['buzdolabi', 'Buzdolabı ölçüsü (G×Y×D)', 1, 'metin'], ['priz', 'Priz ve anahtar noktaları', 0, 'metin']],
      secim: [['sekil', 'Mutfak şekli', ['Düz', 'L', 'U', 'Paralel', 'Adalı']], ['ustDolap', 'Üst dolap', ['Tavana kadar', 'Standart', 'Yok']], ['kapak', 'Kapak tercihi', ['Lake', 'MDF', 'Membran', 'Lam', 'Karar verilmedi']]] },
    'gardırop': { ad: 'Gardırop', olcu: [['genislik', 'Duvar genişliği', 1, 'cm'], ['yukseklik', 'Tavan yüksekliği', 1, 'cm'], ['derinlik', 'Kullanılabilir derinlik', 1, 'cm'],
        ['supurgelik', 'Süpürgelik yüksekliği', 0, 'cm'], ['sakul', 'Sol / sağ duvar şakul farkı', 0, 'metin'], ['egim', 'Tavan eğimi / kiriş', 0, 'metin'], ['kapi', 'Kapı / pencere açılma alanı', 1, 'metin']],
      tesisat: [['priz', 'Priz ve anahtar noktaları', 1, 'metin'], ['klima', 'Klima / kalorifer', 0, 'metin'], ['aydinlatma', 'Aydınlatma beslemesi', 0, 'metin']],
      secim: [['kapakTipi', 'Kapak tipi', ['Menteşeli', 'Sürgülü', 'Kapaksız / açık']], ['icDuzen', 'İç düzen', ['Askı ağırlıklı', 'Raf ağırlıklı', 'Karışık', 'Çekmeceli']]] },
    banyo: { ad: 'Banyo', olcu: [['genislik', 'Dolap alanı genişliği', 1, 'cm'], ['yukseklik', 'Tavan yüksekliği', 1, 'cm'], ['derinlik', 'Kullanılabilir derinlik', 1, 'cm'],
        ['ayna', 'Ayna konumu ve ölçüsü', 0, 'metin'], ['makine', 'Makine ölçüleri (G×Y×D)', 0, 'metin']],
      tesisat: [['su', 'Su noktaları (sıcak / soğuk)', 1, 'metin'], ['gider', 'Gider noktası', 1, 'metin'], ['priz', 'Priz (ayna / makine)', 1, 'metin'], ['havalandirma', 'Havalandırma / nem durumu', 0, 'metin']],
      secim: [['tip', 'Dolap tipi', ['Asma', 'Ayaklı', 'Boy dolabı', 'Makine kabini']], ['lavabo', 'Lavabo', ['Tezgah üstü', 'Gömme', 'Var olan kullanılacak']]] },
    tv: { ad: 'TV ünitesi', olcu: [['genislik', 'Duvar genişliği', 1, 'cm'], ['yukseklik', 'Tavan yüksekliği', 1, 'cm'], ['tvBoyut', 'TV boyutu (inç veya G×Y)', 1, 'metin'],
        ['tvYukseklik', 'TV merkez yüksekliği', 0, 'cm'], ['duvar', 'Duvar yapısı (beton / alçıpan / tuğla)', 1, 'metin']],
      tesisat: [['priz', 'Priz konumları', 1, 'metin'], ['anten', 'Anten / internet çıkışı', 1, 'metin'], ['kablo', 'Kablo geçişi ihtiyacı', 0, 'metin']],
      secim: [['tip', 'Ünite tipi', ['Asma', 'Yerden', 'Duvar paneli + asma']], ['somine', 'Elektrikli şömine', ['Var', 'Yok']], ['led', 'LED', ['Var', 'Yok']]] }
  };
  DM.KESIF_SABLON = SABLON;
  let kesifler = [];
  let dinleyici = null;
  let aktif = null;   // açık formdaki kayıt

  function baslat() {
    if (dinleyici) return;
    dinleyici = db.collection('kesifler').orderBy('olusturma', 'desc').limit(300).onSnapshot(sn => {
      kesifler = []; sn.forEach(d => kesifler.push({ id: d.id, ...d.data() }));
      ciz(); if (DM.sdAcikId && DM.sdAcikId()) DM.sdYenile();
    }, e => console.warn('Keşifler okunamadı:', e.message));
  }
  DM.kesifler = () => kesifler;
  DM.siparisKesifi = id => kesifler.find(k => k.siparisId === id) || null;

  function eksikler(tur, k) {
    let s = SABLON[tur]; if (!s) return [];
    let e = [];
    ['olcu', 'tesisat'].forEach(g => s[g].forEach(([a, et, z, t]) => {
      let v = String(((g === 'olcu' ? k.olculer : k.tesisat) || {})[a] || '').trim();
      if (z && !v) e.push(et);
      else if (v && t === 'cm') { let n = parseFloat(v.replace(',', '.')); if (!(n > 0 && n < 3000)) e.push(et + ' (geçersiz sayı)'); }
    }));
    if (!(k.musteri || '').trim()) e.push('Müşteri adı');
    if (!(k.olcen || '').trim()) e.push('Ölçüyü alan personel');
    return e;
  }
  DM.kesifEksikleri = eksikler;

  function alan(grup, [a, et, z, t], deger) {
    return `<div class="form-group"><label>${esc(et)}${t === 'cm' ? ' (cm)' : ''}${z ? ' <span style="color:#b45309">*</span>' : ''}</label>
      <input class="kfAlan" data-g="${grup}" data-k="${a}" data-z="${z}" ${t === 'cm' ? 'inputmode="decimal"' : ''} value="${esc(deger || '')}"></div>`;
  }
  function formCiz() {
    let k = aktif, s = SABLON[k.tur];
    let g = document.getElementById('kfGovde'); if (!g) return;
    g.innerHTML = `<h4 class="mt-h">Ölçüler</h4><div class="dm-form-grid">${s.olcu.map(x => alan('olcu', x, (k.olculer || {})[x[0]])).join('')}</div>
      <h4 class="mt-h">Tesisat</h4><div class="dm-form-grid">${s.tesisat.map(x => alan('tesisat', x, (k.tesisat || {})[x[0]])).join('')}</div>
      <h4 class="mt-h">Tercihler</h4><div class="dm-form-grid">${s.secim.map(([a, et, l]) => `<div class="form-group"><label>${esc(et)}</label><select class="kfSecim" data-k="${a}"><option value="">Seçin</option>${l.map(x => `<option ${(k.secimler || {})[a] === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>`).join('')}</div>`;
    g.querySelectorAll('input').forEach(i => i.addEventListener('input', uyari));
    uyari();
  }
  function oku() {
    let k = aktif;
    k.musteri = DM.deger('kfMusteri'); k.telefon = DM.deger('kfTel'); k.adres = DM.deger('kfAdres'); k.tarih = DM.deger('kfTarih');
    k.olcen = DM.deger('kfOlcen'); k.aciklama = DM.deger('kfAciklama');
    k.siparisId = DM.deger('kfSiparis') || k.siparisId || null;
    k.fotolar = DM.deger('kfFoto').split(/\s+/).filter(u => /^https:\/\//i.test(u)).slice(0, 30);
    k.olculer = {}; k.tesisat = {}; k.secimler = {};
    document.querySelectorAll('.kfAlan').forEach(i => { (i.dataset.g === 'olcu' ? k.olculer : k.tesisat)[i.dataset.k] = i.value.trim(); });
    document.querySelectorAll('.kfSecim').forEach(i => { if (i.value) k.secimler[i.dataset.k] = i.value; });
    return k;
  }
  function uyari() {
    let k = oku(); let e = eksikler(k.tur, k);
    document.querySelectorAll('.kfAlan').forEach(i => { i.style.borderColor = i.dataset.z === '1' && !i.value.trim() ? '#f59e0b' : ''; });
    let u = document.getElementById('kfUyari');
    if (u) u.innerHTML = e.length ? `<div class="dm-etiket sari" style="display:block;white-space:normal;padding:8px 10px">⚠️ Eksik: ${e.map(esc).join(', ')}</div>` : '<span class="dm-etiket yesil">✓ Zorunlu ölçüler tamam</span>';
  }

  DM.kesifAc = function (id, bag) {
    let k = id ? kesifler.find(x => x.id === id) : null;
    if (k) k = JSON.parse(JSON.stringify(k));
    else {
      k = { tur: 'mutfak', tarih: DM.bugunIso(), olcen: (document.getElementById('profileName') || {}).innerText || DM.kullanici(), olculer: {}, tesisat: {}, secimler: {}, fotolar: [] };
      bag = bag || {};
      if (bag.adayId && DM.adaylar) { let a = DM.adaylar().find(x => x.id === bag.adayId); if (a) Object.assign(k, { adayId: a.id, musteri: a.ad, telefon: a.telefon, adres: a.adres, tur: { 'Gardırop': 'gardırop', 'Banyo': 'banyo', 'TV ünitesi': 'tv', 'Mutfak': 'mutfak' }[a.ilgi] || 'mutfak' }); }
      if (bag.siparisId) { let s = DM.siparis(bag.siparisId); if (s) Object.assign(k, { siparisId: s.id, musteri: s.musteri, telefon: s.telefon, tur: { mutfak: 'mutfak', 'gardırop': 'gardırop', banyo: 'banyo', udolap: 'gardırop', vestiyer: 'gardırop' }[s.mobilyaTuru] || 'mutfak' }); }
    }
    aktif = k; aktif._id = id || null;
    DM.pencere(id ? '📏 Keşif: ' + esc(k.musteri || '') : '📏 Yeni keşif formu', `
      <div class="dm-ust-arac" style="margin-bottom:10px">${Object.entries(SABLON).map(([t, s]) => `<button class="aj-btn kf-tur ${t === k.tur ? 'active' : ''}" data-t="${t}" onclick="DM.kesifTur('${t}')">${s.ad}</button>`).join('')}</div>
      <div class="dm-form-grid">
        <div class="form-group"><label>Müşteri <span style="color:#b45309">*</span></label><input id="kfMusteri" value="${esc(k.musteri || '')}"></div>
        <div class="form-group"><label>Telefon</label><input id="kfTel" type="tel" value="${esc(k.telefon || '')}"></div>
        <div class="form-group tam"><label>Adres</label><input id="kfAdres" value="${esc(k.adres || '')}"></div>
        <div class="form-group"><label>Keşif tarihi</label><input id="kfTarih" type="date" value="${esc(k.tarih || '')}"></div>
        <div class="form-group"><label>Ölçüyü alan <span style="color:#b45309">*</span></label><input id="kfOlcen" value="${esc(k.olcen || '')}"></div>
        <div class="form-group tam"><label>Bağlı sipariş (varsa)</label><select id="kfSiparis"><option value="">—</option>${DM.siparisSecenekleri()}</select></div>
      </div>
      <div id="kfGovde"></div>
      <h4 class="mt-h">Fotoğraf bağlantıları</h4>
      <div class="form-group"><textarea id="kfFoto" rows="2" placeholder="Google Drive / Google Fotoğraflar bağlantıları (her satıra bir tane)">${esc((k.fotolar || []).join('\n'))}</textarea></div>
      ${(k.fotolar || []).length ? `<div style="font-size:12.5px">${k.fotolar.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">📷 Fotoğraf ${i + 1}</a>`).join(' · ')}</div>` : ''}
      <div class="form-group"><label>Açıklama / müşteri istekleri</label><textarea id="kfAciklama" rows="3">${esc(k.aciklama || '')}</textarea></div>
      <div id="kfUyari" style="margin-top:6px"></div>`,
      `${id && DM.yetkili('yonetici') ? `<button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.kesifSil('${esc(id)}')">Sil</button>` : ''}
       ${id ? `<button class="btn dm-ikincil" onclick="DM.kesifYazdir('${esc(id)}')">🖨️ Yazdır</button>` : ''}
       <button class="btn btn-primary" onclick="DM.kesifKaydet()">Kaydet</button>`);
    document.querySelector('#dmPencere .dm-pencere').classList.add('genis');
    if (k.siparisId) document.getElementById('kfSiparis').value = k.siparisId;
    formCiz();
  };
  DM.kesifTur = function (t) {
    oku(); aktif.tur = t;
    document.querySelectorAll('.kf-tur').forEach(b => b.classList.toggle('active', b.dataset.t === t));
    formCiz();
  };
  DM.kesifKaydet = function () {
    let k = oku();
    if (!k.musteri) { alert('Müşteri adını girin.'); return; }
    let e = eksikler(k.tur, k);
    if (e.length && !confirm('Eksik ölçü var:\n• ' + e.join('\n• ') + '\n\nYine de kaydedilsin mi? (Form "eksik" olarak işaretlenir.)')) return;
    let veri = { tur: k.tur, musteri: k.musteri, telefon: k.telefon || '', adres: k.adres || '', tarih: k.tarih || '', olcen: k.olcen || '', olcenEposta: DM.kullanici(),
      adayId: k.adayId || null, siparisId: k.siparisId || null, olculer: k.olculer, tesisat: k.tesisat, secimler: k.secimler, fotolar: k.fotolar, aciklama: k.aciklama || '',
      eksikler: e, durum: e.length ? 'eksik' : 'tamam', guncelleme: DM.zaman(), guncelleyen: DM.kullanici() };
    let ref = k._id ? db.collection('kesifler').doc(k._id) : db.collection('kesifler').doc();
    if (!k._id) { veri.olusturma = DM.zaman(); veri.olusturan = DM.kullanici(); }
    let b = db.batch();
    b.set(ref, veri, { merge: true });
    // Aday "Keşif" aşamasından önceyse ilerlet
    if (k.adayId && DM.adaylar) {
      let a = DM.adaylar().find(x => x.id === k.adayId);
      if (a && ['Yeni kayıt', 'Görüşüldü'].includes(a.asama)) b.set(db.collection('adaylar').doc(a.id), { asama: 'Keşif', gecmis: (a.gecmis || []).concat([{ asama: 'Keşif', tarih: new Date().toLocaleString('tr-TR'), kim: DM.kullanici() }]), guncelleme: DM.zaman() }, { merge: true });
    }
    b.commit().then(() => DM.pencereKapat()).catch(DM.hata);
  };
  DM.kesifSil = function (id) {
    if (!confirm('Keşif formu silinsin mi? Bu işlem geri alınamaz.')) return;
    db.collection('kesifler').doc(id).delete().then(() => DM.pencereKapat()).catch(DM.hata);
  };
  DM.kesifHtml = function (k) {
    if (!k) return '';
    let s = SABLON[k.tur] || SABLON.mutfak;
    let satir = (l, v) => l.map(([a, et, z, t]) => v[a] ? `<tr><th>${esc(et)}</th><td>${esc(v[a])}${t === 'cm' ? ' cm' : ''}</td></tr>` : '').join('');
    return `<table class="t"><tr><th>Tür</th><td>${esc(s.ad)}</td></tr><tr><th>Keşif</th><td>${esc(DM.tarihYaz(k.tarih))} · ${esc(k.olcen || '')}</td></tr>${satir(s.olcu, k.olculer || {})}${satir(s.tesisat, k.tesisat || {})}
      ${Object.entries(k.secimler || {}).map(([a, v]) => `<tr><th>${esc((s.secim.find(x => x[0] === a) || [a, a])[1])}</th><td>${esc(v)}</td></tr>`).join('')}
      ${k.aciklama ? `<tr><th>Açıklama</th><td>${esc(k.aciklama)}</td></tr>` : ''}${(k.fotolar || []).length ? `<tr><th>Fotoğraflar</th><td>${k.fotolar.map((u, i) => `<a href="${esc(u)}">Foto ${i + 1}</a>`).join(' · ')}</td></tr>` : ''}
      ${(k.eksikler || []).length ? `<tr><th>Eksik</th><td style="color:#b45309">${k.eksikler.map(esc).join(', ')}</td></tr>` : ''}</table>`;
  };
  DM.kesifYazdir = function (id) {
    let k = kesifler.find(x => x.id === id); if (!k) return;
    let w = window.open('', '_blank'); if (!w) { alert('Açılır pencereye izin verin.'); return; }
    w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Keşif – ${esc(k.musteri)}</title><style>body{font-family:Arial,sans-serif;margin:24px;font-size:13px}h1{font-size:19px}.t{width:100%;border-collapse:collapse}.t th,.t td{border:1px solid #bbb;padding:6px;text-align:left;vertical-align:top}.t th{width:38%;background:#f2efe9}button{position:fixed;right:16px;top:16px}@media print{button{display:none}}</style></head><body><button onclick="print()">Yazdır / PDF</button><h1>Keşif ve ölçü formu – ${esc(k.musteri)}</h1><p>${esc(k.telefon || '')} · ${esc(k.adres || '')}</p>${DM.kesifHtml(k)}</body></html>`);
    w.document.close();
  };

  // ---------------- Liste ekranı ----------------
  let filtre = '';
  function ciz() {
    let kutu = document.getElementById('kfListe'); if (!kutu) return;
    let f = filtre.toLocaleLowerCase('tr-TR');
    let l = kesifler.filter(k => !f || ((k.musteri || '') + ' ' + (k.telefon || '') + ' ' + (k.adres || '')).toLocaleLowerCase('tr-TR').includes(f));
    kutu.innerHTML = l.map(k => `<tr onclick="DM.kesifAc('${esc(k.id)}')" style="cursor:pointer"><td><b>${esc(k.musteri)}</b><br><small style="color:var(--text-muted)">${esc(k.adres || '')}</small></td>
      <td>${esc((SABLON[k.tur] || {}).ad || k.tur)}</td><td>${DM.tarihYaz(k.tarih)}<br><small>${esc(k.olcen || '')}</small></td>
      <td>${k.durum === 'tamam' ? '<span class="dm-etiket yesil">tamam</span>' : `<span class="dm-etiket sari">${(k.eksikler || []).length} eksik</span>`}</td>
      <td>${k.siparisId ? '<span class="dm-etiket">siparişe bağlı</span>' : (k.adayId ? '<span class="dm-etiket">aday</span>' : '')}</td></tr>`).join('')
      || '<tr><td colspan="5" class="dm-bos">Henüz keşif formu yok.</td></tr>';
    let o = document.getElementById('kfOzet');
    if (o) o.innerHTML = `<span>Toplam: <b>${kesifler.length}</b></span><span>Eksik ölçülü: <b style="${kesifler.some(k => k.durum !== 'tamam') ? 'color:#b45309' : ''}">${kesifler.filter(k => k.durum !== 'tamam').length}</b></span>`;
  }
  DM.kfFiltre = function () { filtre = DM.deger('kfAra'); ciz(); };

  // Aday teklife dönüşünce keşfi siparişe bağla
  const eskiTeklif = DM.teklifKaydedildi;
  DM.teklifKaydedildi = function (siparisId) {
    let adayId = DM.bekleyenAday;
    eskiTeklif(siparisId);
    if (!adayId || !siparisId) return;
    kesifler.filter(k => k.adayId === adayId && !k.siparisId).forEach(k => db.collection('kesifler').doc(k.id).update({ siparisId }).catch(e => console.warn(e.message)));
  };

  DM.sdEkSekmeler.push({ k: 'kesif', ad: 'Keşif', ciz(g, s) {
    let k = DM.siparisKesifi(s.id);
    let saha = DM.yetkili('yonetici', 'ortak', 'personel', 'atolye');
    g.innerHTML = k ? `<style>#sdGovde .t{width:100%;border-collapse:collapse}#sdGovde .t th,#sdGovde .t td{border-bottom:1px solid var(--border);padding:6px;text-align:left;font-size:13px}#sdGovde .t th{width:40%;color:var(--text-muted);font-weight:600}</style>${DM.kesifHtml(k)}
      ${saha ? `<div class="crm-aksiyon"><button onclick="DM.kesifAc('${esc(k.id)}')">✏️ Düzenle</button><button onclick="DM.kesifYazdir('${esc(k.id)}')">🖨️ Yazdır</button></div>` : ''}`
      : `<div class="dm-bos">Bu siparişe bağlı keşif formu yok.</div>${saha ? `<button class="btn btn-primary" onclick="DM.kesifAc(null, { siparisId: '${esc(s.id)}' })">+ Keşif formu doldur</button>` : ''}`;
  } });

  DM.modul({
    id: 'kesifView', baslik: 'Keşif Formları', kisa: 'Keşif', sonra: 'satisView',
    ikon: 'M3 17h18v2H3zm2-3h2V7H5zm4 0h2V4H9zm4 0h2V9h-2zm4 0h2V6h-2z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">📏 Keşif ve Ölçü Formları</h2><button class="btn btn-primary" id="kfYeni" onclick="DM.kesifAc(null)">+ Yeni keşif</button></div>
      <div class="dm-ozet" id="kfOzet"></div>
      <div class="dm-ust-arac" style="margin-bottom:10px"><input id="kfAra" placeholder="Müşteri, telefon, adres ara" oninput="DM.kfFiltre()"></div>
      <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Müşteri</th><th>Tür</th><th>Tarih / ölçen</th><th>Durum</th><th></th></tr></thead><tbody id="kfListe"></tbody></table></div></div>`,
    baslat(rol) { baslat(); if (rol === 'izleyici') { let b = document.getElementById('kfYeni'); if (b) b.style.display = 'none'; } },
    ac: ciz
  });
})();
