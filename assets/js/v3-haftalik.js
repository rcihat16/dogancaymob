// ============================================================================
// V3 – Haftalık yönetici raporu (yalnız yönetici ve ortak)
// Müşteri, teklif, sipariş, tahsilat, gider, gerçek kâr ve üretim durumunu seçilen hafta için özetler.
// Yeni veri okumaz: paneldeki siparişler, adaylar, giderler ve diğer modüllerin verisini kullanır.
// Tahsilat yalnız kaparo/onay aşamasına geçmiş siparişlerin ödemelerini sayar (gerçekleşmemiş para gelir sayılmaz).
// ============================================================================
(function () {
  'use strict';
  let hafta = 0;   // 0: bu hafta, -1: geçen hafta …

  function aralik(n) {
    let d = gunBaslangic(new Date()); let g = (d.getDay() + 6) % 7;
    let bas = new Date(d); bas.setDate(d.getDate() - g + n * 7);
    let bit = new Date(bas); bit.setDate(bas.getDate() + 7);
    return { bas, bit };
  }
  const icinde = (t, r) => t && t >= r.bas && t < r.bit;
  const tsTarih = v => v ? (v.toDate ? v.toDate() : (typeof v === 'string' ? (v.length === 10 ? isoTarih(v) : new Date(v)) : new Date(v))) : null;
  function gecis(s, kosul) { let g = (s.durumGecmisi || []).find(x => kosul(durumBilgi(x.durum).sira)); return g && g.tarih ? new Date(g.tarih) : null; }

  function veri(n) {
    let r = aralik(n), bugun = gunBaslangic(new Date());
    let sip = siparisleriListele();
    let adaylar = DM.adaylar ? DM.adaylar() : [];
    let yeniAday = adaylar.filter(a => icinde(tsTarih(a.olusturma), r));
    let kesif = (DM.kesifler ? DM.kesifler() : []).filter(k => icinde(tsTarih(k.tarih), r));
    let teklif = sip.filter(s => { let g = (s.durumGecmisi || []).find(x => x.durum === 'Teklif Verildi'); return icinde(g && g.tarih ? new Date(g.tarih) : siparisTarihi(s), r); });
    let onaylanan = sip.filter(s => icinde(gecis(s, x => x >= 7), r));
    let biten = sip.filter(s => icinde(gecis(s, x => x === 13), r));
    let tahsilat = [];
    sip.filter(s => durumBilgi(s.durum).sira >= 7).forEach(s => siparisOdemeleri(s).forEach(o => { let t = trTarihParse(o.tarih); if (icinde(t, r)) tahsilat.push({ s, tutar: parseFloat(o.tutar) || 0, aciklama: o.aciklama || '' }); }));
    let gider = {}, giderToplam = 0;
    if (typeof muhasebeGiderSnap !== 'undefined' && muhasebeGiderSnap) muhasebeGiderSnap.forEach(g => { let x = g.data(); if (icinde(trTarihParse(x.tarih), r)) { let v = parseFloat(x.tutar) || 0; gider[x.tur || 'Diğer'] = (gider[x.tur || 'Diğer'] || 0) + v; giderToplam += v; } });
    let kar = biten.map(s => ({ s, h: DM.karlilik ? DM.karlilik(s) : null }));
    let aktif = sip.filter(s => { let b = durumBilgi(s.durum).sira; return b >= 7 && b < 13; });
    let geciken = aktif.filter(s => s.tahminiTeslimat && isoTarih(s.tahminiTeslimat) < bugun);
    let alacak = sip.filter(s => durumBilgi(s.durum).sira >= 7).reduce((t, s) => t + Math.max(0, (s.toplamNum || 0) - siparisOdemeleri(s).reduce((a, o) => a + (parseFloat(o.tutar) || 0), 0)), 0);
    let donusum = DM.teklifDonusum ? Object.values(DM.teklifDonusum().ay).reduce((x, v) => ({ t: x.t + v.t, k: x.k + v.k }), { t: 0, k: 0 }) : null;
    return { r, yeniAday, web: yeniAday.filter(a => a.webFormu), kesif, teklif, onaylanan, biten, tahsilat, tahsilatToplam: tahsilat.reduce((t, x) => t + x.tutar, 0), gider, giderToplam, kar, aktif, geciken, alacak, donusum,
      imalat: aktif.filter(s => durumBilgi(s.durum).faz === 1).length, montaj: aktif.filter(s => durumBilgi(s.durum).faz === 2).length,
      bomYok: aktif.filter(s => DM.bomVar && !DM.bomVar(s.id) && durumBilgi(s.durum).sira <= 9).length };
  }
  const top = l => l.reduce((t, s) => t + (s.toplamNum || 0), 0);

  function raporHtml(v) {
    let k = (b, d, a) => `<div class="hr-k"><small>${b}</small><b>${d}</b>${a ? `<span>${a}</span>` : ''}</div>`;
    let karli = v.kar.filter(x => x.h && x.h.girildi);
    let gercekKar = karli.reduce((t, x) => t + x.h.kar, 0);
    let liste = (l, f) => l.length ? `<ul>${l.slice(0, 12).map(f).join('')}</ul>` : '<p class="hr-bos">—</p>';
    return `<div class="hr-kartlar">
        ${k('Yeni aday müşteri', v.yeniAday.length, v.web.length + ' web formundan')}
        ${k('Keşif', v.kesif.length)}
        ${k('Verilen teklif', v.teklif.length, tl(top(v.teklif)))}
        ${k('Yeni sipariş (onay / kaparo)', v.onaylanan.length, tl(top(v.onaylanan)))}
        ${k('Tamamlanan', v.biten.length, tl(top(v.biten)))}
        ${k('Tahsilat (gerçekleşen)', tl(v.tahsilatToplam))}
        ${k('Gider', tl(v.giderToplam))}
        ${k('Net nakit', tl(v.tahsilatToplam - v.giderToplam))}
        ${k('Gerçek kâr (biten işler)', karli.length ? tl(gercekKar) : '-', karli.length < v.biten.length ? (v.biten.length - karli.length) + ' işin maliyeti girilmedi' : '')}
        ${k('Açık alacak', tl(v.alacak))}
      </div>
      <h4>Üretim durumu</h4>
      <p>İmalatta <b>${v.imalat}</b> · Montaj aşamasında <b>${v.montaj}</b> · Teslimi geciken <b style="color:${v.geciken.length ? '#b91c1c' : 'inherit'}">${v.geciken.length}</b> · Parça listesi (BOM) eksik <b>${v.bomYok}</b>${v.donusum && v.donusum.t ? ` · Genel teklif dönüşümü <b>%${Math.round(v.donusum.k / v.donusum.t * 100)}</b>` : ''}</p>
      ${v.geciken.length ? `<p><b>Geciken siparişler:</b> ${v.geciken.map(s => `${esc(s.musteri)} (${DM.tarihYaz(s.tahminiTeslimat)})`).join(', ')}</p>` : ''}
      <div class="hr-iki"><div><h4>Yeni siparişler</h4>${liste(v.onaylanan, s => `<li>${esc(s.musteri)} · ${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${tl(s.toplamNum || 0)}</li>`)}</div>
      <div><h4>Tahsilatlar</h4>${liste(v.tahsilat, x => `<li>${esc(x.s.musteri)} · ${tl(x.tutar)}${x.aciklama ? ' · ' + esc(x.aciklama) : ''}</li>`)}</div>
      <div><h4>Giderler</h4>${Object.keys(v.gider).length ? `<ul>${Object.entries(v.gider).sort((a, b) => b[1] - a[1]).map(([t, x]) => `<li>${esc(t)}: ${tl(x)}</li>`).join('')}</ul>` : '<p class="hr-bos">—</p>'}</div>
      <div><h4>Biten işlerin kârı</h4>${liste(v.kar, x => `<li>${esc(x.s.musteri)} · ${x.h && x.h.girildi ? `<b>${tl(x.h.kar)}</b> (%${x.h.satis ? Math.round(x.h.kar / x.h.satis * 100) : 0})` : 'maliyet girilmedi'}</li>`)}</div>
      <div><h4>Yeni adaylar</h4>${liste(v.yeniAday, a => `<li>${esc(a.ad)} · ${esc(a.ilgi || '')} · ${esc(a.kanal || '')}</li>`)}</div>
      <div><h4>Verilen teklifler</h4>${liste(v.teklif, s => `<li>${esc(s.musteri)} · ${tl(s.toplamNum || 0)}</li>`)}</div></div>`;
  }
  const STIL = `.hr-kartlar{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-bottom:14px}.hr-k{border:1px solid var(--border,#ddd);border-radius:12px;padding:10px 12px;background:var(--surface,#fff)}.hr-k small{display:block;color:var(--text-muted,#666);font-size:11.5px}.hr-k b{font-size:18px}.hr-k span{display:block;font-size:11.5px;color:var(--text-muted,#666)}.hr-iki{display:grid;grid-template-columns:1fr 1fr;gap:4px 20px}.hr-iki ul{margin:0;padding-left:18px;font-size:13px}.hr-bos{color:#999}#hrIcerik h4{margin:14px 0 4px;font-size:14px}@media(max-width:700px){.hr-iki{grid-template-columns:1fr}}`;

  function ciz() {
    let kutu = document.getElementById('hrIcerik'); if (!kutu || !siparisSnapshot) return;
    let v = veri(hafta);
    let bitis = new Date(v.r.bit); bitis.setDate(bitis.getDate() - 1);
    document.getElementById('hrBaslik').textContent = `${v.r.bas.toLocaleDateString('tr-TR')} – ${bitis.toLocaleDateString('tr-TR')}${hafta === 0 ? ' (bu hafta)' : ''}`;
    kutu.innerHTML = raporHtml(v);
  }
  DM.hrHafta = function (d) { hafta = d === 0 ? 0 : Math.min(0, hafta + d); ciz(); };
  DM.hrYazdir = function () {
    let v = veri(hafta);
    let w = window.open('', '_blank'); if (!w) { alert('Açılır pencereye izin verin.'); return; }
    w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Haftalık rapor</title><style>body{font-family:Inter,Arial,sans-serif;margin:24px;font-size:13px;color:#1c1b19}h1{font-size:20px;margin:0 0 4px}${STIL}button{position:fixed;right:16px;top:16px;padding:10px 16px;border:0;border-radius:99px;background:#1c1b19;color:#fff}@media print{button{display:none}body{margin:10mm}}</style></head><body>
      <button onclick="print()">Yazdır / PDF</button><h1>Doğançay Mobilya – Haftalık Yönetici Raporu</h1><p>${esc(document.getElementById('hrBaslik').textContent)} · Hazırlanma: ${new Date().toLocaleString('tr-TR')}</p><div id="hrIcerik">${raporHtml(v)}</div>
      <p style="color:#666;font-size:11px">Tahsilat yalnız kaparo/onay aşamasına geçmiş siparişlerin gerçekleşen ödemelerini içerir. Gerçek kâr, gerçek maliyeti girilmiş tamamlanan işlerden hesaplanır.</p></body></html>`);
    w.document.close();
  };
  DM.haftalikRaporVerisi = veri;

  DM.siparisDinle(ciz);
  DM.modul({
    id: 'haftalikView', baslik: 'Haftalık Rapor', kisa: 'Rapor', sonra: 'kontrolView',
    ikon: 'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2M9 17H7v-7h2zm4 0h-2V7h2zm4 0h-2v-4h2z',
    roller: ['yonetici', 'ortak'],
    html: `<style>${STIL}</style><div class="card"><div class="card-header"><h2 class="card-title">🗓️ Haftalık Yönetici Raporu</h2><button class="btn btn-primary" onclick="DM.hrYazdir()">🖨️ PDF</button></div>
      <div class="dm-ust-arac" style="margin-bottom:10px"><button class="aj-btn" onclick="DM.hrHafta(-1)">‹ Önceki hafta</button><b id="hrBaslik" style="align-self:center"></b><button class="aj-btn" onclick="DM.hrHafta(1)">Sonraki ›</button><button class="aj-btn" onclick="DM.hrHafta(0)">Bu hafta</button></div>
      <div id="hrIcerik"></div></div>`,
    ac: ciz
  });
})();
