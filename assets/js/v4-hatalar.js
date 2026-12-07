// ============================================================================
// V4 – Fire ve hata analizi
// uretim_hatalari/{id}: siparisId, kategori, asama, aciklama, tarih (YYYY-AA-GG), ekMalzemeAciklama, ekIscilikDk,
//   durum 'acik' | 'cozuldu', cozum, kaydeden, zaman      → ekip okur, atölye dahil herkes kaydeder
// hata_maliyet/{id}: ekMalzeme (₺), tahminiZarar (₺, girilirse hesap yerine kullanılır) → yalnız yönetici/ortak
// Tahmini zarar = ek malzeme + ek işçilik süresi × saat ücreti. Siparişin gerçek maliyetinde "Fire" kalemine eklenir.
// ============================================================================
(function () {
  'use strict';
  let hatalar = [], maliyet = {};
  let d = [];
  let ay = DMH.isoGun(new Date()).slice(0, 7);
  const patron = () => DM.yetkili('yonetici', 'ortak');
  const ASAMALAR = [['tasarim', 'Tasarım / ölçü']].concat(DMH.SURE_ASAMALARI.filter(x => x[0] !== 'hazirlik')).concat([['sevkiyat', 'Sevkiyat / nakliye']]);
  // V5: yeni türler (Yanlış malzeme, Nakliye hasarı, Diğer) ve kök neden; eski türdeki kayıtlar aynen açılır.
  const H5 = window.DMH5;
  const KATEGORILER = H5.HATA_KATEGORILERI_V5;
  const ASAMA_AD = Object.fromEntries(ASAMALAR);

  function baslat() {
    if (d.length) return;
    let sinir = DMH.isoGun(new Date(Date.now() - 400 * 86400000));
    d.push(db.collection('uretim_hatalari').where('tarih', '>=', sinir).onSnapshot(sn => { hatalar = []; sn.forEach(x => hatalar.push({ id: x.id, ...x.data() })); hatalar.sort((a, b) => String(b.tarih).localeCompare(String(a.tarih))); ciz(); if (DM.kontrolYenile) DM.kontrolYenile(); }, e => console.warn('Hatalar okunamadı:', e.message)));
    if (patron()) d.push(db.collection('hata_maliyet').onSnapshot(sn => { maliyet = {}; sn.forEach(x => maliyet[x.id] = x.data()); ciz(); }, e => console.warn(e.message)));
  }
  const ucret = () => (DM.saatUcret ? DM.saatUcret() : 0);
  // Sipariş bazında toplam tahmini zarar (yalnız yönetici/ortak; kârlılık "Fire" kalemine eklenir)
  DM.hataZarariSiparis = function (siparisId) {
    if (!patron()) return 0;
    return hatalar.filter(h => h.siparisId === siparisId).reduce((t, h) => t + DMH.hataZarari(Object.assign({ ekIscilikDk: h.ekIscilikDk }, maliyet[h.id] || {}), ucret()), 0);
  };
  DM.hatalar = () => hatalar;

  function ciz() {
    let k = document.getElementById('htListe'); if (!k) return;
    let oz = DMH.hataOzet(hatalar, maliyet, ay, ucret());
    let an = H5.hataAnaliz(hatalar, maliyet, ay, ucret(), 6);
    let enFazla = Math.max(1, ...oz.kategoriler.map(x => x.adet));
    document.getElementById('htAy').value = ay;
    document.getElementById('htOzet').innerHTML = `<span>Kayıt: <b>${oz.adet}</b></span><span>Açık: <b style="${oz.acik ? 'color:#b45309' : ''}">${oz.acik}</b></span><span>Ek işçilik: <b>${DMH.sureYaz(oz.dk)}</b></span>${patron() ? `<span>Tahmini zarar: <b>${tl(oz.zarar)}</b></span>` : ''}<span>En sık: <b>${esc(oz.enCok || '-')}</b></span>${patron() ? `<span>Fire (malzeme): <b>${tl(an.fire)}</b></span><span>Yeniden işleme (işçilik): <b>${tl(an.yenidenIsleme)}</b></span>` : ''}`;
    analizCiz(an);
    document.getElementById('htKategori').innerHTML = oz.kategoriler.map(x => `<div class="ht-cubuk"><span>${esc(x.kategori)}</span><div><i style="width:${Math.round(x.adet / enFazla * 100)}%"></i></div><b>${x.adet}${patron() ? ' · ' + tl(x.zarar) : ''}</b></div>`).join('') || '<div class="dm-bos">Bu ay kayıt yok.</div>';
    let liste = hatalar.filter(h => String(h.tarih || '').slice(0, 7) === ay);
    k.innerHTML = liste.map(satir).join('') || '<div class="dm-bos">Bu ay hata / fire kaydı yok.</div>';
  }
  function cubuklar(l, adFn, renk) {
    let m = Math.max(1, ...l.map(x => x.adet));
    return l.map(x => `<div class="ht-cubuk"><span>${esc(adFn(x.ad))}</span><div><i style="width:${Math.round(x.adet / m * 100)}%;${renk ? 'background:' + renk : ''}"></i></div><b>${x.adet}${patron() ? ' · ' + tl(x.fire + x.yenidenIsleme) : ''}</b></div>`).join('') || '<div class="dm-bos">Bu ay kayıt yok.</div>';
  }
  function analizCiz(an) {
    let k = document.getElementById('htAnaliz'); if (!k) return;
    let m = Math.max(1, ...an.trend.map(x => x.adet));
    k.innerHTML = `<h3 class="gd-h">Üretim aşamasına göre</h3>${cubuklar(an.asama, a => ASAMA_AD[a] || a, '#475569')}
      <h3 class="gd-h">Kök nedene göre</h3>${cubuklar(an.neden, a => a, '#B49A70')}
      ${an.tekrarlayan.length ? `<h3 class="gd-h">Tekrarlayan sorunlar (aynı tür ve neden, 2+ kez)</h3>${an.tekrarlayan.map(x => `<div class="dm-fis" style="cursor:default"><b>${esc(x.ad)}</b><small>${x.adet} kez bu ay · önlem için süreç talimatını gözden geçirin</small></div>`).join('')}` : ''}
      <h3 class="gd-h">Son 6 ay – kayıt sayısı</h3><div class="ht-trend">${an.trend.map(x => `<div><i style="height:${Math.round(x.adet / m * 60) + 2}px"></i><b>${x.adet}</b><small>${x.ay.slice(5)}/${x.ay.slice(2, 4)}</small></div>`).join('')}</div>
      <p style="font-size:12px;color:var(--text-muted)">Bu analiz kişileri değil süreci gösterir: kayıtlar kişi bazında sıralanmaz.</p>`;
  }
  function satir(h) {
    let s = DM.siparis(h.siparisId) || {};
    let z = patron() ? DMH.hataZarari(Object.assign({ ekIscilikDk: h.ekIscilikDk }, maliyet[h.id] || {}), ucret()) : null;
    return `<div class="dm-fis" onclick="DM.hataAc('${esc(h.id)}')" style="cursor:pointer;border-left:4px solid ${h.durum === 'cozuldu' ? '#15803d' : '#b45309'}">
      <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap"><b>${esc(h.kategori)}</b><span class="dm-etiket ${h.durum === 'cozuldu' ? 'yesil' : 'sari'}">${h.durum === 'cozuldu' ? 'Çözüldü' : 'Açık'}</span></div>
      <small>${DM.tarihYaz(h.tarih)} · ${esc(s.musteri || h.siparisId || '')} · ${esc(ASAMA_AD[h.asama] || h.asama || '')}${h.ekIscilikDk ? ' · +' + DMH.sureYaz(+h.ekIscilikDk) : ''}${z != null && z ? ' · ' + tl(z) : ''}</small>
      ${h.aciklama ? `<small style="color:var(--text-main)">${esc(h.aciklama)}</small>` : ''}</div>`;
  }

  DM.hataAc = function (id, siparisId) {
    let h = id ? hatalar.find(x => x.id === id) : { siparisId: siparisId || '', kategori: KATEGORILER[0], asama: 'kesim', tarih: DM.bugunIso(), durum: 'acik' };
    if (!h) return;
    let m = (id && maliyet[id]) || {};
    let l = siparisSnapshot ? siparisleriListele().filter(s => durumBilgi(s.durum).sira >= 5 || s.id === h.siparisId) : [];
    DM.pencere(id ? 'Hata / fire kaydı' : 'Yeni hata / fire kaydı', `
      <div class="form-group"><label>Sipariş</label><select id="htSiparis">${l.map(s => `<option value="${esc(s.id)}" ${s.id === h.siparisId ? 'selected' : ''}>${esc(s.musteri)} · ${esc(TUR_ADLARI[s.mobilyaTuru] || '')}</option>`).join('')}</select></div>
      <div class="form-group"><label>Hata türü</label><div class="sz-asamalar">${(KATEGORILER.includes(h.kategori) || !h.kategori ? KATEGORILER : KATEGORILER.concat([h.kategori])).map(k => `<label><input type="radio" name="htKat" value="${esc(k)}" ${k === h.kategori ? 'checked' : ''}><span>${esc(k)}</span></label>`).join('')}</div></div>
      <div class="form-group"><label>Kök neden (süreçte ne eksikti?)</label><select id="htNeden"><option value="">— Belirtilmedi —</option>${H5.HATA_NEDENLERI.map(n => `<option ${n === h.neden ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
      <div class="dm-form-grid">
        <div class="form-group"><label>Üretim aşaması</label><select id="htAsama">${ASAMALAR.map(([k, a]) => `<option value="${k}" ${k === h.asama ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Tarih</label><input id="htTarih" type="date" value="${esc(h.tarih || '')}"></div>
        <div class="form-group tam"><label>Ne oldu?</label><textarea id="htAciklama" rows="2" maxlength="600">${esc(h.aciklama || '')}</textarea></div>
        <div class="form-group"><label>Ek malzeme (ne kadar?)</label><input id="htMalzemeAc" maxlength="120" placeholder="Örn: 1 tabaka 18 mm beyaz" value="${esc(h.ekMalzemeAciklama || '')}"></div>
        <div class="form-group"><label>Ek işçilik (dakika)</label><input id="htDk" type="number" min="0" max="10000" value="${esc(h.ekIscilikDk || '')}"></div>
        ${patron() ? `<div class="form-group"><label>Ek malzeme maliyeti (₺)</label><input id="htMalzeme" type="number" min="0" value="${esc(m.ekMalzeme != null ? m.ekMalzeme : '')}"></div>
        <div class="form-group"><label>Tahmini zarar (₺, boşsa hesaplanır)</label><input id="htZarar" type="number" min="0" value="${esc(m.tahminiZarar != null ? m.tahminiZarar : '')}" placeholder="malzeme + işçilik"></div>` : ''}
        <div class="form-group"><label>Durum</label><select id="htDurum"><option value="acik" ${h.durum !== 'cozuldu' ? 'selected' : ''}>Açık</option><option value="cozuldu" ${h.durum === 'cozuldu' ? 'selected' : ''}>Çözüldü</option></select></div>
        <div class="form-group"><label>Çözüm / önlem</label><input id="htCozum" maxlength="300" value="${esc(h.cozum || '')}" placeholder="Örn: Parça yeniden kesildi"></div>
      </div>`,
      `${id && DM.yetkili('yonetici') ? `<button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.hataSil('${esc(id)}')">Sil</button>` : ''}
       <button class="btn btn-primary" id="htKaydetBtn" onclick="DM.hataKaydet(${id ? `'${esc(id)}'` : 'null'})">Kaydet</button>`);
  };
  DM.hataKaydet = function (id) {
    let kategori = (document.querySelector('input[name=htKat]:checked') || {}).value;
    let v = { siparisId: DM.deger('htSiparis'), kategori, asama: DM.deger('htAsama'), tarih: DM.deger('htTarih'), aciklama: DM.deger('htAciklama'),
      ekMalzemeAciklama: DM.deger('htMalzemeAc'), ekIscilikDk: Math.max(0, Math.round(DM.sayi('htDk'))), durum: DM.deger('htDurum'), cozum: DM.deger('htCozum'), neden: DM.deger('htNeden') };
    if (!v.siparisId) { alert('Sipariş seçin.'); return; }
    if (!KATEGORILER.concat(H5.HATA_KATEGORILERI_ESKI).includes(kategori)) { alert('Hata türü seçin.'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.tarih)) { alert('Tarih seçin.'); return; }
    if (v.aciklama.length < 3) { alert('Kısaca ne olduğunu yazın.'); return; }
    if (v.durum === 'cozuldu' && !v.cozum) { alert('Çözüldü olarak kaydetmek için çözümü yazın.'); return; }
    let ref = id ? db.collection('uretim_hatalari').doc(id) : db.collection('uretim_hatalari').doc();
    let b = db.batch();
    if (id) b.update(ref, Object.assign(v, { guncelleyen: DM.kullanici() }));
    else b.set(ref, Object.assign(v, { kaydeden: DM.kullanici(), zaman: DM.zaman() }));
    if (patron()) {
      let z = DM.deger('htZarar');
      b.set(db.collection('hata_maliyet').doc(ref.id), { ekMalzeme: Math.max(0, DM.sayi('htMalzeme')), tahminiZarar: z === '' ? null : Math.max(0, DM.sayi('htZarar')), siparisId: v.siparisId, guncelleyen: DM.kullanici() });
    }
    DM5.kilitle('htKaydetBtn', () => b.commit()).then(() => { DM.pencereKapat(true); DM5.bildir('Hata kaydı kaydedildi.'); if (DM.sdAcikId && DM.sdAcikId()) DM.sdYenile(); }).catch(DM.hata);
  };
  DM.hataSil = function (id) {
    if (!confirm('Kayıt silinsin mi? Bu işlem geri alınamaz.')) return;
    let b = db.batch(); b.delete(db.collection('uretim_hatalari').doc(id)); if (patron()) b.delete(db.collection('hata_maliyet').doc(id));
    b.commit().then(() => DM.pencereKapat()).catch(DM.hata);
  };
  DM.htAySec = function () { ay = DM.deger('htAy') || ay; ciz(); };

  // Aylık hata ve fire raporu (yazdırılabilir / PDF)
  DM.hataRaporu = function () {
    let oz = DMH.hataOzet(hatalar, maliyet, ay, ucret());
    let liste = hatalar.filter(h => String(h.tarih || '').slice(0, 7) === ay);
    let w = window.open('', '_blank'); if (!w) { alert('Açılır pencere engellendi.'); return; }
    w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Hata ve fire raporu ${esc(ay)}</title><style>body{font-family:system-ui,sans-serif;padding:24px;color:#111}h1{font-size:20px}table{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:10px}th,td{border-bottom:1px solid #ddd;padding:6px;text-align:left;vertical-align:top}.s{text-align:right}small{color:#666}</style></head><body>
      <h1>Doğançay Mobilya – Hata ve fire raporu</h1><p>${esc(ay)} · ${oz.adet} kayıt · ${oz.acik} açık · ek işçilik ${DMH.sureYaz(oz.dk)}${patron() ? ' · tahmini zarar ' + tl(oz.zarar) : ''}</p>
      <h3>Hata türleri (en sık önce)</h3><table><thead><tr><th>Tür</th><th class="s">Adet</th><th class="s">Ek işçilik</th>${patron() ? '<th class="s">Zarar</th>' : ''}</tr></thead><tbody>
      ${oz.kategoriler.map(x => `<tr><td>${esc(x.kategori)}</td><td class="s">${x.adet}</td><td class="s">${DMH.sureYaz(x.dk)}</td>${patron() ? `<td class="s">${tl(x.zarar)}</td>` : ''}</tr>`).join('')}</tbody></table>
      ${(() => { let an = H5.hataAnaliz(hatalar, maliyet, ay, ucret(), 6); return `<h3>Üretim aşamasına göre</h3><table><thead><tr><th>Aşama</th><th class="s">Adet</th>${patron() ? '<th class="s">Fire (malzeme)</th><th class="s">Yeniden işleme</th>' : ''}</tr></thead><tbody>${an.asama.map(x => `<tr><td>${esc(ASAMA_AD[x.ad] || x.ad)}</td><td class="s">${x.adet}</td>${patron() ? `<td class="s">${tl(x.fire)}</td><td class="s">${tl(x.yenidenIsleme)}</td>` : ''}</tr>`).join('')}</tbody></table>
      <h3>Kök nedenler</h3><table><tbody>${an.neden.map(x => `<tr><td>${esc(x.ad)}</td><td class="s">${x.adet}</td></tr>`).join('')}</tbody></table>
      ${patron() ? `<p>Fire maliyeti ${tl(an.fire)} · Yeniden işleme maliyeti ${tl(an.yenidenIsleme)}</p>` : ''}
      <p>Son 6 ay: ${an.trend.map(x => x.ay + ': ' + x.adet).join(' · ')}</p>`; })()}
      <h3>Kayıtlar</h3><table><thead><tr><th>Tarih</th><th>Sipariş</th><th>Tür / aşama</th><th>Açıklama</th><th>Çözüm</th></tr></thead><tbody>
      ${liste.map(h => `<tr><td>${esc(DM.tarihYaz(h.tarih))}</td><td>${esc((DM.siparis(h.siparisId) || {}).musteri || h.siparisId)}</td><td>${esc(h.kategori)}<br><small>${esc(ASAMA_AD[h.asama] || '')}</small></td><td>${esc(h.aciklama || '')}${h.ekMalzemeAciklama ? '<br><small>Ek malzeme: ' + esc(h.ekMalzemeAciklama) + '</small>' : ''}</td><td>${h.durum === 'cozuldu' ? esc(h.cozum || 'Çözüldü') : '<b>Açık</b>'}</td></tr>`).join('')}</tbody></table>
      <script>setTimeout(()=>print(),400)<\/script></body></html>`);
    w.document.close();
  };

  DM.sdEkSekmeler.push({ k: 'hata', ad: 'Hata / fire', roller: ['yonetici', 'ortak', 'personel', 'atolye'], ciz(g, s) {
    let l = hatalar.filter(h => h.siparisId === s.id);
    g.innerHTML = `${l.map(satir).join('') || '<div class="dm-bos">Bu siparişte hata / fire kaydı yok.</div>'}
      ${patron() && l.length ? `<p style="font-size:13px">Toplam tahmini zarar: <b>${tl(DM.hataZarariSiparis(s.id))}</b> (kârlılıkta "Fire" kalemine eklenir)</p>` : ''}
      <div class="crm-aksiyon"><button class="btn btn-primary" onclick="DM.hataAc(null,'${esc(s.id)}')">+ Hata / fire kaydı</button></div>`;
  } });

  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => {
    let sinir = DM.isoEkle(DM.bugunIso(), -3);
    return hatalar.filter(h => h.durum !== 'cozuldu' && h.tarih <= sinir).slice(0, 5)
      .map(h => ({ o: 3, h: gorev('🧯', `Çözülmemiş hata: ${esc(h.kategori)}`, `${esc((DM.siparis(h.siparisId) || {}).musteri || '')} · ${DM.tarihYaz(h.tarih)}`, `DM.hataAc('${esc(h.id)}')`) }));
  });

  const css = document.createElement('style');
  css.textContent = `.ht-cubuk{display:grid;grid-template-columns:minmax(110px,1fr) 2fr auto;gap:8px;align-items:center;font-size:13px;margin:4px 0}
    .ht-cubuk div{height:10px;background:#f1f5f9;border-radius:6px;overflow:hidden}.ht-cubuk i{display:block;height:100%;background:#b45309;border-radius:6px}
    .ht-trend{display:flex;gap:8px;align-items:flex-end;height:96px;margin:6px 0}.ht-trend div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;font-size:11px;min-width:0}.ht-trend i{display:block;width:70%;background:#202326;border-radius:4px 4px 0 0}.ht-trend small{color:var(--text-muted)}`;
  document.head.appendChild(css);

  DM.siparisDinle(ciz);
  DM.modul({
    id: 'hataView', baslik: 'Hata ve Fire', kisa: 'Fire', sonra: 'sureView',
    ikon: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">🧯 Hata ve Fire Analizi</h2><button class="btn btn-primary" onclick="DM.hataAc(null)">+ Kayıt</button></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Ölçü, kesim, bant, delik, yanlış malzeme, montaj, nakliye hasarı ve müşteri değişikliği kayıtları; fire (malzeme) ve yeniden işleme (işçilik) maliyeti ayrı izlenir. Amaç tekrar eden hatayı bulup önlemek.</p>
      <div class="dm-ust-arac" style="margin-bottom:10px"><input type="month" id="htAy" onchange="DM.htAySec()"><button class="btn dm-ikincil" onclick="DM.hataRaporu()">📄 Aylık rapor (PDF)</button></div>
      <div class="dm-ozet" id="htOzet"></div><h3 class="gd-h">Hata türüne göre</h3><div id="htKategori"></div><div id="htAnaliz"></div></div>
      <div class="card"><h3 class="gd-h">Kayıtlar</h3><div id="htListe"></div></div>`,
    baslat, ac: ciz
  });

})();
