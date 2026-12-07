// ============================================================================
// V5-2 – Alternatifli teklif ve paket sistemi
// teklif_alternatifleri/{id}: siparisId, ad, paket (Ekonomik|Standart|Premium|Özel), malzeme, kapak, govde, menteseRay, kulp, tezgah, aksesuar,
//   gorsel (assets/... ya da https), aciklama, satisFiyat, sira, kaynak (kopyalandığı alternatif)        → ofis okur/yazar, maliyet alanı kuralla yasak
// alternatif_maliyet/{id}: maliyet, icNot                                                                → yalnız yönetici/ortak
// teklif_sunumlari/{anahtar}: müşteriye giden MALİYETSİZ kopya (kuralla alan beyaz listesi)               → müşteri anahtarla tek belgeyi okur
// sunum_secimleri/{anahtar}: müşterinin paket tercihi (bir kez)
// teklif_surumleri/{id}: sunum ve siparişe dönüştürme anlarının değiştirilemez kopyası (tur: sunum|siparis)
// ============================================================================
(function () {
  'use strict';
  const H = window.DMH5;
  const patron = () => DM.yetkili('yonetici', 'ortak');
  let secili = null, alternatifler = [], maliyetler = {}, sunumlar = [], secimler = {};

  const sunumLinki = k => location.origin + location.pathname.replace(/panel\.html$/, '') + 'teklif-sunum.html?k=' + encodeURIComponent(k);

  function yukle(id) {
    secili = id; DM5.yukleniyor('alGovde', 'Alternatifler yükleniyor…');
    let isler = [db.collection('teklif_alternatifleri').where('siparisId', '==', id).get(),
      db.collection('teklif_surumleri').where('siparisId', '==', id).get()];
    return Promise.all(isler).then(([a, s]) => {
      alternatifler = []; a.forEach(d => alternatifler.push({ id: d.id, ...d.data() }));
      alternatifler.sort((x, y) => (x.sira || 0) - (y.sira || 0) || String(x.ad).localeCompare(String(y.ad)));
      sunumlar = []; s.forEach(d => sunumlar.push({ id: d.id, ...d.data() }));
      sunumlar.sort((x, y) => ((y.zaman && y.zaman.seconds) || 0) - ((x.zaman && x.zaman.seconds) || 0));
      let ek = [];
      if (patron()) ek.push(Promise.all(alternatifler.map(x => db.collection('alternatif_maliyet').doc(x.id).get().then(d => { if (d.exists) maliyetler[x.id] = d.data(); }))));
      ek.push(Promise.all(sunumlar.filter(x => x.tur === 'sunum' && x.anahtar).map(x => db.collection('sunum_secimleri').doc(x.anahtar).get().then(d => { secimler[x.anahtar] = d.exists ? d.data() : null; }))));
      return Promise.all(ek);
    }).then(ciz).catch(e => { document.getElementById('alGovde').innerHTML = '<div class="dm-bos">Alternatifler okunamadı: ' + esc(e.message) + '</div>'; });
  }

  function ciz() {
    let sec = document.getElementById('alSiparis'); if (!sec || !siparisSnapshot) return;
    let l = siparisleriListele().filter(s => durumBilgi(s.durum).sira <= 6 || s.id === secili);
    sec.innerHTML = '<option value="">— Teklif seçin —</option>' + l.map(s => `<option value="${esc(s.id)}" ${s.id === secili ? 'selected' : ''}>${esc(s.musteri)} · ${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${esc(durumBilgi(s.durum).ad)}</option>`).join('');
    let g = document.getElementById('alGovde'); if (!g) return;
    if (!secili) { g.innerHTML = '<div class="dm-bos">Alternatif hazırlamak için bir teklif seçin. Ekonomik, Standart ve Premium gibi seçenekleri yan yana sunabilirsiniz.</div>'; return; }
    let s = DM.siparis(secili) || {};
    let teklifte = durumBilgi(s.durum).sira <= 6;
    let kart = a => {
      let m = maliyetler[a.id];
      let kar = m && m.maliyet ? H.karOrani(a.satisFiyat, m.maliyet) : null;
      return `<div class="al-kart">
        ${a.gorsel && H.gorselGuvenli(a.gorsel) ? `<img src="${esc(a.gorsel)}" alt="${esc(a.ad)}" loading="lazy">` : ''}
        <div class="al-ust"><span class="dm-etiket">${esc(a.paket)}</span><b>${esc(a.ad)}</b></div>
        <div class="al-fiyat">${tl(a.satisFiyat)}</div>
        <ul>${H.ALT_ALANLAR.filter(([k]) => a[k]).map(([k, ad]) => `<li><span>${esc(ad)}</span>${esc(a[k])}</li>`).join('')}</ul>
        ${a.aciklama ? `<p>${esc(a.aciklama)}</p>` : ''}
        ${patron() ? `<div class="al-ic">🔒 ${m && m.maliyet ? `Maliyet ${tl(m.maliyet)} · kâr %${kar}` : 'Dahili maliyet girilmedi'}${m && m.icNot ? ' · ' + esc(m.icNot) : ''}</div>` : ''}
        <div class="crm-aksiyon">${teklifte ? `<button class="btn dm-ikincil" onclick="DM.altAc('${esc(a.id)}')">Düzenle</button><button class="btn dm-ikincil" onclick="DM.altKopyala('${esc(a.id)}')">Kopyala</button>
          <button class="btn btn-primary" onclick="DM.altSipariseDonustur('${esc(a.id)}')">Siparişe dönüştür</button>` : ''}</div></div>`;
    };
    let secimSatiri = x => {
      let c = secimler[x.anahtar];
      let a = c && (x.alternatifler || []).find(y => y.id === c.altId);
      return `<div class="dm-fis"><b>Sunum · ${DM.tarihYaz(x.zaman)}</b><small>${(x.alternatifler || []).length} paket · ${esc(x.olusturan || '')}</small>
        ${c ? `<span class="dm-etiket yesil">Müşteri seçti: ${esc(a ? a.ad : c.altId)}</span><small>${esc(c.ad)}${c.not ? ' · “' + esc(c.not) + '”' : ''} · ${DM.tarihYaz(c.zaman)}</small>` : '<span class="dm-etiket sari">Müşteri henüz seçmedi</span>'}
        <div class="crm-aksiyon"><button class="btn dm-ikincil" onclick="DM.altLinkGoster('${esc(x.anahtar)}')">Bağlantı</button>${c && a && teklifte ? `<button class="btn btn-primary" onclick="DM.altSipariseDonustur('${esc(c.altId)}')">Seçileni siparişe dönüştür</button>` : ''}</div></div>`;
    };
    let siparisSurumu = sunumlar.filter(x => x.tur === 'siparis');
    g.innerHTML = `<div class="dm-ozet"><span>Teklif tutarı: <b>${tl(s.toplamNum)}</b></span><span>Alternatif: <b>${alternatifler.length}</b></span>${s.secilenAlternatif ? `<span>Seçilen: <b>${esc(s.secilenAlternatif.ad)}</b></span>` : ''}</div>
      ${teklifte ? `<div class="crm-aksiyon v5-buyuk"><button class="btn btn-primary" onclick="DM.altAc(null)">+ Alternatif</button>
        ${alternatifler.length >= 2 ? `<button class="btn dm-ikincil" onclick="DM.altKarsilastir()">Karşılaştır</button>` : ''}
        ${alternatifler.length ? `<button class="btn dm-ikincil" id="alSunBtn" onclick="DM.altSun()">Müşteriye sun</button>` : ''}</div>` : '<p style="font-size:13px;color:var(--text-muted)">Sipariş kesinleşti; alternatifler yalnız görüntülenir.</p>'}
      <div class="al-izgara">${alternatifler.map(kart).join('') || '<div class="dm-bos">Bu teklifte alternatif yok. "+ Alternatif" ile ekleyin; mevcut olanı kopyalayıp farkları değiştirebilirsiniz.</div>'}</div>
      ${sunumlar.some(x => x.tur === 'sunum') ? `<h3 class="gd-h">Müşteriye sunulanlar</h3>${sunumlar.filter(x => x.tur === 'sunum').map(secimSatiri).join('')}` : ''}
      ${siparisSurumu.length ? `<h3 class="gd-h">Sürüm geçmişi</h3>${siparisSurumu.map(x => `<div class="dm-fis"><b>Siparişe dönüştürüldü: ${esc((x.alternatif || {}).ad || '')}</b><small>${tl((x.alternatif || {}).satisFiyat)} (önceki tutar ${tl(x.oncekiToplam)}) · ${esc(x.olusturan || '')} · ${DM.tarihYaz(x.zaman)}</small></div>`).join('')}` : ''}`;
  }
  DM.alSec = function () { let id = DM.deger('alSiparis'); if (id) yukle(id); else { secili = null; ciz(); } };
  DM.alternatifleriAc = function (siparisId) { switchTab('alternatifView', null); yukle(siparisId); };

  // ---------------------------------------------------------------- ekle / düzenle / kopyala
  function gorselSecenekleri(secim) {
    let l = ((window.SITE_AYARLARI || {}).projeler || []).map(p => p.sonra || p.foto).filter(x => typeof x === 'string');
    return `<option value="">— Görsel yok —</option>` + l.map(u => `<option value="${esc(u)}" ${u === secim ? 'selected' : ''}>${esc(u.split('/').pop())}</option>`).join('');
  }
  DM.altAc = function (id, kopya) {
    let a = kopya || (id ? alternatifler.find(x => x.id === id) : { paket: 'Standart', satisFiyat: (DM.siparis(secili) || {}).toplamNum || 0 });
    if (!a) return;
    let m = (id && maliyetler[id]) || {};
    DM.pencere(id ? 'Alternatifi düzenle' : (kopya ? 'Kopyadan yeni alternatif' : 'Yeni alternatif'), `<div data-v5-form>
      <div class="dm-form-grid">
        <div class="form-group"><label>Ad</label><input id="alAd" maxlength="60" value="${esc(a.ad || '')}" placeholder="Örn: Premium mutfak"></div>
        <div class="form-group"><label>Paket</label><select id="alPaket">${H.PAKETLER.map(p => `<option ${p === a.paket ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
        ${H.ALT_ALANLAR.map(([k, ad]) => `<div class="form-group"><label>${esc(ad)}</label><input id="al_${k}" maxlength="120" value="${esc(a[k] || '')}"></div>`).join('')}
        <div class="form-group"><label>Görsel (assets/projeler)</label><select id="alGorselSec" onchange="document.getElementById('alGorsel').value=this.value">${gorselSecenekleri(a.gorsel)}</select></div>
        <div class="form-group"><label>ya da görsel bağlantısı (https)</label><input id="alGorsel" maxlength="400" value="${esc(a.gorsel || '')}" placeholder="https://..."></div>
        <div class="form-group tam"><label>Müşteriye açıklama</label><textarea id="alAciklama" rows="2" maxlength="600">${esc(a.aciklama || '')}</textarea></div>
        <div class="form-group"><label>Satış fiyatı (₺)</label><input id="alFiyat" type="number" inputmode="decimal" min="0" value="${esc(a.satisFiyat || '')}"></div>
        ${patron() ? `<div class="form-group"><label>🔒 Dahili maliyet (₺)</label><input id="alMaliyet" type="number" inputmode="decimal" min="0" value="${esc(m.maliyet || '')}"></div>
        <div class="form-group tam"><label>🔒 İç not (müşteriye gitmez)</label><input id="alIcNot" maxlength="300" value="${esc(m.icNot || '')}"></div>` : ''}
      </div></div>`, `<button class="btn btn-primary" id="alKaydetBtn" onclick="DM.altKaydet(${id ? `'${esc(id)}'` : 'null'}, ${kopya && kopya.kaynak ? `'${esc(kopya.kaynak)}'` : 'null'})">Kaydet</button>`);
  };
  DM.altKaydet = function (id, kaynak) {
    let v = { siparisId: secili, ad: DM.deger('alAd'), paket: DM.deger('alPaket'), aciklama: DM.deger('alAciklama'), satisFiyat: Math.round(DM.sayi('alFiyat') * 100) / 100, gorsel: DM.deger('alGorsel') };
    H.ALT_ALANLAR.forEach(([k]) => v[k] = DM.deger('al_' + k));
    if (v.ad.length < 2) { alert('Alternatife bir ad verin.'); return; }
    if (!(v.satisFiyat > 0)) { alert('Satış fiyatı girin.'); return; }
    if (v.gorsel && !H.gorselGuvenli(v.gorsel)) { alert('Görsel, assets/ klasöründen ya da https:// ile başlayan bir bağlantı olmalı.'); return; }
    if (!id && alternatifler.length >= 6) { alert('Bir teklifte en fazla 6 alternatif olabilir.'); return; }
    let ref = id ? db.collection('teklif_alternatifleri').doc(id) : db.collection('teklif_alternatifleri').doc();
    if (id) Object.assign(v, { guncelleyen: DM.kullanici(), guncelleme: DM.zaman() });
    else Object.assign(v, { sira: alternatifler.length + 1, olusturan: DM.kullanici(), olusturma: DM.zaman() }, kaynak ? { kaynak } : {});
    let b = db.batch();
    b.set(ref, v, { merge: !!id });
    if (patron() && document.getElementById('alMaliyet')) b.set(db.collection('alternatif_maliyet').doc(ref.id), { maliyet: DM.sayi('alMaliyet'), icNot: DM.deger('alIcNot'), siparisId: secili, guncelleyen: DM.kullanici() });
    DM5.kilitle('alKaydetBtn', () => b.commit()).then(() => { DM.pencereKapat(true); DM5.bildir('Alternatif kaydedildi.'); return yukle(secili); }).catch(DM.hata);
  };
  DM.altKopyala = function (id) { let a = alternatifler.find(x => x.id === id); if (a) DM.altAc(null, H.alternatifKopyala(a)); };

  DM.altKarsilastir = function () {
    let r = H.alternatifKarsilastir(alternatifler);
    DM.pencere('Alternatifleri karşılaştır', `<div class="al-kars">${alternatifler.map((a, i) => `<div class="al-kars-sutun"><h4>${esc(a.ad)} <small>${esc(a.paket)}</small></h4>
      ${r.map(x => `<div class="${x.farkli ? 'farkli' : ''}"><span>${esc(x.ad)}</span><b>${x.k === 'satisFiyat' ? tl(x.degerler[i]) : esc(x.degerler[i])}</b></div>`).join('')}
      ${patron() && maliyetler[a.id] && maliyetler[a.id].maliyet ? `<div class="al-ic">🔒 Kâr %${H.karOrani(a.satisFiyat, maliyetler[a.id].maliyet)}</div>` : ''}</div>`).join('')}</div>
      <p style="font-size:12px;color:var(--text-muted)">Sarı satırlar paketler arasında farklı olan özelliklerdir.</p>`);
  };

  // ---------------------------------------------------------------- müşteriye sunma
  DM.altSun = function () {
    let s = DM.siparis(secili); if (!s || !alternatifler.length) return;
    if (!confirm(`${alternatifler.length} paket müşteriye özel bağlantıyla sunulsun mu? Bağlantıda yalnız paket adı, özellikler, görsel, açıklama ve satış fiyatı bulunur.`)) return;
    let anahtar = H.erisimAnahtari();
    let musteriKopyasi = alternatifler.slice(0, 6).map(H.musteriAlternatifi);
    let b = db.batch();
    // Önceki sunumlar kapatılır (müşteri eski paketlerden seçim yapamaz)
    sunumlar.filter(x => x.tur === 'sunum' && x.anahtar && !secimler[x.anahtar]).forEach(x => b.set(db.collection('teklif_sunumlari').doc(x.anahtar), { aktif: false }, { merge: true }));
    b.set(db.collection('teklif_sunumlari').doc(anahtar), { musteriAdi: String(s.musteri || '').replace(/^Tasarım:\s*/, '').slice(0, 80), baslik: (TUR_ADLARI[s.mobilyaTuru] || 'Mobilya') + ' teklif seçenekleri',
      alternatifler: musteriKopyasi, gecerlilik: DM.isoEkle(DM.bugunIso(), 15), aktif: true, olusturma: DM.zaman() });
    b.set(db.collection('teklif_surumleri').doc(), { siparisId: secili, tur: 'sunum', anahtar, alternatifler: musteriKopyasi, olusturan: DM.kullanici(), zaman: DM.zaman() });
    DM5.kilitle('alSunBtn', () => b.commit()).then(() => yukle(secili)).then(() => DM.altLinkGoster(anahtar)).catch(DM.hata);
  };
  DM.altLinkGoster = function (anahtar) {
    let s = DM.siparis(secili) || {}, link = sunumLinki(anahtar), wa = waNumara(s.telefon);
    DM.pencere('Müşteri bağlantısı', `<p style="font-size:13px">Bu bağlantıyı yalnız müşteriyle paylaşın. Bağlantı tahmin edilemez bir anahtar taşır ve sadece bu sunumu açar.</p>
      <input id="alLink" readonly value="${esc(link)}" onclick="this.select()" style="width:100%">`,
      `${wa ? `<a class="btn btn-primary" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent('Merhaba ' + (s.musteri || '') + ', Doğançay Mobilya teklif seçenekleriniz: ' + link)}">💬 WhatsApp ile gönder</a>` : ''}
       <button class="btn dm-ikincil" onclick="navigator.clipboard && navigator.clipboard.writeText(document.getElementById('alLink').value).then(()=>DM5.bildir('Kopyalandı'))">Kopyala</button>`);
  };

  // ---------------------------------------------------------------- siparişe dönüştürme
  DM.altSipariseDonustur = function (altId) {
    let a = alternatifler.find(x => x.id === altId), s = DM.siparis(secili);
    if (!a || !s) { alert('Alternatif bulunamadı; listeyi yenileyin.'); return; }
    if (durumBilgi(s.durum).sira > 6) { alert('Sipariş kesinleşmiş; alternatif artık siparişe dönüştürülemez.'); return; }
    if (!confirm(`"${a.ad}" (${tl(a.satisFiyat)}) seçilen paket olarak siparişe işlensin mi?\nTeklif tutarı ${tl(s.toplamNum)} → ${tl(a.satisFiyat)} olur. Önceki hâli sürüm geçmişinde saklanır. Kesin siparişe geçmeden fiyat onayı gerekir.`)) return;
    let alinan = (s.odemeler || []).reduce((t, o) => t + (parseFloat(o.tutar) || 0), 0);
    let kalan = a.satisFiyat - alinan;
    let b = db.batch();
    b.update(db.collection('ortak_teklifler').doc(secili), { toplamNum: a.satisFiyat, kalanNum: kalan, toplam: a.satisFiyat.toLocaleString('tr-TR') + ' ₺', kalan: kalan.toLocaleString('tr-TR') + ' ₺',
      secilenAlternatif: { id: a.id, ad: a.ad, paket: a.paket, kapak: a.kapak || '', govde: a.govde || '', menteseRay: a.menteseRay || '', kulp: a.kulp || '', tezgah: a.tezgah || '', aksesuar: a.aksesuar || '' } });
    b.set(db.collection('teklif_surumleri').doc(), { siparisId: secili, tur: 'siparis', alternatif: Object.assign({ id: a.id }, H.musteriAlternatifi(a)), oncekiToplam: +s.toplamNum || 0, olusturan: DM.kullanici(), zaman: DM.zaman() });
    sunumlar.filter(x => x.tur === 'sunum' && x.anahtar).forEach(x => b.set(db.collection('teklif_sunumlari').doc(x.anahtar), { aktif: false }, { merge: true }));
    b.commit().then(() => { DM5.bildir('Seçilen paket siparişe işlendi.'); return yukle(secili); }).catch(DM.hata);
  };

  DM.sdEkSekmeler.push({ k: 'alternatif', ad: 'Alternatifler', roller: ['yonetici', 'ortak', 'personel'], ciz(g, s) {
    g.innerHTML = `<p style="font-size:13px">${s.secilenAlternatif ? `Seçilen paket: <b>${esc(s.secilenAlternatif.ad)}</b> (${esc(s.secilenAlternatif.paket)})` : 'Bu teklifte seçilmiş paket yok.'}</p>
      <div class="crm-aksiyon"><button class="btn btn-primary" onclick="DM.pencereKapat(); DM.alternatifleriAc('${esc(s.id)}')">Alternatifleri aç</button></div>`;
  } });

  const css = document.createElement('style');
  css.textContent = `.al-izgara{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin:10px 0}
    .al-kart{border:1px solid var(--border);border-radius:14px;padding:12px;background:#fff;display:flex;flex-direction:column;gap:6px;min-width:0}
    .al-kart img{width:100%;height:150px;object-fit:cover;border-radius:10px}.al-ust{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
    .al-fiyat{font-size:20px;font-weight:700;color:#202326}.al-kart ul{list-style:none;margin:0;padding:0;font-size:13px}.al-kart li{display:flex;justify-content:space-between;gap:8px;border-bottom:1px dashed #eee;padding:3px 0}
    .al-kart li span{color:var(--text-muted)}.al-kart p{font-size:13px;margin:0}.al-ic{font-size:12px;background:#fbf8f3;border:1px dashed #c9bfae;border-radius:8px;padding:6px 8px}
    .al-kars{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}.al-kars-sutun{border:1px solid var(--border);border-radius:12px;padding:10px;font-size:13px}
    .al-kars-sutun div{display:flex;justify-content:space-between;gap:6px;padding:4px 0;border-bottom:1px dashed #eee}.al-kars-sutun div span{color:var(--text-muted)}.al-kars-sutun .farkli{background:#fef9c3}`;
  document.head.appendChild(css);

  DM.siparisDinle(() => { if (document.getElementById('alternatifView') && document.getElementById('alternatifView').classList.contains('active')) ciz(); });
  DM.modul({
    id: 'alternatifView', baslik: 'Teklif Paketleri', kisa: 'Paketler', sonra: 'fiyatOnayView',
    ikon: 'M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 9H9V9h10v2zm-4 4H9v-2h6v2zm4-8H9V5h10v2z',
    roller: ['yonetici', 'ortak', 'personel'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">📦 Alternatifli Teklif ve Paketler</h2></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Aynı proje için Ekonomik, Standart, Premium seçenekleri. Müşteri bağlantısında ve çıktısında maliyet, kâr ve iç not hiçbir zaman bulunmaz.</p>
      <div class="dm-ust-arac" style="margin-bottom:10px"><select id="alSiparis" onchange="DM.alSec()"></select></div>
      <div id="alGovde"></div></div>`,
    ac: ciz
  });
})();
