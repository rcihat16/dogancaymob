// ============================================================================
// V7 – Atölye tablet ekranı (tam ekran, eldivenle kullanılabilir büyük düğmeler)
// Yeni koleksiyon / kural yoktur:
//   okuma  → kapasite_plan (günün işleri), parca_takip, saha_bildirimleri
//   okutma → DM.parcaAsama (parca_takip + değiştirilemez parca_hareketleri kaydı)
//   eksik / hasar → saha_bildirimleri (Kontrol Merkezi'nde ve Saha İş Emri'nde görünür)
// Açılış: menü, panel.html#atolye ya da uygulama kısayolu. Seçilen istasyon cihazda hatırlanır. Fiyat / maliyet gösterilmez.
// ============================================================================
(function () {
  'use strict';
  const H = window.DMH7, H5 = window.DMH5;
  const BANT = { '0': '', '1U': 'Bant: 1 uzun', '2U': 'Bant: 2 uzun', '1U1K': 'Bant: 1 uzun + 1 kısa', '2U1K': 'Bant: 2 uzun + 1 kısa', '2U2K': 'Bant: 4 kenar' };
  const BLOKAJ = { malzeme: 'Malzeme bekleniyor', tasarim: 'Ölçü / tasarım bekleniyor', musteri: 'Müşteri bekleniyor', diger: 'Beklemede' };
  const bellek = { al(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, yaz(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* gizli mod */ } } };
  let ist = H.istasyon(bellek.al('dm_atolye_ist')) ? bellek.al('dm_atolye_ist') : 'teslim';
  let acikIs = null, sayfa = null, sonuclar = [], atlamaIzni = {}, cizZaman = null, saatZaman = null, sonGun = '', uyanik = null, kameraAcik = false;
  const el = id => document.getElementById(id);
  const aktif = () => { let v = el('atolyeView'); return !!v && v.classList.contains('active'); };
  const takip = id => (DM.parcaTakip ? DM.parcaTakip(id) : null);
  const musteri = id => (DM.siparis(id) || {}).musteri || id;
  const gunYaz = iso => new Date(iso + 'T12:00:00').toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
  const acikBildirim = id => (DM.sahaBildirimleri ? DM.sahaBildirimleri() : []).filter(b => b.durum === 'acik' && (!id || b.siparisId === id));

  // ------------------------------------------------------------------ çizim
  function isler() {
    let sip = {}; siparisleriListele().forEach(s => sip[s.id] = s);
    // 7 kaparo alındı · 8 üretim planlandı · 9 imalatta (montaja hazır ve sonrası atölyede değildir)
    return { sip, g: H.gununIsleri(DM.kapasitePlani(true), takip, ist, id => sip[id] && durumBilgi(sip[id].durum).sira <= 9) };
  }
  function kart(x, s) {
    let d = x.durum, b = acikBildirim(x.id).length;
    let etiket = x.blokaj ? ['gri', BLOKAJ[x.blokaj] || BLOKAJ.diger] : x.gecikti || x.risk === 'gecikme' ? ['kirmizi', 'Gecikiyor'] : x.risk === 'sinirda' ? ['sari', 'Acele'] : null;
    return `<button class="at-kart" data-at="is" data-v="${esc(x.id)}">
      <span class="at-kart-ust"><b>${esc(x.musteri)}</b>${etiket ? `<i class="at-et ${etiket[0]}">${esc(etiket[1])}</i>` : ''}</span>
      <span class="at-alt">${esc(TUR_ADLARI[s.mobilyaTuru] || 'Mobilya')}${ist === 'teslim' ? (x.ebat && x.ebat.beklenen ? ` · Geleceği gün: ${esc(DM.tarihYaz(x.ebat.beklenen))}` : ' · Ebatlamacıya gönderim kaydı yok') : x.sonGun ? ' · Atölyeden çıkış: ' + esc(DM.tarihYaz(x.sonGun)) : ''}</span>
      ${d ? `<span class="at-cubuk"><i style="width:${Math.round(d.biten / d.toplam * 100)}%"></i></span><span class="at-say"><b>${d.biten} / ${d.toplam}</b> parça${ist === 'teslim' ? ' geldi' : d.hazir ? ` · ${d.hazir} parça hazır` : ist === 'montaj' ? ' · ebatlamacıdan parça bekleniyor' : ' · montajdan parça bekleniyor'}</span>` : '<span class="at-say">Parça etiketi oluşturulmamış</span>'}
      ${b ? `<span class="at-say uyari">${b} açık eksik / hasar bildirimi</span>` : ''}</button>`;
  }
  function listeCiz() {
    let { sip, g } = isler(), bugunMu = g.gun === DM.bugunIso();
    return `<h2 class="at-baslik">${ist === 'teslim' ? 'Bugün gelecek parçalar' : bugunMu ? 'Bugünkü işler' : 'Sıradaki iş günü'} <small>${esc(gunYaz(g.gun))}</small></h2>
      <div class="at-izgara">${g.bugun.map(x => kart(x, sip[x.id])).join('') || `<div class="at-bos">${esc(H.istasyon(ist).ad)} istasyonunda ${bugunMu ? 'bugün için' : 'bu gün için'} bekleyen iş yok.</div>`}</div>
      ${g.sonra.length ? `<h2 class="at-baslik">${ist === 'teslim' ? 'Daha sonra gelecekler' : 'Sırada'}</h2><div class="at-izgara soluk">${g.sonra.map(x => kart(x, sip[x.id])).join('')}</div>` : ''}
      ${g.biten ? `<p class="at-not">Bu istasyonda bitmiş iş: ${g.biten}</p>` : ''}`;
  }
  function isCiz() {
    let s = DM.siparis(acikIs) || {}, d = H.istasyonDurumu(takip(acikIs), ist), I = H.istasyon(ist), bl = acikBildirim(acikIs);
    let grup = (ad, durum) => { let l = d.parcalar.filter(x => x.durum === durum); return l.length ? `<h3 class="at-baslik">${ad} <small>${l.length}</small></h3><div class="at-parcalar">${l.map(x => `<button class="at-parca ${durum}" data-at="parca" data-v="${esc(x.p.kod)}"><b>${esc(x.no)}</b><span>${esc(x.p.ad)}<small>${esc(x.p.en)} × ${esc(x.p.boy)} mm${x.p.malzeme ? ' · ' + esc(x.p.malzeme) : ''}</small>${x.bekledigi.length ? `<small>Bekliyor: ${esc(x.bekledigi.join(', '))}</small>` : ''}</span></button>`).join('')}</div>` : ''; };
    return `<div class="at-is-ust"><button class="at-btn" data-at="geri">‹ İşler</button><div><b>${esc(s.musteri || acikIs)}</b><span class="at-alt">${esc(TUR_ADLARI[s.mobilyaTuru] || '')}${d ? ` · ${esc(I.ad)}: ${d.biten} / ${d.toplam} parça` : ''}</span></div>
        ${d ? '<button class="at-btn" data-at="tuslar">Numara gir</button>' : ''}</div>
      ${ist === 'teslim' && d && d.kalan ? `<button class="at-btn ana at-toplu" data-at="toplu">✓ ${d.biten ? 'Kalanların' : 'Parçaların'} hepsi geldi (${H.topluTeslim(takip(acikIs), bl).gelen.length})</button><p>Önce eksik ya da hasarlı parçaya dokunup bildirin; o parçalar “hepsi geldi”ye katılmaz.</p>` : ''}
      ${bl.map(b => `<div class="at-bildirim"><b>${b.tur === 'hasar' ? 'Hasar' : 'Eksik'}</b> ${esc(b.aciklama)}</div>`).join('')}
      ${d ? (d.kalan ? '' : `<div class="at-bitti">✓ ${esc(I.ad)} bu iş için tamamlandı</div>`) + grup(ist === 'teslim' ? 'Beklenen' : 'Yapılacak', 'hazir') + grup('Henüz hazır değil', 'bekliyor') + grup(ist === 'teslim' ? 'Gelen' : 'Bitti', 'bitti')
        : '<div class="at-bos">Bu işin parça etiketleri henüz oluşturulmamış. Ofis, “Parça Etiketleri (QR)” ekranından etiketleri oluşturup yazdırınca parçalar burada görünür.</div>'}`;
  }
  function ciz() {
    if (!aktif() || !siparisSnapshot) return;
    sonGun = DM.bugunIso();
    if (acikIs && !DM.siparis(acikIs)) acikIs = null;
    el('atIstasyonlar').innerHTML = H.ISTASYONLAR.map(x => `<button class="${x.k === ist ? 'secili' : ''}" aria-pressed="${x.k === ist}" data-at="ist" data-v="${x.k}">${esc(x.ad)}</button>`).join('');
    el('atIcerik').innerHTML = acikIs ? isCiz() : listeCiz();
  }
  function yenile() { clearTimeout(cizZaman); cizZaman = setTimeout(ciz, 80); }
  DM.atolyeYenile = yenile;
  function saat() { let e = el('atSaat'); if (e) e.textContent = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }); if (sonGun && sonGun !== DM.bugunIso()) ciz(); }

  // ------------------------------------------------------------------ okutma
  let ses = null;
  function bip(iyi) {
    try {
      ses = ses || new (window.AudioContext || window.webkitAudioContext)(); if (ses.state === 'suspended') ses.resume();
      let o = ses.createOscillator(), g = ses.createGain(); o.connect(g); g.connect(ses.destination);
      o.type = iyi ? 'sine' : 'square'; o.frequency.value = iyi ? 1200 : 220; g.gain.value = .25; o.start(); o.stop(ses.currentTime + (iyi ? .12 : .45));
    } catch (e) { /* ses yoksa görsel uyarı yeterli */ }
    if (navigator.vibrate) navigator.vibrate(iyi ? 60 : [200, 100, 200]);
  }
  function sonucCiz() {
    let k = el('atSonuc'); if (!k) return;
    let [x, ...eski] = sonuclar;
    k.className = 'at-sonuc ' + (x ? x.sinif : '');
    k.innerHTML = x ? `<b>${esc(x.baslik)}</b><span>${esc(x.metin)}</span>` : '<b>Okutmaya hazır</b><span>Etiketi okuyucuya ya da kameraya gösterin.</span>';
    el('atGecmis').innerHTML = eski.slice(0, 4).map(y => `<div class="${y.sinif}"><b>${esc(y.baslik)}</b> ${esc(y.metin)}</div>`).join('');
  }
  function sonuc(sinif, baslik, metin) { let x = { sinif, baslik, metin }; sonuclar.unshift(x); sonuclar.length = Math.min(sonuclar.length, 5); sonucCiz(); return x; }

  function ilerlet(kod, parca, siparisId) {
    let I = H.istasyon(ist), no = kod.slice(kod.lastIndexOf('-') + 1);
    let x = sonuc('bekle', `${no} kaydediliyor…`, navigator.onLine ? `${parca.ad} · ${musteri(siparisId)}` : 'İnternet yok. Kayıt bağlantı gelince gönderilir; bu ekranı kapatmayın.');
    return DM.parcaAsama(kod, I.hedef, 'tablet: ' + I.ad).then(ok => {
      Object.assign(x, ok ? { sinif: 'tamam', baslik: `✓ ${no} ${I.yapildi}`, metin: `${parca.ad} · ${musteri(siparisId)}` } : { sinif: 'hata', baslik: `${no} kaydedilemedi`, metin: 'Tekrar okutun; olmazsa ofise haber verin.' });
      bip(ok); sonucCiz(); yenile(); if (ok) eksigiKapat(kod, siparisId);
      return ok ? 'ilerledi' : 'hata';
    });
  }
  // Parça sonradan gelince "Parça yok" bildirimi kendiliğinden kapanır; hasar bildirimini ofis kapatır
  function eksigiKapat(kod, siparisId) {
    if (ist !== 'teslim') return;
    acikBildirim(siparisId).filter(b => b.tur === 'eksik' && H.bildirimParcasi(b) === kod && b.aciklama.includes('] Parça yok')).forEach(b => db.collection('saha_bildirimleri').doc(b.id)
      .update({ durum: 'cozuldu', cozum: 'Parça geldi (tablet)', cozen: DM.kullanici(), cozumZamani: DM.zaman() }).catch(e => console.warn('Bildirim kapatılamadı:', e.message)));
  }
  // Her parça ayrı okutma kaydıyla yazılır (güvenlik kuralı atölyeye toplu güncelleme vermez)
  let topluSuruyor = false;
  async function topluTeslim() {
    if (topluSuruyor || !sayfa) return;
    let id = sayfa.siparisId, { gelen, haric } = H.topluTeslim(takip(id), acikBildirim(id)), n = 0;
    sayfaKapat(); if (!gelen.length) return;
    if (!navigator.onLine) { bip(false); sonuc('hata', 'İnternet yok', 'Toplu teslim için bağlantı gerekir.'); return; }
    topluSuruyor = true; let x = sonuc('bekle', `0 / ${gelen.length} kaydediliyor…`, 'Bitene kadar bu ekranı kapatmayın.');
    for (let p of gelen) { if (!(await DM.parcaAsama(p.kod, 'bantlandi', 'tablet: Parça teslim (toplu)'))) break; n++; x.baslik = `${n} / ${gelen.length} kaydediliyor…`; sonucCiz(); }
    topluSuruyor = false; let ok = n === gelen.length;
    Object.assign(x, { sinif: ok ? 'tamam' : 'hata', baslik: ok ? `✓ ${n} parça geldi` : `${n} / ${gelen.length} kaydedildi`, metin: ok ? musteri(id) + (haric.length ? ` · ${haric.length} parça eksik / hasarlı` : '') : 'Kalanlar için düğmeye tekrar basın.' });
    bip(ok); sonucCiz(); yenile();
  }
  DM.atOkut = function (metin) {
    let kod = DM.parcaKodAyikla(metin), c = DMH.parcaKodCoz(kod), t = c && takip(c.siparisId);
    // Bildirim formu açıkken okutulan etiket, bildirimin parçası olur; aşama değişmez
    if (sayfa && sayfa.tur === 'bildir') {
      let p = t && t.parcalar.find(x => x.kod === kod);
      if (p) { bildirimOku(); sayfa.siparisId = c.siparisId; sayfa.parca = p; sayfaCiz(); bip(true); } else { bip(false); sonuc('hata', 'Parça bulunamadı', kod); }
      return Promise.resolve(p ? 'bildirim' : 'hata');
    }
    let v = H.okutma(kod, t, ist, acikIs), no = c ? kod.slice(kod.lastIndexOf('-') + 1) : '';
    if (sayfa && sayfa.tur === 'atla' && sayfa.kod === kod) return Promise.resolve('atla');
    sayfaKapat();
    if (v.tur === 'yanlis_siparis') { bip(false); sonuc('hata', 'YANLIŞ İŞ', `Bu parça “${musteri(v.siparisId)}” işine ait. Açık iş: ${musteri(acikIs)}`); return Promise.resolve(v.tur); }
    if (v.tur === 'gecersiz' || v.tur === 'bulunamadi') { bip(false); sonuc('hata', v.tur === 'gecersiz' ? 'Kod okunamadı' : 'Parça bulunamadı', v.tur === 'gecersiz' ? 'Etiketi tekrar okutun ya da işi açıp numarasını girin.' : kod); return Promise.resolve(v.tur); }
    if ((DM.siparis(v.siparisId) || {}).iptal) { bip(false); sonuc('hata', 'SİPARİŞ İPTAL', `${musteri(v.siparisId)} siparişi iptal edilmiş. Ofise sorun.`); return Promise.resolve('iptal'); }
    if (v.tur === 'zaten') { bip(false); sonuc('uyari', `${no} zaten tamam`, `${v.parca.ad} bu istasyonda daha önce işaretlenmiş.`); return Promise.resolve(v.tur); }
    if (v.tur === 'atla' && !atlamaIzni[v.siparisId + '|' + ist]) { bip(false); sayfa = { tur: 'atla', kod, parca: v.parca, siparisId: v.siparisId, atlanan: v.atlanan }; sayfaCiz(); return Promise.resolve(v.tur); }
    return ilerlet(kod, v.parca, v.siparisId);
  };
  // El tipi okuyucu klavye gibi yazar ve Enter gönderir: odak gerekmeden yakalanır
  let tampon = '', tamponZaman = 0;
  document.addEventListener('keydown', e => {
    if (!aktif() || e.ctrlKey || e.altKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) return;
    if (Date.now() - tamponZaman > 1000) tampon = '';
    tamponZaman = Date.now();
    if (e.key === 'Enter') { if (tampon.length >= 3) { e.preventDefault(); let m = tampon; tampon = ''; DM.atOkut(m); } return; }
    if (e.key && e.key.length === 1) { tampon += e.key; if (e.key === ' ') e.preventDefault(); }
  }, true);

  function kamera() {
    if (kameraAcik) { DM.qrKameraKapat(); return; }
    DM.qrKameraAc(el('atKamera'), DM.atOkut, acik => { kameraAcik = acik; let b = el('atKameraBtn'); if (b) b.textContent = acik ? 'Kamerayı kapat' : 'Kamerayla okut'; });
  }

  // ------------------------------------------------------------------ alt sayfalar (parça, tuş takımı, bildirim, onay)
  function sayfaKapat() { sayfa = null; sayfaCiz(); }
  function bildirimOku() { let n = el('atNot'); if (sayfa && n) sayfa.not = n.value; }
  function sayfaCiz() {
    let k = el('atSayfa'); if (!k) return;
    k.style.display = sayfa ? 'flex' : 'none';
    if (!sayfa) { k.innerHTML = ''; return; }
    let g = '', I = H.istasyon(ist), p = sayfa.parca;
    let parcaBilgi = p ? `<p class="at-buyuk">${esc(p.ad)}</p><p>${esc(p.en)} × ${esc(p.boy)}${p.kalinlik ? ' × ' + esc(p.kalinlik) : ''} mm${p.malzeme ? ' · ' + esc(p.malzeme) : ''}${BANT[p.bant] ? ' · ' + BANT[p.bant] : ''}${p.damar ? ' · Damar: ' + (p.damar === 'en' ? 'enine' : 'boyuna') : ''}${p.modul ? ' · ' + esc(p.modul) : ''}</p>` : '';
    if (sayfa.tur === 'parca') {
      let v = H.okutma(p.kod, takip(sayfa.siparisId), ist, null);
      g = `<h2>Parça ${esc(p.kod.slice(p.kod.lastIndexOf('-') + 1))}</h2>${parcaBilgi}
        ${v.tur === 'zaten' ? `<div class="at-bitti">✓ ${esc(I.yapildi)}</div>` : `<button class="at-btn ana" data-at="yap">✓ ${esc(I.yapildi)}</button>`}
        <div class="at-iki"><button class="at-btn eksik" data-at="bildir" data-v="eksik">Eksik bildir</button><button class="at-btn hasar" data-at="bildir" data-v="hasar">Hasar bildir</button></div>`;
    } else if (sayfa.tur === 'atla') {
      g = `<h2>Önceki adım okutulmamış</h2>${parcaBilgi}<p>Bu parça için okutulmayan istasyon: <b>${esc(sayfa.atlanan.join(', '))}</b>. Yine de “${esc(I.yapildi)}” olarak kaydedilsin mi? Atölyeden geri alınamaz.</p>
        <div class="at-iki"><button class="at-btn" data-at="kapat">Vazgeç</button><button class="at-btn ana" data-at="atlaOnay">Evet, kaydet</button></div>`;
    } else if (sayfa.tur === 'toplu') {
      let r = H.topluTeslim(takip(sayfa.siparisId), acikBildirim(sayfa.siparisId));
      g = `<h2>${r.gelen.length} parça geldi mi?</h2><p class="at-buyuk">${esc(musteri(sayfa.siparisId))}</p>${r.haric.length ? `<p>Bildirilen ${r.haric.length} parça bekleyenlerde kalır.</p>` : ''}<p>Parçaları saydıysanız onaylayın. Atölyeden geri alınamaz.</p>
        <div class="at-iki"><button class="at-btn" data-at="kapat">Vazgeç</button><button class="at-btn ana" data-at="topluOnay">Evet, geldi</button></div>`;
    } else if (sayfa.tur === 'tuslar') {
      g = `<h2>Etiketteki son numara</h2><div class="at-ekran" id="atEkran">${esc(sayfa.no || '–')}</div><div class="at-tuslar">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'Tamam'].map(x => `<button class="at-btn ${x === 'Tamam' ? 'ana' : ''}" data-at="tus" data-v="${x}">${x}</button>`).join('')}</div>`;
    } else if (sayfa.tur === 'bildir') {
      let hasar = sayfa.b === 'hasar', l = hasar ? H.HASAR_TURLERI : H.EKSIK_TURLERI, sip = siparisleriListele();
      let adaylar = sayfa.siparisId ? [] : isler().g, secenek = sayfa.siparisId ? [] : adaylar.bugun.concat(adaylar.sonra);
      let hazir = sayfa.siparisId && sayfa.neden && (sayfa.neden !== 'Diğer' || String(sayfa.not || '').trim().length >= 3);
      g = `<h2>${hasar ? 'Hasar bildir' : 'Eksik bildir'}</h2>
        ${sayfa.siparisId ? `<p class="at-buyuk">${esc(musteri(sayfa.siparisId))}</p>${p ? `<p>Parça ${esc(p.kod.slice(p.kod.lastIndexOf('-') + 1))} · ${esc(p.ad)}</p>` : '<p>Belirli bir parça içinse etiketini şimdi okutabilirsiniz.</p>'}`
          : `<h3>Hangi iş?</h3><div class="at-secim">${secenek.map(x => `<button class="at-btn" data-at="bIs" data-v="${esc(x.id)}">${esc(x.musteri)}<small>${esc(TUR_ADLARI[(sip.find(s => s.id === x.id) || {}).mobilyaTuru] || '')}</small></button>`).join('') || '<p>Bu istasyonda açık iş yok. Parçanın etiketini okutun.</p>'}</div>`}
        <h3>${hasar ? 'Ne oldu?' : 'Ne eksik?'}</h3><div class="at-secim">${l.map(x => `<button class="at-btn ${x === sayfa.neden ? 'secili' : ''}" aria-pressed="${x === sayfa.neden}" data-at="neden" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
        <div class="at-adet"><h3>Kaç adet?</h3><button class="at-btn" data-at="adet" data-v="-1" aria-label="Azalt">−</button><b id="atAdet">${sayfa.adet}</b><button class="at-btn" data-at="adet" data-v="1" aria-label="Artır">+</button></div>
        <input id="atNot" maxlength="300" placeholder="${sayfa.neden === 'Diğer' ? 'Kısaca yazın (zorunlu)' : 'Not (isteğe bağlı)'}" value="${esc(sayfa.not || '')}">
        <button class="at-btn ana" id="atGonder" data-at="gonder" ${hazir ? '' : 'disabled'}>Bildir</button>`;
    }
    k.innerHTML = `<div class="at-panel" role="dialog" aria-modal="true"><button class="at-btn at-x" data-at="kapat" aria-label="Kapat">✕</button>${g}</div>`;
  }
  function bildirAc(tur) {
    let e = sayfa && sayfa.tur === 'parca' ? sayfa : null;
    sayfa = { tur: 'bildir', b: tur, siparisId: e ? e.siparisId : acikIs, parca: e ? e.parca : null, neden: '', adet: 1, not: '' };
    sayfaCiz();
  }
  function gonder() {
    bildirimOku(); let s = sayfa; if (s.gonderiliyor) return;
    s.gonderiliyor = true; el('atGonder').disabled = true;   // çift dokunmada tek kayıt
    let metin = H.bildirimMetni({ istasyon: H.istasyon(ist).ad, neden: s.neden, adet: s.adet, parca: s.parca, not: s.not });
    let ad = s.b === 'hasar' ? 'Hasar' : 'Eksik';
    let is = db.collection('saha_bildirimleri').add({ siparisId: s.siparisId, tur: s.b, aciklama: metin, fotoLink: '', durum: 'acik', kaydeden: DM.kullanici(), zaman: DM.zaman() });
    // Bağlantı yokken kayıt sıraya girer; form açık kalıp tekrar tekrar gönderilmesin
    if (!navigator.onLine) { sonuc('bekle', `${ad} bildirimi sırada`, 'Bağlantı gelince gönderilir; bu ekranı kapatmayın.'); if (sayfa === s) sayfaKapat(); }
    is.then(() => { if (sayfa === s) sayfaKapat(); bip(true); sonuc('tamam', `✓ ${ad} bildirildi`, `${musteri(s.siparisId)} · ${s.neden}`); yenile(); })
      .catch(e => { console.error(e); s.gonderiliyor = false; if (sayfa === s) sayfaCiz(); bip(false); sonuc('hata', 'Bildirim gönderilemedi', 'Tekrar deneyin; olmazsa ofise haber verin.'); });
  }

  const EYLEM = {
    ist(v) { ist = v; bellek.yaz('dm_atolye_ist', v); ciz(); el('atIcerik').scrollTop = 0; },
    is(v) { acikIs = v; ciz(); el('atIcerik').scrollTop = 0; },
    geri() { acikIs = null; ciz(); el('atIcerik').scrollTop = 0; },
    parca(v) { let p = takip(acikIs).parcalar.find(x => x.kod === v); if (p) { sayfa = { tur: 'parca', siparisId: acikIs, parca: p }; sayfaCiz(); } },
    yap() { DM.atOkut(sayfa.parca.kod); },
    toplu() { sayfa = { tur: 'toplu', siparisId: acikIs }; sayfaCiz(); }, topluOnay: topluTeslim,
    atlaOnay() { let s = sayfa; atlamaIzni[s.siparisId + '|' + ist] = true; sayfaKapat(); ilerlet(s.kod, s.parca, s.siparisId); },
    tuslar() { sayfa = { tur: 'tuslar', no: '' }; sayfaCiz(); },
    tus(v) {
      if (v === 'Tamam') { let no = sayfa.no, kod = H.numaradanKod(takip(acikIs), no); if (!no) return; if (kod) DM.atOkut(kod); else { sayfaKapat(); bip(false); sonuc('hata', 'Parça bulunamadı', `Bu işte ${no} numaralı parça yok.`); } return; }
      sayfa.no = v === '⌫' ? sayfa.no.slice(0, -1) : (sayfa.no + v).slice(0, 4); el('atEkran').textContent = sayfa.no || '–';
    },
    bildir(v) { bildirAc(v); },
    bIs(v) { bildirimOku(); sayfa.siparisId = v; sayfaCiz(); },
    neden(v) { bildirimOku(); sayfa.neden = v; sayfaCiz(); },
    adet(v) { bildirimOku(); sayfa.adet = Math.max(1, Math.min(99, sayfa.adet + +v)); el('atAdet').textContent = sayfa.adet; },
    gonder, kamera, kapat: sayfaKapat,
    cik() { bellek.yaz('dm_atolye_acik', null); switchTab(ROLLER[aktifRol].menuler.find(m => m !== 'atolyeView'), null); }
  };

  // ------------------------------------------------------------------ açılış / kapanış
  function ekraniUyanikTut() { if (aktif() && navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(w => { if (aktif()) uyanik = w; else w.release(); }).catch(() => { /* desteklenmiyor */ }); }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { ekraniUyanikTut(); if (aktif()) ciz(); } });
  function ac() {
    document.body.classList.add('at-acik');
    bellek.yaz('dm_atolye_acik', '1');
    ciz(); sonucCiz(); saat(); clearInterval(saatZaman); saatZaman = setInterval(saat, 15000); ekraniUyanikTut();
  }
  const eskiSwitch = window.switchTab;
  window.switchTab = function (v, b) {
    if (v !== 'atolyeView' && document.body.classList.contains('at-acik')) {
      document.body.classList.remove('at-acik'); clearInterval(saatZaman); sayfaKapat();
      if (kameraAcik) DM.qrKameraKapat();
      if (uyanik) { uyanik.release().catch(() => {}); uyanik = null; }
    }
    return eskiSwitch(v, b);
  };

  const css = document.createElement('style');
  css.textContent = `#atolyeView.active{animation:none}body.at-acik{overflow:hidden}body.at-acik #v5Bildirim{display:none !important}
    .at-kok{position:fixed;inset:0;z-index:900;display:flex;flex-direction:column;background:#F5F4F0;color:#202326;font-size:18px;touch-action:manipulation;-webkit-user-select:none;user-select:none}
    .at-kok h2,.at-kok h3{font-family:inherit}.at-kok button{font-family:inherit;cursor:pointer;touch-action:manipulation}.at-kok button:focus-visible{outline:4px solid #2563eb;outline-offset:2px}.at-kok p{margin:0 0 12px;line-height:1.4}
    .at-ust{display:flex;gap:12px;align-items:center;background:#202326;color:#F5F4F0;padding:calc(10px + env(safe-area-inset-top)) 14px 10px}
    .at-ist{display:flex;gap:8px;flex:1;min-width:0}.at-ist button{flex:1;min-width:0;min-height:68px;border:2px solid #4a4f54;border-radius:14px;background:transparent;color:#F5F4F0;font-size:20px;font-weight:600}
    .at-ist button.secili{background:#F5F4F0;color:#202326;border-color:#F5F4F0}.at-saat{font-size:26px;font-weight:600;font-variant-numeric:tabular-nums}
    .at-cik{min-height:68px;padding:0 18px;border:0;border-radius:14px;background:#3a3f44;color:#F5F4F0;font-size:17px}
    .at-govde{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 360px}
    .at-icerik{overflow-y:auto;padding:16px;-webkit-overflow-scrolling:touch}.at-yan{display:flex;flex-direction:column;gap:12px;padding:16px;padding-bottom:calc(16px + env(safe-area-inset-bottom));background:#fff;border-left:1px solid #dcd9d1;overflow-y:auto}
    .at-baslik{font-size:22px;margin:0 0 12px;font-weight:700}.at-baslik small{font-size:17px;font-weight:400;color:#5b6167;margin-left:6px}.at-icerik .at-baslik:not(:first-child){margin-top:24px}
    .at-izgara{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
    .at-kart{display:flex;flex-direction:column;gap:8px;text-align:left;min-height:140px;padding:16px;border:2px solid #dcd9d1;border-radius:16px;background:#fff;color:inherit}.at-kart:active,.at-parca:active,.at-btn:active{background:#e9e6de}
    .at-kart-ust{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}.at-kart-ust b{font-size:22px;overflow-wrap:anywhere}.at-alt{font-size:16px;color:#5b6167}.at-izgara.soluk .at-kart{background:transparent}
    .at-et{font-style:normal;font-size:15px;font-weight:600;padding:5px 10px;border-radius:8px;flex:none;max-width:60%}.at-et.kirmizi{background:#fee2e2;color:#991b1b}.at-et.sari{background:#fef3c7;color:#854d0e}.at-et.gri{background:#e5e7eb;color:#374151}
    .at-cubuk{height:14px;border-radius:7px;background:#e6e3da;overflow:hidden}.at-cubuk i{display:block;height:100%;background:#15803d}.at-say{font-size:17px}.at-say.uyari{color:#991b1b;font-weight:600}
    .at-bos{grid-column:1/-1;padding:28px;border:2px dashed #cfcbc0;border-radius:16px;font-size:19px;color:#5b6167;line-height:1.4}.at-not{margin-top:20px !important;color:#5b6167}
    .at-btn{min-height:68px;padding:10px 18px;border:2px solid #c9c5ba;border-radius:14px;background:#fff;color:#202326;font-size:19px;font-weight:600}.at-btn small{display:block;font-size:15px;font-weight:400;color:#5b6167}
    .at-btn.ana{background:#15803d;border-color:#15803d;color:#fff;font-size:22px;min-height:84px;width:100%}.at-btn.ana:active{background:#166534}.at-btn.secili{background:#202326;border-color:#202326;color:#F5F4F0}.at-btn:disabled{opacity:.45}
    .at-btn.eksik{background:#fef3c7;border-color:#d97706}.at-btn.hasar{background:#fee2e2;border-color:#dc2626}.at-btn.koyu{background:#202326;border-color:#202326;color:#F5F4F0;min-height:84px;font-size:21px}
    .at-sonuc{border-radius:16px;padding:18px;min-height:128px;background:#efede6;display:flex;flex-direction:column;justify-content:center;gap:6px;overflow-wrap:anywhere}.at-sonuc b{font-size:26px;line-height:1.15}.at-sonuc span{font-size:17px}
    .at-sonuc.tamam{background:#15803d;color:#fff}.at-sonuc.hata{background:#b91c1c;color:#fff}.at-sonuc.uyari{background:#fde68a}
    .at-gecmis div{font-size:15.5px;padding:8px 0;border-bottom:1px solid #e6e3da;color:#5b6167;overflow-wrap:anywhere}.at-gecmis .hata b{color:#b91c1c}.at-gecmis .tamam b{color:#15803d}
    .at-yan .at-iki{margin-top:auto}.at-iki{display:grid;grid-template-columns:1fr 1fr;gap:12px}.at-kamera video{width:100%;max-height:260px;object-fit:cover;border-radius:14px;background:#000;display:block}
    .at-is-ust{display:flex;gap:14px;align-items:center;margin-bottom:16px}.at-is-ust>div{flex:1;min-width:0}.at-is-ust b{display:block;font-size:25px;overflow-wrap:anywhere}
    .at-parcalar{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}.at-parca{display:flex;gap:14px;align-items:center;text-align:left;min-height:88px;padding:12px 14px;border:2px solid #c9c5ba;border-radius:14px;background:#fff;color:inherit;font-size:17.5px}
    .at-parca>b{font-size:27px;font-variant-numeric:tabular-nums;flex:none}.at-parca small{display:block;font-size:15px;color:#5b6167}.at-parca span{min-width:0;overflow-wrap:anywhere}.at-parca.bekliyor{background:transparent;border-style:dashed}.at-parca.bitti{background:#e7f5ec;border-color:#86cfa0}.at-parca.bitti>b{color:#15803d}
    .at-bildirim{background:#fee2e2;color:#7f1d1d;border-radius:12px;padding:12px 14px;margin-bottom:10px;font-size:16.5px;overflow-wrap:anywhere}.at-bitti{background:#e7f5ec;color:#166534;border-radius:14px;padding:18px;font-size:21px;font-weight:600;margin-bottom:14px}
    .at-sayfa{position:absolute;inset:0;z-index:5;display:none;align-items:center;justify-content:center;background:rgba(32,35,38,.6);padding:16px}
    .at-panel{position:relative;background:#F5F4F0;border-radius:20px;padding:22px;width:min(720px,100%);max-height:100%;overflow-y:auto;box-sizing:border-box}.at-panel h2{margin:0 84px 16px 0;font-size:25px;min-height:46px}.at-panel h3{font-size:18px;margin:0 0 10px}.at-x{position:absolute;right:16px;top:14px;width:68px}
    .at-btn.at-toplu{margin-bottom:10px}
    .at-buyuk{font-size:22px;font-weight:600}.at-panel .at-iki{margin-top:14px}.at-secim{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-bottom:18px}.at-adet{display:flex;gap:16px;align-items:center;margin-bottom:16px}.at-adet h3{margin:0}.at-adet .at-btn{width:76px;font-size:28px}.at-adet b{font-size:30px;min-width:44px;text-align:center}
    .at-panel input{width:100%;box-sizing:border-box;min-height:64px;font-size:19px;padding:0 16px;border:2px solid #c9c5ba;border-radius:14px;background:#fff;margin-bottom:16px;font-family:inherit}
    .at-ekran{font-size:48px;font-weight:700;text-align:center;background:#fff;border-radius:14px;padding:10px;margin-bottom:14px;font-variant-numeric:tabular-nums}.at-tuslar{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.at-tuslar .at-btn{min-height:80px;font-size:26px}
    @media (max-width:1000px){.at-ist button{font-size:17px}.at-govde{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto}.at-yan{border-left:0;border-top:1px solid #dcd9d1;display:grid;grid-template-columns:1fr 1fr;max-height:46vh}.at-yan .at-iki{margin-top:0}.at-kamera:empty,.at-gecmis{display:none}.at-kamera{grid-column:1/-1;order:-1}.at-sonuc{grid-row:span 2;min-height:0}}
    @media (max-width:640px){.at-ust{flex-wrap:wrap;gap:8px;padding-left:8px;padding-right:8px}.at-ist{order:3;flex-basis:100%;gap:5px}.at-ist button{font-size:12px;min-height:56px;padding:0 2px;border-radius:10px}.at-saat{flex:1}.at-cik{min-height:48px}.at-icerik,.at-yan{padding:10px}.at-izgara,.at-parcalar{grid-template-columns:1fr}.at-yan{gap:8px}.at-sonuc{padding:12px}.at-sonuc b{font-size:19px}.at-sonuc span{font-size:14.5px}.at-btn{font-size:16px;padding:8px}.at-btn.koyu{min-height:64px;font-size:17px}.at-is-ust{gap:8px}.at-is-ust b{font-size:19px}}`;
  document.head.appendChild(css);

  DM.siparisDinle(yenile);
  DM.modul({
    id: 'atolyeView', baslik: 'Atölye Ekranı (Tablet)', kisa: 'Atölye', sonra: 'uretimView',
    ikon: 'M21 4H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-2 14H5V6h14v12z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye'],
    html: `<div class="at-kok" id="atKok"><div class="at-ust"><div class="at-ist" id="atIstasyonlar" role="group" aria-label="İstasyon"></div><span class="at-saat" id="atSaat"></span><button class="at-cik" data-at="cik">Panele dön</button></div>
      <div class="at-govde"><div class="at-icerik" id="atIcerik"><div class="at-bos">İşler yükleniyor…</div></div>
        <div class="at-yan"><div id="atSonuc" class="at-sonuc" role="status" aria-live="polite"></div><div id="atKamera" class="at-kamera"></div>
          <button class="at-btn koyu" id="atKameraBtn" data-at="kamera">Kamerayla okut</button><div id="atGecmis" class="at-gecmis"></div>
          <div class="at-iki"><button class="at-btn eksik" data-at="bildir" data-v="eksik">Eksik bildir</button><button class="at-btn hasar" data-at="bildir" data-v="hasar">Hasar bildir</button></div></div></div>
      <div class="at-sayfa" id="atSayfa"></div></div>`,
    // Atölye hesabı tableti kapatıp açınca doğrudan bu ekrana döner (bu cihazda "Panele dön" denmediyse)
    baslat(rol) { if (rol === 'atolye' && bellek.al('dm_atolye_acik') && !location.hash && !new URLSearchParams(location.search).get('parca')) switchTab('atolyeView', null); },
    ac
  });
  el('atKok').addEventListener('click', e => { let b = e.target.closest('[data-at]'); if (b && !b.disabled) EYLEM[b.dataset.at](b.dataset.v); else if (e.target === el('atSayfa') && sayfa && sayfa.tur !== 'bildir') sayfaKapat(); });
  el('atKok').addEventListener('input', e => { if (e.target.id === 'atNot') { bildirimOku(); el('atGonder').disabled = !(sayfa.siparisId && sayfa.neden && (sayfa.neden !== 'Diğer' || sayfa.not.trim().length >= 3)); } });
})();
