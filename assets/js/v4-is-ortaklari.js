// ============================================================================
// V4 – İş ortaklığı (mimar, iç mimar, emlakçı, tadilat ve inşaat firmaları)
// is_ortaklari/{refKod}: firma, ad, tur, telefon, eposta, semt, notlar, gorusmeler[{tarih, not, kim}],
//   sonrakiTakip (ISO gün), sonrakiAdim, aktif, olusturma, olusturan
// Belge kimliği referans kodudur (örn. MIMAB12) → kod tekrarı olmaz.
// Ortağın müşteri adayları: adaylar.isOrtagiId. Kataloğundan gelen talepler (katalog.html?ref=KOD) otomatik bağlanır.
// ============================================================================
(function () {
  'use strict';
  let ortaklar = [];
  let dinleyici = null;
  let secili = null;

  function baslat() {
    if (dinleyici) return;
    dinleyici = db.collection('is_ortaklari').onSnapshot(sn => {
      ortaklar = []; sn.forEach(d => ortaklar.push({ id: d.id, ...d.data() }));
      ortaklar.sort((a, b) => String(a.firma || a.ad).localeCompare(String(b.firma || b.ad), 'tr'));
      ciz(); if (DM.kontrolYenile) DM.kontrolYenile();
    }, e => console.warn('İş ortakları okunamadı:', e.message));
  }
  DM.isOrtaklari = () => ortaklar;
  DM.isOrtagi = id => ortaklar.find(o => o.id === id) || null;

  const siteKoku = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  DM.katalogLinki = kod => siteKoku() + 'projeler.html?ref=' + encodeURIComponent(kod);
  function performans(o) { return DMH.ortakPerformans(o.id, DM.adaylar ? DM.adaylar() : [], typeof siparisleriListele === 'function' && siparisSnapshot ? siparisleriListele() : []); }

  function ciz() {
    let k = document.getElementById('ioListe'); if (!k) return;
    let ara = DMH.trKucuk(DM.deger('ioAra')), tur = DM.deger('ioTur');
    let bugun = DM.bugunIso();
    let liste = ortaklar.filter(o => (!tur || o.tur === tur) && (!ara || DMH.trKucuk([o.firma, o.ad, o.telefon, o.id, o.semt].join(' ')).includes(ara)));
    let top = { aday: 0, kaz: 0, tutar: 0 };
    k.innerHTML = liste.map(o => {
      let p = performans(o); top.aday += p.aday; top.kaz += p.kazanilan; top.tutar += p.tutar;
      let gec = o.sonrakiTakip && o.sonrakiTakip <= bugun;
      return `<tr onclick="DM.ortakAc('${esc(o.id)}')" style="cursor:pointer"><td><b>${esc(o.firma || o.ad)}</b>${o.aktif === false ? ' <span class="dm-etiket">pasif</span>' : ''}<br><small style="color:var(--text-muted)">${esc(o.tur || '')}${o.firma && o.ad ? ' · ' + esc(o.ad) : ''} · <code>${esc(o.id)}</code></small>
        ${o.sonrakiTakip ? `<br><small class="${gec ? 'gecikti' : ''}" style="${gec ? 'color:#b45309' : 'color:var(--text-muted)'}">📌 ${esc(o.sonrakiAdim || 'Takip')} · ${DM.tarihYaz(o.sonrakiTakip)}</small>` : ''}</td>
        <td class="sag">${p.aday}</td><td class="sag">${p.kazanilan}</td><td class="sag">${p.donusum == null ? '-' : p.donusum + '%'}</td><td class="sag">${tl(p.tutar)}</td></tr>`;
    }).join('') || '<tr><td colspan="5" class="dm-bos">Henüz iş ortağı yok. "+ Yeni iş ortağı" ile ekleyin.</td></tr>';
    document.getElementById('ioOzet').innerHTML = `<span>İş ortağı: <b>${ortaklar.filter(o => o.aktif !== false).length}</b></span><span>Gönderilen aday: <b>${top.aday}</b></span><span>Kazanılan: <b>${top.kaz}</b></span><span>Proje tutarı: <b>${tl(top.tutar)}</b></span>`;
  }

  DM.ortakAc = function (id) {
    let o = id ? ortaklar.find(x => x.id === id) : null;
    secili = id;
    let yeni = !o; o = o || { tur: 'Mimar', aktif: true };
    let p = yeni ? null : performans(o);
    let adaylar = yeni ? [] : (DM.adaylar ? DM.adaylar() : []).filter(a => a.isOrtagiId === o.id);
    let gor = (o.gorusmeler || []).slice().reverse().map(g => `<div class="mk-dokum"><span>${esc(g.not)} <small>${esc(g.kim || '')}</small></span><b style="font-weight:500">${esc(g.tarih || '')}</b></div>`).join('');
    let link = yeni ? '' : DM.katalogLinki(o.id);
    let wa = yeni ? '' : waNumara(o.telefon);
    let mesaj = yeni ? '' : `Merhaba ${o.ad || ''}, Doğançay Mobilya'dan yazıyoruz. Müşterilerinizle paylaşabileceğiniz proje kataloğumuz: ${link} Bu bağlantıdan gelen teklif talepleri sizin referansınızla kaydedilir.`;
    DM.pencere(yeni ? 'Yeni iş ortağı' : 'İş ortağı: ' + esc(o.firma || o.ad), `
      <div class="dm-form-grid">
        <div class="form-group"><label>Firma adı</label><input id="ioFirma" maxlength="100" value="${esc(o.firma || '')}"></div>
        <div class="form-group"><label>Yetkili kişi</label><input id="ioAd" maxlength="80" value="${esc(o.ad || '')}"></div>
        <div class="form-group"><label>Tür</label><select id="ioTurSec">${DMH.ORTAK_TURLERI.map(t => `<option ${t === o.tur ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Telefon</label><input id="ioTel" type="tel" maxlength="20" value="${esc(o.telefon || '')}"></div>
        <div class="form-group"><label>E-posta</label><input id="ioEposta" type="email" maxlength="100" value="${esc(o.eposta || '')}"></div>
        <div class="form-group"><label>Semt / bölge</label><input id="ioSemt" maxlength="80" value="${esc(o.semt || '')}"></div>
        <div class="form-group"><label>Sonraki takip</label><input id="ioTakipAdim" maxlength="120" placeholder="Örn: Yeni katalog gönder" value="${esc(o.sonrakiAdim || '')}"></div>
        <div class="form-group"><label>Takip tarihi</label><input id="ioTakip" type="date" value="${esc(o.sonrakiTakip || '')}"></div>
        <div class="form-group tam"><label>Notlar</label><textarea id="ioNot" rows="2" maxlength="2000">${esc(o.notlar || '')}</textarea></div>
        ${yeni ? '' : `<label class="dm-kontrol tam"><input type="checkbox" id="ioAktif" ${o.aktif !== false ? 'checked' : ''}> Aktif iş ortağı</label>`}
      </div>
      ${yeni ? '<p style="font-size:12.5px;color:var(--text-muted)">Kaydedince size özel referans kodu ve paylaşılabilir katalog bağlantısı oluşur.</p>' : `
      <div class="dm-ozet" style="margin-top:6px"><span>Referans kodu: <b>${esc(o.id)}</b></span><span>Aday: <b>${p.aday}</b></span><span>Kazanılan: <b>${p.kazanilan}</b></span><span>Dönüşüm: <b>${p.donusum == null ? '-' : p.donusum + '%'}</b></span><span>Proje tutarı: <b>${tl(p.tutar)}</b></span></div>
      <div class="form-group"><label>Katalog bağlantısı</label><input id="ioLink" readonly value="${esc(link)}" onclick="this.select()"></div>
      <h4 style="font-size:13px;margin:12px 0 4px">Gönderdiği müşteri adayları</h4>
      ${adaylar.map(a => `<div class="mk-dokum" style="cursor:pointer" onclick="DM.adayAc('${esc(a.id)}')"><span>${esc(a.ad)} <small>${esc(a.ilgi || '')}</small></span><b style="font-weight:500">${esc(a.asama || '')}${a.tahminiTutar ? ' · ' + tl(+a.tahminiTutar) : ''}</b></div>`).join('') || '<div class="dm-bos">Henüz aday yok.</div>'}
      <h4 style="font-size:13px;margin:12px 0 4px">Görüşme notları</h4>
      <div style="display:flex;gap:6px"><input id="ioGorusme" maxlength="500" placeholder="Görüşme notu ekle" style="flex:1"><button class="btn dm-ikincil" onclick="DM.ortakGorusme('${esc(o.id)}')">Ekle</button></div>
      ${gor || '<div class="dm-bos">Not yok.</div>'}`}`,
      `${!yeni && DM.yetkili('yonetici') ? `<button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.ortakSil('${esc(o.id)}')">Sil</button>` : ''}
       ${wa ? `<a class="btn dm-ikincil" href="https://wa.me/${wa}?text=${encodeURIComponent(mesaj)}" target="_blank" rel="noopener">💬 Kataloğu WhatsApp'tan gönder</a>` : ''}
       ${!yeni ? `<a class="btn dm-ikincil" href="${esc(link)}" target="_blank" rel="noopener">📖 Kataloğu aç</a>` : ''}
       <button class="btn btn-primary" onclick="DM.ortakKaydet()">Kaydet</button>`);
  };

  DM.ortakKaydet = async function () {
    let firma = DM.deger('ioFirma'), ad = DM.deger('ioAd');
    if (!firma && !ad) { alert('Firma adı ya da yetkili kişi girin.'); return; }
    let tel = DM.deger('ioTel');
    if (tel && !DMH.telefonGecerli(tel)) { alert('Telefon numarası geçersiz görünüyor (05xx xxx xx xx).'); return; }
    let veri = { firma, ad, tur: DM.deger('ioTurSec'), telefon: tel, eposta: DM.deger('ioEposta'), semt: DM.deger('ioSemt'),
      notlar: DM.deger('ioNot'), sonrakiAdim: DM.deger('ioTakipAdim'), sonrakiTakip: DM.deger('ioTakip'), guncelleme: DM.zaman(), guncelleyen: DM.kullanici() };
    let ak = document.getElementById('ioAktif'); if (ak) veri.aktif = ak.checked;
    // Aynı telefonla ikinci kayıt engellenir
    let tekrar = tel && ortaklar.find(o => o.id !== secili && o.telefon && o.telefon.replace(/\D/g, '').slice(-10) === tel.replace(/\D/g, '').slice(-10));
    if (tekrar) { alert(`Bu telefon zaten kayıtlı: ${tekrar.firma || tekrar.ad} (${tekrar.id})`); return; }
    try {
      if (secili) { await db.collection('is_ortaklari').doc(secili).set(veri, { merge: true }); DM.pencereKapat(); return; }
      // Benzersiz referans kodu: belge kimliği olduğu için çakışma işlemde kontrol edilir
      for (let i = 0; i < 5; i++) {
        let kod = DMH.refKodUret(veri.tur), ref = db.collection('is_ortaklari').doc(kod);
        let oldu = await db.runTransaction(tr => tr.get(ref).then(d => { if (d.exists) return false; tr.set(ref, Object.assign(veri, { refKod: kod, aktif: true, gorusmeler: [], olusturma: DM.zaman(), olusturan: DM.kullanici() })); return true; }));
        if (oldu) { DM.pencereKapat(); setTimeout(() => DM.ortakAc(kod), 400); return; }
      }
      alert('Referans kodu oluşturulamadı, tekrar deneyin.');
    } catch (e) { DM.hata(e); }
  };
  DM.ortakGorusme = function (id) {
    let not = DM.deger('ioGorusme'); if (!not) return;
    db.collection('is_ortaklari').doc(id).update({ gorusmeler: firebase.firestore.FieldValue.arrayUnion({ tarih: new Date().toLocaleString('tr-TR'), not: not.slice(0, 500), kim: DM.kullanici() }), guncelleme: DM.zaman() })
      .then(() => setTimeout(() => DM.ortakAc(id), 300)).catch(DM.hata);
  };
  DM.ortakSil = function (id) {
    if (!confirm('İş ortağı kaydı silinsin mi? Bağlı adaylar silinmez, yalnız bağlantıları kalır. Bu işlem geri alınamaz.')) return;
    db.collection('is_ortaklari').doc(id).delete().then(() => DM.pencereKapat()).catch(DM.hata);
  };

  // Performans raporu (yazdırılabilir)
  DM.ortakRaporu = function () {
    let satir = ortaklar.map(o => ({ o, p: performans(o) })).sort((a, b) => b.p.tutar - a.p.tutar || b.p.aday - a.p.aday);
    let w = window.open('', '_blank'); if (!w) { alert('Açılır pencere engellendi.'); return; }
    w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>İş ortağı performans raporu</title><style>body{font-family:system-ui,sans-serif;padding:24px;color:#111}h1{font-size:20px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border-bottom:1px solid #ddd;padding:6px;text-align:left}td.s,th.s{text-align:right}small{color:#666}</style></head><body>
      <h1>Doğançay Mobilya – İş ortağı performans raporu</h1><small>${new Date().toLocaleString('tr-TR')}</small>
      <table><thead><tr><th>İş ortağı</th><th>Tür</th><th class="s">Aday</th><th class="s">Açık</th><th class="s">Kazanılan</th><th class="s">Dönüşüm</th><th class="s">Proje tutarı</th></tr></thead><tbody>
      ${satir.map(({ o, p }) => `<tr><td>${esc(o.firma || o.ad)}<br><small>${esc(o.id)}</small></td><td>${esc(o.tur || '')}</td><td class="s">${p.aday}</td><td class="s">${p.acik}</td><td class="s">${p.kazanilan}</td><td class="s">${p.donusum == null ? '-' : p.donusum + '%'}</td><td class="s">${tl(p.tutar)}</td></tr>`).join('')}
      </tbody></table><p><small>Dönüşüm = kazanılan / (kazanılan + kaybedilen). Proje tutarı, kazanılan adaylara bağlı siparişlerin toplamıdır.</small></p><script>setTimeout(()=>print(),400)<\/script></body></html>`);
    w.document.close();
  };

  // Kontrol merkezi: takip günü gelen iş ortakları
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push((gorev, bugun) => {
    if (!DM.yetkili('yonetici', 'ortak', 'personel')) return [];
    let b = DM.bugunIso();
    return ortaklar.filter(o => o.aktif !== false && o.sonrakiTakip && o.sonrakiTakip <= b)
      .map(o => ({ o: 3, h: gorev('🤝', `İş ortağı takibi: ${esc(o.firma || o.ad)}`, esc(o.sonrakiAdim || 'Görüşme'), `DM.ortakAc('${esc(o.id)}')`) }));
  });

  DM.siparisDinle(ciz);
  DM.modul({
    id: 'isOrtaklariView', baslik: 'İş Ortakları', kisa: 'Ortaklar', sonra: 'satisView',
    ikon: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
    roller: ['yonetici', 'ortak', 'personel'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">🤝 İş Ortakları</h2><button class="btn btn-primary" onclick="DM.ortakAc(null)">+ Yeni iş ortağı</button></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Mimar, iç mimar, emlakçı, tadilat ve inşaat firmaları. Her ortağın kendi katalog bağlantısı vardır; o bağlantıdan gelen talepler otomatik olarak ortağa bağlanır.</p>
      <div class="dm-ozet" id="ioOzet"></div>
      <div class="dm-ust-arac" style="margin-bottom:10px"><input id="ioAra" placeholder="Firma, kişi, telefon, kod ara" oninput="DM.ioCiz()">
        <select id="ioTur" onchange="DM.ioCiz()"><option value="">Tüm türler</option>${DMH.ORTAK_TURLERI.map(t => `<option>${esc(t)}</option>`).join('')}</select>
        <button class="btn dm-ikincil" onclick="DM.ortakRaporu()">📄 Performans raporu</button></div>
      <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>İş ortağı</th><th class="sag">Aday</th><th class="sag">Kazanılan</th><th class="sag">Dönüşüm</th><th class="sag">Proje tutarı</th></tr></thead><tbody id="ioListe"></tbody></table></div></div>`,
    baslat, ac: ciz
  });
  DM.ioCiz = ciz;

  // Satış hunisi aday penceresine "İş ortağı" seçimi
  const eskiAc = DM.adayAc;
  DM.adayAc = function (id) {
    eskiAc(id);
    let kanalSec = document.getElementById('adKanal'); if (!kanalSec) return;
    let a = id && DM.adaylar ? DM.adaylar().find(x => x.id === id) : null;
    let kutu = document.createElement('div');
    kutu.className = 'form-group tam'; kutu.id = 'adOrtakKutu';
    kutu.innerHTML = `<label>İş ortağı (mimar / firma)</label><select id="adOrtak"><option value="">— Yok —</option>${ortaklar.map(o => `<option value="${esc(o.id)}" ${a && a.isOrtagiId === o.id ? 'selected' : ''}>${esc(o.firma || o.ad)} (${esc(o.id)})</option>`).join('')}</select>`;
    kutu.style.display = (a && a.isOrtagiId) || kanalSec.value === 'Mimar / iş ortağı' ? '' : 'none';
    let ref = document.getElementById('adRefKutu'); ref.parentNode.insertBefore(kutu, ref);
    let eski = kanalSec.onchange;
    kanalSec.onchange = e => { if (eski) eski(e); kutu.style.display = e.target.value === 'Mimar / iş ortağı' || DM.deger('adOrtak') ? '' : 'none'; };
  };
  const eskiKaydet = DM.adayKaydet;
  DM.adayKaydet = function (id) {
    let s = document.getElementById('adOrtak');
    DM.adayEkVeri = s ? { isOrtagiId: s.value || null } : null;
    return eskiKaydet(id);
  };
})();
