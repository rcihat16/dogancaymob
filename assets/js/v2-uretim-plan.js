// ============================================================================
// Üretim Planlama Merkezi
// Kaparo alınmış (7), planlanmış (8) ve imalattaki (9) işleri kapasiteye göre sıraya koyar,
// her işin başlangıç ve tahmini bitiş gününü hesaplar, teslim tarihini tutturamayacak işleri işaretler.
// Planlama bilgisi siparişte "uretimPlan" alanında tutulur; kapasite ayarı ayarlar_ic/uretim belgesindedir.
// ============================================================================
(function () {
  'use strict';
  let ayar = { gunlukKapasiteM2: 6, calismaGunleri: [1, 2, 3, 4, 5, 6], ustalar: [], montajPayiGun: 1 };
  let ayarDinleyici = null;
  let gorunum = 'liste';
  const GUNLER = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const ONCELIK = { 1: 'Acil', 2: 'Normal', 3: 'Düşük' };

  function baslat() {
    if (ayarDinleyici) return;
    ayarDinleyici = db.collection('ayarlar_ic').doc('uretim').onSnapshot(d => {
      if (d.exists) ayar = Object.assign(ayar, d.data());
      ciz();
    }, err => console.warn('Üretim ayarı okunamadı:', err.message));
  }
  function calisir(t) { return (ayar.calismaGunleri || []).includes(t.getDay()); }
  function sonrakiIsGunu(t) { let d = new Date(t); while (!calisir(d)) d.setDate(d.getDate() + 1); return d; }
  function isGunuEkle(t, n) { let d = new Date(t); let k = n; while (k > 0) { d.setDate(d.getDate() + 1); if (calisir(d)) k--; } return d; }

  function isSuresi(s) {
    let p = s.uretimPlan || {};
    if (p.sureGun > 0) return Math.round(p.sureGun);
    let m2 = parseFloat(s.m2) || 0;
    if (!m2) m2 = 3;
    return Math.max(1, Math.ceil(m2 / Math.max(0.5, ayar.gunlukKapasiteM2 || 6)));
  }

  // Planı hesapla: her usta için ayrı kuyruk, atanmamış işler en erken boşalan ustaya önerilir.
  function planHesapla() {
    if (!siparisSnapshot) return { isler: [], ustalar: [] };
    let ustalar = (ayar.ustalar && ayar.ustalar.length) ? ayar.ustalar.slice() : ['Atölye'];
    let bugun = sonrakiIsGunu(gunBaslangic(new Date()));
    let bosGun = {}; ustalar.forEach(u => bosGun[u] = new Date(bugun));
    let isler = siparisleriListele().filter(s => { let b = durumBilgi(s.durum); return b.sira >= 7 && b.sira <= 9; });
    isler.forEach(s => { s._b = durumBilgi(s.durum); s._p = s.uretimPlan || {}; s._teslim = isoTarih(s.tahminiTeslimat); s._sure = isSuresi(s); });
    isler.sort((a, b) => (b._b.sira === 9) - (a._b.sira === 9) || (a._p.oncelik || 2) - (b._p.oncelik || 2)
      || (a._teslim || new Date(8.64e15)) - (b._teslim || new Date(8.64e15)));
    isler.forEach(s => {
      let usta = ustalar.includes(s._p.usta) ? s._p.usta : null;
      if (!usta) usta = ustalar.reduce((en, u) => bosGun[u] < bosGun[en] ? u : en, ustalar[0]);
      s._usta = usta; s._oneri = !ustalar.includes(s._p.usta);
      let bas = new Date(bosGun[usta]);
      let sabit = isoTarih(s._p.baslangic);
      if (sabit && sabit > bas) bas = sonrakiIsGunu(sabit);
      s._bas = bas;
      s._bit = isGunuEkle(bas, s._sure - 1);
      bosGun[usta] = sonrakiIsGunu(isGunuEkle(s._bit, 1));
      let sonGun = s._teslim ? new Date(s._teslim) : null;
      if (sonGun) sonGun.setDate(sonGun.getDate() - (ayar.montajPayiGun || 0));
      s._gecikme = sonGun ? Math.round((s._bit - sonGun) / 86400000) : null;
      s._risk = s._gecikme !== null && s._gecikme > 0;
    });
    // Kapasite: önümüzdeki 10 iş gününde dolu gün oranı
    let ufuk = []; let d = new Date(bugun); while (ufuk.length < 10) { if (calisir(d)) ufuk.push(new Date(d)); d.setDate(d.getDate() + 1); }
    let dolu = 0;
    ufuk.forEach(g => ustalar.forEach(u => { if (isler.some(s => s._usta === u && s._bas <= g && s._bit >= g)) dolu++; }));
    return { isler, ustalar, bugun, doluluk: Math.round(dolu / (ufuk.length * ustalar.length) * 100), ufuk };
  }
  DM.uretimPlani = planHesapla;

  function isKarti(s, kisa) {
    let risk = s._risk ? `<span class="dm-etiket kirmizi">${s._gecikme} gün gecikme riski</span>` : (s._teslim ? '<span class="dm-etiket yesil">Zamanında</span>' : '<span class="dm-etiket">Teslim tarihi yok</span>');
    let onc = s._p.oncelik === 1 ? '<span class="dm-etiket kirmizi">Acil</span>' : (s._p.oncelik === 3 ? '<span class="dm-etiket">Düşük</span>' : '');
    if (kisa) return `<div class="dm-fis" onclick="DM.planDuzenle('${esc(s.id)}')"><b>${esc(s.musteri)}</b><small>${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${s._sure} gün</small>${onc}${s._risk ? '<span class="dm-etiket kirmizi">risk</span>' : ''}</div>`;
    return `<tr>
      <td><b>${esc(s.musteri)}</b><br><small style="color:var(--text-muted)">${esc(TUR_ADLARI[s.mobilyaTuru] || 'Sipariş')} · ${esc(s.m2 || '?')} m² · ${esc(s._b.ad)}</small><br>${onc}${risk}</td>
      <td>${esc(s._usta)}${s._oneri ? ' <small style="color:var(--text-muted)">(öneri)</small>' : ''}</td>
      <td>${s._bas.toLocaleDateString('tr-TR')}<br><small>${s._sure} iş günü</small></td>
      <td><b>${s._bit.toLocaleDateString('tr-TR')}</b></td>
      <td>${s._teslim ? s._teslim.toLocaleDateString('tr-TR') : '-'}</td>
      <td>${DM.yetkili('yonetici', 'ortak', 'personel') ? `<button class="aj-btn" onclick="DM.planDuzenle('${esc(s.id)}')">Düzenle</button>` : ''}</td></tr>`;
  }

  function ciz() {
    let kutu = document.getElementById('upIcerik');
    if (!kutu || !siparisSnapshot) return;
    let p = planHesapla();
    let riskli = p.isler.filter(s => s._risk);
    let gecmis = p.isler.filter(s => s._teslim && s._teslim < gunBaslangic(new Date()));
    document.getElementById('upOzet').innerHTML = `
      <span>Üretimdeki iş: <b>${p.isler.length}</b></span>
      <span>Toplam iş yükü: <b>${p.isler.reduce((t, s) => t + s._sure, 0)} iş günü</b></span>
      <span>10 günlük doluluk: <b style="${p.doluluk > 90 ? 'color:#b91c1c' : ''}">%${p.doluluk}</b></span>
      <span>Gecikme riski: <b style="${riskli.length ? 'color:#b91c1c' : ''}">${riskli.length}</b></span>
      <span>Teslim tarihi geçmiş: <b style="${gecmis.length ? 'color:#b91c1c' : ''}">${gecmis.length}</b></span>
      <span>Kapasite: <b>${ayar.gunlukKapasiteM2} m²/gün/usta</b></span>`;
    document.querySelectorAll('.up-sekme').forEach(b => b.classList.toggle('active', b.dataset.g === gorunum));
    if (!p.isler.length) { kutu.innerHTML = '<div class="dm-bos">Üretimde iş yok. Kaparosu alınan siparişler burada sıraya girer.</div>'; return; }

    if (gorunum === 'liste') {
      kutu.innerHTML = `<div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>İş</th><th>Usta</th><th>Başlangıç</th><th>Tahmini bitiş</th><th>Teslim</th><th></th></tr></thead><tbody>${p.isler.map(s => isKarti(s)).join('')}</tbody></table></div>`;
    } else if (gorunum === 'hafta') {
      let gunler = p.ufuk.slice(0, 6);
      kutu.innerHTML = `<div style="overflow-x:auto"><table class="dm-tablo up-hafta"><thead><tr><th>Usta</th>${gunler.map(g => `<th>${GUNLER[g.getDay()]} ${g.getDate()}</th>`).join('')}</tr></thead><tbody>${
        p.ustalar.map(u => `<tr><td><b>${esc(u)}</b></td>${gunler.map(g => {
          let is = p.isler.filter(s => s._usta === u && s._bas <= g && s._bit >= g);
          return `<td>${is.map(s => isKarti(s, true)).join('') || '<span style="color:var(--text-muted)">boş</span>'}</td>`;
        }).join('')}</tr>`).join('')}</tbody></table></div>`;
    } else {
      let bugun = p.bugun;
      let bugunIsler = p.isler.filter(s => s._bas <= bugun && s._bit >= bugun);
      let bugunBiten = p.isler.filter(s => +s._bit === +bugun);
      kutu.innerHTML = `<h4 style="margin:0 0 8px">${bugun.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })}</h4>
        <div class="dm-kart-grid">${p.ustalar.map(u => `<div class="dm-sutun"><h4>${esc(u)}</h4>${bugunIsler.filter(s => s._usta === u).map(s => isKarti(s, true)).join('') || '<div class="dm-bos">Boş</div>'}</div>`).join('')}</div>
        <h4 style="margin:10px 0 6px">Bugün bitmesi planlanan</h4>${bugunBiten.map(s => `<div class="mk-dokum"><span>${esc(s.musteri)}</span><b>${esc(s._usta)}</b></div>`).join('') || '<div class="dm-bos">Yok</div>'}`;
    }
  }

  DM.planGorunum = function (g) { gorunum = g; ciz(); };

  DM.planDuzenle = function (id) {
    let s = DM.siparis(id); if (!s) return;
    let p = s.uretimPlan || {};
    let ustalar = (ayar.ustalar && ayar.ustalar.length) ? ayar.ustalar : [];
    let duzenler = DM.yetkili('yonetici', 'ortak', 'personel');
    DM.pencere('Üretim planı: ' + esc(s.musteri), `
      <p style="font-size:13px; color:var(--text-muted); margin:0 0 10px;">${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${esc(s.m2 || '?')} m² · Teslim: ${DM.tarihYaz(s.tahminiTeslimat)}</p>
      <div class="dm-form-grid">
        <div class="form-group"><label>Öncelik</label><select id="upOnc">${[1, 2, 3].map(k => `<option value="${k}" ${(p.oncelik || 2) === k ? 'selected' : ''}>${ONCELIK[k]}</option>`).join('')}</select></div>
        <div class="form-group"><label>Sorumlu usta</label><select id="upUsta"><option value="">Otomatik dağıt</option>${ustalar.map(u => `<option ${p.usta === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Süre (iş günü)</label><input id="upSure" type="number" min="0" step="1" placeholder="Boşsa m²'den hesaplanır" value="${p.sureGun || ''}"></div>
        <div class="form-group"><label>En erken başlangıç</label><input id="upBas" type="date" value="${esc(p.baslangic || '')}"></div>
        <div class="form-group tam"><label>Teslim tarihi (müşteriye söylenen)</label><input id="upTeslim" type="date" value="${esc(s.tahminiTeslimat || '')}"></div>
        <div class="form-group tam"><label>Atölye notu</label><textarea id="upNot" rows="2">${esc(p.not || '')}</textarea></div>
      </div>`, duzenler ? `<button class="btn dm-ikincil" onclick="DM.pencereKapat(); uretimEmriAc('${esc(id)}')">📋 Üretim emri</button><button class="btn btn-primary" onclick="DM.planKaydet('${esc(id)}')">Kaydet</button>` : '');
  };
  DM.planKaydet = function (id) {
    let veri = { uretimPlan: { oncelik: parseInt(DM.deger('upOnc')) || 2, usta: DM.deger('upUsta'), sureGun: Math.round(DM.sayi('upSure')) || null, baslangic: DM.deger('upBas'), not: DM.deger('upNot') } };
    let teslim = DM.deger('upTeslim');
    let s = DM.siparis(id);
    if (teslim && s && teslim !== s.tahminiTeslimat) veri.tahminiTeslimat = teslim;
    if (s && durumBilgi(s.durum).sira === 7) veri.durum = 'Üretim Planlandı';
    db.collection('ortak_teklifler').doc(id).update(veri).then(() => DM.pencereKapat()).catch(DM.hata);
  };

  DM.planAyarAc = function () {
    let yaz = DM.yetkili('yonetici', 'ortak');
    DM.pencere('Atölye kapasitesi', `
      <div class="form-group"><label>Bir ustanın günlük üretimi (m² dolap)</label><input id="uaKap" type="number" min="0.5" step="0.5" value="${ayar.gunlukKapasiteM2}"></div>
      <div class="form-group"><label>Ustalar / ekipler (virgülle ayırın)</label><input id="uaUsta" placeholder="Örn: Mustafa Usta, Ali, Kesim ekibi" value="${esc((ayar.ustalar || []).join(', '))}"></div>
      <div class="form-group"><label>Montaja kaç gün önce bitmeli?</label><input id="uaPay" type="number" min="0" value="${ayar.montajPayiGun || 0}"></div>
      <label>Çalışma günleri</label>
      <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:6px;">${[1, 2, 3, 4, 5, 6, 0].map(g => `<label class="dm-kontrol" style="border:0"><input type="checkbox" class="uaGun" value="${g}" ${(ayar.calismaGunleri || []).includes(g) ? 'checked' : ''}> ${GUNLER[g]}</label>`).join('')}</div>`,
      yaz ? `<button class="btn btn-primary" onclick="DM.planAyarKaydet()">Kaydet</button>` : '<span style="font-size:12px;color:var(--text-muted)">Yalnız yönetici ve ortak değiştirebilir.</span>');
  };
  DM.planAyarKaydet = function () {
    let gunler = [...document.querySelectorAll('.uaGun')].filter(x => x.checked).map(x => parseInt(x.value));
    if (!gunler.length) { alert('En az bir çalışma günü seçin.'); return; }
    let veri = { gunlukKapasiteM2: Math.max(0.5, DM.sayi('uaKap')), ustalar: DM.deger('uaUsta').split(',').map(x => x.trim()).filter(Boolean), montajPayiGun: Math.max(0, Math.round(DM.sayi('uaPay'))), calismaGunleri: gunler };
    db.collection('ayarlar_ic').doc('uretim').set(veri, { merge: true }).then(() => DM.pencereKapat()).catch(DM.hata);
  };

  DM.modul({
    id: 'planView', baslik: 'Üretim Planı', kisa: 'Plan', sonra: 'uretimView',
    ikon: 'M19 3h-1V1h-2v2H8V1H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H5V8h14v11zM7 10h5v2H7zm0 4h8v2H7z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici'],
    html: `
      <div class="card">
        <div class="card-header"><h2 class="card-title">🗓️ Üretim Planlama</h2><button class="btn dm-ikincil" onclick="DM.planAyarAc()">⚙️ Kapasite</button></div>
        <div class="dm-ozet" id="upOzet"></div>
        <div class="dm-ust-arac" style="margin-bottom:12px;">
          <button class="aj-btn up-sekme" data-g="liste" onclick="DM.planGorunum('liste')">Öncelik sırası</button>
          <button class="aj-btn up-sekme" data-g="hafta" onclick="DM.planGorunum('hafta')">Haftalık plan</button>
          <button class="aj-btn up-sekme" data-g="gun" onclick="DM.planGorunum('gun')">Bugün</button>
        </div>
        <div id="upIcerik"><div class="dm-bos">Yükleniyor…</div></div>
        <p style="font-size:11.5px; color:var(--text-muted); margin-top:10px;">Süre girilmemiş işlerde iş günü, siparişin m²'si kapasiteye bölünerek bulunur. İmalattaki işler önce, sonra öncelik ve teslim tarihine göre sıralanır.</p>
      </div>`,
    baslat, ac: ciz
  });
  DM.siparisDinle(ciz);
})();
