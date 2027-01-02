// ============================================================================
// V7 – Elle sipariş (çizim ve hesap Adeko'da yapılır)
// Akış: ölçü alındı → Adeko'da çizim → müşteri onayı → fiyat → ölçü listesi / ebatlamacı.
// ortak_teklifler kaydını ölçü hesabı olmadan açar; inputState.elle işaretli kayıt bu formda düzenlenir.
// Açıklama (detaylar) müşterinin takip sayfasında ve teklif çıktısında görünür.
// ============================================================================
(function () {
  'use strict';
  const H = window.DMH7;
  const ofis = () => DM.yetkili('yonetici', 'ortak', 'personel'), patron = () => DM.yetkili('yonetici', 'ortak');
  const TURLER = [['mutfak', 'Mutfak'], ['gardırop', 'Gardırop'], ['vestiyer', 'Vestiyer'], ['banyo', 'Banyo'], ['udolap', 'U dolap'], ['ozel', 'Diğer']];
  const para = n => n.toLocaleString('tr-TR') + ' ₺';
  const bos = () => ({ id: null, ad: '', tel: '', tur: 'mutfak', detay: '', teslim: '', durum: 'Ölçü Alındı', ilkDurum: '', fiyat: '', alinan: '', yontem: '', odenen: 0, odemeVar: false });
  let f = bos(), sonKayit = null;

  // Kesime verme aşamasını (kesin sipariş) yalnız yönetici ve ortak seçer; kural personelden fiyat onayı ister.
  function asamalar() {
    let l = H.ELLE_ASAMALAR.filter(a => patron() || !durumOnayli(a[0]));
    return f.ilkDurum && !l.some(a => a[0] === f.ilkDurum) ? [[f.ilkDurum, f.ilkDurum]].concat(l) : l;
  }
  const cip = (tur, v, ad, sec) => `<button type="button" class="eb-cip ${sec ? 'secili' : ''}" aria-pressed="${!!sec}" data-es="${tur}" data-v="${esc(v)}">${esc(ad)}</button>`;
  const alan = (id, k, ad, ek) => `<label>${ad}<input id="${id}" data-f="${k}" value="${esc(f[k])}" ${ek || ''}></label>`;
  function ciz() {
    let k = document.getElementById('esGovde'); if (!k) return;
    let adlar = [...new Set(siparisSnapshot ? siparisleriListele().map(s => s.musteri).filter(Boolean) : [])];
    k.innerHTML = `${sonKayit ? sonucHtml() : ''}<div class="eb-form" id="esForm">
      ${f.id ? `<div class="es-bant">✏️ <b>${esc(f.ad)}</b> siparişini düzenliyorsunuz.</div>` : ''}
      <div class="eb-baslik">1. Müşteri</div><div class="es-izgara">${alan('esAd', 'ad', 'Ad soyad', 'maxlength="80" list="esMusteriler" autocomplete="off"')}${alan('esTel', 'tel', 'Telefon', 'type="tel" maxlength="20"')}</div>
      <datalist id="esMusteriler">${adlar.map(a => `<option value="${esc(a)}">`).join('')}</datalist>
      <div class="eb-baslik">2. Ne yapılacak?</div><div class="eb-cipler">${TURLER.map(x => cip('tur', x[0], x[1], x[0] === f.tur)).join('')}</div>
      <label class="es-tam">İşin açıklaması <small>(müşteri de görür)</small><textarea id="esDetay" data-f="detay" rows="3" maxlength="1000" placeholder="Örn: L mutfak, beyaz lake kapak, 4 çekmece, tezgah müşteriden">${esc(f.detay)}</textarea></label>
      <div class="eb-baslik">3. İş hangi aşamada?</div><div class="eb-cipler">${asamalar().map(a => cip('durum', a[0], a[1], a[0] === f.durum)).join('')}</div>
      <div class="eb-baslik">4. Hesap</div><div class="es-izgara">${alan('esFiyat', 'fiyat', 'Toplam fiyat (₺)', 'inputmode="decimal" autocomplete="off" placeholder="Belli değilse boş bırakın"')}
        ${f.odemeVar ? `<div class="es-odenen">Alınan para<b>${para(f.odenen)}</b><button type="button" class="aj-btn" onclick="openPaymentModal('${esc(f.id)}')">Ödemeler</button></div>`
          : `${alan('esAlinan', 'alinan', 'Alınan kaparo (₺)', 'inputmode="decimal" autocomplete="off" placeholder="Yoksa boş bırakın"')}<label>Ödeme şekli<select id="esYontem" data-f="yontem">${[...document.querySelectorAll('#payModalYontem option')].map(o => `<option value="${esc(o.value)}" ${o.value === f.yontem ? 'selected' : ''}>${esc(o.value || 'Seçilmedi')}</option>`).join('')}</select></label>`}
        ${alan('esTeslim', 'teslim', 'Teslim tarihi', 'type="date"')}</div>
      <p class="es-kalan" id="esKalan" aria-live="polite"></p>
      <div class="crm-aksiyon"><button type="button" class="koyu" id="esKaydet" data-es="kaydet">${f.id ? 'Değişikliği kaydet' : 'Siparişi kaydet'}</button>${f.id ? '<button type="button" data-es="yeni">Vazgeç</button>' : ''}</div></div>`;
    kalanYaz();
  }
  function sonucHtml() {
    return `<div class="es-tamam" id="esSonuc">✅ <b>${esc(sonKayit.ad)}</b> kaydedildi.<div class="crm-aksiyon"><button type="button" class="koyu" onclick="DM.siparisDosyasiAc('${esc(sonKayit.id)}','ebat')">📐 Ölçü listesini yaz</button>
      <button type="button" onclick="DM.siparisDosyasiAc('${esc(sonKayit.id)}')">📁 Sipariş dosyası</button><button type="button" onclick="teklifDuzenle('${esc(sonKayit.id)}')">✏️ Düzenle</button></div></div>`;
  }
  const alinan = () => f.odemeVar ? f.odenen : H.paraOku(f.alinan);
  function kalanYaz() {
    let k = document.getElementById('esKalan'), t = H.paraOku(f.fiyat), a = alinan(); if (!k) return;
    k.textContent = isNaN(t) || isNaN(a) ? 'Tutarı rakamla yazın. Örnek: 125.000' : t ? `Toplam ${para(t)} · Alınan ${para(a)} · Kalan ${para(t - a)}` : '';
  }

  function kaydet() {
    if (!ofis()) { alert('Sipariş kaydetme yetkiniz yok.'); return; }
    let hata = H.elleSiparisHatasi(f, alinan(), durumOnayli(f.durum));
    if (!hata && !f.odemeVar && alinan() > 0 && !f.yontem) hata = 'Kaparonun nasıl alındığını seçin (nakit, havale…).';
    if (hata) { alert(hata); return; }
    let g = Object.assign({}, f), fiyat = H.paraOku(g.fiyat), yeniPara = g.odemeVar ? 0 : H.paraOku(g.alinan), ad = g.ad.trim();
    let ortak = { musteri: ad, telefon: g.tel.trim(), mobilyaTuru: g.tur, detaylar: g.detay.trim() || TUR_ADLARI[g.tur], tahminiTeslimat: g.teslim,
      toplamNum: fiyat, toplam: para(fiyat), inputState: { elle: { surum: 1 } } };
    let odeme = yeniPara > 0 ? [Object.assign({ tutar: yeniPara, aciklama: 'İlk Kaparo', tarih: new Date().toLocaleDateString('tr-TR') }, g.yontem ? { yontem: g.yontem } : {})] : [];
    let hesap = (odemeler) => { let a = odemeler.reduce((t, o) => t + (parseFloat(o.tutar) || 0), 0); return { odemeler, kaparoNum: a, kaparo: para(a), kalanNum: fiyat - a, kalan: para(fiyat - a) }; };
    let ref = g.id ? db.collection('ortak_teklifler').doc(g.id) : db.collection('ortak_teklifler').doc();
    DM5.kilitle('esKaydet', () => g.id
      ? db.runTransaction(tr => tr.get(ref).then(d => {
          if (!d.exists) throw new Error('Sipariş bulunamadı.');
          let x = d.data(), eski = siparisOdemeleri(x);
          if (eski.length && odeme.length) throw new Error('Bu siparişe bu arada ödeme eklenmiş. Siparişi yeniden açın.');
          tr.update(ref, Object.assign({}, ortak, hesap(eski.concat(odeme)), g.durum !== g.ilkDurum ? durumVerisi(g.durum) : {}));
        }))
      : ref.set(Object.assign({}, ortak, hesap(odeme), { personel: document.getElementById('profileName').innerText || '', durum: g.durum,
          durumGecmisi: [{ durum: g.durum, tarih: new Date().toISOString(), kim: DM.kullanici() }], tarih: new Date().toLocaleDateString('tr-TR'), timestamp: DM.zaman() }))
    ).then(() => {
      let aday = document.getElementById('customerName');   // aday ekranından başlayan kayıt yalnız aynı müşteriyse bağlanır
      if (!g.id && DM.bekleyenAday && aday && aday.value.trim() === ad && DM.teklifKaydedildi) DM.teklifKaydedildi(ref.id);
      sonKayit = { id: ref.id, ad }; f = bos(); ciz();
      DM5.bildir(g.id ? 'Sipariş güncellendi.' : 'Sipariş kaydedildi.');
      document.getElementById('esSonuc').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }).catch(e => e && e.code === 'permission-denied' ? alert('Kaydedilemedi. Kesinleşmiş siparişin fiyatını yalnız yönetici ya da ortak düşürebilir.') : DM.hata(e));
  }

  DM.elleSiparisAc = function (id) {
    return db.collection('ortak_teklifler').doc(id).get().then(d => {
      if (!d.exists) { alert('Sipariş bulunamadı.'); return; }
      let x = d.data(), o = siparisOdemeleri(x);
      f = Object.assign(bos(), { id, ad: x.musteri || '', tel: x.telefon || '', tur: x.mobilyaTuru || 'ozel', detay: x.detaylar === TUR_ADLARI[x.mobilyaTuru] ? '' : x.detaylar || '', teslim: x.tahminiTeslimat || '',
        durum: x.durum, ilkDurum: x.durum, fiyat: x.toplamNum ? x.toplamNum.toLocaleString('tr-TR') : '', odemeVar: o.length > 0, odenen: o.reduce((t, y) => t + (parseFloat(y.tutar) || 0), 0) });
      sonKayit = null; DM.pencereKapat(); switchTab('elleSiparisView', null); window.scrollTo(0, 0);
    }).catch(DM.hata);
  };
  const eskiDuzenle = window.teklifDuzenle;
  window.teklifDuzenle = function (id) {
    let s = DM.siparis(id);
    if (s && s.inputState && s.inputState.elle && ofis()) {
      // Kilitli iş (müşteri onaylı ya da kesimde): personel ek iş ekranına gider, yönetici ve ortak onaylayarak düzenler
      if (!DM.tasarimKilitli || !DM.tasarimKilitli(s)) return DM.elleSiparisAc(id);
      if (patron()) return confirm('Bu işin tasarımı onaylanmış ya da iş kesime verilmiş. Yine de düzenlensin mi?') ? DM.elleSiparisAc(id) : undefined;
    }
    return eskiDuzenle.apply(this, arguments);
  };

  function bagla() {
    let k = document.getElementById('esGovde');
    k.addEventListener('click', e => {
      let b = e.target.closest('[data-es]'); if (!b || b.disabled) return;
      if (b.dataset.es === 'kaydet') return kaydet();
      if (b.dataset.es === 'yeni') f = bos(); else f[b.dataset.es] = b.dataset.v;
      ciz();
    });
    k.addEventListener('input', e => { let a = e.target.dataset.f; if (a) { f[a] = e.target.value; kalanYaz(); } });
    // Kayıtlı müşteri seçilince telefonu gelir
    k.addEventListener('change', e => {
      if (e.target.id !== 'esAd' || f.tel || !siparisSnapshot) return;
      let s = siparisleriListele().find(x => x.telefon && x.musteri === f.ad.trim()); if (s) { f.tel = s.telefon; document.getElementById('esTel').value = f.tel; }
    });
    ['#takipView .card-header', '#ebatView .card-header'].forEach(s => {
      let h = document.querySelector(s); if (!h) return;
      let b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-primary es-kisayol'; b.textContent = '+ Elle sipariş yaz';
      b.onclick = () => { f = bos(); sonKayit = null; switchTab('elleSiparisView', null); }; h.appendChild(b);
    });
  }

  const css = document.createElement('style');
  css.textContent = `.es-izgara{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}#esForm label{display:flex;flex-direction:column;gap:4px;font-size:13px;min-width:0}#esForm .es-tam{display:block;margin-top:10px}#esForm label small{color:var(--text-muted)}
    #esForm input,#esForm select,#esForm textarea{min-height:48px;font-size:17px;padding:0 12px;border:1px solid #cfcbc0;border-radius:10px;background:#fff;color:#202326;width:100%;box-sizing:border-box;font-family:inherit}#esForm textarea{padding:10px 12px;resize:vertical;margin-top:4px}
    .es-odenen{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;font-size:13px}.es-odenen b{font-size:17px}.es-kalan{font-size:15px;font-weight:600;margin:12px 0;min-height:1.4em}
    .es-tamam,.es-bant{padding:12px;border-radius:12px;font-size:14.5px;margin-bottom:10px;background:#f0fdf4;border:1px solid #86efac}.es-bant{background:#f3efe6;border-color:#cfcbc0}
    @media (max-width:600px){.es-izgara{grid-template-columns:1fr}}`;
  document.head.appendChild(css);

  DM.modul({
    id: 'elleSiparisView', baslik: 'Elle Sipariş Yaz', kisa: 'Sipariş yaz', sonra: 'teklifView',
    ikon: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
    roller: ['yonetici', 'ortak', 'personel'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">Elle Sipariş Yaz</h2></div><p style="font-size:13px;color:var(--text-muted);margin:0 0 8px">Çizimi ve hesabı Adeko'da yaptığınız işleri buradan açın. Fiyat belli olunca siparişi düzenleyip ekleyebilirsiniz.</p><div id="esGovde"></div></div>`,
    baslat: bagla, ac: ciz
  });
})();
