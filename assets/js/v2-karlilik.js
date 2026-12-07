// ============================================================================
// Gerçek Maliyet ve Kârlılık (yalnız yönetici ve ortak)
// Tahmini maliyet: teklif_maliyet/{id} (teklif anında). Gerçekleşen maliyet:
//   - otomatik: o siparişe bağlanan giderler + o siparişe bağlanan satın almalar (teslim alınmış)
//   - elle: gercek_maliyet/{id}.kalemler (malzeme, işçilik, kesim, bantlama, nakliye, montaj, fire, ek)
// ============================================================================
(function () {
  'use strict';
  const KALEMLER = [['malzeme', 'Malzeme'], ['iscilik', 'İşçilik'], ['kesim', 'Kesim'], ['bantlama', 'Bantlama'], ['nakliye', 'Nakliye'], ['montaj', 'Montaj'], ['fire', 'Fire'], ['ek', 'Ek giderler']];
  const GIDER_ESLE = { 'Kesim & Bantlama': 'kesim', 'Aksesuar & Menteşe': 'malzeme', 'Kör Kasa & Kereste': 'malzeme', 'İşçilik & Usta': 'iscilik', 'Nakliye': 'nakliye' };
  let gercek = {};
  let dinleyici = null;
  let filtre = 'tamam';

  function baslat() {
    if (dinleyici) return;
    dinleyici = db.collection('gercek_maliyet').onSnapshot(s => { gercek = {}; s.forEach(d => gercek[d.id] = d.data()); ciz(); }, e => console.warn(e.message));
  }

  function otomatik(id) {
    let k = {}; KALEMLER.forEach(x => k[x[0]] = 0);
    if (typeof muhasebeGiderSnap !== 'undefined' && muhasebeGiderSnap) muhasebeGiderSnap.forEach(g => {
      let d = g.data(); if (d.siparisId !== id) return;
      k[GIDER_ESLE[d.tur] || 'ek'] += parseFloat(d.tutar) || 0;
    });
    let ted = DM.tedarikOzet ? DM.tedarikOzet().alimlar : [];
    ted.filter(a => a.siparisId === id && a.durum === 'teslim').forEach(a => k.malzeme += a.toplam || 0);
    // V4: kayıtlı üretim hatalarının tahmini zararı "Fire" kalemine eklenir
    if (DM.hataZarariSiparis) k.fire += DM.hataZarariSiparis(id) || 0;
    return k;
  }
  function hesap(s) {
    let oto = otomatik(s.id);
    let el = (gercek[s.id] || {}).kalemler || {};
    let kalem = {}; let toplam = 0;
    KALEMLER.forEach(([k]) => { kalem[k] = (oto[k] || 0) + (parseFloat(el[k]) || 0); toplam += kalem[k]; });
    let tahmin = (typeof teklifMaliyetleri !== 'undefined' && teklifMaliyetleri[s.id]) || null;
    let satis = s.toplamNum || 0;
    // Onaylanıp siparişe dahil edilen ek işlerin tahmini maliyeti teklif maliyetine eklenir
    let ekM = DM.ekIsMaliyeti ? DM.ekIsMaliyeti(s.id) : 0;
    if (tahmin && ekM) tahmin = Object.assign({}, tahmin, { maliyet: (tahmin.maliyet || 0) + ekM, kar: satis - ((tahmin.maliyet || 0) + ekM) });
    let tahsil = siparisOdemeleri(s).reduce((t, o) => t + (parseFloat(o.tutar) || 0), 0);
    return { oto, el, kalem, toplam, tahmin, satis, tahsil, kar: satis - toplam, tahminiKar: tahmin ? tahmin.kar : null, girildi: toplam > 0 };
  }
  DM.karlilik = hesap;

  function ciz() {
    let kutu = document.getElementById('krListe');
    if (!kutu || !siparisSnapshot) return;
    let liste = siparisleriListele().filter(s => { let b = durumBilgi(s.durum).sira; return filtre === 'tamam' ? b === 13 : (filtre === 'aktif' ? b >= 7 && b < 13 : b >= 7); });
    let top = { satis: 0, maliyet: 0, tahminKar: 0, gercekKar: 0, eksik: 0 };
    kutu.innerHTML = liste.map(s => {
      let h = hesap(s);
      top.satis += h.satis; if (h.girildi) { top.maliyet += h.toplam; top.gercekKar += h.kar; } else top.eksik++;
      if (h.tahminiKar !== null) top.tahminKar += h.tahminiKar;
      let sapma = h.girildi && h.tahminiKar !== null ? h.kar - h.tahminiKar : null;
      return `<tr onclick="DM.gercekMaliyetAc('${esc(s.id)}')" style="cursor:pointer"><td><b>${esc(s.musteri)}</b><br><small style="color:var(--text-muted)">${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${esc(durumBilgi(s.durum).ad)}</small></td>
        <td class="sag">${tl(h.satis)}</td><td class="sag">${h.tahmin ? tl(h.tahmin.maliyet) : '-'}</td><td class="sag">${h.girildi ? tl(h.toplam) : '<span class="dm-etiket sari">girilmedi</span>'}</td>
        <td class="sag">${h.girildi ? `<b style="color:${h.kar >= 0 ? 'var(--success)' : '#b91c1c'}">${tl(h.kar)}</b><br><small>%${h.satis ? Math.round(h.kar / h.satis * 100) : 0}</small>` : '-'}</td>
        <td class="sag">${sapma === null ? '-' : `<span style="color:${sapma >= 0 ? 'var(--success)' : '#b91c1c'}">${sapma >= 0 ? '+' : ''}${tl(sapma)}</span>`}</td></tr>`;
    }).join('') || '<tr><td colspan="6" class="dm-bos">Kayıt yok.</td></tr>';
    document.getElementById('krOzet').innerHTML = `<span>Sipariş: <b>${liste.length}</b></span><span>Satış: <b>${tl(top.satis)}</b></span><span>Gerçek maliyet: <b>${tl(top.maliyet)}</b></span>
      <span>Gerçek kâr: <b>${tl(top.gercekKar)}</b></span><span>Maliyeti girilmemiş: <b style="${top.eksik ? 'color:#b45309' : ''}">${top.eksik}</b></span>`;
    document.querySelectorAll('.kr-sekme').forEach(b => b.classList.toggle('active', b.dataset.f === filtre));
  }
  DM.krFiltre = f => { filtre = f; ciz(); };

  DM.gercekMaliyetAc = function (id) {
    let s = DM.siparis(id); if (!s) return;
    let h = hesap(s);
    let tah = (h.tahmin && h.tahmin.detay) || {};
    DM.pencere('Gerçek maliyet: ' + esc(s.musteri), `
      <div class="dm-ozet"><span>Satış: <b>${tl(h.satis)}</b></span><span>Tahsil edilen: <b>${tl(h.tahsil)}</b></span><span>Tahmini maliyet: <b>${h.tahmin ? tl(h.tahmin.maliyet) : '-'}</b></span></div>
      <p style="font-size:12.5px; color:var(--text-muted); margin:0 0 8px">"Otomatik" sütunu bu siparişe bağlanmış giderlerden ve satın almalardan gelir. Ek olarak harcananları "Elle" sütununa girin.</p>
      <table class="dm-tablo"><thead><tr><th>Kalem</th><th class="sag">Otomatik</th><th class="sag">Elle (₺)</th></tr></thead><tbody>
      ${KALEMLER.map(([k, ad]) => `<tr><td>${ad}</td><td class="sag">${tl(h.oto[k] || 0)}</td><td class="sag"><input type="number" min="0" step="any" class="gmEl" data-k="${k}" value="${h.el[k] || ''}" style="width:110px;text-align:right"></td></tr>`).join('')}
      </tbody></table>
      <div class="form-group" style="margin-top:10px"><label>Not</label><textarea id="gmNot" rows="2">${esc((gercek[id] || {}).not || '')}</textarea></div>
      <div class="dm-ozet" id="gmSonuc"></div>`,
      `<button class="btn dm-ikincil" onclick="DM.karlilikRaporu('${esc(id)}')">🖨️ Kârlılık raporu</button><button class="btn btn-primary" onclick="DM.gercekMaliyetKaydet('${esc(id)}')">Kaydet</button>`);
    const guncelle = () => {
      let el = 0; document.querySelectorAll('.gmEl').forEach(i => el += parseFloat(i.value) || 0);
      let oto = Object.values(h.oto).reduce((a, b) => a + b, 0);
      let top = el + oto, kar = h.satis - top;
      document.getElementById('gmSonuc').innerHTML = `<span>Gerçek maliyet: <b>${tl(top)}</b></span><span>Gerçek kâr: <b style="color:${kar >= 0 ? 'var(--success)' : '#b91c1c'}">${tl(kar)}</b></span>${h.tahminiKar !== null ? `<span>Tahmine göre: <b>${kar - h.tahminiKar >= 0 ? '+' : ''}${tl(kar - h.tahminiKar)}</b></span>` : ''}`;
    };
    document.querySelectorAll('.gmEl').forEach(i => i.addEventListener('input', guncelle)); guncelle();
  };
  DM.gercekMaliyetKaydet = function (id) {
    let k = {}; document.querySelectorAll('.gmEl').forEach(i => { let v = parseFloat(i.value); if (v > 0) k[i.dataset.k] = v; });
    db.collection('gercek_maliyet').doc(id).set({ kalemler: k, not: DM.deger('gmNot'), guncelleme: DM.zaman(), guncelleyen: DM.kullanici() })
      .then(() => DM.pencereKapat()).catch(DM.hata);
  };
  DM.karlilikRaporu = function (id) {
    let s = DM.siparis(id); if (!s) return;
    let h = hesap(s);
    let tah = (h.tahmin && h.tahmin.detay) || {};
    let satirlar = KALEMLER.map(([k, ad]) => `<tr><td>${ad}</td><td style="text-align:right">${tl(h.kalem[k] || 0)}</td></tr>`).join('');
    let html = `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Kârlılık – ${esc(s.musteri)}</title><style>body{font-family:Inter,Arial,sans-serif;margin:28px;color:#1c1b19;font-size:13px}
      table{width:100%;border-collapse:collapse;margin-top:8px}td,th{border:1px solid #bbb;padding:6px 8px;text-align:left}h1{font-size:18px}.k{font-size:16px;font-weight:700}@media print{button{display:none}}</style></head><body>
      <h1>Doğançay Mobilya – Sipariş Kârlılık Raporu</h1><p><b>GİZLİ – yalnız işletme içi.</b> ${new Date().toLocaleString('tr-TR')}</p>
      <table><tr><th>Müşteri</th><td>${esc(s.musteri)}</td></tr><tr><th>Ürün</th><td>${esc(TUR_ADLARI[s.mobilyaTuru] || '')} – ${esc(s.detaylar || '')}</td></tr><tr><th>Durum</th><td>${esc(durumBilgi(s.durum).ad)}</td></tr></table>
      <h3>Gerçekleşen maliyet</h3><table>${satirlar}<tr><th>Toplam</th><th style="text-align:right">${tl(h.toplam)}</th></tr></table>
      <h3>Özet</h3><table><tr><td>Satış tutarı</td><td style="text-align:right">${tl(h.satis)}</td></tr><tr><td>Tahsil edilen</td><td style="text-align:right">${tl(h.tahsil)}</td></tr>
      <tr><td>Kalan alacak</td><td style="text-align:right">${tl(Math.max(0, h.satis - h.tahsil))}</td></tr>
      <tr><td>Tahmini maliyet (teklif anında)</td><td style="text-align:right">${h.tahmin ? tl(h.tahmin.maliyet) : '-'}</td></tr><tr><td>Tahmini kâr</td><td style="text-align:right">${h.tahminiKar !== null ? tl(h.tahminiKar) : '-'}</td></tr>
      <tr><td class="k">Gerçek kâr</td><td class="k" style="text-align:right">${tl(h.kar)} (%${h.satis ? Math.round(h.kar / h.satis * 100) : 0})</td></tr>
      ${h.tahminiKar !== null ? `<tr><td>Tahmine göre fark</td><td style="text-align:right">${tl(h.kar - h.tahminiKar)}</td></tr>` : ''}</table>
      ${(gercek[id] || {}).not ? `<p><b>Not:</b> ${esc(gercek[id].not)}</p>` : ''}<button onclick="print()" style="margin-top:20px;padding:10px 18px">Yazdır / PDF</button></body></html>`;
    let w = window.open('', '_blank'); if (!w) { alert('Açılır pencereye izin verin.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  };

  DM.modul({
    id: 'karlilikView', baslik: 'Gerçek Maliyet ve Kârlılık', kisa: 'Kârlılık', sonra: 'muhasebeView',
    ikon: 'M3.5 18.49l6-6.01 4 4L22 6.92l-1.41-1.41-7.09 7.97-4-4L2 16.99z',
    roller: ['yonetici', 'ortak'],
    html: `
      <div class="card">
        <div class="card-header"><h2 class="card-title">📈 Gerçek Maliyet ve Kârlılık</h2></div>
        <div class="dm-ust-arac" style="margin-bottom:10px">
          <button class="aj-btn kr-sekme" data-f="tamam" onclick="DM.krFiltre('tamam')">Tamamlananlar</button>
          <button class="aj-btn kr-sekme" data-f="aktif" onclick="DM.krFiltre('aktif')">Devam edenler</button>
          <button class="aj-btn kr-sekme" data-f="hepsi" onclick="DM.krFiltre('hepsi')">Tümü</button>
        </div>
        <div class="dm-ozet" id="krOzet"></div>
        <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Sipariş</th><th class="sag">Satış</th><th class="sag">Tahmini maliyet</th><th class="sag">Gerçek maliyet</th><th class="sag">Gerçek kâr</th><th class="sag">Tahmine göre</th></tr></thead><tbody id="krListe"></tbody></table></div>
        <p style="font-size:11.5px; color:var(--text-muted); margin-top:8px">Muhasebe'de gider girerken "siparişe bağla" seçerseniz ve satın almada müşteri siparişini seçerseniz tutarlar buraya otomatik gelir.</p>
      </div>`,
    baslat, ac: ciz
  });
  DM.siparisDinle(ciz);
})();
