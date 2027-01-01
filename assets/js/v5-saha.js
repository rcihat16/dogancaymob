// ============================================================================
// V5-5 – Dijital montaj saha iş emri (telefondan kullanım öncelikli)
// saha_is_emirleri/{siparisId}: tarih, saat, sorumlu, ekip, konum, urunler[{oda, ad, adet}], parcalar[{kod, ad, yuklendi}],
//   aksesuarlar[{ad, adet, var}], montajSirasi, kontrol{anahtar:{ok, k, t}}, durum hazirlaniyor|yuklendi|sahada|tamamlandi,
//   durumZamanlari{}, teslim{ad, tarih, not}, notlar, fotoLinkleri[{url, aciklama}]   → saha (yönetici..atölye) yazar, kurallar
//   "yüklendi" için araç kontrolünü, "tamamlandı" için 8 kontrolün tamamını ister; geri alma yalnız yönetici/ortak.
// saha_bildirimleri/{id}: eksik/hasar bildirimi (silinemez, yalnız çözüldü işaretlenir)
// İş emrinde fiyat, maliyet, kâr YOK. Teslim onayı bilgilendirme amaçlıdır, yasal imza değildir.
// ============================================================================
(function () {
  'use strict';
  const H = window.DMH5;
  const DURUM = Object.fromEntries(H.SAHA_DURUMLARI);
  const SIRA = H.SAHA_DURUMLARI.map(x => x[0]);
  const patron = () => DM.yetkili('yonetici', 'ortak');
  const saha = () => DM.yetkili('yonetici', 'ortak', 'personel', 'atolye');
  let emirler = {}, bildirimler = [], dinleyiciler = [], secili = null, taslak = null;

  function baslat() {
    if (dinleyiciler.length) return;
    dinleyiciler.push(db.collection('saha_is_emirleri').onSnapshot(sn => { emirler = {}; sn.forEach(d => emirler[d.id] = d.data()); if (!degisti()) taslak = null; ciz(); if (DM.kontrolYenile) DM.kontrolYenile(); }, e => console.warn('Saha iş emirleri okunamadı:', e.message)));
    dinleyiciler.push(db.collection('saha_bildirimleri').onSnapshot(sn => { bildirimler = []; sn.forEach(d => bildirimler.push({ id: d.id, ...d.data() })); bildirimler.sort((a, b) => ((b.zaman && b.zaman.seconds) || 0) - ((a.zaman && a.zaman.seconds) || 0)); ciz(); if (DM.kontrolYenile) DM.kontrolYenile(); if (DM.atolyeYenile) DM.atolyeYenile(); }, e => console.warn('Saha bildirimleri okunamadı:', e.message)));
  }
  DM.sahaEmirleri = () => emirler;
  DM.sahaBildirimleri = () => bildirimler;
  const temiz = o => JSON.parse(JSON.stringify(o || {}));
  const degisti = () => taslak && secili && JSON.stringify(taslak) !== JSON.stringify(ilkTaslak(secili, true));
  const linkGecerli = u => /^https:\/\/[^\s"'<>]{4,390}$/i.test(u);

  function ilkTaslak(id, yalnizKayit) {
    let e = emirler[id];
    if (e) { let t = temiz(e); delete t.guncelleme; delete t.guncelleyen; delete t.olusturma; delete t.olusturan; return t; }
    if (yalnizKayit) return null;
    let s = DM.siparis(id) || {}, m = (DM.montajlar && DM.montajlar()[id]) || {};
    let pt = null; try { pt = DM.parcaTakip ? DM.parcaTakip(id) : null; } catch (e) { pt = null; }
    return { siparisId: id, tarih: m.tarih || '', saat: m.saat || '', sorumlu: m.sorumlu || '', ekip: m.ekip || '', konum: m.adres || '',
      urunler: [{ oda: '', ad: TUR_ADLARI[s.mobilyaTuru] || 'Mobilya', adet: 1 }],
      parcalar: ((pt && pt.parcalar) || []).slice(0, 300).map(p => ({ kod: p.kod, ad: p.ad, yuklendi: false })),
      aksesuarlar: [], montajSirasi: '', kontrol: {}, durum: 'hazirlaniyor', durumZamanlari: {}, teslim: {}, notlar: '', fotoLinkleri: [] };
  }

  function ciz() {
    let k = document.getElementById('shGovde'); if (!k || !siparisSnapshot) return;
    let l = siparisleriListele().filter(s => { let r = durumBilgi(s.durum).sira; return (r >= 8 && r <= 12) || emirler[s.id] && emirler[s.id].durum !== 'tamamlandi'; });
    if (secili && !l.some(s => s.id === secili)) l.unshift(DM.siparis(secili) || { id: secili, musteri: secili });
    let acik = bildirimler.filter(b => b.durum === 'acik');
    let ust = `<div class="dm-ust-arac" style="margin-bottom:10px"><select id="shSiparis" onchange="DM.shSec()"><option value="">— Montaj işi seçin —</option>${l.map(s => { let e = emirler[s.id]; return `<option value="${esc(s.id)}" ${s.id === secili ? 'selected' : ''}>${esc(s.musteri)} · ${esc(TUR_ADLARI[s.mobilyaTuru] || '')}${e ? ' · ' + esc(DURUM[e.durum]) + ' ' + H.sahaIlerleme(e.kontrol).yuzde + '%' : ''}</option>`; }).join('')}</select></div>`;
    if (!secili) {
      k.innerHTML = ust + `${acik.length ? `<h3 style="font-size:15px">Açık eksik / hasar bildirimleri (${acik.length})</h3>${acik.slice(0, 20).map(bildirimSatir).join('')}` : ''}
        <div class="dm-bos">Bir montaj işi seçin. İş emri araç yüklemesi, montaj sırası, kontrol listesi ve teslim bilgisini tek ekranda toplar.</div>`;
      return;
    }
    if (!taslak) taslak = ilkTaslak(secili);
    let t = taslak, s = DM.siparis(secili) || {}, kayitli = !!emirler[secili], il = H.sahaIlerleme(t.kontrol);
    let kayitDurum = (emirler[secili] || {}).durum || 'hazirlaniyor';
    let sonraki = SIRA[SIRA.indexOf(kayitDurum) + 1];
    let yuklenen = (t.parcalar || []).filter(p => p.yuklendi).length;
    let bu = bildirimler.filter(b => b.siparisId === secili);
    let girdi = (alan, v, ek) => `<input ${ek || ''} value="${esc(v == null ? '' : v)}" onchange="DM.shAlan('${alan}', this.value)">`;
    k.innerHTML = ust + `
      <div class="v5-adim">${H.SAHA_DURUMLARI.map(([d, ad], i) => `<span class="${i < SIRA.indexOf(kayitDurum) || kayitDurum === 'tamamlandi' ? 'tamam' : d === kayitDurum ? 'aktif' : ''}">${i + 1}. ${esc(ad)}</span>`).join('')}</div>
      <div class="dm-ozet"><span>Kontrol: <b>${il.tamam}/${il.toplam}</b></span><span>Yüklenen parça: <b>${yuklenen}/${(t.parcalar || []).length}</b></span><span>Açık bildirim: <b>${bu.filter(b => b.durum === 'acik').length}</b></span>${s.telefon ? `<a class="btn dm-ikincil" href="tel:${esc(s.telefon)}">📞 Müşteri</a>` : ''}${t.konum ? `<a class="btn dm-ikincil" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.konum)}">📍 Yol tarifi</a>` : ''}</div>

      <details class="sh-blok" open><summary>Montaj bilgisi</summary><div class="dm-form-grid">
        <div class="form-group"><label>Tarih</label>${girdi('tarih', t.tarih, 'type="date"')}</div>
        <div class="form-group"><label>Saat</label>${girdi('saat', t.saat, 'type="time"')}</div>
        <div class="form-group"><label>Sorumlu</label>${girdi('sorumlu', t.sorumlu, 'maxlength="60"')}</div>
        <div class="form-group"><label>Ekip</label>${girdi('ekip', t.ekip, 'maxlength="120"')}</div>
        <div class="form-group tam"><label>Adres / konum</label>${girdi('konum', t.konum, 'maxlength="300"')}</div></div></details>

      <details class="sh-blok" open><summary>Ürünler ve odalar (${(t.urunler || []).length})</summary>
        ${(t.urunler || []).map((u, i) => `<div class="sh-satir3"><input placeholder="Oda" maxlength="40" value="${esc(u.oda)}" onchange="DM.shListe('urunler', ${i}, 'oda', this.value)"><input placeholder="Ürün" maxlength="80" value="${esc(u.ad)}" onchange="DM.shListe('urunler', ${i}, 'ad', this.value)"><input type="number" min="1" max="99" value="${+u.adet || 1}" onchange="DM.shListe('urunler', ${i}, 'adet', +this.value || 1)"><button class="btn dm-ikincil" aria-label="Sil" onclick="DM.shSil('urunler', ${i})">✕</button></div>`).join('')}
        <button class="btn dm-ikincil" onclick="DM.shEkle('urunler')">+ Ürün / oda</button></details>

      <details class="sh-blok" ${kayitDurum === 'hazirlaniyor' ? 'open' : ''}><summary>Araç yükleme: parçalar (${yuklenen}/${(t.parcalar || []).length})</summary>
        ${(t.parcalar || []).length ? `<div class="crm-aksiyon"><button class="btn dm-ikincil" onclick="DM.shTumParca(true)">Tümünü yüklendi işaretle</button></div>
          ${t.parcalar.map((p, i) => `<label class="sh-onay ${p.yuklendi ? 'tamam' : ''}"><input type="checkbox" ${p.yuklendi ? 'checked' : ''} onchange="DM.shListe('parcalar', ${i}, 'yuklendi', this.checked)"> <code>${esc(p.kod)}</code> ${esc(p.ad)}</label>`).join('')}`
          : `<p style="font-size:12.5px;color:var(--text-muted)">Bu siparişte etiketli parça listesi yok. Parça etiketleri oluşturulduysa “Parçaları getir”e basın.</p>`}
        <button class="btn dm-ikincil" onclick="DM.shParcaGetir()">Parçaları getir</button></details>

      <details class="sh-blok"><summary>Aksesuarlar (${(t.aksesuarlar || []).filter(a => a.var).length}/${(t.aksesuarlar || []).length})</summary>
        ${(t.aksesuarlar || []).map((a, i) => `<div class="sh-satir3"><label class="sh-onay ${a.var ? 'tamam' : ''}" style="margin:0"><input type="checkbox" ${a.var ? 'checked' : ''} onchange="DM.shListe('aksesuarlar', ${i}, 'var', this.checked)"> Araçta</label><input placeholder="Aksesuar (menteşe, ray, kulp…)" maxlength="80" value="${esc(a.ad)}" onchange="DM.shListe('aksesuarlar', ${i}, 'ad', this.value)"><input type="number" min="1" max="999" value="${+a.adet || 1}" onchange="DM.shListe('aksesuarlar', ${i}, 'adet', +this.value || 1)"><button class="btn dm-ikincil" aria-label="Sil" onclick="DM.shSil('aksesuarlar', ${i})">✕</button></div>`).join('')}
        <button class="btn dm-ikincil" onclick="DM.shEkle('aksesuarlar')">+ Aksesuar</button></details>

      <details class="sh-blok"><summary>Montaj sırası ve notlar</summary>
        <div class="form-group"><label>Montaj sırası (her satır bir adım)</label><textarea rows="4" maxlength="1500" onchange="DM.shAlan('montajSirasi', this.value)" placeholder="1. Alt dolaplar&#10;2. Tezgâh&#10;3. Üst dolaplar">${esc(t.montajSirasi || '')}</textarea></div>
        <div class="form-group"><label>Ekip notu</label><textarea rows="2" maxlength="1000" onchange="DM.shAlan('notlar', this.value)">${esc(t.notlar || '')}</textarea></div></details>

      <details class="sh-blok" open><summary>Kontrol listesi (${il.tamam}/${il.toplam})</summary>
        ${H.SAHA_KONTROL.map(([a, ad]) => { let x = (t.kontrol || {})[a] || {}; return `<label class="sh-onay buyuk ${x.ok ? 'tamam' : ''}"><input type="checkbox" data-k="${a}" ${x.ok ? 'checked' : ''} onchange="DM.shKontrol('${a}', this.checked)"> ${esc(ad)}${x.ok && x.k ? `<small>${esc(x.k)} · ${esc(String(x.t || '').slice(0, 16).replace('T', ' '))}</small>` : ''}</label>`; }).join('')}</details>

      <details class="sh-blok"><summary>Fotoğraf bağlantıları (${(t.fotoLinkleri || []).length})</summary>
        <p style="font-size:12px;color:var(--text-muted)">Fotoğrafları Google Drive klasörüne yükleyip paylaşım bağlantısını buraya ekleyin (dosya bu sisteme yüklenmez).</p>
        ${(t.fotoLinkleri || []).map((f, i) => `<div class="sh-satir2"><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.aciklama || 'Fotoğraf ' + (i + 1))}</a><button class="btn dm-ikincil" aria-label="Sil" onclick="DM.shSil('fotoLinkleri', ${i})">✕</button></div>`).join('')}
        <div class="sh-satir2"><input id="shFotoUrl" placeholder="https://drive.google.com/..." maxlength="390"><input id="shFotoAc" placeholder="Açıklama" maxlength="80"><button class="btn dm-ikincil" onclick="DM.shFotoEkle()">Ekle</button></div></details>

      <details class="sh-blok" ${kayitDurum === 'sahada' ? 'open' : ''}><summary>Teslim bilgisi</summary>
        <div class="dm-form-grid"><div class="form-group"><label>Teslim alan</label><input maxlength="80" value="${esc((t.teslim || {}).ad || '')}" onchange="DM.shTeslim('ad', this.value)"></div>
        <div class="form-group"><label>Teslim tarihi</label><input type="date" value="${esc((t.teslim || {}).tarih || '')}" onchange="DM.shTeslim('tarih', this.value)"></div>
        <div class="form-group tam"><label>Müşterinin notu</label><input maxlength="300" value="${esc((t.teslim || {}).not || '')}" onchange="DM.shTeslim('not', this.value)"></div></div>
        <p class="sh-uyari">ℹ️ Bu teslim kaydı bilgilendirme amaçlıdır; yasal imza veya sözleşme yerine geçmez.</p></details>

      <details class="sh-blok" ${bu.length ? 'open' : ''}><summary>Eksik / hasar bildirimleri (${bu.length})</summary>
        ${bu.map(bildirimSatir).join('') || '<small style="color:var(--text-muted)">Bildirim yok.</small>'}
        <div class="crm-aksiyon"><button class="btn dm-ikincil" onclick="DM.shBildirimAc('eksik')">+ Eksik parça</button><button class="btn dm-ikincil" onclick="DM.shBildirimAc('hasar')">+ Hasar</button></div></details>

      <div class="crm-aksiyon v5-buyuk sh-alt">
        <button class="btn btn-primary" id="shKaydetBtn" onclick="DM.shKaydet()" ${!kayitli || degisti() ? '' : 'disabled'}>${kayitli ? 'Kaydet' : 'İş emrini oluştur'}</button>
        ${kayitli && sonraki && !degisti() ? `<button class="btn btn-primary" id="shIleriBtn" onclick="DM.shIlerlet('${sonraki}')">→ ${esc(DURUM[sonraki])}</button>` : ''}
        ${kayitli && patron() && kayitDurum !== 'hazirlaniyor' && !degisti() ? `<button class="btn dm-ikincil" onclick="DM.shGeriAl()">Durumu geri al</button>` : ''}
        ${kayitli ? `<button class="btn dm-ikincil" onclick="DM.shYazdir()">🖨 Yazdır</button>` : ''}</div>`;
  }
  function bildirimSatir(b) {
    let s = DM.siparis(b.siparisId) || {};
    return `<div class="dm-fis" style="cursor:default"><b>${b.tur === 'hasar' ? '⚠️ Hasar' : '📦 Eksik'} · ${esc(s.musteri || b.siparisId)}</b><small>${esc(b.aciklama)}</small>
      <small>${esc(b.kaydeden)} · ${b.zaman && b.zaman.toDate ? b.zaman.toDate().toLocaleString('tr-TR') : ''}${b.fotoLink && linkGecerli(b.fotoLink) ? ` · <a href="${esc(b.fotoLink)}" target="_blank" rel="noopener">Fotoğraf</a>` : ''}</small>
      ${b.durum === 'acik' ? (saha() ? `<button class="btn dm-ikincil" onclick="DM.shBildirimCoz('${esc(b.id)}')">Çözüldü</button>` : '<span class="dm-etiket sari">Açık</span>') : `<span class="dm-etiket yesil">Çözüldü${b.cozum ? ': ' + esc(b.cozum) : ''}</span>`}</div>`;
  }

  DM.shSec = function () { if (degisti() && !confirm('Kaydedilmemiş değişiklikler var. Başka işe geçilsin mi?')) { ciz(); return; } secili = DM.deger('shSiparis') || null; taslak = null; ciz(); };
  DM.sahaIsEmriAc = function (id) { switchTab('sahaView', null); secili = id; taslak = null; ciz(); };
  DM.shAlan = (a, v) => { taslak[a] = String(v); ciz(); };
  DM.shTeslim = (a, v) => { taslak.teslim = Object.assign({}, taslak.teslim, { [a]: String(v) }); ciz(); };
  DM.shListe = (l, i, a, v) => { taslak[l][i][a] = v; ciz(); };
  DM.shSil = (l, i) => { taslak[l].splice(i, 1); ciz(); };
  DM.shEkle = l => { taslak[l] = taslak[l] || []; taslak[l].push(l === 'urunler' ? { oda: '', ad: '', adet: 1 } : { ad: '', adet: 1, var: false }); ciz(); };
  DM.shTumParca = v => { (taslak.parcalar || []).forEach(p => p.yuklendi = v); ciz(); };
  DM.shParcaGetir = function () {
    db.collection('parca_takip').doc(secili).get().then(d => {
      let l = d.exists ? (d.data().parcalar || []) : [];
      if (!l.length) { alert('Bu sipariş için parça etiketi bulunamadı.'); return; }
      let eski = Object.fromEntries((taslak.parcalar || []).map(p => [p.kod, p.yuklendi]));
      taslak.parcalar = l.slice(0, 300).map(p => ({ kod: p.kod, ad: p.ad, yuklendi: !!eski[p.kod] })); ciz();
    }).catch(DM.hata);
  };
  DM.shFotoEkle = function () {
    let u = DM.deger('shFotoUrl'), a = DM.deger('shFotoAc');
    if (!linkGecerli(u)) { alert('Bağlantı https:// ile başlamalı (örn. Google Drive paylaşım bağlantısı).'); return; }
    if ((taslak.fotoLinkleri || []).length >= 30) { alert('En fazla 30 bağlantı eklenebilir.'); return; }
    (taslak.fotoLinkleri = taslak.fotoLinkleri || []).push({ url: u, aciklama: a }); ciz();
  };
  DM.shKontrol = function (a, ok) {
    if (ok && a === 'yukleme') {
      let p = taslak.parcalar || [], eksik = p.filter(x => !x.yuklendi).length, ak = (taslak.aksesuarlar || []).filter(x => !x.var).length;
      if ((eksik || ak) && !confirm(`${eksik} parça ve ${ak} aksesuar araçta işaretlenmedi. Yine de “Araç yüklemesi tamamlandı” işaretlensin mi?`)) { ciz(); return; }
    }
    taslak.kontrol = Object.assign({}, taslak.kontrol, { [a]: ok ? { ok: true, k: DM.kullanici(), t: new Date().toISOString() } : { ok: false } });
    // Tamamlanmış işte kontrol kaldırılamaz (kurallar da izin vermez)
    if (!ok && (emirler[secili] || {}).durum === 'tamamlandi') { alert('Tamamlanmış işin kontrolleri kaldırılamaz.'); taslak = null; }
    ciz();
  };
  function kaydet(ek, btn, mesaj) {
    let kayitli = emirler[secili], v = Object.assign(temiz(taslak), ek || {}, { siparisId: secili, guncelleyen: DM.kullanici(), guncelleme: DM.zaman() });
    if (!kayitli) Object.assign(v, { olusturan: DM.kullanici(), olusturma: DM.zaman() });
    v.urunler = (v.urunler || []).filter(u => u.ad || u.oda);
    v.aksesuarlar = (v.aksesuarlar || []).filter(a => a.ad);
    return DM5.kilitle(btn, () => db.collection('saha_is_emirleri').doc(secili).set(v, { merge: true }))
      .then(() => { taslak = null; DM5.bildir(mesaj || 'İş emri kaydedildi.'); }).catch(DM.hata);
  }
  DM.shKaydet = function () {
    if (!saha()) return;
    let d = (emirler[secili] || {}).durum || 'hazirlaniyor';
    if (d !== 'hazirlaniyor' && !(taslak.kontrol && taslak.kontrol.yukleme && taslak.kontrol.yukleme.ok)) { alert('Araç yüklemesi işaretli olmadan bu aşamadaki iş kaydedilemez.'); return; }
    kaydet(null, 'shKaydetBtn');
  };
  DM.shIlerlet = function (yeni) {
    let e = emirler[secili] || {};
    if (!H.sahaGecisGecerli(e.durum, yeni, e.kontrol)) {
      alert(yeni === 'yuklendi' ? 'Önce “Araç yüklemesi tamamlandı” kontrolünü işaretleyip kaydedin.' : yeni === 'tamamlandi' ? 'İş, 8 kontrolün tamamı işaretlenmeden tamamlanamaz.' : 'Bu geçiş yapılamaz.');
      return;
    }
    if (yeni === 'tamamlandi' && bildirimler.some(b => b.siparisId === secili && b.durum === 'acik') && !confirm('Açık eksik/hasar bildirimi var. İş yine de tamamlansın mı?')) return;
    kaydet({ durum: yeni, durumZamanlari: Object.assign({}, e.durumZamanlari, { [yeni]: new Date().toISOString() }) }, 'shIleriBtn', 'Durum: ' + DURUM[yeni]);
  };
  DM.shGeriAl = function () {
    if (!patron()) return;
    let e = emirler[secili] || {}, onceki = SIRA[SIRA.indexOf(e.durum) - 1];
    if (!onceki || !confirm(`Durum “${DURUM[onceki]}” aşamasına geri alınsın mı?`)) return;
    kaydet({ durum: onceki }, null, 'Durum geri alındı.');
  };
  DM.shBildirimAc = function (tur) {
    if (!saha()) return;
    DM.pencere(tur === 'hasar' ? 'Hasar bildirimi' : 'Eksik parça bildirimi', `<div data-v5-form>
      <div class="form-group"><label>Açıklama</label><textarea id="sbAciklama" rows="3" maxlength="600" placeholder="${tur === 'hasar' ? 'Örn: Üst dolap kapağında nakliye çiziği' : 'Örn: 2 adet frenli menteşe eksik'}"></textarea></div>
      <div class="form-group"><label>Fotoğraf bağlantısı (isteğe bağlı)</label><input id="sbFoto" maxlength="390" placeholder="https://drive.google.com/..."></div></div>`,
      `<button class="btn btn-primary" id="sbKaydetBtn" onclick="DM.shBildirimKaydet('${tur}')">Bildir</button>`);
  };
  DM.shBildirimKaydet = function (tur) {
    let a = DM.deger('sbAciklama'), f = DM.deger('sbFoto');
    if (a.length < 3) { alert('Kısa bir açıklama yazın.'); return; }
    if (f && !linkGecerli(f)) { alert('Fotoğraf bağlantısı https:// ile başlamalı.'); return; }
    DM5.kilitle('sbKaydetBtn', () => db.collection('saha_bildirimleri').add({ siparisId: secili, tur, aciklama: a, fotoLink: f, durum: 'acik', kaydeden: DM.kullanici(), zaman: DM.zaman() }))
      .then(() => { DM.pencereKapat(true); DM5.bildir('Bildirim kaydedildi.'); }).catch(DM.hata);
  };
  DM.shBildirimCoz = function (id) {
    DM.pencere('Bildirimi kapat', `<div data-v5-form class="form-group"><label>Nasıl çözüldü?</label><input id="sbCozum" maxlength="300" placeholder="Örn: Yeni kapak takıldı"></div>`,
      `<button class="btn btn-primary" id="sbCozBtn" onclick="DM.shBildirimCozKaydet('${esc(id)}')">Çözüldü</button>`);
  };
  DM.shBildirimCozKaydet = function (id) {
    DM5.kilitle('sbCozBtn', () => db.collection('saha_bildirimleri').doc(id).update({ durum: 'cozuldu', cozum: DM.deger('sbCozum').slice(0, 300), cozen: DM.kullanici(), cozumZamani: DM.zaman() }))
      .then(() => { DM.pencereKapat(true); DM5.bildir('Bildirim kapatıldı.'); }).catch(DM.hata);
  };
  // Yazdırılabilir iş emri: fiyat/maliyet yok
  DM.shYazdir = function () {
    let e = emirler[secili]; if (!e) return; let s = DM.siparis(secili) || {};
    let tablo = (b, satir) => `<table><thead><tr>${b.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${satir}</tbody></table>`;
    let html = `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Montaj İş Emri – ${esc(s.musteri || '')}</title><style>
      body{font-family:Inter,Arial,sans-serif;margin:24px;color:#1c1b19;font-size:12.5px}h1{font-size:19px;margin:0}h2{font-size:14px;margin:16px 0 4px;border-bottom:1px solid #999}
      table{width:100%;border-collapse:collapse}td,th{border:1px solid #bbb;padding:5px 7px;text-align:left}small{color:#555}pre{white-space:pre-wrap;font-family:inherit;margin:0}@media print{button{display:none}}</style></head><body>
      <h1>Doğançay Mobilya – Montaj İş Emri</h1><small>Sipariş: ${esc(secili)} · Yazdırma: ${new Date().toLocaleString('tr-TR')}</small>
      <h2>Bilgi</h2>${tablo(['Müşteri', 'Telefon', 'Tarih / saat', 'Sorumlu / ekip'], `<tr><td>${esc(s.musteri || '')}</td><td>${esc(s.telefon || '')}</td><td>${esc(DM.tarihYaz(e.tarih))} ${esc(e.saat || '')}</td><td>${esc(e.sorumlu || '')} ${esc(e.ekip || '')}</td></tr>`)}
      <p><b>Adres:</b> ${esc(e.konum || '-')}</p>
      <h2>Ürünler ve odalar</h2>${tablo(['Oda', 'Ürün', 'Adet'], (e.urunler || []).map(u => `<tr><td>${esc(u.oda)}</td><td>${esc(u.ad)}</td><td>${+u.adet || 1}</td></tr>`).join(''))}
      <h2>Parçalar (${(e.parcalar || []).length})</h2>${tablo(['Kod', 'Parça', 'Araçta'], (e.parcalar || []).map(p => `<tr><td>${esc(p.kod)}</td><td>${esc(p.ad)}</td><td>${p.yuklendi ? '✓' : '☐'}</td></tr>`).join(''))}
      <h2>Aksesuarlar</h2>${tablo(['Aksesuar', 'Adet', 'Araçta'], (e.aksesuarlar || []).map(a => `<tr><td>${esc(a.ad)}</td><td>${+a.adet || 1}</td><td>${a.var ? '✓' : '☐'}</td></tr>`).join(''))}
      <h2>Montaj sırası</h2><pre>${esc(e.montajSirasi || '-')}</pre>
      <h2>Kontrol listesi</h2>${tablo(['Kontrol', 'Durum'], H.SAHA_KONTROL.map(([a, ad]) => `<tr><td>${esc(ad)}</td><td>${(e.kontrol || {})[a] && e.kontrol[a].ok ? '✓' : '☐'}</td></tr>`).join(''))}
      ${e.notlar ? `<h2>Not</h2><pre>${esc(e.notlar)}</pre>` : ''}
      <h2>Teslim</h2><p>Teslim alan: ${esc((e.teslim || {}).ad || '……………………')} · Tarih: ${esc((e.teslim || {}).tarih || '……………')}</p>
      <p><small>Bu belge iş takibi içindir; teslim bilgisi bilgilendirme amaçlıdır, yasal imza veya sözleşme yerine geçmez.</small></p>
      <button onclick="print()">Yazdır</button></body></html>`;
    let w = window.open('', '_blank'); if (!w) { alert('Açılır pencere engellendi.'); return; } w.document.write(html); w.document.close();
  };

  DM.sdEkSekmeler.push({ k: 'saha', ad: 'Saha iş emri', ciz(g, s) {
    let e = emirler[s.id];
    g.innerHTML = `${e ? `<div class="dm-ozet"><span>Durum: <b>${esc(DURUM[e.durum])}</b></span><span>Kontrol: <b>${H.sahaIlerleme(e.kontrol).tamam}/8</b></span><span>Tarih: <b>${esc(DM.tarihYaz(e.tarih))}</b></span></div>` : '<div class="dm-bos">Saha iş emri yok.</div>'}
      <div class="crm-aksiyon"><button class="btn btn-primary" onclick="DM.pencereKapat(); DM.sahaIsEmriAc('${esc(s.id)}')">İş emrini aç</button></div>`;
  } });
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => {
    let l = bildirimler.filter(b => b.durum === 'acik').slice(0, 4).map(b => ({ o: 2, h: gorev(b.tur === 'hasar' ? '⚠️' : '📦', `Saha bildirimi: ${esc((DM.siparis(b.siparisId) || {}).musteri || '')}`, esc(b.aciklama.slice(0, 60)), `DM.sahaIsEmriAc('${esc(b.siparisId)}')`) }));
    let bugun = DM.bugunIso();
    Object.entries(emirler).filter(([, e]) => e.tarih === bugun && e.durum === 'hazirlaniyor').slice(0, 3)
      .forEach(([id]) => l.push({ o: 2, h: gorev('🚚', `Bugün montaj: araç yüklemesi bekliyor`, esc((DM.siparis(id) || {}).musteri || ''), `DM.sahaIsEmriAc('${esc(id)}')`) }));
    return l;
  });

  const css = document.createElement('style');
  css.textContent = `.sh-blok{border:1px solid var(--border);border-radius:12px;padding:8px 12px;margin:8px 0;background:#fff}.sh-blok summary{font-weight:600;min-height:40px;display:flex;align-items:center;cursor:pointer}
    .sh-onay{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-height:44px;padding:6px 8px;border-radius:10px;border:1px solid var(--border);margin:5px 0;font-size:13.5px;overflow-wrap:anywhere}
    .sh-onay input{width:22px;height:22px;flex:none}.sh-onay.tamam{background:#ecfdf5;border-color:#86efac}.sh-onay.buyuk{font-size:14.5px;min-height:52px}.sh-onay small{flex-basis:100%;color:var(--text-muted);font-size:11.5px;padding-left:30px}
    .sh-satir3{display:grid;grid-template-columns:1fr 1.5fr 64px 44px;gap:6px;margin:5px 0}.sh-satir3 input{min-height:42px;min-width:0}
    .sh-satir2{display:flex;gap:6px;margin:5px 0;align-items:center;flex-wrap:wrap}.sh-satir2 input{flex:1;min-width:120px;min-height:42px}
    .sh-uyari{font-size:12px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:6px 8px}
    .sh-alt{position:sticky;bottom:calc(64px + env(safe-area-inset-bottom));background:var(--bg-card,#fff);padding:8px 0;z-index:5}
    @media (max-width:600px){.sh-satir3{grid-template-columns:1fr 1fr 56px 44px}}`;
  document.head.appendChild(css);

  DM.siparisDinle(() => { let v = document.getElementById('sahaView'); if (v && v.classList.contains('active')) ciz(); });
  DM.modul({
    id: 'sahaView', baslik: 'Saha İş Emri', kisa: 'Saha', sonra: 'secimView',
    ikon: 'M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9l1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">🚚 Montaj Saha İş Emri</h2></div><div id="shGovde"></div></div>`,
    baslat, ac: ciz
  });
})();
