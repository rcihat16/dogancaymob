// ============================================================================
// V4 – Hazır mobilya modül kütüphanesi
// Modül tanımları ve formüller: assets/js/v4-hesap.js (DMH.MODULLER, DMH.modulHesapla) – birim testli.
// modul_kayitlari/{id}: işletmenin kendi standart ölçüleri ("Bizim 60'lık alt dolap")
//   { modulId, ad, olcu{G,Y,D,K,C,R}, malzeme{govde,kapak}, not, guncelleme }
// Seçilen modül, ölçüye göre yeniden hesaplanan parça ve donanım listesiyle siparişin BOM'una eklenir;
// BOM'dan da kesim planına aktarılır. Üretime uygun olmayan ölçülerde ekleme engellenir.
// ============================================================================
(function () {
  'use strict';
  let kayitlar = [];
  let dinleyici = null;
  let secim = { modulId: 'alt_kapakli', olcu: {}, kayitId: null, malzeme: { govde: '', kapak: '' } };
  const AD = { G: 'Genişlik', Y: 'Yükseklik', D: 'Derinlik', K: 'Kapak', C: 'Çekmece', R: 'Raf' };
  const BANT = { '0': 'Yok', '1U': '1 uzun', '2U': '2 uzun', '1U1K': '1 uzun + 1 kısa', '2U1K': '2 uzun + 1 kısa', '2U2K': '4 kenar' };

  function baslat() {
    if (dinleyici) return;
    dinleyici = db.collection('modul_kayitlari').onSnapshot(sn => { kayitlar = []; sn.forEach(d => kayitlar.push({ id: d.id, ...d.data() })); listeCiz(); }, e => console.warn('Modül kayıtları okunamadı:', e.message));
  }
  const modul = id => DMH.MODULLER.find(m => m.id === id);
  // Modülde kullanılan ölçü alanları
  function alanlar(m) {
    let f = JSON.stringify(m.parcalar) + JSON.stringify(m.donanim);
    return ['G', 'Y', 'D', 'K', 'C', 'R'].filter(k => ['G', 'Y', 'D'].includes(k) || (m.sinir && m.sinir[k]) || new RegExp('\\b' + k + '\\b').test(f.replace(/@RAY|@KUTU_Y/g, '')));
  }

  function listeCiz() {
    let k = document.getElementById('mkGrup'); if (!k) return;
    let gruplar = {};
    DMH.MODULLER.forEach(m => (gruplar[m.grup] = gruplar[m.grup] || []).push(m));
    k.innerHTML = Object.entries(gruplar).map(([g, l]) => `<h4 style="font-size:13px;margin:10px 0 6px;color:var(--text-muted)">${esc(g)}</h4><div class="mk-izgara">${l.map(m =>
      `<button class="mk-kart ${secim.modulId === m.id && !secim.kayitId ? 'secili' : ''}" onclick="DM.mkSec('${m.id}')"><b>${esc(m.ad)}</b><small>${m.std.G}×${m.std.Y}×${m.std.D} mm</small></button>`).join('')}</div>`).join('')
      + (kayitlar.length ? `<h4 style="font-size:13px;margin:14px 0 6px;color:var(--text-muted)">Bizim standartlarımız</h4><div class="mk-izgara">${kayitlar.map(r => { let m = modul(r.modulId) || {};
        return `<button class="mk-kart ${secim.kayitId === r.id ? 'secili' : ''}" onclick="DM.mkKayitSec('${esc(r.id)}')"><b>${esc(r.ad)}</b><small>${esc(m.ad || '')} · ${r.olcu.G}×${r.olcu.Y}×${r.olcu.D}</small></button>`; }).join('')}</div>` : '');
    hesapCiz();
  }

  DM.mkSec = function (id) { secim = { modulId: id, olcu: Object.assign({}, modul(id).std), kayitId: null, malzeme: { govde: '', kapak: '' } }; listeCiz(); };
  DM.mkKayitSec = function (id) { let r = kayitlar.find(x => x.id === id); if (!r) return; secim = { modulId: r.modulId, olcu: Object.assign({}, modul(r.modulId).std, r.olcu), kayitId: id, malzeme: Object.assign({ govde: '', kapak: '' }, r.malzeme), not: r.not }; listeCiz(); };

  function sonuc() {
    let m = modul(secim.modulId);
    let r = DMH.modulHesapla(m, secim.olcu);
    // Malzeme adları: işletmenin seçimi (örn. "Beyaz lake") parça malzemesine yazılır
    r.parcalar.forEach(p => { if (p.malzeme === 'Gövde' && secim.malzeme.govde) p.malzeme = secim.malzeme.govde; if (p.malzeme === 'Kapak' && secim.malzeme.kapak) p.malzeme = secim.malzeme.kapak; });
    return { m, r };
  }
  // Sipariş dosyasından açılan pencerede #mkHesapP, kütüphane ekranında #mkHesap kullanılır
  function hedef() {
    let p = document.getElementById('dmPencere'), k = document.getElementById('mkHesapP');
    return k && p && p.style.display !== 'none' ? k : document.getElementById('mkHesap');
  }
  const pencerede = () => hedef() && hedef().id === 'mkHesapP';
  function hesapCiz() {
    let k = hedef(); if (!k) return;
    let { m, r } = sonuc();
    let v = r.degerler;
    let gecerli = DMH.modulGecerli(r);
    k.innerHTML = `<h3 class="gd-h" style="margin-top:0">${esc(m.ad)}${secim.kayitId ? ' <span class="dm-etiket">standart</span>' : ''}</h3>
      <div class="mk-olculer">${alanlar(m).map(a => `<label>${AD[a]}${['G', 'Y', 'D'].includes(a) ? ' (mm)' : ''}<input type="number" inputmode="numeric" data-o="${a}" value="${v[a]}" min="0" ${m.sinir && m.sinir[a] ? `title="Önerilen ${m.sinir[a][0]}–${m.sinir[a][1]}"` : ''}></label>`).join('')}</div>
      <div class="mk-olculer"><label>Gövde malzemesi<input data-m="govde" maxlength="40" value="${esc(secim.malzeme.govde)}" placeholder="Gövde (örn. 18 mm beyaz MDF-lam)"></label><label>Kapak malzemesi<input data-m="kapak" maxlength="40" value="${esc(secim.malzeme.kapak)}" placeholder="Kapak (örn. beyaz lake)"></label></div>
      <div id="mkUyari">${r.uyarilar.map(u => `<div class="mk-uyari ${u.tur}">${u.tur === 'hata' ? '⛔' : '⚠'} ${esc(u.metin)}</div>`).join('')}</div>
      <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Parça</th><th>Malzeme</th><th class="sag">En</th><th class="sag">Boy</th><th class="sag">Adet</th><th>Bant</th></tr></thead>
      <tbody>${r.parcalar.map(p => `<tr><td>${esc(p.bilesen)} – ${esc(p.ad)}</td><td>${esc(p.malzeme)} ${p.kalinlik} mm</td><td class="sag">${p.en}</td><td class="sag">${p.boy}</td><td class="sag">${p.adet}</td><td>${esc(BANT[p.bant] || p.bant)}</td></tr>`).join('')}</tbody></table></div>
      <h4 style="font-size:13px;margin:10px 0 4px">🔩 Donanım</h4><div class="dm-ozet">${r.donanim.map(d => `<span>${esc(d.ad)}: <b>${d.adet}</b></span>`).join('') || '<span>—</span>'}</div>
      ${r.rayBoyu && /RAY/.test(JSON.stringify(m.parcalar)) && v.C ? `<p style="font-size:12.5px;margin:6px 0">Ray boyu: <b>${r.rayBoyu} mm</b></p>` : ''}
      <p style="font-size:12.5px;color:var(--text-muted);margin:8px 0 0">📝 ${esc(m.not)}${secim.not ? '<br>' + esc(secim.not) : ''}<br>Ölçüler mm. En = damar yönü (damarlı parçalarda uzun kenar).</p>
      <div class="crm-aksiyon">
        <button class="btn btn-primary" ${gecerli ? '' : 'disabled title="Hataları düzeltin"'} onclick="${pencerede() ? 'DM.mkBomaEkleAcik()' : 'DM.mkBomaEkle()'}">➕ ${pencerede() ? 'Listeye ekle' : 'Siparişin BOM\'una ekle'}</button>
        ${!pencerede() && DM.yetkili('yonetici', 'ortak', 'personel', 'atolye') ? `<button class="btn dm-ikincil" onclick="DM.mkKaydetAc()">⭐ Standart olarak kaydet</button>` : ''}
        ${secim.kayitId && DM.yetkili('yonetici') ? `<button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.mkKayitSil('${esc(secim.kayitId)}')">Standardı sil</button>` : ''}
      </div>`;
    k.querySelectorAll('input[data-o]').forEach(i => i.addEventListener('input', () => { secim.olcu[i.dataset.o] = i.value; yenidenHesapla(); }));
    k.querySelectorAll('input[data-m]').forEach(i => i.addEventListener('change', () => { secim.malzeme[i.dataset.m] = i.value.trim(); yenidenHesapla(); }));
  }
  // Ölçü yazılırken yalnız tablo ve uyarılar yenilenir (odak kaybolmaz)
  function yenidenHesapla() {
    let k = hedef(); if (!k) return;
    let odak = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.o || document.activeElement.dataset.m : null;
    let konum = document.activeElement && document.activeElement.selectionStart;
    hesapCiz();
    if (odak) { let e = k.querySelector(`[data-o="${odak}"],[data-m="${odak}"]`); if (e) { e.focus(); try { if (konum != null && e.type !== 'number') e.setSelectionRange(konum, konum); } catch (x) { } } }
  }

  function bomVerisi() {
    let { m, r } = sonuc();
    let v = r.degerler, et = `${m.ad} ${v.G}×${v.Y}`;
    return { m, r, parcalar: r.parcalar.map(p => ({ bilesen: p.bilesen, ad: `${et}: ${p.ad}`, malzeme: p.malzeme, kalinlik: p.kalinlik, en: p.en, boy: p.boy, adet: p.adet, bant: p.bant, damar: p.damar })),
      donanim: r.donanim.map(d => ({ ad: d.ad, adet: d.adet })) };
  }
  function onay(r) {
    if (!DMH.modulGecerli(r)) { alert('Bu ölçüyle üretilemez:\n' + r.uyarilar.filter(u => u.tur === 'hata').map(u => '• ' + u.metin).join('\n')); return false; }
    let u = r.uyarilar.filter(x => x.tur === 'uyari');
    return !u.length || confirm('Uyarılar var:\n' + u.map(x => '• ' + x.metin).join('\n') + '\n\nYine de eklensin mi?');
  }
  // Kütüphane ekranından: sipariş seçip BOM'a ekler (sunucuda işlemle; mevcut BOM korunur)
  DM.mkBomaEkle = function (siparisId, adet) {
    let b = bomVerisi(); if (!onay(b.r)) return;
    let liste = siparisSnapshot ? siparisleriListele().filter(s => { let x = durumBilgi(s.durum).sira; return x >= 5 && x <= 11; }) : [];
    if (!siparisId) {
      DM.pencere('BOM\'a ekle: ' + esc(b.m.ad), `<div class="form-group"><label>Sipariş</label><select id="mkSiparis">${liste.map(s => `<option value="${esc(s.id)}">${esc(s.musteri)} · ${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${esc(durumBilgi(s.durum).ad)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Bu modülden kaç adet?</label><input id="mkAdet" type="number" min="1" max="50" value="1"></div>
        <p style="font-size:12.5px;color:var(--text-muted)">${b.parcalar.length} parça satırı ve donanım siparişin parça listesine eklenir. Sonra BOM sekmesinden kesime aktarabilirsiniz.</p>`,
        liste.length ? `<button class="btn btn-primary" onclick="DM.mkBomaEkle(DM.deger('mkSiparis'), DM.sayi('mkAdet'))">Ekle</button>` : '<span>Üretim sırasında sipariş yok.</span>');
      return;
    }
    adet = Math.max(1, Math.min(50, Math.round(adet || 1)));
    let parcalar = b.parcalar.map(p => Object.assign({}, p, { adet: p.adet * adet }));
    let donanim = b.donanim.map(d => ({ ad: d.ad, adet: Math.round(d.adet * adet * 100) / 100 }));
    let ref = db.collection('bom').doc(siparisId);
    db.runTransaction(tr => tr.get(ref).then(d => {
      let x = d.exists ? d.data() : {};
      let dn = (x.donanim || []).slice();
      donanim.forEach(y => { let z = dn.find(q => q.ad === y.ad); if (z) z.adet = Math.round((+z.adet + y.adet) * 100) / 100; else dn.push(y); });
      tr.set(ref, { parcalar: (x.parcalar || []).concat(parcalar), donanim: dn, siparisId, moduller: firebase.firestore.FieldValue.arrayUnion(`${b.m.ad} ${b.r.degerler.G}×${b.r.degerler.Y}×${b.r.degerler.D} ×${adet}`), guncelleme: DM.zaman(), guncelleyen: DM.kullanici() }, { merge: true });
    })).then(() => { DM.pencereKapat(); alert('Modül siparişin parça listesine eklendi.'); }).catch(DM.hata);
  };
  // Sipariş dosyasındaki BOM sekmesinden: açık listeye ekler
  DM.modulSec = function () {
    let id = DM.bomAcikSiparis ? DM.bomAcikSiparis() : null; if (!id) return;
    DM.pencere('Modül kütüphanesinden ekle', `<div class="form-group"><label>Modül</label><select id="mkSecim">${DMH.MODULLER.map(m => `<option value="m:${m.id}">${esc(m.grup)} · ${esc(m.ad)}</option>`).join('')}${kayitlar.map(r => `<option value="k:${esc(r.id)}">⭐ ${esc(r.ad)}</option>`).join('')}</select></div>
      <div id="mkHesapP"></div>`, '');
    document.querySelector('#dmPencere .dm-pencere').classList.add('genis');
    let sec = document.getElementById('mkSecim');
    const uygula = () => { let [t, x] = sec.value.split(':'); if (t === 'm') DM.mkSec(x); else DM.mkKayitSec(x); };
    sec.onchange = uygula; uygula();
    // Bu penceredeki ekleme düğmesi açık listeye ekler, sonra sipariş dosyasına döner
    DM.mkBomaEkleAcik = function () {
      let b = bomVerisi(); if (!onay(b.r)) return;
      let sid = id; DM.pencereKapat();
      DM.siparisDosyasiAc(sid, 'bom'); setTimeout(() => DM.bomEkle(b.parcalar, b.donanim), 200);
    };
  };
  DM.mkKaydetAc = function () {
    let { m, r } = sonuc();
    if (!DMH.modulGecerli(r)) { alert('Hatalı ölçüler standart olarak kaydedilemez.'); return; }
    let mevcut = secim.kayitId ? kayitlar.find(x => x.id === secim.kayitId) : null;
    let v = r.degerler;
    DM.pencere('Standart olarak kaydet', `<p style="font-size:13px;margin:0 0 8px">${esc(m.ad)} · ${v.G}×${v.Y}×${v.D} mm</p>
      <div class="form-group"><label>Standart adı</label><input id="mkKAd" maxlength="80" value="${esc(mevcut ? mevcut.ad : m.ad + ' ' + v.G)}" placeholder="Örn: Bizim 60'lık alt dolap"></div>
      <div class="form-group"><label>Üretim notu (isteğe bağlı)</label><textarea id="mkKNot" rows="2" maxlength="300">${esc(mevcut ? mevcut.not || '' : '')}</textarea></div>`,
      `<button class="btn btn-primary" onclick="DM.mkKaydet()">Kaydet</button>`);
  };
  DM.mkKaydet = function () {
    let { m, r } = sonuc(); let v = r.degerler;
    let ad = DM.deger('mkKAd'); if (ad.length < 3) { alert('En az 3 karakterlik bir ad yazın.'); return; }
    let mevcut = secim.kayitId ? kayitlar.find(x => x.id === secim.kayitId) : null;
    let veri = { modulId: m.id, ad: ad.slice(0, 80), olcu: { G: v.G, Y: v.Y, D: v.D, K: v.K, C: v.C, R: v.R }, malzeme: secim.malzeme, not: DM.deger('mkKNot').slice(0, 300), guncelleme: DM.zaman(), guncelleyen: DM.kullanici() };
    let ref = mevcut ? db.collection('modul_kayitlari').doc(mevcut.id) : db.collection('modul_kayitlari').doc();
    ref.set(veri).then(() => { secim.kayitId = ref.id; secim.not = veri.not; DM.pencereKapat(); listeCiz(); }).catch(DM.hata);
  };
  DM.mkKayitSil = id => { if (confirm('Bu standart silinsin mi?')) db.collection('modul_kayitlari').doc(id).delete().then(() => DM.mkSec(secim.modulId)).catch(DM.hata); };

  const css = document.createElement('style');
  css.textContent = `.mk-izgara{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
    .mk-kart{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:12px;border:1px solid var(--border);border-radius:12px;background:#fff;font:inherit;text-align:left;cursor:pointer;min-height:56px}
    .mk-kart.secili{border-color:var(--primary,#1c1b19);box-shadow:0 0 0 2px rgba(0,0,0,.08)} .mk-kart small{color:var(--text-muted);font-size:12px}
    .mk-olculer{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;margin:8px 0}
    .mk-olculer label{display:flex;flex-direction:column;font-size:12px;font-weight:600;gap:4px} .mk-olculer input{font-size:16px;padding:10px;border:1px solid var(--border);border-radius:10px;width:100%;box-sizing:border-box}
    .mk-uyari{font-size:13px;padding:8px 10px;border-radius:10px;margin:4px 0} .mk-uyari.hata{background:#fee2e2;color:#991b1b} .mk-uyari.uyari{background:#fef3c7;color:#92400e}`;
  document.head.appendChild(css);

  DM.modul({
    id: 'modulKutuphanesiView', baslik: 'Modül Kütüphanesi', kisa: 'Modüller', sonra: 'bomView',
    ikon: 'M4 6H2v14a2 2 0 0 0 2 2h14v-2H4V6zm16-4H8a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-1 9h-4v4h-2v-4H9V9h4V5h2v4h4v2z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">📚 Mobilya Modül Kütüphanesi</h2></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Bir modül seçin, ölçüleri değiştirin: parça listesi, kenar bandı ve donanım anında yeniden hesaplanır. Üretime uygun olmayan ölçülerde uyarı verilir.</p>
      <div id="mkGrup"></div></div>
      <div class="card" id="mkHesap"></div>`,
    baslat, ac() { if (!secim.olcu.G) DM.mkSec(secim.modulId); else listeCiz(); }
  });
})();
