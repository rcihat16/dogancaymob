// ============================================================================
// Sipariş Dosyası: QR kod, teknik proje arşivi, dijital tasarım onayı
// - QR: panel.html?siparis={id}. Okutulunca giriş istenir; yalnız ekip iç bilgileri görür.
// - Arşiv: proje_dosyalari (bağlantı tabanlı; yeni sürüm yeni kayıt, eski sürümler silinmez)
// - Tasarım onayı: sipariş.tasarim {revNo, dosyalar[], aciklama, tarih} + tasarimGecmisi[];
//   müşteri takip ekranından tasarim_onaylari/{id}_r{revNo} yazar (bir kez, değiştirilemez).
// ============================================================================
(function () {
  'use strict';
  const TURLER = { sketchup: 'SketchUp', autocad: 'AutoCAD', render: 'Render görseli', olcu: 'Ölçü krokisi', pdf: 'PDF teknik çizim', uretim: 'Üretim fotoğrafı', montaj: 'Montaj fotoğrafı', diger: 'Diğer' };
  let acikId = null, sekme = 'bilgi';
  let dosyalar = [], onaylar = [];
  let dosyaDinleyici = null, onayDinleyici = null;

  DM.qrSvg = function (metin, hucre) {
    if (typeof qrcode !== 'function') return '';
    let q = qrcode(0, 'M'); q.addData(metin); q.make();
    return q.createSvgTag(hucre || 4, 2);
  };
  function icLink(id) { return location.origin + location.pathname + '?siparis=' + encodeURIComponent(id); }
  DM.icLink = icLink;

  // ------------------------------------------------------------------ Sipariş dosyası penceresi
  DM.siparisDosyasiAc = function (id, ilkSekme) {
    let s = DM.siparis(id);
    if (!s) { alert('Sipariş bulunamadı ya da bu siparişi görme yetkiniz yok.'); return; }
    acikId = id; sekme = ilkSekme || 'bilgi';
    if (dosyaDinleyici) dosyaDinleyici(); if (onayDinleyici) onayDinleyici();
    dosyalar = []; onaylar = [];
    dosyaDinleyici = db.collection('proje_dosyalari').where('siparisId', '==', id).onSnapshot(sn => {
      dosyalar = []; sn.forEach(d => dosyalar.push({ id: d.id, ...d.data() }));
      dosyalar.sort((a, b) => (b.zaman && b.zaman.seconds || 0) - (a.zaman && a.zaman.seconds || 0));
      if (acikId === id) govdeCiz();
    }, e => console.warn(e.message));
    onayDinleyici = db.collection('tasarim_onaylari').where('siparisId', '==', id).onSnapshot(sn => {
      onaylar = []; sn.forEach(d => onaylar.push({ id: d.id, ...d.data() }));
      onaylar.sort((a, b) => b.revNo - a.revNo);
      if (acikId === id) govdeCiz();
    }, e => console.warn(e.message));
    DM.pencere('📁 ' + esc(s.musteri), `<div class="dm-ust-arac sd-sekmeler" style="margin-bottom:12px">${[['bilgi', 'Bilgi'], ['parca', 'Parça listesi'], ['dosya', 'Dosyalar'], ['tasarim', 'Tasarım onayı']].concat(DM.sdEkSekmeler.filter(e => !e.roller || DM.yetkili(...e.roller)).map(e => [e.k, e.ad])).concat([['qr', 'QR']])
      .map(([k, a]) => `<button class="aj-btn sd-sekme" data-s="${k}" onclick="DM.sdSekme('${k}')">${a}</button>`).join('')}</div><div id="sdGovde"></div>`, '');
    document.querySelector('#dmPencere .dm-pencere').classList.add('genis');
    govdeCiz();
  };
  DM.sdSekme = k => { sekme = k; govdeCiz(); };
  // Diğer modüller sipariş dosyasına sekme ekler: { k, ad, roller, ciz(kutu, siparis) }
  DM.sdEkSekmeler = [];
  DM.sdYenile = () => govdeCiz();
  DM.sdAcikId = () => acikId;
  DM.tasarimOnaylari = () => onaylar;

  function govdeCiz() {
    let g = document.getElementById('sdGovde'); if (!g) return;
    let s = DM.siparis(acikId); if (!s) return;
    document.querySelectorAll('.sd-sekme').forEach(b => b.classList.toggle('active', b.dataset.s === sekme));
    let ofis = DM.yetkili('yonetici', 'ortak', 'personel'), saha = DM.yetkili('yonetici', 'ortak', 'personel', 'atolye');
    let ek = DM.sdEkSekmeler.find(e => e.k === sekme);
    if (ek) { try { ek.ciz(g, s); } catch (e) { console.error(e); g.innerHTML = '<div class="dm-bos">Yüklenemedi.</div>'; } return; }
    if (sekme === 'tasarim' && DM.tasarimKilitDenetle) DM.tasarimKilitDenetle(s, onaylar);
    if (sekme === 'bilgi') {
      let b = durumBilgi(s.durum);
      let m = DM.montajlar ? DM.montajlar()[acikId] || {} : {};
      let p = s.uretimPlan || {};
      let plan = DM.uretimPlani ? (DM.uretimPlani().isler || []).find(x => x.id === acikId) : null;
      let para = DM.yetkili('yonetici', 'ortak');
      g.innerHTML = `<table class="dm-tablo">
        <tr><th>Müşteri</th><td>${esc(s.musteri)} · ${esc(s.telefon || '')}</td></tr>
        <tr><th>Ürün</th><td>${[TUR_ADLARI[s.mobilyaTuru], s.kapak, s.m2 && s.m2 + ' m²'].filter(Boolean).map(esc).join(' · ')}</td></tr>
        <tr><th>Detay</th><td>${esc(s.detaylar || '')}</td></tr>
        <tr><th>Aşama</th><td>${b.sira}/13 · ${esc(b.ad)}</td></tr>
        <tr><th>Teslim</th><td>${DM.tarihYaz(s.tahminiTeslimat)}</td></tr>
        <tr><th>Üretim</th><td>${plan ? `${esc(plan._usta)} · ${plan._bas.toLocaleDateString('tr-TR')} → ${plan._bit.toLocaleDateString('tr-TR')}${plan._risk ? ' <span class="dm-etiket kirmizi">gecikme riski</span>' : ''}` : (b.sira > 9 ? 'Üretim tamamlandı' : 'Planlanmadı')}${p.not ? '<br><small>' + esc(p.not) + '</small>' : ''}</td></tr>
        <tr><th>Montaj</th><td>${m.tarih ? DM.tarihYaz(m.tarih) + ' ' + esc(m.saat || '') + (m.sorumlu ? ' · ' + esc(m.sorumlu) : '') : 'Tarih verilmedi'}${m.adres ? '<br><small>📍 ' + esc(m.adres) + '</small>' : ''}${(m.eksikler || []).filter(e => !e.tamam).length ? '<br><span class="dm-etiket kirmizi">' + (m.eksikler || []).filter(e => !e.tamam).length + ' eksik malzeme</span>' : ''}</td></tr>
        ${para ? `<tr><th>Tutar</th><td>${tl(s.toplamNum || 0)} · Alınan ${tl(siparisOdemeleri(s).reduce((t, o) => t + (parseFloat(o.tutar) || 0), 0))}</td></tr>` : ''}
      </table>
      <div class="crm-aksiyon">
        ${typeof uretimEmriAc === 'function' ? `<button onclick="uretimEmriAc('${esc(acikId)}')">📋 Üretim emri</button>` : ''}
        ${DM.montajAc ? `<button onclick="DM.montajAc('${esc(acikId)}')">🚚 Montaj</button>` : ''}
        ${DM.planDuzenle && b.sira >= 7 && b.sira <= 9 ? `<button onclick="DM.planDuzenle('${esc(acikId)}')">🗓️ Plan</button>` : ''}
        ${DM.servisAc && saha ? `<button onclick="DM.servisAc(null, '${esc(acikId)}')">🛠️ Servis kaydı</button>` : ''}
        ${typeof uretimAsamaIlerlet === 'function' && saha && DURUMLAR[b.sira] ? `<button class="koyu" onclick="uretimAsamaIlerlet('${esc(acikId)}', '${esc(DURUMLAR[b.sira].ad)}')">→ ${esc(DURUMLAR[b.sira].ad)}</button>` : ''}
      </div>`;
    } else if (sekme === 'parca') {
      let parcalar = [];
      try { parcalar = kayittanParcaListesi(s) || []; } catch (e) { parcalar = []; }
      g.innerHTML = parcalar.length ? `<div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Parça</th><th class="sag">En (mm)</th><th class="sag">Boy (mm)</th><th class="sag">Adet</th></tr></thead><tbody>${
        parcalar.map(p => `<tr><td>${esc(p.name)}</td><td class="sag">${Math.round(p.w)}</td><td class="sag">${Math.round(p.h)}</td><td class="sag">${p.qty}</td></tr>`).join('')}</tbody></table></div>
        <p style="font-size:12px;color:var(--text-muted)">Toplam ${parcalar.reduce((t, p) => t + p.qty, 0)} parça · ${(parcalar.reduce((t, p) => t + p.w * p.h * p.qty, 0) / 1e6).toFixed(2)} m²</p>
        ${typeof uretimKesimeAktar === 'function' ? `<button class="aj-btn" onclick="DM.pencereKapat(); uretimKesimeAktar('${esc(acikId)}')">✂️ Kesim planına aktar</button>` : ''}`
        : '<div class="dm-bos">Bu sipariş için otomatik parça listesi çıkarılamadı (özel tasarım ya da eski kayıt).</div>';
    } else if (sekme === 'dosya') {
      let gruplar = {};
      dosyalar.forEach(d => { let k = (d.tur || 'diger') + '|' + (d.ad || ''); (gruplar[k] = gruplar[k] || []).push(d); });
      g.innerHTML = `${saha ? `<div class="dm-form-grid" style="margin-bottom:8px">
          <div class="form-group"><label>Tür</label><select id="sdTur">${Object.entries(TURLER).map(([k, a]) => `<option value="${k}">${a}</option>`).join('')}</select></div>
          <div class="form-group"><label>Dosya adı</label><input id="sdAd" placeholder="Örn: Mutfak ana proje"></div>
          <div class="form-group tam"><label>Bağlantı (Google Drive, Dropbox, WeTransfer…)</label><input id="sdUrl" placeholder="https://"></div>
          <div class="form-group tam"><label>Bu sürümde ne değişti?</label><input id="sdAciklama" placeholder="Örn: Müşteri isteğiyle kulplar değişti"></div>
        </div><button class="btn btn-primary" onclick="DM.dosyaEkle()">+ Dosya / yeni sürüm ekle</button>
        <p style="font-size:11.5px;color:var(--text-muted)">Aynı tür ve adla eklenen dosya yeni sürüm olur; eski sürümler silinmez. Doğrudan dosya yükleme Firebase Storage (Blaze plan) açılınca eklenecek.</p>` : ''}
        ${Object.values(gruplar).map(l => { l.sort((a, b) => b.surum - a.surum); let son = l[0];
          return `<div class="dm-fis" style="cursor:default"><b>${esc(son.ad)} <span class="dm-etiket">${esc(TURLER[son.tur] || son.tur)}</span> <span class="dm-etiket yesil">v${son.surum}</span></b>
          ${l.map(d => `<small><a href="${esc(d.url)}" target="_blank" rel="noopener">v${d.surum} · ${d.zaman && d.zaman.toDate ? d.zaman.toDate().toLocaleDateString('tr-TR') : ''}</a> · ${esc(d.ekleyen || '')}${d.aciklama ? ' · ' + esc(d.aciklama) : ''}</small>`).join('')}</div>`; }).join('') || '<div class="dm-bos">Henüz dosya yok.</div>'}`;
    } else if (sekme === 'tasarim') {
      let t = s.tasarim || null;
      let onay = t ? onaylar.find(o => o.revNo === t.revNo) : null;
      let gecmis = (s.tasarimGecmisi || []).slice().reverse();
      let renderler = dosyalar.filter(d => ['render', 'pdf', 'olcu'].includes(d.tur));
      g.innerHTML = `${t ? `<div class="dm-fis" style="cursor:default"><b>Güncel revizyon: R${t.revNo}</b><small>Gönderim: ${esc(t.tarih || '')}${t.aciklama ? ' · ' + esc(t.aciklama) : ''}</small>
          ${(t.dosyalar || []).map(d => `<small>📎 <a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.ad)}</a></small>`).join('')}
          ${onay ? `<span class="dm-etiket ${onay.karar === 'onay' ? 'yesil' : 'sari'}">${onay.karar === 'onay' ? '✓ Müşteri onayladı' : '↺ Revizyon istedi'} · ${onay.zaman && onay.zaman.toDate ? onay.zaman.toDate().toLocaleString('tr-TR') : ''}</span>${onay.not ? `<small>Müşteri notu: ${esc(onay.not)}</small>` : ''}` : '<span class="dm-etiket sari">Müşteri yanıtı bekleniyor</span>'}</div>` : '<div class="dm-bos">Müşteriye henüz tasarım gönderilmedi.</div>'}
        ${ofis ? `<h4 class="mt-h">Yeni revizyon gönder</h4>
          <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 6px">Dosyalar sekmesindeki render, PDF ve krokilerden seçin. Müşteri takip linkinden görüp onaylar ya da revizyon ister.</p>
          ${renderler.map(d => `<label class="dm-kontrol"><input type="checkbox" class="sdRev" data-ad="${esc(d.ad + ' (v' + d.surum + ')')}" data-url="${esc(d.url)}"> ${esc(d.ad)} v${d.surum} <small style="color:var(--text-muted)">${esc(TURLER[d.tur])}</small></label>`).join('') || '<div class="dm-bos">Önce Dosyalar sekmesine render / PDF ekleyin.</div>'}
          <div class="form-group"><label>Müşteriye açıklama</label><input id="sdRevAciklama" placeholder="Örn: İstediğiniz gibi kulpsuz kapak yaptık"></div>
          <button class="btn btn-primary" onclick="DM.revizyonGonder()">Revizyonu yayınla</button>
          ${t ? (() => { let wa = waNumara(s.telefon); return wa ? ` <a class="btn dm-ikincil" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent('Merhaba ' + (s.musteri || '') + ', tasarımınız (R' + t.revNo + ') hazır. Buradan inceleyip onaylayabilir ya da değişiklik isteyebilirsiniz: ' + takipLinki(acikId))}">💬 Müşteriye gönder</a>` : ''; })() : ''}` : ''}
        ${gecmis.length || onaylar.length ? `<h4 class="mt-h">Revizyon geçmişi</h4>${[t].concat(gecmis).filter(Boolean).map(r => { let o = onaylar.find(x => x.revNo === r.revNo);
          return `<div class="mk-dokum"><span>R${r.revNo} · ${esc(r.tarih || '')} · ${(r.dosyalar || []).length} dosya</span><b style="font-weight:500">${o ? (o.karar === 'onay' ? '✓ onaylandı' : '↺ revizyon') : '—'}</b></div>`; }).join('')}` : ''}`;
    } else if (sekme === 'qr') {
      g.innerHTML = `<div style="text-align:center">${DM.qrSvg(icLink(acikId), 5)}<p style="font-size:12.5px;color:var(--text-muted)">Bu kodu okutan kişi giriş yapmadan iç bilgileri göremez. Giriş yapan ekip üyesi doğrudan bu sipariş dosyasına gelir.</p>
        <button class="btn btn-primary" onclick="DM.qrEtiketYazdir('${esc(acikId)}')">🖨️ Etiket yazdır</button></div>`;
    }
  }

  DM.dosyaEkle = function () {
    let url = DM.deger('sdUrl'), ad = DM.deger('sdAd'), tur = DM.deger('sdTur');
    if (!ad) { alert('Dosya adı girin.'); return; }
    if (!/^https:\/\//i.test(url)) { alert('https:// ile başlayan bir bağlantı girin.'); return; }
    let s = DM.siparis(acikId);
    let surum = 1 + dosyalar.filter(d => d.tur === tur && (d.ad || '').toLocaleLowerCase('tr-TR') === ad.toLocaleLowerCase('tr-TR')).reduce((m, d) => Math.max(m, d.surum || 0), 0);
    db.collection('proje_dosyalari').add({ siparisId: acikId, musteriAnahtar: s ? telAnahtar(s.telefon, s.musteri) : '', tur, ad, url, surum, aciklama: DM.deger('sdAciklama'), ekleyen: DM.kullanici(), zaman: DM.zaman() })
      .catch(DM.hata);
  };
  DM.revizyonGonder = function () {
    let s = DM.siparis(acikId); if (!s) return;
    if (DM.tasarimKilitli && DM.tasarimKilitli(s) && !(s.tasarimKilit && s.tasarimKilit.revizyonIzni)) {
      alert('Bu siparişin tasarımı müşteri tarafından onaylandı ve kilitlendi. Değişiklik için önce "Ek iş / değişiklik" sekmesinden kayıt açıp müşteri onayı alın.');
      return;
    }
    let secilen = [...document.querySelectorAll('.sdRev')].filter(c => c.checked).map(c => ({ ad: c.dataset.ad, url: c.dataset.url }));
    if (!secilen.length) { alert('Müşteriye gösterilecek en az bir dosya seçin.'); return; }
    let eski = s.tasarim || null;
    let yeni = { revNo: (eski ? eski.revNo : 0) + 1, dosyalar: secilen, aciklama: DM.deger('sdRevAciklama'), tarih: new Date().toLocaleString('tr-TR') };
    let veri = { tasarim: yeni };
    if (eski) veri.tasarimGecmisi = (s.tasarimGecmisi || []).concat([eski]);
    if (durumBilgi(s.durum).sira < 6) Object.assign(veri, durumVerisi('Müşteri Onayı Bekleniyor'));
    if (s.tasarimKilit && s.tasarimKilit.revizyonIzni) veri['tasarimKilit.revizyonIzni'] = false;
    db.collection('ortak_teklifler').doc(acikId).update(veri).then(() => setTimeout(govdeCiz, 300)).catch(DM.hata);
  };
  DM.qrEtiketYazdir = function (id) {
    let s = DM.siparis(id); if (!s) return;
    let w = window.open('', '_blank'); if (!w) { alert('Açılır pencereye izin verin.'); return; }
    w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>QR – ${esc(s.musteri)}</title><style>body{font-family:Arial,sans-serif;margin:10mm}.e{display:inline-flex;gap:10px;align-items:center;border:1px dashed #999;padding:8px 12px;margin:4px}b{font-size:14px}small{color:#555}@media print{button{display:none}}</style></head><body>
      ${Array.from({ length: 6 }).map(() => `<div class="e">${DM.qrSvg(icLink(id), 3)}<div><b>${esc(s.musteri)}</b><br><small>${esc(TUR_ADLARI[s.mobilyaTuru] || '')}</small><br><small>${esc(id)}</small><br><small>Doğançay Mobilya</small></div></div>`).join('')}
      <br><button onclick="print()" style="margin-top:14px;padding:10px 18px">Yazdır</button></body></html>`);
    w.document.close();
  };

  // ------------------------------------------------------------------ Müşteri takip ekranı: tasarım onayı
  DM.takipTasarimCiz = function (id, data) {
    let kart = document.getElementById('trackTasarimKart'); if (!kart) return;
    let t = data && data.tasarim;
    if (!t || !t.revNo) { kart.style.display = 'none'; return; }
    kart.style.display = 'block';
    let onayId = id + '_r' + t.revNo;
    let dosyaHtml = (t.dosyalar || []).map(d => `<a class="btn dm-ikincil" style="margin:4px 4px 0 0" href="${esc(d.url)}" target="_blank" rel="noopener">📎 ${esc(d.ad)}</a>`).join('');
    kart.innerHTML = `<h3 style="margin-top:0;font-size:15px;border-bottom:1px solid var(--border);padding-bottom:8px">Tasarımınız (Revizyon ${t.revNo})</h3>
      ${t.aciklama ? `<p style="font-size:13.5px">${esc(t.aciklama)}</p>` : ''}<div>${dosyaHtml}</div><div id="trackTasarimDurum" style="margin-top:12px">Yükleniyor…</div>`;
    db.collection('tasarim_onaylari').doc(onayId).get().then(d => {
      let k = document.getElementById('trackTasarimDurum'); if (!k) return;
      if (d.exists) {
        let o = d.data();
        k.innerHTML = o.karar === 'onay' ? `<div class="dm-etiket yesil" style="font-size:13px;padding:8px 12px">✓ Bu tasarımı ${o.zaman && o.zaman.toDate ? o.zaman.toDate().toLocaleString('tr-TR') : ''} tarihinde onayladınız.</div>`
          : `<div class="dm-etiket sari" style="font-size:13px;padding:8px 12px">↺ Değişiklik isteğiniz bize ulaştı. Yeni revizyon hazırlanınca burada görünecek.</div>`;
      } else {
        k.innerHTML = `<div class="form-group"><label>Notunuz (değişiklik istiyorsanız yazın)</label><textarea id="trackTasarimNot" rows="2" maxlength="2000"></textarea></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" onclick="DM.takipTasarimYanit('${esc(id)}', ${t.revNo}, 'onay')">✓ Tasarımı onaylıyorum</button>
          <button class="btn dm-ikincil" onclick="DM.takipTasarimYanit('${esc(id)}', ${t.revNo}, 'revizyon')">↺ Değişiklik istiyorum</button></div>`;
      }
    }).catch(() => { let k = document.getElementById('trackTasarimDurum'); if (k) k.innerHTML = ''; });
  };
  DM.takipTasarimYanit = function (id, revNo, karar) {
    let not = (document.getElementById('trackTasarimNot') || {}).value || '';
    if (karar === 'revizyon' && !not.trim()) { alert('Lütfen ne değişmesini istediğinizi yazın.'); return; }
    if (karar === 'onay' && !confirm('Revizyon ' + revNo + ' tasarımını onaylıyor musunuz? Onay tarihi kaydedilecektir.')) return;
    db.collection('tasarim_onaylari').doc(id + '_r' + revNo).set({ siparisId: id, revNo, karar, not: not.trim().slice(0, 2000), ad: (currentTrackingData && currentTrackingData.musteri) || '', zaman: firebase.firestore.FieldValue.serverTimestamp() })
      .then(() => DM.takipTasarimCiz(id, currentTrackingData)).catch(e => alert('Gönderilemedi: ' + e.message));
  };

  // ------------------------------------------------------------------ Proje arşivi ekranı
  function arsivCiz() {
    let kutu = document.getElementById('arListe'); if (!kutu || !siparisSnapshot) return;
    let ara = (DM.deger('arAra') || '').toLocaleLowerCase('tr-TR');
    let liste = siparisleriListele().filter(s => !ara || ((s.musteri || '') + ' ' + (s.telefon || '') + ' ' + s.id).toLocaleLowerCase('tr-TR').includes(ara)).slice(0, 80);
    kutu.innerHTML = liste.map(s => `<tr onclick="DM.siparisDosyasiAc('${esc(s.id)}')" style="cursor:pointer"><td><b>${esc(s.musteri)}</b><br><small style="color:var(--text-muted)">${esc(s.telefon || '')}</small></td>
      <td>${esc(TUR_ADLARI[s.mobilyaTuru] || '')}</td><td>${esc(durumBilgi(s.durum).ad)}</td><td>${s.tasarim ? 'R' + s.tasarim.revNo : '-'}</td><td>${esc(s.tarih || '')}</td></tr>`).join('') || '<tr><td colspan="5" class="dm-bos">Kayıt yok.</td></tr>';
  }
  DM.arsivCiz = arsivCiz;

  DM.modul({
    id: 'arsivView', baslik: 'Proje Arşivi', kisa: 'Arşiv', sonra: 'musterilerView',
    ikon: 'M20 6h-8l-2-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici'],
    html: `
      <div class="card">
        <div class="card-header"><h2 class="card-title">🗂️ Proje Arşivi ve Sipariş Dosyaları</h2></div>
        <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 10px">Her siparişin bilgisi, parça listesi, çizim ve render dosyaları (sürümleriyle), müşteri tasarım onayları ve QR kodu.</p>
        <input id="arAra" placeholder="Müşteri adı, telefon ya da sipariş kodu" oninput="DM.arsivCiz()" style="margin-bottom:10px">
        <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Müşteri</th><th>Ürün</th><th>Aşama</th><th>Tasarım</th><th>Tarih</th></tr></thead><tbody id="arListe"></tbody></table></div>
      </div>`,
    ac: arsivCiz
  });
  DM.siparisDinle(arsivCiz);

  // QR ile açılış: panel.html?siparis=ID → giriş sonrası dosyayı aç
  let qrId = new URLSearchParams(location.search).get('siparis');
  if (qrId) {
    let bekle = setInterval(() => {
      if (typeof oturumAcildi !== 'undefined' && oturumAcildi && siparisSnapshot) {
        clearInterval(bekle);
        switchTab('arsivView', null);
        DM.siparisDosyasiAc(qrId);
        history.replaceState({}, document.title, location.pathname);
      }
    }, 400);
    setTimeout(() => clearInterval(bekle), 10 * 60 * 1000);
  }
})();
