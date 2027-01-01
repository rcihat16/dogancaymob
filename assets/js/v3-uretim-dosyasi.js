// ============================================================================
// V3 – Tek tıkla kapsamlı üretim dosyası (yazdır / PDF)
// Onaylı tasarım, keşif ölçüleri, parça listesi (BOM), kesim planı, malzeme listesi,
// üretim kontrol listesi ve montaj talimatlarını tek belgede birleştirir. Fiyat, maliyet ve kâr İÇERMEZ.
// ============================================================================
(function () {
  'use strict';
  const PLAKA = { w: 2800, h: 2100, kerf: 4, pay: 10 };
  const MONTAJ_ADIMLARI = {
    mutfak: ['Zemin ve duvar terazisini kontrol et; en yüksek zemin noktasından alt dolap kotunu işaretle.', 'Alt modülleri ayaklarla terazile, birbirine bağla, duvara sabitle.', 'Üst dolap askı rayını lazerle hizalayıp tak; üst modülleri as ve birbirine bağla.', 'Tezgah ölçüsünü yerinde teyit et; eviye ve ocak kesimlerini işaretle.', 'Ankastre cihaz kabinlerini cihaz ölçüsüne göre kontrol et; havalandırma payını bırak.', 'Kapak, çekmece önü ve kulpları tak; menteşe ve ray ayarlarını yap.', 'Süpürgelik, baza ve kapatma çıtalarını tak; silikon ve derz işlerini temiz bitir.'],
    'gardırop': ['Zemin terazisini kontrol et; bazayı terazile.', 'Gövdeleri kur, birbirine bağla; tavana ve duvara devrilmeye karşı sabitle.', 'Arkalık, raf ve askı borularını tak.', 'Çekmece ve iç aksesuarları monte et.', 'Kapakları tak; menteşe / sürgü ayarlarını yap, aralıkları eşitle.', 'Kulp, LED ve kapatma çıtalarını tak; alanı temizle.'],
    banyo: ['Su, gider ve priz noktalarını çizimle karşılaştır.', 'Dolabı terazileyip duvara sağlam dübelle sabitle (asma dolapta taşıma kontrolü).', 'Lavabo ve tezgahı yerleştir; tesisat geçişlerini temiz aç.', 'Kapak ve çekmece ayarlarını yap.', 'Islak hacim derzlerini silikonla kapat; ayna ve aydınlatmayı tak.'],
    vestiyer: ['Duvar yapısını ve sabitleme noktalarını kontrol et.', 'Gövdeyi terazile ve duvara sabitle.', 'Askı, ayakkabılık rafları ve aynayı tak.', 'Kapak ayarlarını yap.'],
    udolap: ['Köşe modülünden başlayarak gövdeleri kur ve bağla.', 'Duvar ve tavana sabitle; terazi kontrolü yap.', 'İç düzen, askı ve çekmeceleri tak.', 'Kapak ayarlarını ve kapatma çıtalarını tamamla.'],
    ozel: ['Çizim ve ölçüleri yerinde teyit et.', 'Gövdeleri kur, terazile ve sabitle.', 'Kapak, aksesuar ve aydınlatmayı tak.', 'Ayarları yap, alanı temizle.']
  };

  function kesimPlanlari(parcalar) {
    let gruplar = {};
    parcalar.forEach(p => { let k = p.malzeme || 'Belirtilmedi'; (gruplar[k] = gruplar[k] || []).push(p); });
    let W = PLAKA.w - 2 * PLAKA.pay, H = PLAKA.h - 2 * PLAKA.pay;
    return Object.entries(gruplar).map(([mal, l]) => {
      let duz = [], sigmayan = [];
      l.forEach(p => { for (let i = 0; i < p.qty; i++) {
        let sig = (p.w <= W && p.h <= H) || (p.rotate && p.h <= W && p.w <= H);
        (sig ? duz : sigmayan).push({ id: p.name + '_' + i, name: p.name, w: p.w, h: p.h, rotate: p.rotate });
      } });
      let plakalar = duz.length && typeof enIyiKesimPlani === 'function' ? (enIyiKesimPlani(duz, W, H, PLAKA.kerf) || []) : [];
      let alan = duz.reduce((t, p) => t + p.w * p.h, 0);
      return { mal, plakalar, sigmayan, doluluk: plakalar.length ? alan / (plakalar.length * W * H) * 100 : 0 };
    });
  }
  function plakaSvg(pl) {
    let W = PLAKA.w - 2 * PLAKA.pay, H = PLAKA.h - 2 * PLAKA.pay, o = 300 / W;
    return `<svg viewBox="0 0 ${W} ${H}" width="300" height="${Math.round(H * o)}" style="border:1px solid #333;background:#f6f1e7">${pl.placed.map(p => `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="#d9c7a7" stroke="#333" stroke-width="6"/>${p.w > 260 && p.h > 140 ? `<text x="${p.x + p.w / 2}" y="${p.y + p.h / 2}" font-size="70" text-anchor="middle" dominant-baseline="middle" fill="#222">${p.w}×${p.h}</text>` : ''}`).join('')}</svg>`;
  }

  DM.uretimDosyasi = function (id) {
    let s = DM.siparis(id); if (!s) { alert('Sipariş bulunamadı.'); return; }
    let bom = DM.bomParcalari ? DM.bomParcalari(id) : null;
    let parcalar = bom && bom.length ? bom : (kayittanParcaListesi(s) || []).map(p => ({ ...p, malzeme: /kapak/i.test(p.name) ? (s.kapak || 'Kapak') : 'Gövde' }));
    let kart = (typeof musteriKartlari !== 'undefined' && musteriKartlari[telAnahtar(s.telefon, s.musteri)]) || {};
    let m = DM.montajlar ? (DM.montajlar()[id] || {}) : {};
    let kesif = DM.siparisKesifi ? DM.siparisKesifi(id) : null;
    let t = s.tasarim || null;
    let onay = t && DM.tasarimOnaylari ? (DM.tasarimOnaylari() || []).find(o => o.siparisId === id && o.revNo === t.revNo) : null;
    let planlar = kesimPlanlari(parcalar);
    let ozet = DM.bomOzet ? DM.bomOzet(parcalar.map(p => ({ en: p.w, boy: p.h, adet: p.qty, bant: p.bant, malzeme: p.malzeme }))) : { mal: {}, bant: {}, adet: 0 };
    let st = s.inputState || {};
    let donanim = [['Menteşe', st.g_hinges || st.k_hinges || st.v_hinges || st.b_hinges || st.u_hinges], ['Çekmece / ray', st.g_drawers || st.k_drawers || st.v_drawers || st.b_drawers || st.u_drawers],
      ['Ray tipi', s.ray], ['Kulp', st.ek_kulp_adet], ['Aksesuar', st.ek_aksesuar ? 'Var (teklif notuna bakın)' : '']].filter(x => x[1]);
    let ekIsler = (s.ekIsler || []).filter(e => e.durum === 'dahil');
    let uk = DM.uretimKontrol ? (DM.uretimKontrol(id).asamalar || {}) : {};
    let adimlar = MONTAJ_ADIMLARI[s.mobilyaTuru] || MONTAJ_ADIMLARI.ozel;
    let b = durumBilgi(s.durum);
    let html = `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Üretim Dosyası – ${esc(s.musteri)}</title>
    <style>
      body{font-family:Inter,Arial,sans-serif;color:#1c1b19;margin:22px;font-size:12.5px;line-height:1.45}
      h1{font-size:21px;margin:0}h2{font-size:15px;margin:22px 0 6px;padding-bottom:4px;border-bottom:2px solid #1c1b19;page-break-after:avoid}
      .ust{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;border-bottom:3px solid #1c1b19;padding-bottom:10px}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 22px}.grid b{display:inline-block;min-width:105px}
      table{width:100%;border-collapse:collapse;margin-top:4px}th,td{border:1px solid #bbb;padding:5px 6px;text-align:left;vertical-align:top}th{background:#efebe4;font-size:11.5px}
      td.r{text-align:right}td.c{text-align:center}.t th{width:36%}
      .plakalar{display:flex;flex-wrap:wrap;gap:10px}.plakalar figure{margin:0;page-break-inside:avoid}.plakalar figcaption{font-size:11px;color:#555}
      .kutu{border:1px solid #bbb;padding:8px 10px;white-space:pre-wrap;min-height:30px}.uyari{color:#b45309}
      ol li,ul li{margin-bottom:3px}.imza{display:flex;gap:26px;margin-top:28px}.imza div{flex:1;border-top:1px solid #1c1b19;padding-top:5px;font-size:11.5px}
      .btn{position:fixed;right:14px;top:14px;padding:10px 16px;border-radius:99px;border:0;background:#1c1b19;color:#fff;font-weight:600;cursor:pointer}
      .sayfa{page-break-before:always}@media print{.btn{display:none}body{margin:9mm}a{color:#1c1b19}}
    </style></head><body>
    <button class="btn" onclick="window.print()">Yazdır / PDF</button>
    <div class="ust"><div><h1>ÜRETİM DOSYASI</h1><div style="color:#555">Doğançay Mobilya · Sipariş: ${esc(id)} · Hazırlanma: ${new Date().toLocaleString('tr-TR')}</div>
      <div style="margin-top:6px"><b>${b.sira}/13 · ${esc(b.ad)}</b>${s.tasarimKilit ? ` · 🔒 Tasarım R${s.tasarimKilit.revNo} kilitli` : ''}</div></div>
      <div>${DM.qrSvg ? DM.qrSvg(DM.icLink(id), 2) : ''}</div></div>
    <h2>1. Sipariş bilgileri</h2>
    <div class="grid"><div><b>Müşteri:</b> ${esc(s.musteri)}</div><div><b>Telefon:</b> ${esc(s.telefon || '-')}</div>
      <div><b>Ürün:</b> ${esc(TUR_ADLARI[s.mobilyaTuru] || 'Sipariş')}</div><div><b>Teslim:</b> ${DM.tarihYaz(s.tahminiTeslimat)}</div>
      <div><b>Kapak / malzeme:</b> ${esc(s.kapak || '-')}</div><div><b>Ray:</b> ${esc(s.ray || '-')}</div>
      <div><b>Tasarımcı:</b> ${esc(s.personel || '-')}</div><div><b>Montaj:</b> ${m.tarih ? DM.tarihYaz(m.tarih) + ' ' + esc(m.saat || '') : '-'}${m.sorumlu ? ' · ' + esc(m.sorumlu) : ''}</div>
      <div style="grid-column:1/-1"><b>Adres:</b> ${esc(m.adres || (kesif && kesif.adres) || kart.adres || '-')}</div></div>
    <h2>2. Onaylı tasarım</h2>
    ${t ? `<p><b>Revizyon R${t.revNo}</b> · ${esc(t.tarih || '')} · ${onay ? (onay.karar === 'onay' ? '✓ Müşteri onayladı ' + (onay.zaman && onay.zaman.toDate ? onay.zaman.toDate().toLocaleString('tr-TR') : '') : '<span class="uyari">↺ Müşteri revizyon istedi – üretime başlamadan kontrol edin</span>') : '<span class="uyari">Müşteri onayı yok</span>'}</p>
      ${t.aciklama ? `<p>${esc(t.aciklama)}</p>` : ''}<ul>${(t.dosyalar || []).map(d => `<li><a href="${esc(d.url)}">${esc(d.ad)}</a></li>`).join('')}</ul>`
      : '<p class="uyari">Bu siparişte müşteriye gönderilmiş tasarım revizyonu yok.</p>'}
    ${ekIsler.length ? `<p><b>Siparişe eklenen ek işler:</b></p><ul>${ekIsler.map(e => `<li>${esc(e.baslik)}${e.aciklama ? ' – ' + esc(e.aciklama) : ''}</li>`).join('')}</ul>` : ''}
    <div class="kutu">${esc(String(s.detaylar || '').replace(/\(?\+?\s*[\d.,]+\s*(₺|TL)\)?/gi, ''))}</div>
    <h2>3. Ölçüler ve keşif</h2>
    ${kesif ? DM.kesifHtml(kesif).replace('<table class="t">', '<table class="t">') : '<p class="uyari">Keşif formu yok.</p>'}
    ${kart.olculer ? `<p><b>Müşteri kartındaki ölçü notu:</b></p><div class="kutu">${esc(kart.olculer)}</div>` : ''}
    <h2 class="sayfa">4. Parça listesi ${bom ? '(BOM)' : '<span class="uyari">(BOM kaydedilmemiş – teklif hesabından otomatik)</span>'}</h2>
    ${parcalar.length ? `<table><thead><tr><th>#</th><th>Parça</th><th>Malzeme</th><th class="r">En</th><th class="r">Boy</th><th class="r">Adet</th><th>Bant</th><th>Damar</th><th>Kesildi</th><th>Bant</th></tr></thead><tbody>
      ${parcalar.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.name)}</td><td>${esc(p.malzeme || '')}</td><td class="r">${Math.round(p.w)}</td><td class="r">${Math.round(p.h)}</td><td class="r"><b>${p.qty}</b></td><td>${esc(p.bant && p.bant !== '0' ? (/[BE]/.test(p.bant) ? DMH5.BANT_ADLARI[p.bant] : p.bant) : '')}</td><td>${p.rotate ? '' : 'sabit'}</td><td class="c">☐</td><td class="c">☐</td></tr>`).join('')}</tbody></table>`
      : '<p class="uyari">Parça listesi çıkarılamadı. Sipariş dosyasındaki BOM sekmesinden oluşturun.</p>'}
    <h2>5. Malzeme listesi</h2>
    <table><thead><tr><th>Malzeme</th><th class="r">Net alan</th><th class="r">Tabaka (${PLAKA.w}×${PLAKA.h})</th><th class="r">Doluluk</th></tr></thead><tbody>
      ${planlar.map(g => `<tr><td>${esc(g.mal)}</td><td class="r">${(ozet.mal[g.mal] || Object.entries(ozet.mal).filter(([k]) => k.startsWith(g.mal)).reduce((t, [, v]) => t + v, 0)).toFixed(2)} m²</td><td class="r"><b>${g.plakalar.length}</b>${g.sigmayan.length ? ` <span class="uyari">+${g.sigmayan.length} sığmayan</span>` : ''}</td><td class="r">%${g.doluluk.toFixed(0)}</td></tr>`).join('')}
      ${Object.entries(ozet.bant).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r">${v.toFixed(1)} m</td><td></td><td></td></tr>`).join('')}
      ${donanim.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r">${esc(v)}</td><td></td><td></td></tr>`).join('')}</tbody></table>
    <h2>6. Kesim planı</h2>
    <p style="color:#555">Plaka ${PLAKA.w}×${PLAKA.h} mm, kenar payı ${PLAKA.pay} mm, testere payı ${PLAKA.kerf} mm. Kesim ekranında plaka ölçüsünü değiştirerek yeniden hesaplayabilirsiniz.</p>
    ${planlar.map(g => `<p><b>${esc(g.mal)}</b> – ${g.plakalar.length} tabaka</p><div class="plakalar">${g.plakalar.map((pl, i) => `<figure>${plakaSvg(pl)}<figcaption>Tabaka ${i + 1} · ${pl.placed.length} parça</figcaption></figure>`).join('')}</div>
      ${g.sigmayan.length ? `<p class="uyari">Plakaya sığmayan parçalar: ${g.sigmayan.map(p => esc(p.name) + ' ' + p.w + '×' + p.h).join(', ')}</p>` : ''}`).join('') || '<p>—</p>'}
    <h2 class="sayfa">7. Üretim kontrol listesi</h2>
    <table><thead><tr><th>Aşama</th><th>Kontrol maddeleri</th><th>Durum</th></tr></thead><tbody>
      ${(DM.URETIM_ASAMALARI || []).map(([k, ad, md]) => { let x = uk[k] || {}; return `<tr><td><b>${esc(ad)}</b></td><td>${md.map((x2, i) => `${(x.maddeler || {})[i] ? '☑' : '☐'} ${esc(x2)}`).join('<br>')}</td><td>${x.tamam ? '✓ ' + esc(x.kim || '') : '☐'}</td></tr>`; }).join('')}</tbody></table>
    ${(DM.uretimDosyasiEk || []).map(f => { try { return f(s) || ''; } catch (e) { console.warn(e); return ''; } }).join('')}
    <h2>8. Montaj talimatları</h2>
    <ol>${adimlar.map(a => `<li>${esc(a)}</li>`).join('')}</ol>
    ${(m.eksikler || []).filter(e => !e.tamam).length ? `<p class="uyari"><b>Eksik malzeme:</b> ${(m.eksikler || []).filter(e => !e.tamam).map(e => esc(e.ad || e.aciklama || '')).join(', ')}</p>` : ''}
    ${m.notlar || kart.notlar ? `<p><b>Montaj notları:</b></p><div class="kutu">${esc([m.notlar, kart.notlar].filter(Boolean).join('\n'))}</div>` : ''}
    <div class="imza"><div>Hazırlayan</div><div>Kesim / Bant</div><div>Üretim kontrol</div><div>Montaj</div></div>
    </body></html>`;
    let w = window.open('', '_blank');
    if (!w) { alert('Tarayıcı yeni pencereyi engelledi. Açılır pencerelere izin verip tekrar deneyin.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  };

  // Sipariş dosyası "Bilgi" sekmesine kısa yol: Parça listesi sekmesine düğme
  DM.sdEkSekmeler.push({ k: 'udosya', ad: 'Üretim dosyası', roller: ['yonetici', 'ortak', 'personel', 'atolye'], ciz(g, s) {
    g.innerHTML = `<p style="font-size:13px">Onaylı tasarım, keşif ölçüleri, parça listesi, kesim planı, malzeme listesi, kontrol listesi ve montaj talimatları tek belgede. Fiyat ve maliyet bilgisi içermez.</p>
      <ul style="font-size:12.5px;color:var(--text-muted)"><li>Tasarım: ${s.tasarim ? 'R' + s.tasarim.revNo : '<b style="color:#b45309">yok</b>'}</li><li>Keşif formu: ${DM.siparisKesifi && DM.siparisKesifi(s.id) ? 'var' : '<b style="color:#b45309">yok</b>'}</li><li>BOM: ${DM.bomVar && DM.bomVar(s.id) ? 'kaydedilmiş' : '<b style="color:#b45309">yok (teklif hesabı kullanılır)</b>'}</li></ul>
      <button class="btn btn-primary" onclick="DM.uretimDosyasi('${esc(s.id)}')">📄 Üretim dosyasını aç (PDF)</button>`;
  } });
})();
