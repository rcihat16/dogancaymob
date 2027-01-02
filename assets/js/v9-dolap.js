// ============================================================================
// V9 – Dolap Sihirbazı (dolap.html) ile panel arasındaki köprü.
// Sihirbaz ayrı ve hafif bir sayfadır; işleri aynı tarayıcının localStorage'ında tutar (dolap_isler, dolap_fiyat).
// Bu ekran: sihirbazı açar, kayıtlı işin parçalarını siparişin ölçü listesine (bom/{siparisId}) ekler, alış fiyatlarını sihirbaza kopyalar.
// ============================================================================
(function () {
  'use strict';
  const oku = (k, y) => { try { return JSON.parse(localStorage.getItem(k)) || y; } catch (e) { return y; } };
  const isler = () => { let k = oku('dolap_isler', {}).isler || {}; return Object.keys(k).map(id => Object.assign({ id }, k[id])).filter(i => Array.isArray(i.dolaplar) && i.dolaplar.length); };
  const patron = () => DM.yetkili('yonetici', 'ortak');
  const ESLEME = { tabaka_govde: ['tabaka_govde'], tabaka_kapak: ['tabaka_mdfkapak'], tabaka_lake: ['tabaka_lake'], tabaka_ark: ['tabaka_ark8', 'tabaka_ark4'], kesim: ['kesim_tabaka'], bant_mt: ['bant_mt'], mentese: ['mentese_samet'], ray: ['ray_tele'], kulp: ['kulp_adet'], montaj: ['montaj_is'], nakliye: ['nakliye_is'] };

  function ac() {
    let k = document.getElementById('dolapGovde'); if (!k) return;
    let l = isler(), sip = DM.siparisSecenekleri(s => { let r = durumBilgi(s.durum).sira; return r >= 3 && r <= 9 && !s.iptal; });
    let secIs = (document.getElementById('dsIs') || {}).value, secSip = (document.getElementById('dsSiparis') || {}).value;
    k.innerHTML = `<a class="btn btn-primary" href="dolap.html" target="_blank" rel="noopener">Dolap Sihirbazını aç</a>
      <h3 style="font-size:16px;margin:22px 0 6px">Kesim listesini siparişe ekle</h3>
      ${!l.length ? '<div class="dm-bos">Bu bilgisayarda sihirbazda kayıtlı iş yok. Sihirbazı hangi bilgisayarda kullandıysanız paneli de orada açın.</div>' : !sip ? '<div class="dm-bos">Ölçü aşamasında ya da üretimde sipariş yok.</div>' : `<div class="dm-form-grid"><div class="form-group"><label for="dsIs">Sihirbazdaki iş</label><select id="dsIs">${l.map(i => `<option value="${esc(i.id)}">${esc(i.ad)} (${esc(i.kod)}) · ${i.dolaplar.length} dolap</option>`).join('')}</select></div>
        <div class="form-group"><label for="dsSiparis">Sipariş</label><select id="dsSiparis">${sip}</select></div></div><button class="btn btn-primary" id="dsEkle">Ölçü listesine ekle</button>`}
      ${patron() ? `<h3 style="font-size:16px;margin:22px 0 6px">Alış fiyatları</h3><p style="font-size:13px;color:var(--text-muted);margin:0 0 8px">Ayarlar ekranındaki maliyet kalemlerini sihirbaza kopyalar. Fiyatlar bu bilgisayarın tarayıcısında kalır ve sihirbazı açan herkes görür.</p><button class="btn dm-ikincil" id="dsFiyat">Fiyatları sihirbaza kopyala</button>` : ''}`;
    [['dsIs', secIs], ['dsSiparis', secSip]].forEach(([i, v]) => { let e = document.getElementById(i); if (e && v && [...e.options].some(o => o.value === v)) e.value = v; });
    let b = document.getElementById('dsEkle'), f = document.getElementById('dsFiyat'); if (b) b.onclick = ekle; if (f) f.onclick = fiyatKopyala;
  }
  // Sihirbaz parçası → bom satırı
  DM.dolapSatirlari = r => r.parcalar.map(p => ({ dolap: p.dolap, bilesen: p.bilesen, ad: p.ad, en: p.en, boy: p.boy, adet: p.adet, kalinlik: p.kalinlik, malzeme: p.malzeme, bant: p.bant, damar: p.damar ? 'boy' : '' }));
  function ekle() {
    let i = isler().find(x => x.id === DM.deger('dsIs')), id = DM.deger('dsSiparis'), s = DM.siparis(id); if (!i || !s) return;
    let r = DS.hesapla(i, oku('dolap_ayar', {}));
    if (r.hatali) { alert('Bu işte ölçü hatası var, önce sihirbazda düzeltin:\n' + r.uyarilar.filter(u => u.tur === 'hata').map(u => u.metin).join('\n')); return; }
    let eski = DM.bomKayit(id) || {}, l = eski.parcalar || [], yeni = DM.dolapSatirlari(r), adlar = new Set(l.map(p => p.dolap)), ayni = [...new Set(yeni.map(p => p.dolap))].filter(a => adlar.has(a));
    // aynı adlı dolap zaten varsa iki kez eklenmesin: yenisi eskisinin yerine geçer
    if (ayni.length && !confirm(`Bu siparişte şu dolaplar zaten var: ${ayni.join(', ')}. Yenileri eskilerinin yerine geçsin mi?`)) return;
    let parcalar = l.filter(p => !ayni.includes(p.dolap)).concat(yeni);
    DM.bomTaslakBirak(id);
    DM5.kilitle('dsEkle', () => db.collection('bom').doc(id).set({ parcalar, donanim: eski.donanim || [], siparisId: id, kaynak: 'elle', guncelleme: DM.zaman(), guncelleyen: DM.kullanici() }))
      .then(() => { DM5.bildir(`${yeni.reduce((t, p) => t + p.adet, 0)} parça eklendi.`); DM.siparisDosyasiAc(id, 'ebat'); }).catch(DM.hata);
  }
  function fiyatKopyala() {
    if (!patron()) return;
    let km = maliyetKalemleri(), f = oku('dolap_fiyat', {}), n = 0;
    Object.keys(ESLEME).forEach(k => { let a = ESLEME[k].find(x => typeof km[x] === 'number'); if (a) { f[k] = km[a]; n++; } });
    if (typeof km.boya_m2 === 'number' || typeof km.cnc_m2 === 'number') { f.boya_m2 = (km.boya_m2 || 0) + (km.cnc_m2 || 0); n++; }
    if (!n) { alert('Ayarlar ekranında henüz maliyet kalemi girilmemiş. Fiyatları sihirbazın Maliyet sekmesine de yazabilirsiniz.'); return; }
    localStorage.setItem('dolap_fiyat', JSON.stringify(f)); DM5.bildir(`${n} fiyat sihirbaza kopyalandı.`);
  }
  window.addEventListener('focus', () => { let v = document.getElementById('dolapView'); if (v && v.classList.contains('active')) ac(); });
  DM.modul({
    id: 'dolapView', baslik: 'Dolap Sihirbazı', kisa: 'Dolap', sonra: 'hizliTeklifView',
    ikon: 'M4 2h16a1 1 0 011 1v17h-1v2h-2v-2H6v2H4v-2H3V3a1 1 0 011-1zm1 2v14h6V4H5zm8 0v14h6V4h-6zM9 10h1v3H9v-3zm5 0h1v3h-1v-3z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye'],
    html: '<div class="card"><div class="card-header"><h2 class="card-title">Dolap Sihirbazı</h2></div><p style="font-size:13px;color:var(--text-muted);margin:0 0 12px">Dolapları çizin, kesim listesini ve maliyeti alın. Ayrı ve hafif bir sayfadır.</p><div id="dolapGovde"></div></div>',
    baslat() { }, ac
  });
})();
