// ============================================================================
// V5-10 – 13 haftalık nakit akışı TAHMİNİ (yalnız yönetici/ortak)
// Gerçek finans kayıtlarını DEĞİŞTİRMEZ; yalnız okur. Tahmin, kasa ve finans raporlarından ayrı gösterilir.
// ayarlar_gizli/nakit: baslangicBakiye, bakiyeTarihi, vadeGun   · nakit_plan/{id}: tur tahsilat|odeme|gider, tutar, tarih, siparisId, aciklama, iptal
// Kurallar: tahsil edilmemiş para gerçek giriş sayılmaz; her ödeme bir kez sayılır; iptal edilen sipariş tahminden çıkar.
// ============================================================================
(function () {
  'use strict';
  const H = window.DMH5;
  const patron = () => DM.yetkili('yonetici', 'ortak');
  let veri = null, ayar = { baslangicBakiye: 0, vadeGun: 30 }, planlar = [], senaryo = 'normal', yukleniyor = false, sonuc = null;

  function yukle() {
    if (!patron() || yukleniyor) return Promise.resolve();
    yukleniyor = true; DM5.yukleniyor('nkGovde', 'Kayıtlar okunuyor…');
    let sinir = new Date(); sinir.setDate(sinir.getDate() - 120);
    return Promise.all([
      db.collection('ayarlar_gizli').doc('nakit').get(),
      db.collection('nakit_plan').get(),
      db.collection('giderler').where('timestamp', '>=', sinir).get(),
      db.collection('satin_alma').get(),
      db.collection('tedarikci_odemeleri').get(),
      db.collection('tedarikciler').get().catch(() => null)
    ]).then(([a, np, gd, sa, to, td]) => {
      if (a.exists) ayar = Object.assign({ baslangicBakiye: 0, vadeGun: 30 }, a.data());
      planlar = []; np.forEach(d => planlar.push({ id: d.id, ...d.data() }));
      let tedAd = {}; if (td) td.forEach(d => tedAd[d.id] = d.data().ad || d.id);
      let alimlar = [], odemeler = [], giderler = [];
      sa.forEach(d => alimlar.push({ id: d.id, ...d.data() }));
      to.forEach(d => odemeler.push({ id: d.id, ...d.data() }));
      gd.forEach(d => { let x = d.data(); giderler.push({ tutar: x.tutar, tarih: x.timestamp && x.timestamp.toDate ? x.timestamp.toDate() : x.tarih, tur: x.tur, aciklama: x.aciklama }); });
      veri = { alimlar, odemeler, giderler, tedAd };
      yukleniyor = false; ciz();
    }).catch(e => { yukleniyor = false; document.getElementById('nkGovde').innerHTML = `<div class="dm-bos">Kayıtlar okunamadı: ${esc(e.message)}</div>`; });
  }
  DM.nakitYenile = yukle;

  function hesapla() {
    let siparisler = siparisleriListele().map(s => ({ id: s.id, musteri: s.musteri, durum: s.durum, toplamNum: s.toplamNum, odemeler: s.odemeler || [], tahminiTeslimat: s.tahminiTeslimat, iptal: s.iptal }));
    let borclar = H.tedarikciBorclari(veri.alimlar, veri.odemeler, ayar.vadeGun).map(b => Object.assign(b, { tedarikci: veri.tedAd[b.tedarikciId] || '' }));
    // Başlangıç bakiyesi bu haftanın başındaki kasa kabul edilir; bu haftanın gerçekleşenleri üzerine eklenir.
    sonuc = H.nakitTahmini({ bugun: new Date(), baslangicBakiye: +ayar.baslangicBakiye || 0, siparisler, planlar, alimlar: borclar, giderler: veri.giderler,
      tedarikciOdemeleri: veri.odemeler.map(o => ({ tutar: o.tutar, tarih: o.tarih, giderId: o.giderId, tedarikci: veri.tedAd[o.tedarikciId] || '' })) }, senaryo);
    return sonuc;
  }
  DM.nakitSonuc = () => sonuc;

  function ciz() {
    let k = document.getElementById('nkGovde'); if (!k) return;
    if (!patron()) { k.innerHTML = '<div class="dm-bos">Bu ekran yalnız yönetici ve ortak içindir.</div>'; return; }
    if (!veri) { if (!yukleniyor) yukle(); return; }
    if (!siparisSnapshot) return;
    let r = hesapla();
    let gecen = r.vadesiGecmis.filter(x => !x.tarihsiz), tarihsiz = r.vadesiGecmis.filter(x => x.tarihsiz);
    k.innerHTML = `
      <div class="nk-uyari">📈 <b>Bu ekran bir TAHMİNDİR.</b> Kasa, muhasebe ve finans raporlarındaki gerçek kayıtları değiştirmez. Tahsil edilmemiş para gerçekleşmiş giriş sayılmaz; yalnız “beklenen” sütununda görünür.</div>
      <div class="dm-ust-arac" style="margin:10px 0"><select id="nkSenaryo" onchange="DM.nkSenaryo()">${Object.entries(H.SENARYOLAR).map(([a, s]) => `<option value="${a}" ${a === senaryo ? 'selected' : ''}>${s.ad} senaryo (tahsilat %${s.tahsilat}, ${s.gecikmeHafta} hf gecikme, gider %${s.gider})</option>`).join('')}</select>
        <button class="btn dm-ikincil" onclick="DM.nkAyarAc()">⚙️ Başlangıç bakiyesi: ${DM5.tl(ayar.baslangicBakiye)}</button><button class="btn dm-ikincil" onclick="DM.nakitYenile()">↻ Yenile</button></div>
      <div class="dm-ozet"><span>En düşük tahmini bakiye: <b style="${r.enDusuk < 0 ? 'color:#b91c1c' : ''}">${DM5.tl(r.enDusuk)}</b></span>
        <span>Beklenen nakit açığı: <b style="${r.ilkAcik ? 'color:#b91c1c' : 'color:#15803d'}">${r.ilkAcik ? r.ilkAcik.no + '. hafta (' + esc(DM.tarihYaz(r.ilkAcik.bas)) + '), ' + DM5.tl(r.ilkAcik.kapanis) : 'görünmüyor'}</b></span>
        <span>Vadesi geçmiş alacak: <b>${DM5.tl(r.vadesiGecmisToplam)}</b></span><span>13 haftada beklenen giriş: <b>${DM5.tl(r.toplamTahminiGiris)}</b></span><span>Beklenen çıkış: <b>${DM5.tl(r.toplamTahminiCikis)}</b></span>
        ${r.iptalEdilen ? `<span>İptal nedeniyle düşülen alacak: <b>${DM5.tl(r.iptalEdilen)}</b></span>` : ''}</div>
      <div class="nk-tablo-kap"><table class="dm-tablo nk-tablo"><thead><tr><th>Hafta</th><th class="gercek">Gerçekleşen giriş</th><th class="gercek">Gerçekleşen çıkış</th><th class="tahmin">Beklenen giriş</th><th class="tahmin">Beklenen çıkış</th><th>Tahmini kapanış</th></tr></thead><tbody>
        ${r.haftalar.map(h => `<tr class="${h.acik ? 'acik' : ''}" onclick="DM.nkHafta(${h.no})"><td>${h.no}. ${esc(DM.tarihYaz(h.bas))}</td><td class="gercek">${h.gercekGiris ? DM5.tl(h.gercekGiris) : '–'}</td><td class="gercek">${h.gercekCikis ? DM5.tl(h.gercekCikis) : '–'}</td>
          <td class="tahmin">${h.tahminiGiris ? DM5.tl(h.tahminiGiris) : '–'}</td><td class="tahmin">${h.tahminiCikis ? DM5.tl(h.tahminiCikis) : '–'}</td><td><b>${DM5.tl(h.kapanis)}</b></td></tr>`).join('')}</tbody></table></div>
      <p style="font-size:12px;color:var(--text-muted)">Gerçekleşen: bu hafta içinde kayda geçmiş tahsilat ve giderler. Beklenen: kesin siparişlerin kalan alacağı (plan yoksa teslim tarihinde), tedarikçi borçları (alım + ${ayar.vadeGun} gün vade) ve planlı kalemler. Haftaya dokunun: ayrıntı.</p>
      ${gecen.length ? `<h3 class="nk-baslik">Vadesi geçmiş alacaklar (${gecen.length})</h3>${gecen.map(x => `<div class="dm-fis" style="cursor:default"><b>${esc(x.musteri)}</b><small>${DM5.tl(x.tutar)} · beklenen tarih ${esc(DM.tarihYaz(x.tarih))} (tahminde bu haftaya alındı)</small>
        <div class="crm-aksiyon"><button class="btn dm-ikincil" onclick="DM.nkPlanAc('tahsilat','${esc(x.siparisId)}')">Tahsilat tarihi planla</button><button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.nkIptal('${esc(x.siparisId)}')">Sipariş iptal edildi</button></div></div>`).join('')}` : ''}
      ${tarihsiz.length ? `<h3 class="nk-baslik">Tarihi belli olmayan alacaklar (tahmine katılmadı)</h3>${tarihsiz.map(x => `<div class="dm-fis" style="cursor:default"><b>${esc(x.musteri)}</b><small>${DM5.tl(x.tutar)} · teslim tarihi yok</small><button class="btn dm-ikincil" onclick="DM.nkPlanAc('tahsilat','${esc(x.siparisId)}')">Tarih planla</button></div>`).join('')}` : ''}
      <h3 class="nk-baslik">Planlı kalemler</h3>
      ${planlar.filter(p => !p.iptal).sort((a, b) => String(a.tarih).localeCompare(String(b.tarih))).map(p => `<div class="dm-fis" style="cursor:default"><b>${p.tur === 'tahsilat' ? '⬇ Tahsilat' : p.tur === 'odeme' ? '⬆ Ödeme' : '⬆ Gider'} · ${DM5.tl(p.tutar)}</b><small>${esc(DM.tarihYaz(p.tarih))}${p.siparisId ? ' · ' + esc((DM.siparis(p.siparisId) || {}).musteri || p.siparisId) : ''}${p.aciklama ? ' · ' + esc(p.aciklama) : ''}</small><button class="btn dm-ikincil" onclick="DM.nkPlanIptal('${esc(p.id)}')">Kaldır</button></div>`).join('') || '<small style="color:var(--text-muted)">Planlı kalem yok.</small>'}
      <div class="crm-aksiyon"><button class="btn dm-ikincil" onclick="DM.nkPlanAc('tahsilat')">+ Beklenen tahsilat</button><button class="btn dm-ikincil" onclick="DM.nkPlanAc('odeme')">+ Planlı ödeme</button><button class="btn dm-ikincil" onclick="DM.nkPlanAc('gider')">+ Planlı gider (kira, maaş…)</button><button class="btn dm-ikincil" onclick="DM.nkCsv()">⬇ CSV</button></div>`;
  }
  DM.nkSenaryo = () => { senaryo = DM.deger('nkSenaryo'); ciz(); };
  DM.nkHafta = function (no) {
    let h = sonuc && sonuc.haftalar[no - 1]; if (!h) return;
    DM.pencere(`${no}. hafta · ${DM.tarihYaz(h.bas)} – ${DM.tarihYaz(h.bit)}`, `<p style="font-size:12.5px">Açılış ${DM5.tl(h.acilis)} → kapanış ${DM5.tl(h.kapanis)} (tahmini)</p>
      ${h.kalemler.map(x => `<div class="nk-kalem ${x.kesin ? 'gercek' : 'tahmin'}"><span>${x.kesin ? '✓' : '≈'} ${esc(x.tur)}${x.ad ? ' · ' + esc(x.ad) : ''}</span><b>${x.alan.endsWith('Giris') ? '+' : '−'}${DM5.tl(x.tutar)}</b></div>`).join('') || '<div class="dm-bos">Bu hafta kalem yok.</div>'}
      <p style="font-size:11.5px;color:var(--text-muted)">✓ gerçekleşmiş kayıt · ≈ tahmin</p>`);
  };
  DM.nkAyarAc = function () {
    DM.pencere('Nakit tahmini ayarları', `<div data-v5-form><div class="form-group"><label>Bu haftanın başındaki kasa + banka bakiyesi (₺)</label><input id="nkBakiye" type="number" step="0.01" value="${+ayar.baslangicBakiye || 0}"></div>
      <div class="form-group"><label>Tedarikçi ödeme vadesi (gün)</label><input id="nkVade" type="number" min="0" max="180" value="${ayar.vadeGun}"></div>
      <p style="font-size:12px;color:var(--text-muted)">Bu değerler yalnız tahmin içindir; muhasebe kayıtlarına yazılmaz.</p></div>`,
      `<button class="btn btn-primary" id="nkAyarBtn" onclick="DM.nkAyarKaydet()">Kaydet</button>`);
  };
  DM.nkAyarKaydet = function () {
    let v = { baslangicBakiye: Math.round((+DM.deger('nkBakiye') || 0) * 100) / 100, bakiyeTarihi: H.isoGun(H.haftaBasi(new Date())), vadeGun: Math.max(0, Math.min(180, Math.round(+DM.deger('nkVade') || 0))), guncelleyen: DM.kullanici(), guncelleme: DM.zaman() };
    DM5.kilitle('nkAyarBtn', () => db.collection('ayarlar_gizli').doc('nakit').set(v)).then(() => { ayar = v; DM.pencereKapat(true); ciz(); }).catch(DM.hata);
  };
  DM.nkPlanAc = function (tur, siparisId) {
    let s = siparisId ? DM.siparis(siparisId) : null;
    DM.pencere(tur === 'tahsilat' ? 'Beklenen tahsilat' : tur === 'odeme' ? 'Planlı ödeme' : 'Planlı gider', `<div data-v5-form class="dm-form-grid">
      <div class="form-group"><label>Tutar (₺)</label><input id="npTutar" type="number" min="1" step="0.01" value="${s ? Math.max(0, (+s.toplamNum || 0) - (s.odemeler || []).reduce((t, o) => t + (+o.tutar || 0), 0)) : ''}"></div>
      <div class="form-group"><label>Tarih</label><input id="npTarih" type="date" value="${DM.bugunIso()}"></div>
      ${tur === 'tahsilat' ? `<div class="form-group tam"><label>Sipariş</label><select id="npSiparis"><option value="">— siparişe bağlı değil —</option>${siparisleriListele().filter(x => durumBilgi(x.durum).sira >= 7 && !x.iptal).map(x => `<option value="${esc(x.id)}" ${x.id === siparisId ? 'selected' : ''}>${esc(x.musteri)}</option>`).join('')}</select></div>` : ''}
      <div class="form-group tam"><label>Açıklama</label><input id="npAciklama" maxlength="200"></div></div>
      <p style="font-size:12px;color:var(--text-muted)">Siparişe bağlı tahsilat planı, o siparişin kalan alacağını tarihe böler; aynı para iki kez sayılmaz.</p>`,
      `<button class="btn btn-primary" id="npKaydetBtn" onclick="DM.nkPlanKaydet('${tur}')">Ekle</button>`);
  };
  DM.nkPlanKaydet = function (tur) {
    let tutar = Math.round((+DM.deger('npTutar') || 0) * 100) / 100, tarih = DM.deger('npTarih');
    if (tutar <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(tarih)) { alert('Tutar ve tarih girin.'); return; }
    let v = { tur, tutar, tarih, siparisId: tur === 'tahsilat' ? (DM.deger('npSiparis') || null) : null, aciklama: DM.deger('npAciklama'), iptal: false, olusturan: DM.kullanici(), olusturma: DM.zaman() };
    DM5.kilitle('npKaydetBtn', () => db.collection('nakit_plan').add(v)).then(r => { planlar.push(Object.assign({ id: r.id }, v)); DM.pencereKapat(true); ciz(); }).catch(DM.hata);
  };
  DM.nkPlanIptal = function (id) {
    if (!confirm('Bu planlı kalem tahminden kaldırılsın mı?')) return;
    db.collection('nakit_plan').doc(id).update({ iptal: true, guncelleyen: DM.kullanici(), guncelleme: DM.zaman() }).then(() => { let p = planlar.find(x => x.id === id); if (p) p.iptal = true; ciz(); }).catch(DM.hata);
  };
  // Sipariş iptali: kayıt silinmez, yalnız "iptal" işareti konur (yalnız yönetici/ortak; kural da böyle)
  DM.nkIptal = function (id) {
    let s = DM.siparis(id); if (!s) return;
    if (!confirm(`"${s.musteri}" siparişi iptal edildi olarak işaretlensin mi? Sipariş silinmez; kalan alacağı nakit tahmininden çıkar. Alınmış ödemeler kayıtlarda aynen kalır.`)) return;
    db.collection('ortak_teklifler').doc(id).update({ iptal: true }).then(() => DM5.bildir('Sipariş iptal olarak işaretlendi.')).catch(DM.hata);
  };
  DM.nkCsv = function () {
    if (!sonuc) return;
    let satir = sonuc.haftalar.map(h => [h.no, h.bas, h.gercekGiris, h.gercekCikis, h.tahminiGiris, h.tahminiCikis, h.kapanis]);
    let csv = '﻿' + [['Hafta', 'Başlangıç', 'Gerçekleşen giriş', 'Gerçekleşen çıkış', 'Beklenen giriş (tahmin)', 'Beklenen çıkış (tahmin)', 'Tahmini kapanış']].concat(satir).map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(';')).join('\n');
    let a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'nakit-tahmini-' + DM.bugunIso() + '-' + senaryo + '.csv'; a.click();
  };

  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => {
    if (!patron() || !sonuc || !sonuc.ilkAcik) return [];
    return [{ o: 1, h: gorev('💸', `Nakit açığı riski: ${sonuc.ilkAcik.no}. hafta`, 'Tahmini bakiye ' + DM5.tl(sonuc.ilkAcik.kapanis), `switchTab('nakitView', null)`) }];
  });

  const css = document.createElement('style');
  css.textContent = `.nk-uyari{font-size:13px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:8px 10px}.nk-baslik{font-size:14.5px;margin:14px 0 6px}
    .nk-tablo-kap{overflow-x:auto;max-width:100%}.nk-tablo{min-width:620px}.nk-tablo td,.nk-tablo th{white-space:nowrap}.nk-tablo tr{cursor:pointer}
    .nk-tablo .tahmin{font-style:italic;color:#475569;background:#f8fafc}.nk-tablo th.tahmin{background:#e2e8f0}.nk-tablo .gercek{color:#14532d}.nk-tablo tr.acik td{background:#fef2f2}
    .nk-kalem{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--border);font-size:13px}.nk-kalem.tahmin{color:#475569;font-style:italic}`;
  document.head.appendChild(css);

  DM.siparisDinle(() => { let v = document.getElementById('nakitView'); if (v && v.classList.contains('active')) ciz(); });
  DM.modul({
    id: 'nakitView', baslik: 'Nakit Akışı Tahmini', kisa: 'Nakit', sonra: 'kapasiteView',
    ikon: 'M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z',
    roller: ['yonetici', 'ortak'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">💸 13 Haftalık Nakit Akışı Tahmini</h2></div><div id="nkGovde"></div></div>`,
    baslat() {}, ac: ciz
  });
})();
