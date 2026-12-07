// ============================================================================
// V3 – Malzeme alış fiyatı geçmişi (yalnız yönetici ve ortak)
// fiyat_gecmisi/{id}: malzeme, stokId, birim, fiyat, tedarikciId, tedarikci, tarih, kaynak ('satin_alma' | 'elle')
//   Satın alma "teslim alındı" kaydedilince otomatik eklenir; elle de eklenebilir. Kayıtlar silinmez.
// ayarlar_gizli/fiyat_esleme: { esleme: { malzemeAdı: maliyetKalemiAnahtarı } }
//   "Güncel fiyatları maliyete uygula" eşlenen kalemleri son alış fiyatıyla günceller → yeni teklifler güncel fiyattan hesaplanır.
// Eski teklifler etkilenmez: her teklif kaydında o anki maliyet kalemleri teklif_maliyet/{id}.oranlar içinde saklanır.
// ============================================================================
(function () {
  'use strict';
  let kayitlar = [], esleme = {};
  let d1 = null, d2 = null;
  function baslat() {
    if (d1) return;
    d1 = db.collection('fiyat_gecmisi').orderBy('zaman', 'desc').limit(1000).onSnapshot(sn => { kayitlar = []; sn.forEach(d => kayitlar.push({ id: d.id, ...d.data() })); ciz(); }, e => console.warn('Fiyat geçmişi:', e.message));
    d2 = db.collection('ayarlar_gizli').doc('fiyat_esleme').onSnapshot(d => { esleme = (d.exists && d.data().esleme) || {}; ciz(); }, e => console.warn(e.message));
  }
  const anahtar = m => String(m || '').trim().toLocaleLowerCase('tr-TR');
  const sirala = l => l.slice().sort((a, b) => (b.tarih || '').localeCompare(a.tarih || '') || ((b.zaman && b.zaman.seconds) || 0) - ((a.zaman && a.zaman.seconds) || 0));
  function gruplar() {
    let g = {};
    kayitlar.forEach(k => { let a = anahtar(k.malzeme); if (!a) return; (g[a] = g[a] || { ad: k.malzeme, l: [] }).l.push(k); });
    Object.values(g).forEach(x => x.l = sirala(x.l));
    return g;
  }
  DM.sonAlisFiyati = function (malzeme) { let g = gruplar()[anahtar(malzeme)]; return g ? g.l[0] : null; };

  function cizgi(l) {
    let p = l.slice(0, 12).reverse().map(x => +x.fiyat || 0); if (p.length < 2) return '';
    let mn = Math.min(...p), mx = Math.max(...p), w = 90, h = 24;
    let pts = p.map((v, i) => `${(i / (p.length - 1) * w).toFixed(1)},${(h - (mx === mn ? h / 2 : (v - mn) / (mx - mn) * h)).toFixed(1)}`).join(' ');
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h + 2}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;
  }
  function ciz() {
    let k = document.getElementById('fgListe'); if (!k) return;
    let ara = anahtar(DM.deger('fgAra'));
    let g = Object.entries(gruplar()).filter(([a]) => !ara || a.includes(ara)).sort((a, b) => a[1].ad.localeCompare(b[1].ad, 'tr'));
    let kalemSec = sec => `<option value="">— maliyet kalemi yok —</option>` + MALIYET_KALEMLERI.filter(x => x.k && !String(x.birim).startsWith('%')).map(x => `<option value="${x.k}" ${x.k === sec ? 'selected' : ''}>${esc(x.ad)} (${esc(x.birim)})</option>`).join('');
    k.innerHTML = g.map(([a, x]) => {
      let son = x.l[0], once = x.l.find(y => y.fiyat !== son.fiyat && y !== son);
      let deg = once && once.fiyat ? (son.fiyat - once.fiyat) / once.fiyat * 100 : null;
      return `<tr><td><b>${esc(x.ad)}</b><br><small style="color:var(--text-muted)">${x.l.length} kayıt</small></td>
        <td class="sag"><b>${tl(son.fiyat)}</b>${son.birim ? ' / ' + esc(son.birim) : ''}<br><small>${DM.tarihYaz(son.tarih)} · ${esc(son.tedarikci || 'elle')}</small></td>
        <td class="sag">${deg === null ? '-' : `<span style="color:${deg > 0 ? '#b91c1c' : 'var(--success)'}">${deg > 0 ? '▲' : '▼'} %${Math.abs(deg).toFixed(1)}</span>`}</td>
        <td style="color:var(--text-muted)">${cizgi(x.l)}</td>
        <td><select onchange="DM.fgEsle('${esc(a)}', this.value)" style="max-width:190px">${kalemSec(esleme[a])}</select></td>
        <td><button class="aj-btn" onclick="DM.fgGecmis('${esc(a)}')">Geçmiş</button></td></tr>`;
    }).join('') || '<tr><td colspan="6" class="dm-bos">Henüz fiyat kaydı yok. Satın almayı "teslim alındı" kaydedince ya da elle ekleyince burada görünür.</td></tr>';
    let km = maliyetKalemleri();
    let farkli = Object.entries(esleme).filter(([a, kk]) => { let x = gruplar()[a]; return kk && x && km[kk] !== x.l[0].fiyat; });
    document.getElementById('fgUygula').innerHTML = farkli.length
      ? `<div class="dm-etiket sari" style="display:block;white-space:normal;padding:8px 10px;margin-bottom:8px">${farkli.length} maliyet kalemi son alış fiyatından farklı: ${farkli.map(([a, kk]) => `${esc(gruplar()[a].ad)} ${typeof km[kk] === 'number' ? tl(km[kk]) : '—'} → <b>${tl(gruplar()[a].l[0].fiyat)}</b>`).join(', ')}</div>
         <button class="btn btn-primary" onclick="DM.fgUygula()">Güncel fiyatları maliyet ayarlarına uygula</button>`
      : '<small style="color:var(--text-muted)">Eşlenen maliyet kalemleri son alış fiyatlarıyla aynı.</small>';
  }
  DM.fgCiz = ciz;
  DM.fgEsle = function (a, k) {
    db.collection('ayarlar_gizli').doc('fiyat_esleme').set({ esleme: { [a]: k || firebase.firestore.FieldValue.delete() } }, { merge: true }).catch(DM.hata);
  };
  DM.fgUygula = function () {
    let km = Object.assign({}, maliyetKalemleri()), g = gruplar(), n = 0;
    Object.entries(esleme).forEach(([a, kk]) => { if (kk && g[a]) { km[kk] = +g[a].l[0].fiyat; n++; } });
    if (!n || !confirm(n + ' maliyet kalemi son alış fiyatıyla güncellensin mi?\nYeni teklifler bu fiyatlarla hesaplanır; kayıtlı eski tekliflerin maliyeti değişmez.')) return;
    db.collection('ayarlar_gizli').doc('maliyet').set({ kalemler: km, kalemGuncelleyen: 'Fiyat geçmişinden · ' + DM.kullanici() + ' · ' + new Date().toLocaleString('tr-TR'), fiyatGuncelleme: new Date().toISOString() }, { merge: true })
      .then(() => { if (typeof maliyetOranlariniYukle === 'function') maliyetOranlariniYukle(); alert('Maliyet kalemleri güncellendi.'); }).catch(DM.hata);
  };
  DM.fgGecmis = function (a) {
    let x = gruplar()[a]; if (!x) return;
    DM.pencere('Fiyat geçmişi: ' + esc(x.ad), `<table class="dm-tablo"><thead><tr><th>Tarih</th><th>Tedarikçi</th><th class="sag">Fiyat</th><th>Kaynak</th></tr></thead><tbody>${x.l.map(k => `<tr><td>${DM.tarihYaz(k.tarih)}</td><td>${esc(k.tedarikci || '-')}</td><td class="sag">${tl(k.fiyat)}${k.birim ? ' / ' + esc(k.birim) : ''}</td><td>${k.kaynak === 'satin_alma' ? 'Satın alma' : 'Elle'}</td></tr>`).join('')}</tbody></table>`, '');
  };
  DM.fgEkle = function () {
    let ted = DM.tedarikOzet ? (DM.tedarikOzet().tedarikciler || []) : [];
    DM.pencere('Fiyat kaydı ekle', `<div class="dm-form-grid">
      <div class="form-group tam"><label>Malzeme</label><input id="fgMal" list="fgMalListe" placeholder="Örn: 18 mm beyaz MDF-Lam"><datalist id="fgMalListe">${Object.values(gruplar()).map(x => `<option value="${esc(x.ad)}">`).join('')}${(typeof stokVerisi !== 'undefined' ? stokVerisi : []).map(s => `<option value="${esc(s.ad)}">`).join('')}</datalist></div>
      <div class="form-group"><label>Birim fiyat (₺)</label><input id="fgFiyat" type="number" min="0" step="any"></div>
      <div class="form-group"><label>Birim</label><input id="fgBirim" placeholder="tabaka, m², adet, m"></div>
      <div class="form-group"><label>Tedarikçi</label><input id="fgTed" list="fgTedListe"><datalist id="fgTedListe">${ted.map(t => `<option value="${esc(t.ad)}">`).join('')}</datalist></div>
      <div class="form-group"><label>Tarih</label><input id="fgTarih" type="date" value="${DM.bugunIso()}"></div></div>`,
      `<button class="btn btn-primary" onclick="DM.fgKaydet()">Kaydet</button>`);
  };
  DM.fgKaydet = function () {
    let malzeme = DM.deger('fgMal'), fiyat = DM.sayi('fgFiyat');
    if (!malzeme || !(fiyat > 0)) { alert('Malzeme ve fiyat girin.'); return; }
    db.collection('fiyat_gecmisi').add({ malzeme, birim: DM.deger('fgBirim'), fiyat, tedarikci: DM.deger('fgTed'), tedarikciId: null, stokId: null, tarih: DM.deger('fgTarih') || DM.bugunIso(), kaynak: 'elle', kullanici: DM.kullanici(), zaman: DM.zaman() })
      .then(() => DM.pencereKapat()).catch(DM.hata);
  };

  DM.modul({
    id: 'fiyatView', baslik: 'Malzeme Fiyatları', kisa: 'Fiyatlar', sonra: 'tedarikView',
    ikon: 'M3 17l6-6 4 4 8-8v4h2V3h-8v2h4l-6 6-4-4-7 7z',
    roller: ['yonetici', 'ortak'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">📈 Malzeme Alış Fiyatları</h2><button class="btn btn-primary" onclick="DM.fgEkle()">+ Fiyat kaydı</button></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Satın alma "teslim alındı" kaydedilince alış fiyatı tarihiyle buraya düşer. Bir malzemeyi maliyet kalemine eşleyin; son fiyatı tek tuşla maliyet ayarlarına uygulayın. Kayıtlı eski tekliflerin maliyeti değişmez.</p>
      <div id="fgUygula" style="margin-bottom:10px"></div>
      <div class="dm-ust-arac" style="margin-bottom:8px"><input id="fgAra" placeholder="Malzeme ara" oninput="DM.fgCiz()"></div>
      <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Malzeme</th><th class="sag">Son fiyat</th><th class="sag">Değişim</th><th>Eğilim</th><th>Maliyet kalemi</th><th></th></tr></thead><tbody id="fgListe"></tbody></table></div></div>`,
    baslat, ac: ciz
  });
})();
