// ============================================================================
// V4 – Parça bazlı QR etiketleme
// parca_takip/{siparisId}: parcalar[{kod, ad, en, boy, malzeme, bant}] (BOM'dan etiket anındaki kopya),
//   durumlar{ kod: { a: aşama, t: ISO zaman, k: e-posta } }, olusturma, olusturan
// Parça kodu: {siparisId}-{001}. QR → panel.html?parca=KOD: yalnız giriş yapmış ekip üyesi açar (kural: ekip okur).
// Aşamalar: kesim bekliyor → kesildi → bantlandı → delindi → kontrol edildi → paketlendi
// ============================================================================
(function () {
  'use strict';
  let takip = {};
  let dinleyici = null;
  let secili = null;
  const ASAMA = Object.fromEntries(DMH.PARCA_ASAMALARI);
  const SIRA = DMH.PARCA_ASAMALARI.map(x => x[0]);
  const BANT = { '0': 'Bant yok', '1U': '1 uzun', '2U': '2 uzun', '1U1K': '1U+1K', '2U1K': '2U+1K', '2U2K': '4 kenar' };

  function baslat() {
    if (dinleyici) return;
    dinleyici = db.collection('parca_takip').onSnapshot(sn => { takip = {}; sn.forEach(d => takip[d.id] = d.data()); ciz(); parcaPencereYenile(); if (DM.kontrolYenile) DM.kontrolYenile(); }, e => console.warn('Parça takibi okunamadı:', e.message));
  }
  const parcaLinki = kod => location.origin + location.pathname + '?parca=' + encodeURIComponent(kod);
  DM.parcaTakip = id => takip[id] || null;

  function ciz() {
    let k = document.getElementById('pqSiparis'); if (!k || !siparisSnapshot) return;
    let l = siparisleriListele().filter(s => { let x = durumBilgi(s.durum).sira; return (x >= 6 && x <= 12) || takip[s.id]; });
    if (!secili || !l.some(s => s.id === secili)) secili = (l[0] || {}).id || null;
    k.innerHTML = l.map(s => `<option value="${esc(s.id)}" ${s.id === secili ? 'selected' : ''}>${esc(s.musteri)} · ${esc(TUR_ADLARI[s.mobilyaTuru] || '')}${takip[s.id] ? ' · ' + DMH.parcaIlerleme(takip[s.id].durumlar, takip[s.id].parcalar.map(p => p.kod)).yuzde + '%' : ''}</option>`).join('');
    let g = document.getElementById('pqGovde');
    if (!secili) { g.innerHTML = '<div class="dm-bos">Üretimde sipariş yok.</div>'; return; }
    let t = takip[secili];
    let bomVar = DM.bomVar ? DM.bomVar(secili) : false;
    if (!t) {
      g.innerHTML = `<p style="font-size:13px">${bomVar ? 'Bu siparişin parça listesi (BOM) hazır. Etiketleri oluşturunca her parçaya benzersiz kod verilir.' : 'Önce siparişin parça listesini (BOM) oluşturun.'}</p>
        <div class="crm-aksiyon">${bomVar && DM.yetkili('yonetici', 'ortak', 'personel', 'atolye') ? `<button class="btn btn-primary" onclick="DM.etiketOlustur('${esc(secili)}')">🏷 Etiketleri oluştur</button>` : ''}
        <button class="btn dm-ikincil" onclick="DM.siparisDosyasiAc('${esc(secili)}','bom')">BOM'u aç</button></div>`;
      return;
    }
    let kodlar = t.parcalar.map(p => p.kod);
    let il = DMH.parcaIlerleme(t.durumlar, kodlar);
    let saha = DM.yetkili('yonetici', 'ortak', 'personel', 'atolye');
    g.innerHTML = `<div class="dm-ozet">${DMH.PARCA_ASAMALARI.map(([a, ad]) => `<span>${esc(ad)}: <b>${il.say[a]}</b></span>`).join('')}<span>Tamamlanan: <b>${il.yuzde}%</b></span></div>
      <div class="pq-cubuk"><i style="width:${il.yuzde}%"></i></div>
      <div class="crm-aksiyon"><button class="btn btn-primary" onclick="DM.etiketYazdir('${esc(secili)}')">🖨 Etiketleri yazdır (A4)</button>
        ${saha ? `<select id="pqToplu"><option value="">Tümünü şu aşamaya al…</option>${DMH.PARCA_ASAMALARI.map(([a, ad]) => `<option value="${a}">${esc(ad)}</option>`).join('')}</select>
        <button class="btn dm-ikincil" onclick="DM.etiketOlustur('${esc(secili)}', true)">↻ BOM'dan yeniden oluştur</button>` : ''}</div>
      <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Kod</th><th>Parça</th><th>Ölçü</th><th>Aşama</th></tr></thead><tbody>
      ${t.parcalar.map(p => { let d = (t.durumlar || {})[p.kod] || {}; return `<tr onclick="DM.parcaAc('${esc(p.kod)}')" style="cursor:pointer"><td><code>${esc(p.kod)}</code></td><td>${esc(p.ad)}<br><small style="color:var(--text-muted)">${esc(p.malzeme)}</small></td><td>${p.en}×${p.boy}</td><td><span class="dm-etiket ${d.a === 'paket' ? 'yesil' : d.a ? 'sari' : ''}">${esc(ASAMA[d.a || 'bekliyor'])}</span></td></tr>`; }).join('')}</tbody></table></div>`;
    let tp = document.getElementById('pqToplu'); if (tp) tp.onchange = () => { if (tp.value) DM.parcaTopluAsama(secili, tp.value); };
  }
  DM.pqSec = function () { secili = DM.deger('pqSiparis'); ciz(); };

  DM.etiketOlustur = function (id, yeniden) {
    let bomDoc = null;
    db.collection('bom').doc(id).get().then(d => {
      bomDoc = d.exists ? d.data() : null;
      let l = DMH.parcaEtiketleri(id, ((bomDoc || {}).parcalar || []).filter(p => p.en > 0 && p.boy > 0 && p.adet > 0));
      if (!l.length) { alert('Parça listesi (BOM) boş.'); return; }
      if (l.length > 600) { alert('Bu siparişte ' + l.length + ' parça var; en fazla 600 etiket oluşturulabilir.'); return; }
      if (yeniden && !confirm('Etiketler BOM\'dan yeniden oluşturulsun mu? Aynı koddaki parçaların aşaması korunur; BOM değiştiyse kodlar kayabilir, eski etiketleri atın.')) return;
      let eski = takip[id] || {};
      let durumlar = {};
      if (yeniden) l.forEach(p => { if ((eski.durumlar || {})[p.kod]) durumlar[p.kod] = eski.durumlar[p.kod]; });
      return db.collection('parca_takip').doc(id).set({ siparisId: id, parcalar: l.map(p => ({ kod: p.kod, ad: p.ad, en: p.en, boy: p.boy, malzeme: p.malzeme, bant: p.bant })), durumlar,
        olusturma: DM.zaman(), olusturan: DM.kullanici() });
    }).catch(DM.hata);
  };

  // A4 etiket sayfası: 3 sütun × 8 satır (70 × 37 mm), her etikette QR
  DM.etiketYazdir = function (id, kodlar) {
    let t = takip[id]; if (!t) return;
    let l = t.parcalar.filter(p => !kodlar || kodlar.includes(p.kod));
    let w = window.open('', '_blank'); if (!w) { alert('Açılır pencereye izin verin.'); return; }
    w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Parça etiketleri – ${esc(id)}</title><style>
      @page{size:A4;margin:8mm 0 0 0} body{margin:0;font-family:Arial,Helvetica,sans-serif}
      .sayfa{display:grid;grid-template-columns:repeat(3,70mm);grid-auto-rows:37mm;width:210mm;page-break-after:always}
      .e{box-sizing:border-box;padding:2mm 2.5mm;display:flex;gap:2mm;align-items:center;overflow:hidden;border:0.2mm dashed #bbb}
      .e svg{width:24mm;height:24mm;flex:none} .m{font-size:7.5pt;line-height:1.25;min-width:0}
      .m b{display:block;font-size:8pt} .m .k{font-size:9.5pt;font-weight:700;letter-spacing:.3px} .m .i{font-size:6.5pt;color:#333}
      @media print{.yaz{display:none}} .yaz{position:fixed;right:10px;top:10px;padding:10px 16px}</style></head><body>
      <button class="yaz" onclick="print()">Yazdır</button>
      ${Array.from({ length: Math.ceil(l.length / 24) }, (_, s) => `<div class="sayfa">${l.slice(s * 24, s * 24 + 24).map(p => `<div class="e">${DM.qrSvg(parcaLinki(p.kod), 2)}<div class="m">
        <span class="i">DOĞANÇAY MOBİLYA</span><span class="k">${esc(p.kod)}</span><b>${esc(p.ad)}</b>${p.en} × ${p.boy} mm<br>${esc(p.malzeme || '')}<br>Bant: ${esc(BANT[p.bant] || p.bant || '-')}<br><span class="i">Sipariş: ${esc(id)}</span></div></div>`).join('')}</div>`).join('')}
      </body></html>`);
    w.document.close();
  };

  // Tek parça ekranı (QR okutulunca)
  let acikKod = null;
  DM.parcaAc = function (kod) {
    let c = DMH.parcaKodCoz(kod); if (!c) { alert('Geçersiz parça kodu.'); return; }
    acikKod = kod;
    let t = takip[c.siparisId], p = t && t.parcalar.find(x => x.kod === kod);
    if (!p) { DM.pencere('Parça bulunamadı', `<p>${esc(kod)} kodlu parça kayıtlı değil. Etiketler yeniden oluşturulmuş olabilir.</p>`); return; }
    let d = (t.durumlar || {})[kod] || {};
    let s = DM.siparis(c.siparisId) || {};
    let saha = DM.yetkili('yonetici', 'ortak', 'personel', 'atolye');
    let simdiki = SIRA.indexOf(d.a || 'bekliyor');
    DM.pencere('Parça ' + esc(kod), `<div id="pqParca"><p style="margin:0 0 6px;font-size:18px"><b>${esc(p.ad)}</b></p>
      <div class="dm-ozet"><span>Ölçü: <b>${p.en} × ${p.boy} mm</b></span><span>Malzeme: <b>${esc(p.malzeme || '-')}</b></span><span>Bant: <b>${esc(BANT[p.bant] || p.bant)}</b></span></div>
      <p style="font-size:13px;margin:6px 0">Sipariş: <b>${esc(s.musteri || c.siparisId)}</b> · ${esc(TUR_ADLARI[s.mobilyaTuru] || '')}</p>
      <p style="font-size:13px;margin:6px 0">Şu anki aşama: <b>${esc(ASAMA[d.a || 'bekliyor'])}</b>${d.t ? ` <small style="color:var(--text-muted)">(${esc(new Date(d.t).toLocaleString('tr-TR'))} · ${esc(d.k || '')})</small>` : ''}</p>
      ${saha ? `<div class="pq-asamalar">${DMH.PARCA_ASAMALARI.slice(1).map(([a, ad], i) => `<button class="btn ${i + 1 === simdiki + 1 ? 'btn-primary' : 'dm-ikincil'}" ${i + 1 <= simdiki ? 'style="opacity:.55"' : ''} onclick="DM.parcaAsama('${esc(kod)}','${a}')">${i + 1 <= simdiki ? '✓ ' : ''}${esc(ad)}</button>`).join('')}</div>` : ''}</div>`,
      `<button class="btn dm-ikincil" onclick="DM.siparisDosyasiAc('${esc(c.siparisId)}','bom')">Sipariş dosyası</button>`);
  };
  function parcaPencereYenile() { if (acikKod && document.getElementById('pqParca')) DM.parcaAc(acikKod); }
  DM.parcaAsama = function (kod, a) {
    let c = DMH.parcaKodCoz(kod); if (!c || !SIRA.includes(a)) return;
    let alan = new firebase.firestore.FieldPath('durumlar', kod);
    db.collection('parca_takip').doc(c.siparisId).update(alan, { a, t: new Date().toISOString(), k: DM.kullanici() }, 'guncelleme', DM.zaman()).catch(DM.hata);
  };
  DM.parcaTopluAsama = function (id, a) {
    let t = takip[id]; if (!t) return;
    if (!confirm(`Bu siparişin ${t.parcalar.length} parçasının tümü "${ASAMA[a]}" aşamasına alınsın mı?`)) { ciz(); return; }
    let durumlar = {}, z = new Date().toISOString(), k = DM.kullanici();
    t.parcalar.forEach(p => durumlar[p.kod] = { a, t: z, k });
    db.collection('parca_takip').doc(id).update({ durumlar, guncelleme: DM.zaman() }).catch(DM.hata);
  };
  DM.parcaKodGir = function () {
    let kod = DM.deger('pqKod').toUpperCase().replace(/\s+/g, '');
    let c = DMH.parcaKodCoz(kod) || DMH.parcaKodCoz(DM.deger('pqKod').trim());
    if (!c) { alert('Kodu etiketteki gibi yazın (örn. dm_AB12C-007).'); return; }
    DM.parcaAc(takip[c.siparisId] ? DM.deger('pqKod').trim() : kod);
  };

  // QR ile açılış: panel.html?parca=KOD → giriş yapılınca parça ekranı
  let qrKod = new URLSearchParams(location.search).get('parca');
  if (qrKod) {
    let bekle = setInterval(() => {
      if (typeof oturumAcildi !== 'undefined' && oturumAcildi && siparisSnapshot && dinleyici) {
        let c = DMH.parcaKodCoz(qrKod);
        if (c && !takip[c.siparisId]) return;   // veri gelene kadar bekle
        clearInterval(bekle);
        switchTab('parcaView', null);
        DM.parcaAc(qrKod);
        history.replaceState({}, document.title, location.pathname);
      }
    }, 400);
    setTimeout(() => clearInterval(bekle), 10 * 60 * 1000);
  }

  // Kontrol merkezi: tüm parçaları paketlenen sipariş → sevkiyat kontrolü
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => Object.entries(takip).filter(([id, t]) => {
    let s = DM.siparis(id); if (!s || durumBilgi(s.durum).sira >= 10) return false;
    let il = DMH.parcaIlerleme(t.durumlar, t.parcalar.map(p => p.kod));
    return il.toplam && il.paket === il.toplam;
  }).map(([id]) => ({ o: 2, h: gorev('📦', `Tüm parçalar paketlendi: ${esc((DM.siparis(id) || {}).musteri || '')}`, 'Sevkiyat kontrolünü tamamlayın', `DM.siparisDosyasiAc('${esc(id)}','kontrol')`) })));

  const css = document.createElement('style');
  css.textContent = `.pq-cubuk{height:10px;background:#f1f5f9;border-radius:6px;overflow:hidden;margin:8px 0}.pq-cubuk i{display:block;height:100%;background:#15803d}
    .pq-asamalar{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.pq-asamalar .btn{min-height:54px;font-size:15px}`;
  document.head.appendChild(css);

  DM.siparisDinle(ciz);
  DM.modul({
    id: 'parcaView', baslik: 'Parça Etiketleri (QR)', kisa: 'Parça QR', sonra: 'hataView',
    ikon: 'M3 11h8V3H3v8zm2-6h4v4H5V5zm8-2v8h8V3h-8zm6 6h-4V5h4v4zM3 21h8v-8H3v8zm2-6h4v4H5v-4zm13-2h-2v3h-3v2h3v3h2v-3h3v-2h-3z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">🏷 Parça Etiketleri ve Takibi</h2></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Her parçaya benzersiz kod ve QR. Etiketteki QR telefon kamerasıyla okutulunca (giriş yapmış ekip üyesine) parçanın bilgisi açılır ve aşaması işaretlenir.</p>
      <div class="dm-ust-arac" style="margin-bottom:10px"><select id="pqSiparis" onchange="DM.pqSec()"></select>
        <input id="pqKod" placeholder="Parça kodu (örn. dm_AB12C-007)" style="max-width:230px"><button class="btn dm-ikincil" onclick="DM.parcaKodGir()">Aç</button></div>
      <div id="pqGovde"></div></div>`,
    baslat, ac: ciz
  });
})();
