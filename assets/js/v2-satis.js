// ============================================================================
// Satış hunisi: aday müşteriler (adaylar koleksiyonu)
// Aşamalar: Yeni kayıt → Görüşüldü → Keşif → Tasarım → Teklif → Pazarlık → Kazanıldı / Kaybedildi
// ============================================================================
(function () {
  'use strict';
  const ASAMALAR = ['Yeni kayıt', 'Görüşüldü', 'Keşif', 'Tasarım', 'Teklif', 'Pazarlık', 'Kazanıldı', 'Kaybedildi'];
  const KANALLAR = ['Instagram', 'WhatsApp', 'Google / web sitesi', 'Tavsiye (eski müşteri)', 'Mağazaya geldi', 'Telefon', 'Sahibinden / ilan', 'Mimar / iş ortağı', 'Diğer'];
  const ILGILER = ['Gardırop', 'Mutfak', 'Vestiyer', 'Banyo', 'U Dolap / giyinme odası', 'Yatak odası', 'Çocuk / genç odası', 'TV ünitesi', 'Komple ev', 'Diğer'];
  let adaylar = [];
  let dinleyici = null;
  let filtre = { ara: '', kanal: '', gizliKapali: true };

  function baslat() {
    if (dinleyici) return;
    dinleyici = db.collection('adaylar').orderBy('olusturma', 'desc').onSnapshot(snap => {
      adaylar = [];
      snap.forEach(d => adaylar.push({ id: d.id, ...d.data() }));
      ciz();
      if (DM.kontrolYenile) DM.kontrolYenile();
    }, err => console.warn('Adaylar okunamadı:', err.message));
  }
  DM.adaylar = () => adaylar;

  function ciz() {
    let kutu = document.getElementById('shKanban');
    if (!kutu) return;
    let ara = filtre.ara.toLocaleLowerCase('tr-TR');
    let liste = adaylar.filter(a => (!filtre.kanal || a.kanal === filtre.kanal)
      && (!ara || ((a.ad || '') + ' ' + (a.telefon || '') + ' ' + (a.not || '')).toLocaleLowerCase('tr-TR').includes(ara)));
    let bugun = DM.bugunIso();
    let sutunlar = filtre.gizliKapali ? ASAMALAR.filter(x => x !== 'Kazanıldı' && x !== 'Kaybedildi') : ASAMALAR;
    kutu.innerHTML = sutunlar.map(as => {
      let fisler = liste.filter(a => (a.asama || 'Yeni kayıt') === as);
      let tutar = fisler.reduce((t, a) => t + (parseFloat(a.tahminiTutar) || 0), 0);
      return `<div class="dm-sutun"><h4>${esc(as)} <em>${fisler.length}${tutar ? ' · ' + tl(tutar) : ''}</em></h4>${fisler.map(a => {
        let gec = a.sonrakiTarih && a.sonrakiTarih < bugun;
        return `<div class="dm-fis" onclick="DM.adayAc('${esc(a.id)}')"><b>${esc(a.ad)}${a.webFormu ? ' <span class="dm-etiket yesil">web formu</span>' : ''}${a.referansAd ? ' <span class="dm-etiket">referans</span>' : ''}</b>
          <small>${esc(a.ilgi || '')}${a.kanal ? ' · ' + esc(a.kanal) : ''}</small>
          ${a.sonrakiTarih ? `<small class="${gec ? 'gecikti' : ''}">📌 ${esc(a.sonrakiAdim || 'Takip')} · ${DM.tarihYaz(a.sonrakiTarih)}</small>` : ''}
          ${a.tahminiTutar ? `<small>${tl(parseFloat(a.tahminiTutar))}</small>` : ''}</div>`;
      }).join('') || '<div class="dm-bos">—</div>'}</div>`;
    }).join('');

    // Özet: kanallara göre dönüşüm
    let kapanan = adaylar.filter(a => a.asama === 'Kazanıldı' || a.asama === 'Kaybedildi');
    let kazanilan = adaylar.filter(a => a.asama === 'Kazanıldı');
    let kanalSay = {};
    adaylar.forEach(a => { let k = a.kanal || 'Belirtilmedi'; kanalSay[k] = kanalSay[k] || { t: 0, k: 0 }; kanalSay[k].t++; if (a.asama === 'Kazanıldı') kanalSay[k].k++; });
    let acik = adaylar.filter(a => !['Kazanıldı', 'Kaybedildi'].includes(a.asama));
    let gecikenTakip = acik.filter(a => a.sonrakiTarih && a.sonrakiTarih < bugun).length;
    document.getElementById('shOzet').innerHTML = `
      <span>Açık aday: <b>${acik.length}</b></span>
      <span>Açık potansiyel: <b>${tl(acik.reduce((t, a) => t + (parseFloat(a.tahminiTutar) || 0), 0))}</b></span>
      <span>Kazanma oranı: <b>${kapanan.length ? Math.round(kazanilan.length / kapanan.length * 100) + '%' : '-'}</b></span>
      <span>Geciken takip: <b style="${gecikenTakip ? 'color:#b45309' : ''}">${gecikenTakip}</b></span>`;
    document.getElementById('shKanallar').innerHTML = Object.entries(kanalSay).sort((a, b) => b[1].t - a[1].t)
      .map(([k, v]) => `<tr><td>${esc(k)}</td><td class="sag">${v.t}</td><td class="sag">${v.k}</td><td class="sag">${v.t ? Math.round(v.k / v.t * 100) : 0}%</td></tr>`).join('')
      || '<tr><td colspan="4" class="dm-bos">Henüz aday yok.</td></tr>';
  }

  function secenek(liste, secili) { return liste.map(x => `<option ${x === secili ? 'selected' : ''}>${esc(x)}</option>`).join(''); }

  DM.adayAc = function (id) {
    let a = id ? adaylar.find(x => x.id === id) : null;
    a = a || { asama: 'Yeni kayıt' };
    let gecmis = (a.gecmis || []).slice().reverse().map(g => `<div class="mk-dokum"><span>${esc(g.asama)} <small>${esc(g.kim || '')}</small></span><b style="font-weight:500">${esc(g.tarih || '')}</b></div>`).join('');
    let wa = waNumara(a.telefon);
    DM.pencere(id ? 'Aday: ' + esc(a.ad) : 'Yeni aday müşteri', `
      <div class="dm-form-grid">
        <div class="form-group"><label>Ad soyad</label><input id="adAd" value="${esc(a.ad || '')}"></div>
        <div class="form-group"><label>Telefon</label><input id="adTel" type="tel" value="${esc(a.telefon || '')}"></div>
        <div class="form-group"><label>Nereden geldi?</label><select id="adKanal"><option value="">Seçin</option>${secenek(KANALLAR, a.kanal)}</select></div>
        <div class="form-group"><label>İlgilendiği ürün</label><select id="adIlgi"><option value="">Seçin</option>${secenek(ILGILER, a.ilgi)}</select></div>
        <div class="form-group"><label>Aşama</label><select id="adAsama">${secenek(ASAMALAR, a.asama || 'Yeni kayıt')}</select></div>
        <div class="form-group"><label>Tahmini tutar (₺)</label><input id="adTutar" type="number" min="0" value="${esc(a.tahminiTutar || '')}"></div>
        <div class="form-group"><label>Sonraki adım</label><input id="adAdim" placeholder="Örn: Keşfe gidilecek" value="${esc(a.sonrakiAdim || '')}"></div>
        <div class="form-group"><label>Sonraki adım tarihi</label><input id="adTarih" type="date" value="${esc(a.sonrakiTarih || '')}"></div>
        <div class="form-group tam" id="adRefKutu" style="${a.kanal === 'Tavsiye (eski müşteri)' || a.referansAd ? '' : 'display:none'}"><label>Kim önerdi? (referans olan müşteri)</label><input id="adRef" list="adRefListe" placeholder="Eski müşterinin adı" value="${esc(a.referansAd || '')}"><datalist id="adRefListe">${[...new Set(siparisleriListele().filter(s => durumBilgi(s.durum).sira >= 7).map(s => s.musteri))].map(m => `<option value="${esc(m)}">`).join('')}</datalist></div>
        ${a.kaynakDetay ? `<div class="form-group tam"><label>Web kaynağı</label><input disabled value="${esc(a.kaynakDetay + (a.kaynakSayfa ? ' · ' + a.kaynakSayfa : ''))}"></div>` : ''}
        <div class="form-group tam"><label>Adres / semt</label><input id="adAdres" value="${esc(a.adres || '')}"></div>
        <div class="form-group tam"><label>Notlar</label><textarea id="adNot" rows="3">${esc(a.not || '')}</textarea></div>
        <div class="form-group tam" id="adKayipKutu" style="${a.asama === 'Kaybedildi' ? '' : 'display:none'}"><label>Neden kaybedildi?</label><input id="adKayip" placeholder="Örn: fiyat, zaman, başka firma" value="${esc(a.kayipNedeni || '')}"></div>
      </div>
      ${gecmis ? `<h4 style="font-size:13px; margin:12px 0 4px;">Aşama geçmişi</h4>${gecmis}` : ''}
      ${a.siparisId ? `<p style="font-size:12.5px; margin-top:10px;">Bağlı sipariş: <b>${esc(a.siparisId)}</b></p>` : ''}`,
      `${id && DM.yetkili('yonetici') ? `<button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.adaySil('${esc(id)}')">Sil</button>` : ''}
       ${wa ? `<a class="btn dm-ikincil" href="https://wa.me/${wa}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}
       ${id && DM.kesifAc ? `<button class="btn dm-ikincil" onclick="DM.kesifAc(null, { adayId: '${esc(id)}' })">📏 Keşif formu</button>` : ''}
       ${id ? `<button class="btn dm-ikincil" onclick="DM.adayTeklif('${esc(id)}')">📐 Teklif hazırla</button>` : ''}
       <button class="btn btn-primary" onclick="DM.adayKaydet(${id ? `'${esc(id)}'` : 'null'})">Kaydet</button>`);
    document.getElementById('adKanal').onchange = e => { document.getElementById('adRefKutu').style.display = e.target.value === 'Tavsiye (eski müşteri)' ? '' : 'none'; };
    document.getElementById('adAsama').onchange = e => { document.getElementById('adKayipKutu').style.display = e.target.value === 'Kaybedildi' ? '' : 'none'; };
  };

  DM.adayKaydet = function (id) {
    let ad = DM.deger('adAd');
    if (!ad) { alert('Ad soyad girin.'); return; }
    let eski = id ? adaylar.find(x => x.id === id) : null;
    let asama = DM.deger('adAsama');
    let veri = {
      ad, telefon: DM.deger('adTel'), kanal: DM.deger('adKanal'), ilgi: DM.deger('adIlgi'), asama,
      tahminiTutar: DM.sayi('adTutar') || null, sonrakiAdim: DM.deger('adAdim'), sonrakiTarih: DM.deger('adTarih'),
      adres: DM.deger('adAdres'), not: DM.deger('adNot'), referansAd: DM.deger('adRef'), kayipNedeni: asama === 'Kaybedildi' ? DM.deger('adKayip') : '',
      guncelleme: DM.zaman(), guncelleyen: DM.kullanici()
    };
    if (DM.adayEkVeri) { Object.assign(veri, DM.adayEkVeri); DM.adayEkVeri = null; }
    if (!eski || eski.asama !== asama) {
      veri.gecmis = (eski && eski.gecmis || []).concat([{ asama, tarih: new Date().toLocaleString('tr-TR'), kim: DM.kullanici() }]);
    }
    let is = id ? db.collection('adaylar').doc(id).set(veri, { merge: true })
                : db.collection('adaylar').add(Object.assign(veri, { olusturma: DM.zaman(), olusturan: DM.kullanici() }));
    is.then(() => DM.pencereKapat()).catch(DM.hata);
  };
  DM.adaySil = function (id) {
    if (!confirm('Bu aday kaydı silinsin mi? Bu işlem geri alınamaz.')) return;
    db.collection('adaylar').doc(id).delete().then(() => DM.pencereKapat()).catch(DM.hata);
  };
  // Adaydan teklif ekranına geç; teklif kaydedilince aday "Teklif" aşamasına alınır.
  DM.adayTeklif = function (id) {
    let a = adaylar.find(x => x.id === id);
    if (!a) return;
    DM.pencereKapat();
    if (typeof duzenlemeyiIptalEt === 'function') duzenlemeyiIptalEt(true);
    switchTab('teklifView', null);
    document.getElementById('customerName').value = a.ad || '';
    document.getElementById('customerPhone').value = a.telefon || '';
    DM.bekleyenAday = id;
  };
  // kaydetSistem sonrası panel.html bu kancayı çağırır
  DM.teklifKaydedildi = function (siparisId) {
    let id = DM.bekleyenAday; DM.bekleyenAday = null;
    if (!id || !siparisId) return;
    let a = adaylar.find(x => x.id === id);
    let ileri = a && ASAMALAR.indexOf(a.asama) < ASAMALAR.indexOf('Teklif');
    let veri = { siparisId, guncelleme: DM.zaman() };
    if (ileri) { veri.asama = 'Teklif'; veri.gecmis = (a.gecmis || []).concat([{ asama: 'Teklif', tarih: new Date().toLocaleString('tr-TR'), kim: DM.kullanici() }]); }
    db.collection('adaylar').doc(id).set(veri, { merge: true }).catch(e => console.warn(e));
  };

  DM.modul({
    id: 'satisView', baslik: 'Satış Hunisi', kisa: 'Satış', sonra: 'genelView',
    ikon: 'M3 4h18l-7 8v6l-4 2v-8z',
    roller: ['yonetici', 'ortak', 'personel'],
    html: `
      <div class="card">
        <div class="card-header"><h2 class="card-title">🎯 Satış Hunisi</h2><button class="btn btn-primary" onclick="DM.adayAc(null)">+ Yeni aday</button></div>
        <div class="dm-ozet" id="shOzet"></div>
        <div class="dm-ust-arac" style="margin-bottom:12px;">
          <input id="shAra" placeholder="Ad, telefon, not ara" oninput="DM.shFiltre()">
          <select id="shKanal" onchange="DM.shFiltre()"><option value="">Tüm kanallar</option>${KANALLAR.map(k => `<option>${k}</option>`).join('')}</select>
          <label class="dm-kontrol" style="border:0; padding:0;"><input type="checkbox" id="shKapali" onchange="DM.shFiltre()"> Kazanılan/kaybedilenleri göster</label>
        </div>
        <div class="dm-kanban" id="shKanban"><div class="dm-bos">Yükleniyor…</div></div>
      </div>
      <div class="card">
        <h3 class="gd-h">📣 Müşteriler nereden geliyor?</h3>
        <table class="dm-tablo"><thead><tr><th>Kanal</th><th class="sag">Aday</th><th class="sag">Kazanılan</th><th class="sag">Oran</th></tr></thead><tbody id="shKanallar"></tbody></table>
      </div>`,
    baslat,
    ac: ciz
  });
  DM.shFiltre = function () {
    filtre.ara = DM.deger('shAra'); filtre.kanal = DM.deger('shKanal');
    filtre.gizliKapali = !document.getElementById('shKapali').checked;
    ciz();
  };
})();
