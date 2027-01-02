// ============================================================================
// Doğançay Mobilya – v2 Güvenlik: denetim kaydı (audit log) ve yedekleme
// panel.html'deki ana betikten SONRA yüklenir; db, auth, aktifRol, esc, tl globallerini kullanır.
// ============================================================================
(function () {
  'use strict';
  const fsNs = firebase.firestore;
  const HARIC = ['denetim_kaydi'];

  function koleksiyonAdi(ref) { return ref && ref.parent ? ref.parent.id : ''; }
  function ozetle(islem, veri) {
    if (islem === 'sil' || !veri || typeof veri !== 'object') return '';
    let anahtarlar = Object.keys(veri).filter(k => k !== 'timestamp' && k !== 'zaman');
    let parca = anahtarlar.slice(0, 12).join(', ');
    if (typeof veri.durum === 'string') parca = 'durum → ' + veri.durum + (anahtarlar.length > 1 ? ' · ' + parca : '');
    return parca.slice(0, 300);
  }
  // Tek kayıt. Kurallar: yalnız ekip, yalnız kendi e-postasıyla, sunucu saatiyle; silinemez.
  function yaz(islem, ref, veri) {
    try {
      if (typeof aktifRol === 'undefined' || !aktifRol || !auth.currentUser || !auth.currentUser.email) return;
      let kol = koleksiyonAdi(ref);
      if (!kol || HARIC.includes(kol)) return;
      orjinal.add.call(db.collection('denetim_kaydi'), {
        kullanici: auth.currentUser.email.toLowerCase(), rol: aktifRol, zaman: fsNs.FieldValue.serverTimestamp(),
        islem, koleksiyon: kol, belge: ref.id || '', ozet: ozetle(islem, veri)
      }).catch(() => {});
    } catch (e) { /* denetim kaydı ana işlemi asla bozmaz */ }
  }
  window.denetimKaydiYaz = yaz;

  // Firestore yazma yöntemlerini sar: başarılı her yazmadan sonra denetim kaydı düşülür.
  const DR = fsNs.DocumentReference.prototype, CR = fsNs.CollectionReference.prototype;
  const WB = fsNs.WriteBatch.prototype, TR = fsNs.Transaction.prototype, FS = fsNs.Firestore.prototype;
  const orjinal = {
    set: DR.set, update: DR.update, delete: DR.delete, add: CR.add,
    bSet: WB.set, bUpdate: WB.update, bDelete: WB.delete, bCommit: WB.commit,
    tSet: TR.set, tUpdate: TR.update, tDelete: TR.delete, runTx: FS.runTransaction
  };
  DR.set = function (veri, sec) { return orjinal.set.call(this, veri, sec).then(r => { yaz(sec && sec.merge ? 'güncelle' : 'kaydet', this, veri); return r; }); };
  DR.update = function (...a) { return orjinal.update.apply(this, a).then(r => { yaz('güncelle', this, typeof a[0] === 'object' ? a[0] : null); return r; }); };
  DR.delete = function () { return orjinal.delete.call(this).then(r => { yaz('sil', this); return r; }); };
  CR.add = function (veri) { return orjinal.add.call(this, veri).then(ref => { yaz('ekle', ref, veri); return ref; }); };

  WB.set = function (ref, veri, sec) { (this.__dm = this.__dm || []).push(['kaydet', ref, veri]); return orjinal.bSet.call(this, ref, veri, sec); };
  WB.update = function (ref, ...a) { (this.__dm = this.__dm || []).push(['güncelle', ref, a[0]]); return orjinal.bUpdate.call(this, ref, ...a); };
  WB.delete = function (ref) { (this.__dm = this.__dm || []).push(['sil', ref, null]); return orjinal.bDelete.call(this, ref); };
  WB.commit = function () { let l = this.__dm || []; return orjinal.bCommit.call(this).then(r => { l.forEach(x => yaz(x[0], x[1], x[2])); return r; }); };

  let txListe = null;
  TR.set = function (ref, veri, sec) { if (txListe) txListe.push(['kaydet', ref, veri]); return orjinal.tSet.call(this, ref, veri, sec); };
  TR.update = function (ref, ...a) { if (txListe) txListe.push(['güncelle', ref, a[0]]); return orjinal.tUpdate.call(this, ref, ...a); };
  TR.delete = function (ref) { if (txListe) txListe.push(['sil', ref, null]); return orjinal.tDelete.call(this, ref); };
  FS.runTransaction = function (fn, ...a) {
    let son = [];
    return orjinal.runTx.call(this, tx => { txListe = []; son = txListe; let p = fn(tx); return Promise.resolve(p).finally(() => { txListe = null; }); }, ...a)
      .then(r => { son.forEach(x => yaz(x[0], x[1], x[2])); return r; });
  };

  // ------------------------------------------------------------------ Denetim kaydı ekranı (yönetici)
  let dinleyici = null;
  window.denetimKaydiniDinle = function () {
    if (dinleyici || aktifRol !== 'yonetici') return;
    dinleyici = db.collection('denetim_kaydi').orderBy('zaman', 'desc').limit(150).onSnapshot(snap => {
      let kutu = document.getElementById('denetimListe');
      if (!kutu) return;
      let satirlar = [];
      snap.forEach(d => {
        let x = d.data();
        let t = x.zaman && x.zaman.toDate ? x.zaman.toDate().toLocaleString('tr-TR') : '…';
        satirlar.push(`<div class="gd-satir" style="cursor:default"><div class="sol"><b>${esc(x.islem)} · ${esc(x.koleksiyon)}</b><span>${esc(x.kullanici)} (${esc(x.rol)})${x.ozet ? ' · ' + esc(x.ozet) : ''}</span></div><div class="sag" style="color:var(--text-muted)">${esc(t)}<br><small>${esc(x.belge)}</small></div></div>`);
      });
      kutu.innerHTML = satirlar.join('') || '<div class="gd-bos">Henüz kayıt yok.</div>';
    }, err => {
      let kutu = document.getElementById('denetimListe');
      if (kutu) kutu.innerHTML = '<div class="gd-bos">Denetim kaydı okunamadı: ' + esc(err.message) + '</div>';
    });
  };

  // ------------------------------------------------------------------ Yedek indirme (yönetici)
  // docs/firestore.rules içindeki her koleksiyon burada da olmalı; yalnız geçici kilit sure_kilit yedeklenmez (tests/e2e/v8-acilis.test.js denetler).
  const YEDEK_KOLEKSIYONLARI = ['ortak_teklifler', 'musteriler', 'adaylar', 'giderler', 'teklif_maliyet', 'gercek_maliyet', 'stok', 'stok_hareket', 'tedarikciler',
    'satin_alma', 'tedarikci_odemeleri', 'montajlar', 'kalite', 'servis_kayitlari', 'proje_dosyalari', 'tasarim_onaylari', 'reviews',
    'kullanicilar', 'ayarlar', 'ayarlar_gizli', 'ayarlar_ic', 'talepler', 'teklif_takip', 'memnuniyet', 'is_ortaklari', 'randevular',
    'projeler', 'projeler_ic', 'modul_kayitlari', 'is_sureleri', 'uretim_hatalari', 'hata_maliyet', 'parca_takip',
    'olcu_surumleri', 'olcu_onaylari', 'kesifler', 'parca_sablonlari', 'bom', 'ek_isler', 'ek_is_maliyet', 'ek_is_onaylari', 'uretim_kontrol',
    'fiyat_gecmisi', 'denetim_kaydi', 'fiyat_kurali_gecmis', 'fiyat_onaylari', 'fiyat_onay_maliyet', 'fiyat_onay_gecmisi',
    'teklif_alternatifleri', 'alternatif_maliyet', 'teklif_surumleri', 'teklif_sunumlari', 'sunum_secimleri', 'malzeme_katalogu',
    'malzeme_secimleri', 'secim_gecmisi', 'secim_sayfalari', 'saha_is_emirleri', 'saha_bildirimleri', 'parca_hareketleri', 'kapasite_plan',
    'nakit_plan'];
  function duzle(v) {
    if (v && typeof v.toDate === 'function') return { __zaman: v.toDate().toISOString() };
    if (Array.isArray(v)) return v.map(duzle);
    if (v && typeof v === 'object') { let o = {}; for (let k in v) o[k] = duzle(v[k]); return o; }
    return v;
  }
  window.yedekIndir = async function () {
    if (aktifRol !== 'yonetici') { alert('Yedeği yalnız yönetici indirebilir.'); return; }
    let durum = document.getElementById('yedekDurum');
    let yedek = { olusturma: new Date().toISOString(), kaynak: 'Doğançay Mobilya paneli', koleksiyonlar: {} };
    let toplam = 0, okunamayan = [];
    for (let k of YEDEK_KOLEKSIYONLARI) {
      if (durum) durum.innerText = k + ' okunuyor…';
      try {
        let snap = await db.collection(k).get();
        yedek.koleksiyonlar[k] = {};
        snap.forEach(d => { yedek.koleksiyonlar[k][d.id] = duzle(d.data()); toplam++; });
      } catch (e) { yedek.koleksiyonlar[k] = { __hata: e.message }; okunamayan.push(k); }
    }
    let blob = new Blob([JSON.stringify(yedek, null, 1)], { type: 'application/json' });
    let a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'dogancay-yedek-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    if (durum) durum.innerText = toplam + ' kayıt indirildi. Dosyayı güvenli bir yerde saklayın; müşteri bilgileri içerir.' + (okunamayan.length ? ' DİKKAT, okunamayan bölümler: ' + okunamayan.join(', ') : '');
    yaz('yedek', db.collection('ayarlar_ic').doc('yedek'), { toplam });
  };
})();
