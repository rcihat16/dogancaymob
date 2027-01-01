// ============================================================================
// V7 – Ebatlamacı takibi (kesim ve bantlama dışarıda yapılır)
// parca_takip/{siparisId}.ebat: { firma, gonderim (ISO gün), beklenen (ISO gün), kaydeden } → yalnız yönetici/ortak yazar (mevcut kural), ekip okur
// Sipariş dosyasında "Ebatlamacı" sekmesi: yazdırılabilir / Excel ölçü listesi, gönderim kaydı, eksik-hasarlı parça mesajı.
// Listede fiyat, müşteri adı ve telefon YOKTUR; yalnız sipariş kodu bulunur.
// ============================================================================
(function () {
  'use strict';
  const H = window.DMH7;
  const patron = () => DM.yetkili('yonetici', 'ortak');
  const BANT = window.DMH5.BANT_ADLARI;
  const BASLIK = ['Etiket no', 'Parça', 'Boy (mm)', 'En (mm)', 'Adet', 'Kalınlık', 'Malzeme', 'Kenar bandı', 'Damar'];
  const satirlar = t => H.ebatListesi(t.parcalar).map(x => [x.nolar, x.ad, x.boy, x.en, x.adet, x.kalinlik || '', x.malzeme, BANT[x.bant] || x.bant, x.damar === 'en' ? 'Enine' : x.damar ? 'Boyuna' : '-']);
  const acikParca = id => (DM.sahaBildirimleri ? DM.sahaBildirimleri() : []).filter(b => b.siparisId === id && b.durum === 'acik' && b.aciklama.includes('Parça ' + id + '-'));

  // ------------------------------------------------------------------ elle ölçü listesi (bom/{siparisId}.parcalar; her ekleme hemen kaydedilir)
  const saha = () => DM.yetkili('yonetici', 'ortak', 'personel', 'atolye');
  // kenar: [boy, boy, en, en] tikleri ↔ bant kodu
  const kenarlar = (kod, en, boy) => { let b = window.DMH5.bantCoz(kod, en, boy); return [b.boy > 0, b.boy > 1, b.en > 0, b.en > 1]; };
  const bantKodu = () => window.DMH5.bantKodu(form.kenar[0] + form.kenar[1], form.kenar[2] + form.kenar[3]);
  const bantSinif = () => 'eb-levha ' + form.kenar.map((v, i) => v ? 'k' + i : '').join(' ');
  const bosForm = () => ({ dolap: '', ad: '', en: '', boy: '', adet: '1', malzeme: '', kalinlik: '18', kenar: kenarlar('1B'), damar: false, i: null });
  let form = bosForm(), formId = null, odak = null;
  const satirlari = id => ((DM.bomKayit(id) || {}).parcalar || []);
  const adlar = l => [...new Set(l.map(p => p.dolap).filter(Boolean))];
  function formCiz(id, l) {
    let d = adlar(l), ozel = form.ad && !H.PARCALAR.some(x => x[0] === form.ad);
    if (form.dolap && !d.includes(form.dolap)) d.push(form.dolap);
    let cip = (tur, v, ad, sec) => `<button type="button" class="eb-cip ${sec ? 'secili' : ''}" aria-pressed="${!!sec}" data-eb="${tur}" data-v="${esc(v)}">${esc(ad)}</button>`;
    return `<div class="eb-form" id="ebForm">
      <div class="eb-baslik">1. Hangi dolap?</div><div class="eb-cipler">${d.map(x => cip('dolap', x, x, x === form.dolap)).join('')}
        <select id="ebYeniDolap" aria-label="Yeni dolap ekle"><option value="">+ Yeni dolap…</option>${H.DOLAPLAR.map(x => `<option>${esc(x)}</option>`).join('')}<option value="*">Başka (adını yaz)</option></select></div>
      <div class="eb-baslik">2. Hangi parça?</div><div class="eb-cipler">${H.PARCALAR.map(x => cip('parca', x[0], x[0], x[0] === form.ad)).join('')}${cip('parca', '*', ozel ? form.ad : 'Başka…', ozel)}</div>
      <div class="eb-baslik">3. Ölçü (mm)</div>
      <div class="eb-alanlar"><label>Boy<input id="ebBoy" data-f="boy" type="number" inputmode="numeric" value="${esc(form.boy)}"></label><label>En<input id="ebEn" data-f="en" type="number" inputmode="numeric" value="${esc(form.en)}"></label><label>Adet<input id="ebAdet" data-f="adet" type="number" inputmode="numeric" min="1" value="${esc(form.adet)}"></label>
        <label>Kalınlık<input id="ebKal" data-f="kalinlik" type="number" inputmode="numeric" value="${esc(form.kalinlik)}"></label><label class="genis">Malzeme / renk<input id="ebMal" data-f="malzeme" maxlength="40" list="ebMalList" placeholder="Örn: Beyaz MDF-lam" value="${esc(form.malzeme)}"></label>
        <div class="genis eb-bant" role="group" aria-label="Kenar bandı"><span>Kenar bandı</span><div>${['Boy', 'Boy', 'En', 'En'].map((a, i) => `<label><input type="checkbox" id="ebKenar${i}" data-kenar="${i}" aria-label="${a} kenarı ${i % 2 + 1}" ${form.kenar[i] ? 'checked' : ''}>${a}</label>`).join('')}<i id="ebLevha" class="${bantSinif()}" aria-hidden="true"></i></div></div>
        <label class="eb-onay"><input id="ebDamar" data-f="damar" type="checkbox" ${form.damar ? 'checked' : ''}> Damar boyuna</label></div>
      <datalist id="ebMalList">${[...new Set(l.map(p => p.malzeme).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="crm-aksiyon"><button type="button" class="koyu" data-eb="ekle" id="ebEkle">${form.i == null ? '+ Listeye ekle' : 'Değişikliği kaydet'}</button>${form.i == null ? '' : '<button type="button" data-eb="vazgec">Vazgeç</button>'}</div></div>`;
  }
  function listeCiz(l) {
    if (!l.length) return '<div class="dm-bos">Liste boş. Dolabı ve parçayı seçip ölçüyü yazın.</div>';
    return H.dolapSirasi(l).map(g => `<div class="eb-grup"><b>${esc(g.dolap || 'Dolap yazılmamış')}</b><small>${g.satirlar.reduce((t, x) => t + (+x.p.adet || 0), 0)} parça</small></div>${g.satirlar.map(({ p, i }) => `<div class="eb-satir ${form.i === i ? 'secili' : ''}"><button type="button" class="eb-ac" data-eb="duzenle" data-v="${i}" ${saha() ? '' : 'disabled'}><b>${esc(p.ad)}</b><span>${esc(p.boy)} × ${esc(p.en)} mm</span><span>${esc(p.adet)} adet</span><small>${esc([p.malzeme, p.kalinlik ? p.kalinlik + ' mm' : '', 'Bant: ' + (BANT[p.bant] || BANT['0']).toLocaleLowerCase('tr-TR')].filter(Boolean).join(' · '))}</small></button>${saha() ? `<button type="button" class="eb-sil" data-eb="sil" data-v="${i}" aria-label="Satırı sil">✕</button>` : ''}</div>`).join('')}`).join('');
  }
  function bomYaz(id, parcalar) {
    DM.bomTaslakBirak(id);
    // kaynak 'elle': hızlı teklif düzenlemesi bu listenin üzerine yazmaz
    db.collection('bom').doc(id).set({ parcalar, donanim: (DM.bomKayit(id) || {}).donanim || [], siparisId: id, kaynak: 'elle', guncelleme: DM.zaman(), guncelleyen: DM.kullanici() }).catch(DM.hata);
  }
  const EYLEM = {
    dolap(v) { form.dolap = v; },
    parca(v, l) {
      if (v === '*') { DM.ebatAdSor('Parçanın adı', 'Örn: Ara bölme', ad => { form.ad = ad; }); return false; }
      let x = H.PARCALAR.find(y => y[0] === v), once = l.slice().reverse().find(p => p.ad === v);   // aynı parçanın son malzemesi öneri olur
      form.ad = v; form.kenar = once ? kenarlar(once.bant, once.en, once.boy) : kenarlar(x[2]); form.kalinlik = String(once ? once.kalinlik || '' : x[3]); if (once) { form.malzeme = once.malzeme || ''; form.damar = !!once.damar; }
      odak = 'ebBoy';
    },
    ekle(v, l, id) {
      let t = H.PARCALAR.find(x => x[0] === form.ad), n = k => Math.round(parseFloat(String(form[k]).replace(',', '.')) || 0);
      let p = Object.assign({}, form.i == null ? {} : l[form.i], { dolap: form.dolap, bilesen: t ? t[1] : 'Diğer', ad: form.ad, en: n('en'), boy: n('boy'), adet: n('adet'), kalinlik: n('kalinlik'), malzeme: form.malzeme.trim(), bant: bantKodu(), damar: form.damar });
      let h = H.olcuHatasi(p); if (h) { alert(h); return false; }
      let y = l.slice(); if (form.i == null) y.push(p); else y[form.i] = p;
      bomYaz(id, y); Object.assign(form, { en: '', boy: '', adet: '1', i: null }); odak = 'ebBoy';
    },
    duzenle(v, l) { let p = l[+v]; form = { dolap: p.dolap || '', ad: p.ad || '', en: String(p.en || ''), boy: String(p.boy || ''), adet: String(p.adet || 1), malzeme: p.malzeme || '', kalinlik: String(p.kalinlik || ''), kenar: kenarlar(p.bant, p.en, p.boy), damar: !!p.damar, i: +v }; odak = 'ebBoy'; },
    vazgec() { Object.assign(form, { en: '', boy: '', adet: '1', i: null }); },
    sil(v, l, id) { let p = l[+v]; if (!confirm(`${p.dolap ? p.dolap + ' – ' : ''}${p.ad} (${p.boy} × ${p.en}) listeden silinsin mi?`)) return false; form.i = null; bomYaz(id, l.filter((x, i) => i !== +v)); },
    temizle(v, l, id) { if (!confirm(`${l.length} satırın tümü silinsin mi? Bu işlem geri alınamaz.`)) return false; form.i = null; bomYaz(id, []); }
  };
  // Küçük ad sorma alanı (tarayıcının prompt penceresi yerine form içinde)
  DM.ebatAdSor = function (baslik, ornek, geri) {
    let f = document.getElementById('ebForm'); if (!f) return; let eski = document.getElementById('ebAdSor'); if (eski) eski.remove();
    f.insertAdjacentHTML('afterbegin', `<div class="eb-adsor" id="ebAdSor"><label>${esc(baslik)}<input id="ebAdGir" maxlength="40" placeholder="${esc(ornek)}"></label><button type="button" class="btn btn-primary">Tamam</button></div>`);
    let i = document.getElementById('ebAdGir'), tamam = () => { let v = i.value.trim(); if (v.length < 2) return; geri(v); yenile(); };
    i.focus(); i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); tamam(); } }; document.querySelector('#ebAdSor button').onclick = tamam;
  };
  function yenile() {
    if (document.getElementById('ebGovde') && !document.getElementById('ebAdGir')) { sekmeCiz(); return; }
    let a = document.getElementById('ebAdSor'); if (a) { a.remove(); sekmeCiz(); }
  }
  DM.ebatYenile = function () { if (document.getElementById('ebGovde') && !document.getElementById('ebAdGir')) sekmeCiz(); siparisListesi(); };

  function ciz(g, s) {
    if (formId !== s.id) { form = bosForm(); formId = s.id; }
    g.innerHTML = '<div id="ebGovde"></div>';
    let k = document.getElementById('ebGovde');
    k.addEventListener('click', e => { let b = e.target.closest('[data-eb]'); if (b && !b.disabled && EYLEM[b.dataset.eb](b.dataset.v, satirlari(formId), formId) !== false) sekmeCiz(); });
    k.addEventListener('input', e => { let a = e.target.dataset.f; if (a) form[a] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; });
    k.addEventListener('change', e => {
      if (e.target.dataset.kenar) { form.kenar[+e.target.dataset.kenar] = e.target.checked; document.getElementById('ebLevha').className = bantSinif(); return; }
      if (e.target.id !== 'ebYeniDolap' || !e.target.value) return;
      if (e.target.value === '*') { e.target.value = ''; DM.ebatAdSor('Dolabın adı', 'Örn: Buzdolabı üstü', ad => { form.dolap = ad; }); return; }
      form.dolap = H.yeniDolapAdi(e.target.value, adlar(satirlari(formId))); sekmeCiz();
    });
    k.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.dataset.f) return; e.preventDefault(); let sira = { ebBoy: 'ebEn', ebEn: 'ebAdet' }[e.target.id]; if (sira) { let x = document.getElementById(sira); x.focus(); x.select(); } else document.getElementById('ebEkle').click(); });
    sekmeCiz();
  }
  function sekmeCiz() {
    let k = document.getElementById('ebGovde'), s = DM.siparis(formId); if (!k || !s) return;
    let l = satirlari(s.id), t = DM.parcaTakip(s.id), fark = H.etiketleriGuncelle(s.id, t, l), degisti = fark.eklenen + fark.cikan.length > 0;
    if (form.i != null && !l[form.i]) form.i = null;
    let odakta = odak || (k.contains(document.activeElement) ? document.activeElement.id : ''); odak = null;
    // ebatlamacı bilgisi yazılırken gelen veri, yazılanı silmesin
    let yazilan = ['ebFirma', 'ebGonderim', 'ebBeklenen'].map(i => [i, document.getElementById(i)]).filter(x => x[1] && x[1].value !== x[1].defaultValue).map(x => [x[0], x[1].value]);
    let toplam = l.reduce((n, p) => n + (+p.adet || 0), 0), yapabilir = saha() && (!t || patron());
    k.innerHTML = `${saha() ? formCiz(s.id, l) : ''}<h3 class="eb-h">Ölçü listesi <small>${toplam} parça · boy × en</small></h3>${listeCiz(l)}
      ${l.length && saha() ? `<div class="crm-aksiyon">${degisti && yapabilir ? `<button class="koyu" id="ebEtiketBtn" onclick="DM.ebatEtiket('${esc(s.id)}')">${t ? `Etiketleri güncelle (${[fark.eklenen ? fark.eklenen + ' yeni' : '', fark.cikan.length ? fark.cikan.length + ' çıkan' : ''].filter(Boolean).join(', ')})` : 'Liste bitti: etiketleri oluştur'}</button>` : ''}<button type="button" data-eb="temizle">Listeyi temizle</button></div>` : ''}
      ${t && degisti ? `<p class="eb-uyari">Liste etiketlerden farklı. Ebatlamacı çıktısı ve tablet, etiketler güncellenene kadar eski listeyi kullanır.${yapabilir ? '' : ' Güncellemeyi yönetici ya da ortak yapar.'}</p>` : ''}
      ${t ? `<h3 class="eb-h">Ebatlamacıya gönder</h3>${gonderCiz(s, t)}` : ''}`;
    yazilan.forEach(([i, v]) => { let x = document.getElementById(i); if (x) x.value = v; });
    let o = odakta && document.getElementById(odakta); if (o) o.focus();
  }
  DM.ebatEtiket = function (id) {
    let t = DM.parcaTakip(id), f = H.etiketleriGuncelle(id, t, satirlari(id));
    if (t && !patron()) return;
    if (f.parcalar.length > 600) { alert(`Listede ${f.parcalar.length} parça var; en fazla 600 olabilir.`); return; }
    let eski = (t || {}).durumlar || {}, gelen = f.cikan.filter(p => eski[p.kod]);
    if (gelen.length && !confirm(`Listeden çıkan ${gelen.length} parça daha önce okutulmuş. Kayıtları takipten çıkarılsın mı?`)) return;
    let durumlar = {}; f.parcalar.forEach(p => { if (eski[p.kod]) durumlar[p.kod] = eski[p.kod]; });
    let ref = db.collection('parca_takip').doc(id);
    DM5.kilitle('ebEtiketBtn', () => t ? ref.update({ parcalar: f.parcalar, durumlar, sonNo: f.sonNo, guncelleme: DM.zaman() }) : ref.set({ siparisId: id, parcalar: f.parcalar, durumlar: {}, sonNo: f.sonNo, olusturma: DM.zaman(), olusturan: DM.kullanici() }))
      .then(() => { DM5.bildir(`${f.parcalar.length} parçanın etiketi hazır.`); }).catch(DM.hata);
  };

  function gonderCiz(s, t) {
    let e = t.ebat || {}, d = H.istasyonDurumu(t, 'teslim'), sorun = acikParca(s.id);
    return `<div class="dm-ozet"><span>Parça: <b>${d.toplam}</b></span><span>Gelen: <b>${d.biten}</b></span><span>Gönderim: <b>${e.gonderim ? esc(DM.tarihYaz(e.gonderim)) : 'kaydedilmedi'}</b></span><span>Beklenen: <b>${e.beklenen ? esc(DM.tarihYaz(e.beklenen)) : '-'}</b></span></div>
      <div class="crm-aksiyon"><button class="btn btn-primary" onclick="DM.ebatYazdir('${esc(s.id)}')">🖨 Ölçü listesi (yazdır / PDF)</button><button class="btn dm-ikincil" onclick="DM.ebatCsv('${esc(s.id)}')">Excel (CSV) indir</button><button class="btn dm-ikincil" onclick="DM.etiketYazdir('${esc(s.id)}')">🏷 Etiketleri yazdır</button>
        ${sorun.length ? `<a class="btn dm-ikincil" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=${encodeURIComponent(H.ebatMesaji(s.id, sorun))}">💬 Eksik / hasarlıları yaz (${sorun.length})</a>` : ''}</div>
      ${patron() ? `<div class="dm-form-grid" style="margin-top:14px"><div class="form-group"><label>Ebatlamacı</label><input id="ebFirma" maxlength="80" value="${esc(e.firma || sonFirma())}"></div>
        <div class="form-group"><label>Gönderim günü</label><input id="ebGonderim" type="date" value="${esc(e.gonderim || DM.bugunIso())}"></div>
        <div class="form-group"><label>Parçaların geleceği gün</label><input id="ebBeklenen" type="date" value="${esc(e.beklenen || '')}"></div></div>
        <div class="crm-aksiyon"><button class="koyu" id="ebKaydetBtn" onclick="DM.ebatKaydet('${esc(s.id)}')">Gönderildi olarak kaydet</button></div>` : ''}`;
  }
  // En son kullanılan firma adı öneri olarak gelir
  function sonFirma() {
    let l = siparisleriListele().map(s => (DM.parcaTakip(s.id) || {}).ebat).filter(e => e && e.firma).sort((a, b) => String(b.gonderim).localeCompare(String(a.gonderim)));
    return l.length ? l[0].firma : '';
  }
  DM.ebatKaydet = function (id) {
    if (!patron()) return;
    let ebat = { firma: DM.deger('ebFirma'), gonderim: DM.deger('ebGonderim'), beklenen: DM.deger('ebBeklenen'), kaydeden: DM.kullanici() };
    if (!ebat.gonderim || !ebat.beklenen) { alert('Gönderim gününü ve parçaların geleceği günü seçin.'); return; }
    if (ebat.beklenen < ebat.gonderim) { alert('Parçaların geleceği gün, gönderimden önce olamaz.'); return; }
    DM5.kilitle('ebKaydetBtn', () => db.collection('parca_takip').doc(id).update({ ebat, guncelleme: DM.zaman() })).then(() => { DM5.bildir('Ebatlamacı kaydı tamam.'); }).catch(DM.hata);
  };
  DM.ebatCsv = function (id) {
    let h = x => { x = String(x); if (/^[=+\-@]/.test(x) && x !== '-') x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
    let b = new Blob(['\ufeff' + [BASLIK].concat(satirlar(DM.parcaTakip(id))).map(r => r.map(h).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    let a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `ebat-listesi-${id}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  DM.ebatYazdir = function (id) {
    let t = DM.parcaTakip(id), e = t.ebat || {}, w = window.open('', '_blank'); if (!w) { alert('Açılır pencereye izin verin.'); return; }
    w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Ebat listesi ${esc(id)}</title><style>@page{size:A4;margin:12mm}body{font-family:Inter,Arial,sans-serif;font-size:12px;color:#202326}h1{font-size:18px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #999;padding:5px 6px;text-align:left}thead{display:table-header-group}@media print{button{display:none}}</style></head><body>
      <h1>Doğançay Mobilya · Ebat listesi</h1><div>Sipariş kodu: <b>${esc(id)}</b> · Toplam parça: <b>${t.parcalar.length}</b>${e.beklenen ? ` · İstenen teslim: <b>${esc(DM.tarihYaz(e.beklenen))}</b>` : ''}</div>
      <table><thead><tr>${BASLIK.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${satirlar(t).map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table><p><button onclick="print()">Yazdır / PDF</button></p></body></html>`);
    w.document.close();
  };
  DM.sdEkSekmeler.push({ k: 'ebat', ad: 'Ölçü listesi / Ebatlamacı', ciz });
  // Kontrol Merkezi: geleceği gün geçen, tamamı teslim alınmamış parçalar
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => siparisSnapshot ? siparisleriListele().filter(s => {
    let t = DM.parcaTakip(s.id), e = t && t.ebat; if (!e || !e.beklenen || e.beklenen >= DM.bugunIso() || s.iptal || durumBilgi(s.durum).sira > 9) return false;
    let d = H.istasyonDurumu(t, 'teslim'); return !!d && d.kalan > 0;
  }).slice(0, 4).map(s => ({ o: 1, h: gorev('🪚', `Ebatlamacıdan gecikti: ${esc(s.musteri)}`, 'Beklenen gün: ' + esc(DM.tarihYaz(DM.parcaTakip(s.id).ebat.beklenen)), `DM.siparisDosyasiAc('${esc(s.id)}','ebat')`) })) : []);

  // ------------------------------------------------------------------ menü ekranı: siparişler ve listenin durumu
  function siparisListesi() {
    let k = document.getElementById('ebSiparisler'); if (!k || !siparisSnapshot) return;
    let l = siparisleriListele().filter(s => { let r = durumBilgi(s.durum).sira; return r >= 3 && r <= 9 && !s.iptal; });
    k.innerHTML = l.map(s => {
      let n = satirlari(s.id).reduce((a, p) => a + (+p.adet || 0), 0), t = DM.parcaTakip(s.id), e = t && t.ebat, d = t && H.istasyonDurumu(t, 'teslim');
      let [renk, ad] = d && !d.kalan ? ['yesil', 'Parçalar geldi'] : d && d.biten ? ['sari', `${d.biten} / ${d.toplam} geldi`] : e && e.gonderim ? ['sari', 'Ebatlamacıda · ' + DM.tarihYaz(e.beklenen)] : t ? ['sari', 'Gönderilmedi'] : n ? ['', 'Liste yazılıyor'] : ['', 'Liste yok'];
      return `<div class="dm-fis" onclick="DM.siparisDosyasiAc('${esc(s.id)}','ebat')"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${esc(s.musteri)}</b><span class="dm-etiket ${renk}">${esc(ad)}</span></div><small>${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${esc(durumBilgi(s.durum).ad)}${n ? ` · ${n} parça` : ''}</small></div>`;
    }).join('') || '<div class="dm-bos">Ölçü aşamasında ya da üretimde sipariş yok.</div>';
  }
  const css = document.createElement('style');
  css.textContent = `.eb-form{border:1px solid var(--border);border-radius:14px;padding:14px;background:#fafaf8;margin-top:10px}.eb-baslik{font-weight:600;font-size:14px;margin:12px 0 8px}.eb-baslik:first-child{margin-top:0}.eb-cipler{display:flex;flex-wrap:wrap;gap:8px}
    .eb-cip,.eb-cipler select{min-height:46px;padding:0 16px;border:1px solid #cfcbc0;border-radius:12px;background:#fff;color:#202326;font:inherit;font-size:15px;cursor:pointer;width:auto}.eb-cip.secili{background:#202326;border-color:#202326;color:#F5F4F0;font-weight:600}
    .eb-alanlar{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.eb-alanlar label,.eb-adsor label{display:flex;flex-direction:column;gap:4px;font-size:13px;min-width:0}.eb-alanlar .genis{grid-column:span 2}.eb-alanlar input:not([type=checkbox]),.eb-alanlar select,.eb-adsor input{min-height:48px;font-size:17px;padding:0 12px;border:1px solid #cfcbc0;border-radius:10px;background:#fff;width:100%;box-sizing:border-box;min-width:0}
    .eb-bant{display:flex;flex-direction:column;gap:4px}.eb-bant>div{display:flex;gap:8px;align-items:center;min-height:48px;flex-wrap:wrap}.eb-alanlar .eb-bant label{flex-direction:row;align-items:center;gap:7px;min-height:44px;padding:0 10px;border:1px solid #cfcbc0;border-radius:10px;background:#fff;font-size:15px;text-transform:none;letter-spacing:0;margin:0;cursor:pointer}.eb-bant>span{font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;color:var(--text-muted)}.eb-bant input{width:20px;height:20px;margin:0}
    .eb-levha{width:26px;height:38px;box-sizing:border-box;border:1px solid #cfcbc0;background:#fff;margin-left:4px;flex:none}.eb-levha.k0{border-left:5px solid #15803d}.eb-levha.k1{border-right:5px solid #15803d}.eb-levha.k2{border-top:5px solid #15803d}.eb-levha.k3{border-bottom:5px solid #15803d}
    .eb-alanlar .eb-onay{flex-direction:row;align-items:center;gap:8px;grid-column:span 2;min-height:40px;font-size:14px}.eb-onay input{width:22px;height:22px}.eb-adsor{display:flex;gap:8px;align-items:end;margin-bottom:12px}.eb-adsor label{flex:1}.eb-adsor .btn{min-height:48px}
    .eb-h{font-size:16px;margin:20px 0 8px}.eb-h small{font-weight:400;color:var(--text-muted)}.eb-grup{display:flex;gap:8px;align-items:baseline;margin:14px 0 4px;font-size:15px}.eb-grup small{color:var(--text-muted)}
    .eb-satir{display:flex;border-bottom:1px solid var(--border)}.eb-satir.secili{background:#f3efe6}.eb-ac{flex:1;min-width:0;display:grid;grid-template-columns:1.1fr 1.2fr .7fr 2fr;gap:8px;align-items:center;text-align:left;background:none;border:0;padding:10px 6px;min-height:46px;font:inherit;font-size:14.5px;color:inherit;cursor:pointer;overflow-wrap:anywhere}.eb-ac small{color:var(--text-muted)}.eb-sil{width:46px;border:0;background:none;color:#991b1b;font-size:16px;cursor:pointer}
    .eb-uyari{font-size:13.5px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:10px;margin-top:10px}
    @media (max-width:600px){.eb-form{padding:10px}.eb-cipler{gap:6px}.eb-cip,.eb-cipler select{min-height:42px;padding:0 11px;font-size:14px}.eb-alanlar{grid-template-columns:repeat(2,1fr)}.eb-ac{grid-template-columns:1fr 1.3fr .8fr}.eb-ac small{grid-column:1/-1}}`;
  document.head.appendChild(css);
  DM.siparisDinle(siparisListesi);
  DM.modul({
    id: 'ebatView', baslik: 'Ölçü Listesi (Ebatlamacı)', kisa: 'Ölçü listesi', sonra: 'uretimView',
    ikon: 'M21 6H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 10H3V8h2v4h2V8h2v4h2V8h2v4h2V8h2v4h2V8h2v8z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">Ölçü Listesi (Ebatlamacı)</h2></div><p style="font-size:13px;color:var(--text-muted);margin:0 0 8px">Siparişi seçin, ölçüleri dolap dolap yazın, listeyi ebatlamacıya gönderin.</p><div id="ebSiparisler"></div></div>`,
    baslat() { }, ac: siparisListesi
  });
})();
