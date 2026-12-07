// ============================================================================
// V4 – Dijital ölçü ve üretim (kapsam) onayı
// Tasarım onayını tamamlar: müşteri, üretime girecek ölçü özeti, proje kapsamı, malzeme tercihleri,
// tasarım sürümü ve sipariş detaylarını görür; onaylar ya da düzeltme ister.
//   olcu_surumleri/{siparisId}_s{n}: { siparisId, surum, ozet, hash, yayinlayan, zaman } → bir kez yazılır, değiştirilemez, silinemez
//   ortak_teklifler.olcuOnay: { surum, hash, ozet, tarih } → müşterinin takip ekranında gösterilen güncel sürüm
//   olcu_onaylari/{siparisId}_s{n}: { siparisId, surum, hash, karar 'onay'|'duzeltme', ad, not, zaman } → bir kez, değiştirilemez
// Satırlar { b: başlık, d: değer } nesneleridir (Firestore iç içe dizi kabul etmez). hash = SHA-256(kanonik özet). Kural, onayın yalnız yayındaki sürümün ve değiştirilemez kopyasının özetiyle eşleşirse yazılmasına izin verir.
// Bu kayıt ölçü ve kapsamı teyit etmek içindir; sözleşme veya yasal imza yerine geçmez.
// ============================================================================
(function () {
  'use strict';
  let surumler = {}, onaylar = {};
  let d = [];
  const NOT = 'Bu onay, üretime girecek ölçü ve kapsamı birlikte teyit etmek içindir. Sözleşme veya yasal imza yerine geçmez.';

  function baslat() {
    if (d.length) return;
    d.push(db.collection('olcu_surumleri').onSnapshot(sn => { surumler = {}; sn.forEach(x => surumler[x.id] = x.data()); if (DM.sdAcikId && DM.sdAcikId()) DM.sdYenile(); }, e => console.warn(e.message)));
    d.push(db.collection('olcu_onaylari').onSnapshot(sn => { onaylar = {}; sn.forEach(x => onaylar[x.id] = x.data()); if (DM.kontrolYenile) DM.kontrolYenile(); }, e => console.warn(e.message)));
  }
  const fiyatsiz = t => String(t || '').replace(/\(?\+?\s*[\d.,]+\s*(₺|TL)\)?/gi, '').replace(/[ \t]+\n/g, '\n').trim();
  const satirlar = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 60).map(x => { let i = x.indexOf(':'); return i > 0 ? { b: x.slice(0, i).trim(), d: x.slice(i + 1).trim() } : { b: '', d: x }; });
  const yaziya = l => (l || []).map(x => x.b ? `${x.b}: ${x.d}` : x.d).join('\n');
  DM.olcuDurum = function (s) {
    let o = s && s.olcuOnay; if (!o) return { durum: 'yok' };
    let k = onaylar[s.id + '_s' + o.surum];
    return { durum: k ? (k.karar === 'onay' ? 'onaylandi' : 'duzeltme') : 'bekliyor', surum: o.surum, kayit: k || null };
  };

  // Özet taslağı: keşif kaydı, malzeme tercihleri ve sipariş bilgilerinden (ofis düzenleyip yayınlar)
  function taslak(s) {
    let k = DM.siparisKesifi ? DM.siparisKesifi(s.id) : null, sb = k && DM.KESIF_SABLON ? DM.KESIF_SABLON[k.tur] : null;
    let olculer = [];
    if (k && sb) sb.olcu.forEach(([a, et, z, t]) => { let v = (k.olculer || {})[a]; if (v) olculer.push({ b: et, d: v + (t === 'cm' ? ' cm' : '') }); });
    let malzemeler = [];
    if (s.kapak) malzemeler.push({ b: 'Kapak', d: String(s.kapak) });
    if (k && sb) Object.entries(k.secimler || {}).forEach(([a, v]) => malzemeler.push({ b: (sb.secim.find(x => x[0] === a) || [a, a])[1], d: String(v) }));
    return { olculer, kapsam: fiyatsiz(s.detaylar), malzemeler, tasarimRev: s.tasarim && s.tasarim.revNo ? s.tasarim.revNo : null,
      siparis: { tur: TUR_ADLARI[s.mobilyaTuru] || s.mobilyaTuru || '', teslim: s.tahminiTeslimat || '', toplam: s.toplamNum || 0 } };
  }
  function ozetHtml(o) {
    let tab = l => (l || []).map(x => x.b ? `<tr><th>${esc(x.b)}</th><td>${esc(x.d)}</td></tr>` : `<tr><td colspan="2">${esc(x.d)}</td></tr>`).join('');
    return `<table class="oo-t">${o.olculer && o.olculer.length ? `<tr><td colspan="2" class="oo-b">Ölçüler</td></tr>${tab(o.olculer)}` : ''}
      ${o.malzemeler && o.malzemeler.length ? `<tr><td colspan="2" class="oo-b">Malzeme tercihleri</td></tr>${tab(o.malzemeler)}` : ''}
      ${o.kapsam ? `<tr><td colspan="2" class="oo-b">Proje kapsamı</td></tr><tr><td colspan="2" style="white-space:pre-line">${esc(o.kapsam)}</td></tr>` : ''}
      <tr><td colspan="2" class="oo-b">Sipariş</td></tr><tr><th>Ürün</th><td>${esc(o.siparis.tur)}</td></tr>
      <tr><th>Tasarım sürümü</th><td>${o.tasarimRev ? 'Revizyon ' + o.tasarimRev : 'Tasarım onayı yok'}</td></tr>
      ${o.siparis.teslim ? `<tr><th>Tahmini teslim</th><td>${esc(DM.tarihYaz(o.siparis.teslim))}</td></tr>` : ''}
      ${o.siparis.toplam ? `<tr><th>Toplam tutar</th><td>${tl(o.siparis.toplam)}</td></tr>` : ''}</table>`;
  }
  DM.olcuOzetHtml = ozetHtml;

  // ---------------- Sipariş dosyası: Ölçü onayı sekmesi ----------------
  function sekmeCiz(g, s) {
    let o = s.olcuOnay, dr = DM.olcuDurum(s);
    let ofis = DM.yetkili('yonetici', 'ortak', 'personel');
    let gecmis = Object.values(surumler).filter(x => x.siparisId === s.id).sort((a, b) => b.surum - a.surum);
    let wa = waNumara(s.telefon);
    let mesaj = `Merhaba ${(s.musteri || '').split(' ')[0]}, Doğançay Mobilya'dan yazıyoruz. Üretime başlamadan önce ölçü ve kapsam özetinizi kontrol edip onaylamanızı rica ederiz: ${takipLinki(s.id)}`;
    let t = o ? o.ozet : taslak(s);
    g.innerHTML = `<p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">${esc(NOT)}</p>
      ${o ? `<div class="dm-ozet"><span>Yayındaki sürüm: <b>${o.surum}</b></span><span>Durum: <b>${{ onaylandi: '✓ Müşteri onayladı', duzeltme: '↺ Düzeltme istendi', bekliyor: 'Müşteri onayı bekleniyor' }[dr.durum]}</b></span>
        ${dr.kayit ? `<span>${esc(dr.kayit.ad || '')} · ${dr.kayit.zaman && dr.kayit.zaman.toDate ? dr.kayit.zaman.toDate().toLocaleString('tr-TR') : ''}</span>` : ''}</div>
        ${dr.kayit && dr.kayit.not ? `<p style="font-size:13px;background:#fef3c7;padding:8px 10px;border-radius:10px">Müşteri notu: ${esc(dr.kayit.not)}</p>` : ''}` : '<p style="font-size:13px">Henüz müşteriye ölçü özeti gönderilmedi.</p>'}
      ${ofis ? `<details ${o ? '' : 'open'} style="margin:8px 0"><summary style="cursor:pointer;font-weight:600">${o ? 'Yeni sürüm hazırla' : 'Ölçü özetini hazırla'}</summary>
        <p style="font-size:12px;color:var(--text-muted)">Her satır "Başlık: değer" biçiminde. Fiyat bilgisi kapsamdan çıkarılmıştır. Yayınlanan sürüm değiştirilemez; değişiklikte yeni sürüm yayınlanır ve müşteri yeniden onaylar.</p>
        <div class="form-group"><label>Ölçüler</label><textarea id="ooOlcu" rows="5">${esc(yaziya(t.olculer))}</textarea></div>
        <div class="form-group"><label>Malzeme tercihleri</label><textarea id="ooMalzeme" rows="3">${esc(yaziya(t.malzemeler))}</textarea></div>
        <div class="form-group"><label>Proje kapsamı</label><textarea id="ooKapsam" rows="4" maxlength="3000">${esc(t.kapsam || '')}</textarea></div>
        <div class="crm-aksiyon"><button class="btn btn-primary" onclick="DM.olcuYayinla('${esc(s.id)}')">📤 ${o ? 'Sürüm ' + (o.surum + 1) + ' olarak yayınla' : 'Müşteriye yayınla'}</button></div></details>` : ''}
      ${o ? `<h4 style="font-size:13px;margin:10px 0 4px">Müşterinin gördüğü özet (sürüm ${o.surum})</h4>${ozetHtml(o.ozet)}
        <div class="crm-aksiyon">${wa ? `<a class="btn dm-ikincil" href="https://wa.me/${wa}?text=${encodeURIComponent(mesaj)}" target="_blank" rel="noopener">💬 Onay bağlantısını gönder</a>` : ''}<button class="btn dm-ikincil" onclick="DM.olcuYazdir('${esc(s.id)}')">🖨 Yazdır / PDF</button></div>` : ''}
      ${gecmis.length ? `<h4 style="font-size:13px;margin:12px 0 4px">Sürüm geçmişi</h4>${gecmis.map(x => { let k = onaylar[s.id + '_s' + x.surum];
        return `<div class="mk-dokum"><span>Sürüm ${x.surum} <small>${esc(x.yayinlayan || '')} · ${x.zaman && x.zaman.toDate ? x.zaman.toDate().toLocaleString('tr-TR') : ''}</small></span><b style="font-weight:500">${k ? (k.karar === 'onay' ? '✓ Onaylandı' : '↺ Düzeltme') + ' · ' + (k.zaman && k.zaman.toDate ? k.zaman.toDate().toLocaleDateString('tr-TR') : '') : '—'}</b></div>`; }).join('')}
        <p style="font-size:11.5px;color:var(--text-muted)">Özet kodu (sürüm ${o ? o.surum : ''}): <code>${esc(o ? o.hash.slice(0, 16) : '')}…</code></p>` : ''}`;
  }
  DM.sdEkSekmeler.push({ k: 'olcuonay', ad: 'Ölçü onayı', ciz: sekmeCiz });

  DM.olcuYayinla = async function (id) {
    let s = DM.siparis(id); if (!s) return;
    let t = taslak(s);
    let ozet = { olculer: satirlar(DM.deger('ooOlcu')), malzemeler: satirlar(DM.deger('ooMalzeme')), kapsam: fiyatsiz(DM.deger('ooKapsam')).slice(0, 3000), tasarimRev: t.tasarimRev, siparis: t.siparis };
    if (!ozet.olculer.length) { alert('En az bir ölçü satırı girin.'); return; }
    if (!t.tasarimRev && !confirm('Bu siparişte müşterinin onayladığı bir tasarım sürümü yok. Yine de yayınlansın mı?')) return;
    let surum = ((s.olcuOnay && s.olcuOnay.surum) || 0) + 1;
    if (!confirm(`Ölçü ve kapsam özeti sürüm ${surum} olarak müşteriye yayınlansın mı? Yayınlanan sürüm değiştirilemez.`)) return;
    try {
      let hash = await DMH.ozetHash(ozet);
      let b = db.batch();
      b.set(db.collection('olcu_surumleri').doc(id + '_s' + surum), { siparisId: id, surum, ozet, hash, yayinlayan: DM.kullanici(), zaman: DM.zaman() });
      b.update(db.collection('ortak_teklifler').doc(id), { olcuOnay: { surum, hash, ozet, tarih: new Date().toISOString() } });
      await b.commit();
      setTimeout(() => DM.sdYenile(), 300);
    } catch (e) { DM.hata(e); }
  };
  DM.olcuYazdir = function (id) {
    let s = DM.siparis(id); if (!s || !s.olcuOnay) return;
    let o = s.olcuOnay, k = onaylar[id + '_s' + o.surum];
    let w = window.open('', '_blank'); if (!w) { alert('Açılır pencereye izin verin.'); return; }
    w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Ölçü ve kapsam onayı – ${esc(s.musteri)}</title><style>body{font-family:Arial,sans-serif;margin:24px;font-size:13px}h1{font-size:19px}.oo-t{width:100%;border-collapse:collapse}.oo-t th,.oo-t td{border:1px solid #bbb;padding:6px;text-align:left;vertical-align:top}.oo-t th{width:38%;background:#f2efe9}.oo-b{background:#1c1b19;color:#fff;font-weight:700}small{color:#555}</style></head><body>
      <h1>Ölçü ve kapsam onayı – ${esc(s.musteri)}</h1><p>Sipariş: ${esc(id)} · Sürüm ${o.surum}</p>${ozetHtml(o.ozet)}
      <p><b>Durum:</b> ${k ? (k.karar === 'onay' ? 'Onaylandı' : 'Düzeltme istendi') + ` – ${esc(k.ad || '')}, ${k.zaman && k.zaman.toDate ? k.zaman.toDate().toLocaleString('tr-TR') : ''}${k.not ? '<br>Not: ' + esc(k.not) : ''}` : 'Müşteri onayı bekleniyor'}</p>
      <p><small>Özet kodu (SHA-256): ${esc(o.hash)}<br>${esc(NOT)}</small></p><script>setTimeout(()=>print(),400)<\/script></body></html>`);
    w.document.close();
  };

  // ---------------- Müşteri takip ekranı ----------------
  DM.takipOlcuCiz = function (id, data) {
    let kart = document.getElementById('trackOlcuKart'); if (!kart) return;
    let o = data && data.olcuOnay;
    if (!o || !o.ozet) { kart.style.display = 'none'; return; }
    kart.style.display = 'block';
    kart.innerHTML = `<style>.oo-t{width:100%;border-collapse:collapse;font-size:13.5px}.oo-t th,.oo-t td{border-bottom:1px solid var(--border);padding:7px 4px;text-align:left;vertical-align:top}.oo-t th{width:42%;color:var(--text-muted);font-weight:600}.oo-b{font-weight:700;padding-top:12px!important}</style>
      <h3 style="margin-top:0;font-size:15px;border-bottom:1px solid var(--border);padding-bottom:8px">Ölçü ve kapsam onayı (sürüm ${o.surum})</h3>
      <p style="font-size:13px;color:var(--text-muted)">Üretime başlamadan önce ölçüleri ve yapılacak işleri lütfen kontrol edin.</p>${ozetHtml(o.ozet)}
      <div id="trackOlcuDurum" style="margin-top:12px">Yükleniyor…</div><p style="font-size:11.5px;color:var(--text-muted);margin-top:10px">${esc(NOT)}</p>`;
    db.collection('olcu_onaylari').doc(id + '_s' + o.surum).get().then(x => {
      let k = document.getElementById('trackOlcuDurum'); if (!k) return;
      if (x.exists) { let v = x.data(); k.innerHTML = `<div class="dm-etiket ${v.karar === 'onay' ? 'yesil' : 'sari'}" style="font-size:13px;padding:8px 12px">${v.karar === 'onay' ? `✓ Sürüm ${o.surum} özetini ${v.zaman && v.zaman.toDate ? v.zaman.toDate().toLocaleString('tr-TR') : ''} tarihinde onayladınız.` : '↺ Düzeltme isteğiniz bize ulaştı. Güncel özet hazırlanınca burada görünecek.'}</div>`; return; }
      k.innerHTML = `<div class="form-group"><label>Adınız soyadınız</label><input id="trackOlcuAd" maxlength="80"></div>
        <div class="form-group"><label>Düzeltme istiyorsanız yazın</label><textarea id="trackOlcuNot" rows="2" maxlength="1000"></textarea></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" onclick="DM.takipOlcuYanit('${esc(id)}','onay')">✓ Ölçü ve kapsamı onaylıyorum</button>
        <button class="btn dm-ikincil" onclick="DM.takipOlcuYanit('${esc(id)}','duzeltme')">↺ Düzeltme istiyorum</button></div>`;
    }).catch(() => { let k = document.getElementById('trackOlcuDurum'); if (k) k.textContent = 'Durum okunamadı. Lütfen bizi arayın.'; });
  };
  DM.takipOlcuYanit = async function (id, karar) {
    let data = currentTrackingData, o = data && data.olcuOnay; if (!o) return;
    let ad = ((document.getElementById('trackOlcuAd') || {}).value || '').trim(), not = ((document.getElementById('trackOlcuNot') || {}).value || '').trim();
    if (ad.length < 2) { alert('Lütfen adınızı yazın.'); return; }
    if (karar === 'duzeltme' && !not) { alert('Lütfen neyin düzeltilmesini istediğinizi yazın.'); return; }
    if (!confirm(karar === 'onay' ? `Sürüm ${o.surum} ölçü ve kapsam özetini onaylıyor musunuz? Onay tarihi kaydedilecektir.` : 'Düzeltme isteğiniz gönderilsin mi?')) return;
    try {
      let hash = await DMH.ozetHash(o.ozet);   // gördüğünüz özetin kodu; kayıttaki sürümle eşleşmezse onay kabul edilmez
      await db.collection('olcu_onaylari').doc(id + '_s' + o.surum).set({ siparisId: id, surum: o.surum, hash, karar, ad: ad.slice(0, 80), not: not.slice(0, 1000), zaman: firebase.firestore.FieldValue.serverTimestamp() });
      DM.takipOlcuCiz(id, data);
    } catch (e) { alert('Gönderilemedi: ' + e.message); }
  };

  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => {
    if (!DM.yetkili('yonetici', 'ortak', 'personel') || !siparisSnapshot) return [];
    let l = [];
    siparisleriListele().forEach(s => {
      let dr = DM.olcuDurum(s);
      if (dr.durum === 'duzeltme') l.push({ o: 1, h: gorev('📐', `Ölçü düzeltmesi istendi: ${esc(s.musteri)}`, esc((dr.kayit && dr.kayit.not) || ''), `DM.siparisDosyasiAc('${esc(s.id)}','olcuonay')`, true) });
      else if (dr.durum === 'onaylandi' && durumBilgi(s.durum).sira < 7) l.push({ o: 3, h: gorev('✅', `Ölçü onaylandı: ${esc(s.musteri)}`, `Sürüm ${dr.surum}`, `DM.siparisDosyasiAc('${esc(s.id)}','olcuonay')`) });
    });
    return l;
  });

  const css = document.createElement('style');
  css.textContent = '.oo-t{width:100%;border-collapse:collapse;font-size:13px}.oo-t th,.oo-t td{border-bottom:1px solid var(--border);padding:6px;text-align:left;vertical-align:top}.oo-t th{width:40%;color:var(--text-muted);font-weight:600}.oo-b{font-weight:700;padding-top:10px!important}';
  document.head.appendChild(css);

  const eskiOturum = window.oturumAc;
  window.oturumAc = function (rol, ad, eposta) {
    let ilk = !oturumAcildi;
    eskiOturum(rol, ad, eposta);
    if (ilk && ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici'].includes(rol)) baslat();
  };
})();
