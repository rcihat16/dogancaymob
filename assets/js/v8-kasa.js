// ============================================================================
// V8 – Günlük Kasa (yalnız yönetici ve ortak)
// Günün giren ve çıkan parası, ödeme yöntemine göre; kasada olması gereken nakit ve gün sonu sayımı.
// Hareketler var olan kayıtlardan okunur: sipariş ödemeleri (kaparo alınmış ve sonrası) ve giderler. Ayrı kasa defteri tutulmaz.
// ayarlar_gizli/kasa: acilis, acilisTarihi, sayimlar{ "2027-01-05": { sayilan, kim, zaman } }
// Devir = son sayımda sayılan nakit (sayım yoksa açılış) + o günden sonraki nakit hareketleri.
// ============================================================================
(function () {
  'use strict';
  const para = m => DMH7.paraOku(m);
  const say = n => Math.round(n * 100) / 100;
  let ayar = null, dinleyici = null, gun = null;

  function hareketler() {
    let l = [], ekle = (t, yon, k, ad, alt, sid) => { let d = trTarihParse(t); if (d) l.push({ gun: isoGun(d), yon, tutar: parseFloat(k.tutar) || 0, yontem: DMH.yontemTahmin(k.yontem, k.aciklama), ad, alt, sid }); };
    siparisleriListele().forEach(s => { if (durumOnayli(s.durum)) siparisOdemeleri(s).forEach(o => ekle(o.tarih, 1, o, s.musteri || 'Müşteri', o.aciklama || 'Ödeme', s.id)); });
    if (muhasebeGiderSnap) muhasebeGiderSnap.forEach(d => { let g = d.data(); ekle(g.tarih, -1, g, g.tur || 'Gider', g.aciklama || ''); });
    return l;
  }
  // Saf hesap: l = hareketler, a = ayar, g = gün (ISO)
  function hesap(l, a, g) {
    let gunun = l.filter(h => h.gun === g), top = (yon, y) => say(gunun.filter(h => h.yon === yon && (y === undefined || h.yontem === y)).reduce((t, h) => t + h.tutar, 0));
    let r = { gunun, giren: top(1), cikan: top(-1), nakitGiren: top(1, 'Nakit'), nakitCikan: top(-1, 'Nakit'), yontemsiz: gunun.filter(h => !h.yontem).length, basladi: !!(a && a.acilisTarihi && g >= a.acilisTarihi) };
    if (!r.basladi) return r;
    let sayimlar = a.sayimlar || {}, son = Object.keys(sayimlar).filter(x => x < g && x >= a.acilisTarihi).sort().pop();
    r.devir = say((son ? +sayimlar[son].sayilan : +a.acilis || 0) + l.filter(h => h.yontem === 'Nakit' && h.gun < g && (son ? h.gun > son : h.gun >= a.acilisTarihi)).reduce((t, h) => t + h.yon * h.tutar, 0));
    r.beklenen = say(r.devir + r.nakitGiren - r.nakitCikan);
    r.sayim = sayimlar[g] || null;
    if (r.sayim) r.fark = say(r.sayim.sayilan - r.beklenen);
    return r;
  }
  DM.kasaHesapla = hesap;

  function ciz() {
    let k = document.getElementById('ksGovde'); if (!k || !siparisSnapshot || !muhasebeGiderSnap || !ayar) return;
    gun = gun || DM.bugunIso();
    let bugun = DM.bugunIso(), r = hesap(hareketler(), ayar, gun);
    let teklifte = siparisleriListele().filter(s => !durumOnayli(s.durum)).reduce((t, s) => t + siparisOdemeleri(s).filter(o => { let d = trTarihParse(o.tarih); return d && isoGun(d) === gun; }).reduce((x, o) => x + (parseFloat(o.tutar) || 0), 0), 0);
    let satir = h => `<div class="gd-satir" ${h.sid ? `onclick="openPaymentModal('${esc(h.sid)}')"` : 'style="cursor:default"'}><div class="sol"><b>${esc(h.ad)}</b><span>${esc(h.alt)}${h.alt ? ' · ' : ''}${h.yontem ? esc(h.yontem) : '<b class="ks-eksi">ödeme yöntemi yazılmamış</b>'}</span></div><div class="sag"><b class="${h.yon > 0 ? 'ks-arti' : 'ks-eksi'}">${h.yon > 0 ? '+' : '−'}${tl(h.tutar)}</b></div></div>`;
    let yontemler = [...new Set(r.gunun.map(h => h.yontem).filter(y => y && y !== 'Nakit'))];
    let digerYaz = yontemler.map(y => { let n = r.gunun.filter(h => h.yontem === y).reduce((t, h) => t + h.yon * h.tutar, 0); return `<span>${esc(y)}: <b>${n < 0 ? '−' : ''}${tl(Math.abs(n))}</b></span>`; }).join('');
    k.innerHTML = `
      <div class="ks-gun"><button type="button" data-ks="geri" aria-label="Önceki gün">‹</button><label><b>${gun === bugun ? 'Bugün' : isoTarih(gun).toLocaleDateString('tr-TR', { weekday: 'long' })}</b><input type="date" id="ksGun" value="${gun}" max="${bugun}" aria-label="Gün seç"></label><button type="button" data-ks="ileri" aria-label="Sonraki gün" ${gun >= bugun ? 'disabled' : ''}>›</button></div>
      ${r.basladi ? `<div class="ks-kasa"><small>${gun === bugun ? 'Kasada olması gereken nakit' : 'Gün sonunda olması gereken nakit'}</small><b id="ksBeklenen">${tl(r.beklenen)}</b><span>Önceki günden ${tl(r.devir)} · giren ${tl(r.nakitGiren)} · çıkan ${tl(r.nakitCikan)}</span></div>`
        : `<div class="ks-kasa"><small>${ayar.acilisTarihi ? 'Kasa takibi ' + DM.tarihYaz(ayar.acilisTarihi) + ' günü başladı' : 'Kasa takibi başlamadı'}</small>${ayar.acilisTarihi ? '' : '<span>Çekmecedeki parayı bir kez sayıp yazın. Panel bundan sonra her gün olması gereken nakdi hesaplar.</span><button type="button" class="btn" data-ks="basla">Kasayı başlat</button>'}</div>`}
      <div class="ks-iki"><button type="button" class="arti" data-ks="girdi">+ Para girdi</button><button type="button" class="eksi" data-ks="cikti">− Para çıktı</button></div>
      <div class="dm-ozet"><span>Toplam giren: <b id="ksGiren">${tl(r.giren)}</b></span><span>Toplam çıkan: <b id="ksCikan">${tl(r.cikan)}</b></span>${digerYaz}</div>
      ${r.yontemsiz ? `<div class="ks-uyari">${r.yontemsiz} kayıtta ödeme yöntemi yok. Bunlar nakit kasaya katılmadı.</div>` : ''}
      ${teklifte ? `<div class="ks-uyari">Teklif aşamasındaki işlerde ${tl(teklifte)} kaparo var, kasaya katılmadı. İşin aşamasını "Kaparo Alındı" yapın.</div>` : ''}
      <div class="gd-list" id="ksListe">${r.gunun.map(satir).join('') || '<div class="gd-bos">Bu gün para hareketi yok.</div>'}</div>
      ${r.basladi ? `<div class="ks-sayim">${r.sayim ? `<div id="ksSayim">Sayılan: <b>${tl(r.sayim.sayilan)}</b> · ${r.fark === 0 ? '<b class="ks-arti">Kasa tuttu</b>' : `<b class="ks-eksi">${r.fark < 0 ? 'Eksik' : 'Fazla'} ${tl(Math.abs(r.fark))}</b>`}<small>${esc(r.sayim.kim || '')}</small></div>` : ''}
        <button type="button" class="btn dm-ikincil" data-ks="say">${r.sayim ? 'Yeniden say' : 'Gün sonu: kasayı say'}</button></div>` : ''}`;
  }
  DM.kasaYenile = ciz;

  const secenek = id => document.getElementById(id).innerHTML;
  const alan = (id, ad, ek) => `<div class="form-group"><label for="${id}">${ad}</label><input id="${id}" ${ek}></div>`;
  const tutarAlani = (id, ad) => alan(id, ad, 'inputmode="decimal" autocomplete="off" placeholder="Örn: 12.500"');
  const pencere = (baslik, govde, dugme, is) => DM.pencere(baslik, `<div class="ks-form" data-v5-form>${govde}</div>`, `<button class="btn btn-primary" id="ksKaydet" data-ks="${is}">${dugme}</button>`);
  const kapat = metin => { DM5.kaydedildi(); DM.pencereKapat(true); DM5.bildir(metin); };
  const ref = () => db.collection('ayarlar_gizli').doc('kasa');

  const IS = {
    geri() { gun = DM.isoEkle(gun, -1); ciz(); },
    ileri() { if (gun < DM.bugunIso()) gun = DM.isoEkle(gun, 1); ciz(); },
    girdi() {
      let kalan = s => (s.toplamNum || 0) - siparisOdemeleri(s).reduce((t, o) => t + (parseFloat(o.tutar) || 0), 0);
      let l = siparisleriListele().filter(s => !s.iptal && kalan(s) > 0);
      DM.pencere('Para girdi', `<div class="ks-form"><div class="form-group"><label for="ksAra">Kim ödedi?</label><input id="ksAra" placeholder="Müşteri adını yazın" autocomplete="off"></div>
        <div class="gd-list" id="ksKim">${l.map(s => `<div class="gd-satir" data-ks="odeme" data-id="${esc(s.id)}" data-ad="${esc(DMH.trKucuk(s.musteri))}"><div class="sol"><b>${esc(s.musteri)}</b><span>${esc(TUR_ADLARI[s.mobilyaTuru] || 'Sipariş')} · ${esc(durumBilgi(s.durum).ad)}</span></div><div class="sag">Kalan<br><b>${tl(kalan(s))}</b></div></div>`).join('') || '<div class="gd-bos">Borcu kalan müşteri yok.</div>'}</div></div>`,
        '<button class="btn dm-ikincil" data-ks="yeniSiparis">Listede yok, sipariş yaz</button>');
    },
    odeme(b) { DM.pencereKapat(true); openPaymentModal(b.dataset.id, gun); },
    yeniSiparis() { DM.pencereKapat(true); switchTab('elleSiparisView', null); },
    cikti() {
      pencere('Para çıktı', `${tutarAlani('ksTutar', 'Tutar (₺)')}<div class="form-group"><label for="ksTur">Nereye?</label><select id="ksTur">${secenek('expType')}</select></div>
        <div class="form-group"><label for="ksYontem">Nasıl ödendi?</label><select id="ksYontem">${secenek('expYontem')}</select></div>${alan('ksAciklama', 'Açıklama', 'maxlength="200" placeholder="Örn: Ebatlamacı, Ahmet Bey mutfak"')}
        <div class="form-group"><label for="ksSiparis">Hangi iş için?</label><select id="ksSiparis"><option value="">Dükkan geneli</option>${DM.siparisSecenekleri(s => durumOnayli(s.durum))}</select></div>${alan('ksTarih', 'Tarih', `type="date" value="${gun}" max="${DM.bugunIso()}"`)}
        <p class="ks-not">Veresiye aldığınız malın borcunu kapatıyorsanız Tedarikçi ve Satın Alma ekranından ödeyin; borç da oradan düşer.</p>`, 'Kaydet', 'ciktiKaydet');
    },
    ciktiKaydet() {
      let t = para(DM.deger('ksTutar')), y = DM.deger('ksYontem'), d = isoTarih(DM.deger('ksTarih'));
      if (!(t > 0)) return alert('Tutarı rakamla yazın. Örnek: 12.500');
      if (!y) return alert('Nasıl ödendiğini seçin.');
      if (!d) return alert('Tarihi seçin.');
      let veri = { tur: DM.deger('ksTur'), tutar: t, aciklama: DM.deger('ksAciklama'), siparisId: DM.deger('ksSiparis') || null, yontem: y, tarih: d.toLocaleDateString('tr-TR'), timestamp: DM.zaman() };
      return DM5.kilitle('ksKaydet', () => db.collection('giderler').add(veri)).then(() => kapat('Gider kaydedildi.')).catch(DM.hata);
    },
    basla() { pencere('Kasayı başlat', `${tutarAlani('ksAcilis', 'Çekmecedeki nakit (₺)')}<p class="ks-not">Çekmece boşsa 0 yazın. Takip ${DM.tarihYaz(DM.bugunIso())} günü başlar; bugün panele yazılan nakit hareketler bu paranın üstüne eklenir.</p>`, 'Başlat', 'baslaKaydet'); },
    baslaKaydet() {
      let m = DM.deger('ksAcilis'), t = para(m);
      if (m === '' || isNaN(t)) return alert('Tutarı rakamla yazın. Çekmece boşsa 0 yazın.');
      gun = DM.bugunIso();
      return DM5.kilitle('ksKaydet', () => ref().set({ acilis: t, acilisTarihi: gun, guncelleyen: DM.kullanici() }, { merge: true })).then(() => kapat('Kasa takibi başladı.')).catch(DM.hata);
    },
    say() { pencere('Kasayı say: ' + DM.tarihYaz(gun), `${tutarAlani('ksSayilan', 'Çekmecede saydığınız nakit (₺)')}<p class="ks-not">Olması gereken: ${tl(hesap(hareketler(), ayar, gun).beklenen)}. Ertesi gün, saydığınız tutarla başlar.</p>`, 'Kaydet', 'sayKaydet'); },
    sayKaydet() {
      let m = DM.deger('ksSayilan'), t = para(m);
      if (m === '' || isNaN(t)) return alert('Saydığınız tutarı rakamla yazın.');
      return DM5.kilitle('ksKaydet', () => ref().set({ sayimlar: { [gun]: { sayilan: t, kim: DM.kullanici(), zaman: DM.zaman() } } }, { merge: true })).then(() => kapat('Sayım kaydedildi.')).catch(DM.hata);
    }
  };
  document.addEventListener('click', e => { let b = e.target.closest('[data-ks]'); if (b && !b.disabled && DM.yetkili('yonetici', 'ortak')) IS[b.dataset.ks](b); });
  document.addEventListener('change', e => { if (e.target.id === 'ksGun' && e.target.value) { gun = e.target.value > DM.bugunIso() ? DM.bugunIso() : e.target.value; ciz(); } });
  document.addEventListener('input', e => { if (e.target.id === 'ksAra') { let a = DMH.trKucuk(e.target.value.trim()); document.querySelectorAll('#ksKim [data-ad]').forEach(x => { x.style.display = x.dataset.ad.includes(a) ? '' : 'none'; }); } });

  const css = document.createElement('style');
  css.textContent = `.ks-gun{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px}.ks-gun button{width:48px;height:48px;font-size:24px;border:1px solid #cfcbc0;border-radius:12px;background:#fff;color:#202326}.ks-gun button:disabled{opacity:.35}.ks-gun label{text-align:center;text-transform:capitalize}.ks-gun input{display:block;border:0;background:none;font-size:15px;color:inherit;min-height:28px;text-align:center}
    .ks-kasa{background:#202326;color:#F5F4F0;border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:6px;margin-bottom:12px}.ks-kasa b{font-size:32px;line-height:1.1}.ks-kasa small{font-size:13.5px;opacity:.85}.ks-kasa span{font-size:13px;opacity:.85}.ks-kasa .btn{background:#F5F4F0;color:#202326;min-height:48px;margin-top:6px}
    .ks-iki{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}.ks-iki button{min-height:56px;border-radius:14px;border:0;font-size:16px;font-weight:700;color:#fff}.ks-iki .arti{background:#15803d}.ks-iki .eksi{background:#b91c1c}
    .ks-arti{color:#15803d !important}.ks-eksi{color:#b91c1c !important}.ks-uyari{background:#fffbeb;border:1px solid #fcd34d;color:#78350f;border-radius:12px;padding:10px 12px;font-size:13.5px;margin:8px 0}
    .ks-sayim{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-top:14px}.ks-sayim small{display:block;color:var(--text-muted)}.ks-sayim .btn{min-height:48px}
    .ks-form input,.ks-form select{min-height:48px;font-size:17px}.ks-form .ks-not{font-size:13px;color:var(--text-muted);margin:4px 0 0}`;
  document.head.appendChild(css);

  DM.modul({
    id: 'kasaView', baslik: 'Günlük Kasa', kisa: 'Kasa', sonra: 'takipView',
    ikon: 'M21 7H5a1 1 0 0 1 0-2h14V3H5a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1zm-3 8.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z',
    roller: ['yonetici', 'ortak'],
    html: '<div class="card"><div class="card-header"><h2 class="card-title">Günlük Kasa</h2></div><div id="ksGovde"><div class="dm-bos">Yükleniyor…</div></div></div>',
    baslat() {
      if (dinleyici) return;
      dinleyici = ref().onSnapshot(d => { ayar = d.exists ? d.data() : {}; ciz(); }, e => { document.getElementById('ksGovde').innerHTML = `<div class="dm-bos">Kasa okunamadı: ${esc(e.message)}</div>`; });
    },
    ac() { gun = DM.bugunIso(); ciz(); }
  });
  DM.siparisDinle(ciz);
})();
