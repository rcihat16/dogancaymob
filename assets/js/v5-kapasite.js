// ============================================================================
// V5-7 – Üretim kapasitesi ve gecikme riski paneli
// ayarlar_ic/kapasite: gunlukDk{istasyon}, dkM2{istasyon}, calismaGunleri[], montajPayiGun   (yönetici/ortak yazar, ekip okur)
// kapasite_plan/{siparisId}: sureler{istasyon: dk} (yalnız yönetici/ortak), gunler{istasyon: ISO gün} (ofis taşır),
//   blokaj ''|malzeme|tasarim|musteri|diger, blokajNot
// Tüm süreler TAHMİNDİR: ölçülmüş işçilik verisi gibi gösterilmez. Ölçülen süreler "İş Süreleri" ekranındadır.
// ============================================================================
(function () {
  'use strict';
  const H = window.DMH5;
  const IST = Object.fromEntries(H.ISTASYONLAR);
  const BLOKAJ = { '': 'Yok', malzeme: 'Malzeme bekleniyor', tasarim: 'Tasarım / ölçü bekleniyor', musteri: 'Müşteri bekleniyor', diger: 'Diğer' };
  const RISK = { yok: ['Zamanında', 'yesil'], sinirda: ['Sınırda', 'sari'], gecikme: ['Gecikme riski', 'kirmizi'], bloke: ['Bloke', 'gri'] };
  const patron = () => DM.yetkili('yonetici', 'ortak');
  const ofis = () => DM.yetkili('yonetici', 'ortak', 'personel');
  let ayar = null, planlar = {}, dinleyiciler = [], hafta = 0, sonPlan = null;

  function baslat() {
    if (dinleyiciler.length) return;
    dinleyiciler.push(db.collection('ayarlar_ic').doc('kapasite').onSnapshot(d => { ayar = d.exists ? d.data() : null; ciz(); if (DM.atolyeYenile) DM.atolyeYenile(); }, e => console.warn('Kapasite ayarı okunamadı:', e.message)));
    dinleyiciler.push(db.collection('kapasite_plan').onSnapshot(sn => { planlar = {}; sn.forEach(d => planlar[d.id] = d.data()); ciz(); if (DM.kontrolYenile) DM.kontrolYenile(); if (DM.atolyeYenile) DM.atolyeYenile(); }, e => console.warn('Kapasite planı okunamadı:', e.message)));
  }
  const ayarlar = () => Object.assign({}, H.KAPASITE_VARSAYILAN, ayar || {}, { gunlukDk: Object.assign({}, H.KAPASITE_VARSAYILAN.gunlukDk, (ayar || {}).gunlukDk), dkM2: Object.assign({}, H.KAPASITE_VARSAYILAN.dkM2, (ayar || {}).dkM2) });
  // Kesim, bantlama ve delik ebatlamacıda yapılır (ayarlar_ic/kapasite.disKesim === false ise içeride sayılır)
  const DIS = ['kesim', 'bantlama', 'delik'];
  const disKesim = () => (ayar || {}).disKesim !== false;
  const istasyonlar = () => H.ISTASYONLAR.filter(([k]) => !disKesim() || !DIS.includes(k));
  const icPlan = pl => { if (!disKesim()) return pl; let f = o => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !DIS.includes(k))); return Object.assign({}, pl, { sureler: f(pl.sureler), gunler: f(pl.gunler) }); };
  // Parçaların tamamı gelmediyse montaj, ebatlamacıdan beklenen günden önceye planlanmaz
  function parcaGunu(id) { let t = disKesim() && DM.parcaTakip && DM.parcaTakip(id); if (!t || !t.ebat || !t.ebat.beklenen) return ''; let d = window.DMH7.istasyonDurumu(t, 'teslim'); return d && d.kalan ? t.ebat.beklenen : ''; }
  const planAyari = () => { let a = ayarlar(); if (disKesim()) DIS.forEach(k => a.dkM2[k] = 0); return a; };
  const saat = dk => { dk = Math.round(dk || 0); return dk >= 60 ? (Math.floor(dk / 60) + ' sa' + (dk % 60 ? ' ' + dk % 60 + ' dk' : '')) : dk + ' dk'; };
  const gunAdi = iso => { let d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('tr-TR', { weekday: 'short', day: 'numeric', month: 'short' }); };

  function isler() {
    if (!siparisSnapshot) return [];
    return siparisleriListele().filter(s => { let r = durumBilgi(s.durum).sira; return r >= 7 && r <= 12 && !s.iptal; })
      .map(s => ({ id: s.id, musteri: s.musteri, m2: s.m2, teslim: s.tahminiTeslimat || '', plan: icPlan(planlar[s.id] || {}), enErken: parcaGunu(s.id) }));
  }
  function hesapla() { sonPlan = H.kapasitePlani(isler(), planAyari(), new Date(), 24); return sonPlan; }
  DM.kapasitePlani = yeniden => (!yeniden && sonPlan) || hesapla();

  function ciz() {
    let k = document.getElementById('kpGovde'); if (!k || !siparisSnapshot) return;
    let a = ayarlar(), p = hesapla();
    let riskli = p.isler.filter(x => x.risk !== 'yok');
    let haftaGun = p.gunler.slice(hafta * 6, hafta * 6 + 6);
    k.innerHTML = `
      <p class="kp-not">⏱ Buradaki tüm süreler <b>tahmindir</b> (m² × istasyon katsayısı ya da yöneticinin girdiği tahmin). Ölçülmüş işçilik süresi değildir; gerçek ölçümler “İş Süreleri” ekranındadır.${ayar ? '' : ' Kapasite ayarı henüz kaydedilmedi; varsayılan değerler kullanılıyor.'}</p>
      <div class="dm-ozet"><span>Planlanan iş: <b>${p.isler.length}</b></span><span>Gecikme riski: <b>${p.isler.filter(x => x.risk === 'gecikme').length}</b></span><span>Sınırda: <b>${p.isler.filter(x => x.risk === 'sinirda').length}</b></span><span>Bloke: <b>${p.isler.filter(x => x.risk === 'bloke').length}</b></span><span>Aşırı yüklü gün: <b>${new Set(p.asim.map(x => x.gun)).size}</b></span></div>
      <h3 class="kp-baslik">İstasyon doluluğu (önümüzdeki ${p.gunler.length} iş günü, tahmini)</h3>
      <div class="kp-doluluk">${istasyonlar().map(([s, ad]) => `<div><span>${esc(ad)}</span><div class="kp-bar"><i class="${p.doluluk[s] > 100 ? 'asim' : p.doluluk[s] > 85 ? 'sinir' : ''}" style="width:${Math.min(100, p.doluluk[s])}%"></i></div><b>${p.doluluk[s]}%</b></div>`).join('')}</div>
      ${riskli.length ? `<h3 class="kp-baslik">Dikkat gereken işler</h3>${riskli.map(isSatir).join('')}` : '<p style="font-size:13px">✓ Riskli iş görünmüyor.</p>'}
      ${p.asim.length ? `<h3 class="kp-baslik">Aşırı yüklenme</h3><div class="kp-asim">${p.asim.slice(0, 12).map(x => `<span class="dm-etiket kirmizi">${gunAdi(x.gun)} · ${esc(IST[x.istasyon])}: ${saat(x.yuk)} / ${saat(x.kapasite)}</span>`).join('')}</div>` : ''}
      <h3 class="kp-baslik">Haftalık takvim</h3>
      <div class="crm-aksiyon"><button class="btn dm-ikincil" ${hafta ? '' : 'disabled'} onclick="DM.kpHafta(-1)">‹ Önceki</button><span style="align-self:center;font-size:13px">${haftaGun.length ? gunAdi(haftaGun[0]) + ' – ' + gunAdi(haftaGun[haftaGun.length - 1]) : ''}</span><button class="btn dm-ikincil" ${(hafta + 1) * 6 < p.gunler.length ? '' : 'disabled'} onclick="DM.kpHafta(1)">Sonraki ›</button></div>
      <div class="kp-takvim-kap"><table class="kp-takvim"><thead><tr><th>İstasyon</th>${haftaGun.map(g => `<th>${gunAdi(g)}</th>`).join('')}</tr></thead><tbody>
        ${istasyonlar().map(([s, ad]) => `<tr><th>${esc(ad)}</th>${haftaGun.map(g => { let y = p.yuk[g][s], kap = a.gunlukDk[s] || 0, l = p.isler.filter(x => x.atama[s] === g);
          return `<td class="${y > kap ? 'asim' : y > kap * .85 ? 'sinir' : y ? 'dolu' : ''}"><small>${y ? saat(y) + ' / ' + saat(kap) : ''}</small>${l.map(x => `<button class="kp-is" onclick="DM.kpIsAc('${esc(x.id)}')">${esc(String(x.musteri || '').slice(0, 14))}</button>`).join('')}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
      <h3 class="kp-baslik">Tüm işler (teslim sırasına göre)</h3>${p.isler.map(isSatir).join('') || '<div class="dm-bos">Kesinleşmiş ve tamamlanmamış sipariş yok.</div>'}
      ${patron() ? `<div class="crm-aksiyon"><button class="btn dm-ikincil" onclick="DM.kpAyarAc()">⚙️ Günlük kapasite ve süre katsayıları</button></div>` : ''}`;
  }
  function isSatir(x) {
    let [ad, renk] = RISK[x.risk] || RISK.yok;
    let tahminKaynak = Object.keys((planlar[x.id] || {}).sureler || {}).length ? 'yönetici tahmini' : 'm² katsayısı';
    return `<div class="kp-satir" onclick="DM.kpIsAc('${esc(x.id)}')"><div><b>${esc(x.musteri)}</b><small>Teslim: ${x.sonGun ? esc(DM.tarihYaz(x.sonGun)) + ' (montaj payı düşülmüş)' : 'tarih yok'} · Tahmini bitiş: ${x.bitis === 'ufuk_disi' ? 'plan ufku dışında' : x.bitis ? esc(DM.tarihYaz(x.bitis)) : '-'}</small>
      <small>Toplam tahmini süre: ${saat(x.toplamDk)} (${tahminKaynak})${x.blokaj ? ' · ⛔ ' + esc(BLOKAJ[x.blokaj] || x.blokaj) : ''}</small></div><span class="dm-etiket ${renk}">${ad}</span></div>`;
  }
  DM.kpHafta = d => { hafta = Math.max(0, hafta + d); ciz(); };

  DM.kpIsAc = function (id) {
    let s = DM.siparis(id) || {}, pl = planlar[id] || {}, x = (sonPlan || hesapla()).isler.find(i => i.id === id); if (!x) return;
    let a = ayarlar();
    DM.pencere('Plan: ' + esc(s.musteri || id), `<div data-v5-form>
      <p style="font-size:12.5px;color:var(--text-muted)">Süreler tahmindir. Gün boş bırakılan istasyon otomatik olarak en erken uygun güne yerleşir.</p>
      <div class="kp-form">${istasyonlar().map(([k, ad]) => `<div class="kp-form-satir"><b>${esc(ad)}</b>
        <label>Gün<input type="date" class="kpGun" data-k="${k}" value="${esc((pl.gunler || {})[k] || '')}" ${ofis() ? '' : 'disabled'}></label>
        <label>Tahmini dk<input type="number" min="0" max="10000" class="kpSure" data-k="${k}" value="${(pl.sureler || {})[k] != null ? pl.sureler[k] : ''}" placeholder="${Math.round((+s.m2 || 3) * (a.dkM2[k] || 0))}" ${patron() ? '' : 'disabled'}></label>
        <small>Şu an: ${x.atama[k] ? esc(DM.tarihYaz(x.atama[k])) : '—'}</small></div>`).join('')}</div>
      <div class="dm-form-grid"><div class="form-group"><label>Bloke nedeni</label><select id="kpBlokaj" ${ofis() ? '' : 'disabled'}>${Object.entries(BLOKAJ).map(([k, ad]) => `<option value="${k}" ${k === (pl.blokaj || '') ? 'selected' : ''}>${esc(ad)}</option>`).join('')}</select></div>
      <div class="form-group"><label>Bloke notu</label><input id="kpBlokajNot" maxlength="200" value="${esc(pl.blokajNot || '')}" ${ofis() ? '' : 'disabled'}></div></div>
      ${patron() ? '' : '<p style="font-size:12px;color:var(--text-muted)">Süre tahminlerini yalnız yönetici/ortak değiştirir.</p>'}</div>`,
      ofis() ? `<button class="btn btn-primary" id="kpKaydetBtn" onclick="DM.kpKaydet('${esc(id)}')">Kaydet</button>` : '');
  };
  DM.kpKaydet = function (id) {
    let gunler = {}, sureler = {};
    document.querySelectorAll('.kpGun').forEach(e => { if (e.value) gunler[e.dataset.k] = e.value; });
    document.querySelectorAll('.kpSure').forEach(e => { if (e.value !== '') sureler[e.dataset.k] = Math.max(0, Math.min(10000, Math.round(+e.value || 0))); });
    // Formda gizli dış istasyonların eski değerleri korunur
    if (disKesim()) DIS.forEach(k => { let e = planlar[id] || {}; if ((e.gunler || {})[k]) gunler[k] = e.gunler[k]; if ((e.sureler || {})[k] != null) sureler[k] = e.sureler[k]; });
    let v = { siparisId: id, gunler, blokaj: DM.deger('kpBlokaj'), blokajNot: DM.deger('kpBlokajNot'), guncelleyen: DM.kullanici(), guncelleme: DM.zaman() };
    if (patron()) v.sureler = sureler;
    // set (merge yok): gün kaldırılınca alandan da kalksın; personelin kaydında süreler aynen korunur
    let eski = planlar[id] || {};
    if (!patron() && eski.sureler) v.sureler = eski.sureler;
    DM5.kilitle('kpKaydetBtn', () => db.collection('kapasite_plan').doc(id).set(v)).then(() => { DM.pencereKapat(true); DM5.bildir('Plan güncellendi.'); }).catch(DM.hata);
  };
  DM.kpAyarAc = function () {
    if (!patron()) return; let a = ayarlar();
    DM.pencere('Kapasite ayarları', `<div data-v5-form><p style="font-size:12.5px;color:var(--text-muted)">Günlük kapasite: istasyonun bir günde ayırabileceği dakika. Katsayı: 1 m² iş için tahmini dakika. Gerçek ölçümler biriktikçe katsayıları düzeltin.</p>
      <label class="dm-kontrol" style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><input type="checkbox" id="kaDis" ${disKesim() ? 'checked' : ''}> Kesim, bantlama ve delik ebatlamacıda yapılıyor (iç kapasiteye katılmaz)</label>
      <table class="dm-tablo"><thead><tr><th>İstasyon</th><th>Günlük dk</th><th>dk / m²</th></tr></thead><tbody>${H.ISTASYONLAR.map(([k, ad]) => `<tr><td>${esc(ad)}</td><td><input type="number" min="0" max="2000" class="kaGun" data-k="${k}" value="${a.gunlukDk[k]}" style="width:80px"></td><td><input type="number" min="0" max="600" class="kaM2" data-k="${k}" value="${a.dkM2[k]}" style="width:70px"></td></tr>`).join('')}</tbody></table>
      <div class="form-group"><label>Montaj payı (teslimden önce bırakılacak iş günü)</label><input id="kaPay" type="number" min="0" max="10" value="${a.montajPayiGun}"></div>
      <div class="form-group"><label>Çalışma günleri</label><div>${['Pzr', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'].map((g, i) => `<label style="margin-right:8px"><input type="checkbox" class="kaGunS" value="${i}" ${a.calismaGunleri.includes(i) ? 'checked' : ''}> ${g}</label>`).join('')}</div></div></div>`,
      `<button class="btn btn-primary" id="kaKaydetBtn" onclick="DM.kpAyarKaydet()">Kaydet</button>`);
  };
  DM.kpAyarKaydet = function () {
    let gunlukDk = {}, dkM2 = {};
    document.querySelectorAll('.kaGun').forEach(e => gunlukDk[e.dataset.k] = Math.max(0, Math.min(2000, +e.value || 0)));
    document.querySelectorAll('.kaM2').forEach(e => dkM2[e.dataset.k] = Math.max(0, Math.min(600, +e.value || 0)));
    let calismaGunleri = [...document.querySelectorAll('.kaGunS:checked')].map(e => +e.value);
    if (!calismaGunleri.length) { alert('En az bir çalışma günü seçin.'); return; }
    DM5.kilitle('kaKaydetBtn', () => db.collection('ayarlar_ic').doc('kapasite').set({ gunlukDk, dkM2, disKesim: document.getElementById('kaDis').checked, calismaGunleri, montajPayiGun: Math.max(0, Math.min(10, +DM.deger('kaPay') || 0)), guncelleyen: DM.kullanici(), guncelleme: DM.zaman() }))
      .then(() => { DM.pencereKapat(true); DM5.bildir('Kapasite ayarları kaydedildi.'); }).catch(DM.hata);
  };

  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => {
    if (!DM.yetkili('yonetici', 'ortak', 'personel')) return [];
    let p = hesapla();
    return p.isler.filter(x => x.risk === 'gecikme' || x.risk === 'bloke').slice(0, 4)
      .map(x => ({ o: x.risk === 'gecikme' ? 1 : 3, h: gorev(x.risk === 'gecikme' ? '⏰' : '⛔', `${x.risk === 'gecikme' ? 'Gecikme riski' : 'Bloke iş'}: ${esc(x.musteri)}`, x.risk === 'bloke' ? esc(BLOKAJ[x.blokaj] || '') : 'Tahmini bitiş teslim gününü aşıyor', `switchTab('kapasiteView', null); DM.kpIsAc('${esc(x.id)}')`) }));
  });

  const css = document.createElement('style');
  css.textContent = `.kp-not{font-size:12.5px;background:#f8fafc;border:1px solid var(--border);border-radius:10px;padding:8px 10px}.kp-baslik{font-size:14.5px;margin:14px 0 6px}
    .kp-doluluk{display:grid;gap:6px}.kp-doluluk>div{display:grid;grid-template-columns:120px 1fr 48px;gap:8px;align-items:center;font-size:13px}
    .kp-bar{height:10px;background:#f1f5f9;border-radius:6px;overflow:hidden}.kp-bar i{display:block;height:100%;background:#15803d}.kp-bar i.sinir{background:#d97706}.kp-bar i.asim{background:#b91c1c}
    .kp-asim{display:flex;flex-wrap:wrap;gap:6px}.dm-etiket.kirmizi{background:#fee2e2;color:#991b1b}.dm-etiket.gri{background:#e5e7eb;color:#374151}
    .kp-satir{display:flex;justify-content:space-between;gap:10px;align-items:center;border:1px solid var(--border);border-radius:12px;padding:10px;margin:6px 0;cursor:pointer;background:#fff}
    .kp-satir>div{display:flex;flex-direction:column;gap:2px;min-width:0}.kp-satir small{color:var(--text-muted);font-size:12px}
    .kp-takvim-kap{overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}.kp-takvim{border-collapse:collapse;font-size:12px;min-width:640px;width:100%}
    .kp-takvim th,.kp-takvim td{border:1px solid var(--border);padding:4px;vertical-align:top;text-align:left}.kp-takvim td{min-width:84px}
    .kp-takvim td.dolu{background:#f0fdf4}.kp-takvim td.sinir{background:#fffbeb}.kp-takvim td.asim{background:#fef2f2}.kp-takvim small{display:block;color:var(--text-muted)}
    .kp-is{display:block;width:100%;margin-top:3px;font-size:11.5px;padding:4px;border-radius:6px;border:1px solid var(--border);background:#fff;text-align:left;min-height:32px}
    .kp-form{display:flex;flex-direction:column;gap:6px}.kp-form-satir{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;align-items:end;border-bottom:1px solid var(--border);padding-bottom:6px}
    .kp-form-satir b{grid-column:1/-1;font-size:13px}.kp-form-satir label{display:flex;flex-direction:column;font-size:11.5px}.kp-form-satir input{min-height:40px;min-width:0}
    @media (max-width:600px){.kp-doluluk>div{grid-template-columns:96px 1fr 44px}.kp-form-satir{grid-template-columns:1fr 1fr}.kp-form-satir small{grid-column:1/-1}}`;
  document.head.appendChild(css);

  DM.siparisDinle(() => { sonPlan = null; let v = document.getElementById('kapasiteView'); if (v && v.classList.contains('active')) ciz(); });
  DM.modul({
    id: 'kapasiteView', baslik: 'Kapasite ve Gecikme Riski', kisa: 'Kapasite', sonra: 'parcaView',
    ikon: 'M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">📊 Kapasite ve Gecikme Riski</h2></div><div id="kpGovde"></div></div>`,
    baslat, ac: ciz
  });
})();
