// ============================================================================
// V4 – Profesyonel proje referans sayfaları
// projeler/{slug}: herkese açık proje sayfası verisi (yalnız yayinda == true olanlar okunur)
//   baslik, ilce, kategori, tamamlanma (YYYY-AA), aciklama, malzemeler[], ozellikler[], uygulama,
//   once[], sonra[] (fotoğraf adresleri), metaBaslik, metaAciklama, yayinda, izin, izinNotu, guncelleme
// projeler_ic/{slug}: siparisId, notlar (müşteriye ait bilgi herkese açık belgeye yazılmaz)
// Kural: müşteri izni (izin == true + nasıl alındığı) olmadan proje yayına alınamaz.
// Bilgiler yalnız ofisin girdiği gerçek proje bilgileridir; sistem içerik uydurmaz.
// ============================================================================
(function () {
  'use strict';
  let projeler = [], ic = {};
  let d1 = null, d2 = null;
  const KATEGORILER = ['Mutfak', 'Gardırop', 'Banyo', 'TV ünitesi', 'Kahve köşesi', 'Genç / çocuk odası', 'Yatak odası', 'Antre / vestiyer', 'Çalışma odası', 'Komple ev', 'Diğer'];
  const ILCELER = ['Nilüfer', 'Osmangazi', 'Yıldırım', 'Mudanya', 'Gemlik', 'Gürsu', 'Kestel', 'İnegöl', 'Mustafakemalpaşa', 'Karacabey', 'Orhangazi', 'İznik', 'Yenişehir'];

  function baslat() {
    if (d1) return;
    d1 = db.collection('projeler').onSnapshot(sn => { projeler = []; sn.forEach(d => projeler.push({ slug: d.id, ...d.data() })); projeler.sort((a, b) => String(b.tamamlanma || '').localeCompare(String(a.tamamlanma || ''))); ciz(); }, e => console.warn('Projeler okunamadı:', e.message));
    d2 = db.collection('projeler_ic').onSnapshot(sn => { ic = {}; sn.forEach(d => ic[d.id] = d.data()); }, e => console.warn(e.message));
  }
  const siteKoku = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  DM.projeLinki = slug => siteKoku() + 'proje.html?p=' + encodeURIComponent(slug);

  function ciz() {
    let k = document.getElementById('prListe'); if (!k) return;
    k.innerHTML = projeler.map(p => `<div class="dm-fis" onclick="DM.projeAc('${esc(p.slug)}')" style="cursor:pointer;display:flex;gap:10px;align-items:center">
      ${(p.sonra || [])[0] ? `<img src="${esc(p.sonra[0])}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:10px;flex:none" loading="lazy">` : ''}
      <div style="flex:1;min-width:0"><b>${esc(p.baslik)}</b> ${p.yayinda ? '<span class="dm-etiket yesil">yayında</span>' : '<span class="dm-etiket">taslak</span>'}${p.izin ? '' : ' <span class="dm-etiket sari">izin yok</span>'}
      <br><small>${esc(p.kategori || '')}${p.ilce ? ' · ' + esc(p.ilce) : ''}${p.tamamlanma ? ' · ' + esc(p.tamamlanma) : ''}</small></div></div>`).join('')
      || '<div class="dm-bos">Henüz proje sayfası yok. Tamamlanan bir iş için "+ Yeni proje" ile başlayın.</div>';
    document.getElementById('prOzet').innerHTML = `<span>Proje: <b>${projeler.length}</b></span><span>Yayında: <b>${projeler.filter(p => p.yayinda).length}</b></span><span>İzin bekleyen: <b>${projeler.filter(p => !p.izin).length}</b></span>`;
  }

  const satirlar = id => DM.deger(id).split('\n').map(x => x.trim()).filter(Boolean);
  const fotoGecerli = u => /^https:\/\/[^\s"'<>]+$/.test(u) || /^assets\/[a-z0-9_\-/]+\.(jpe?g|png|webp)$/i.test(u);

  DM.projeAc = function (slug) {
    let p = slug ? projeler.find(x => x.slug === slug) : null;
    let yeni = !p; p = p || { kategori: 'Mutfak', izin: false };
    let i = (slug && ic[slug]) || {};
    let teslim = siparisSnapshot ? siparisleriListele().filter(s => durumBilgi(s.durum).sira >= 12) : [];
    DM.pencere(yeni ? 'Yeni proje sayfası' : 'Proje: ' + esc(p.baslik), `
      <div class="dm-form-grid">
        <div class="form-group tam"><label>Proje başlığı</label><input id="prBaslik" maxlength="90" value="${esc(p.baslik || '')}" placeholder="Örn: Görükle'de beyaz lake L mutfak"></div>
        <div class="form-group"><label>İlçe</label><input id="prIlce" list="prIlceler" maxlength="40" value="${esc(p.ilce || '')}"><datalist id="prIlceler">${ILCELER.map(x => `<option value="${x}">`).join('')}</datalist></div>
        <div class="form-group"><label>Semt / bölge (isteğe bağlı)</label><input id="prBolge" maxlength="40" value="${esc(p.bolge || '')}" placeholder="Örn: Görükle (tam adres yazmayın)"></div>
        <div class="form-group"><label>Kategori</label><select id="prKategori">${KATEGORILER.map(x => `<option ${x === p.kategori ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="form-group"><label>Tamamlanma (ay)</label><input id="prTarih" type="month" value="${esc(p.tamamlanma || '')}"></div>
        <div class="form-group"><label>Bağlı sipariş (yalnız ofis görür)</label><select id="prSiparis"><option value="">— Yok —</option>${teslim.map(s => `<option value="${esc(s.id)}" ${s.id === i.siparisId ? 'selected' : ''}>${esc(s.musteri)} · ${esc(TUR_ADLARI[s.mobilyaTuru] || '')}</option>`).join('')}</select></div>
        <div class="form-group tam"><label>Proje açıklaması (en az 50 karakter)</label><textarea id="prAciklama" rows="3" maxlength="1200">${esc(p.aciklama || '')}</textarea></div>
        <div class="form-group"><label>Kullanılan malzemeler (her satıra bir)</label><textarea id="prMalzeme" rows="4" maxlength="1500" placeholder="18 mm beyaz lake kapak&#10;Suya dayanıklı MDF gövde">${esc((p.malzemeler || []).join('\n'))}</textarea></div>
        <div class="form-group"><label>Tasarım özellikleri (her satıra bir)</label><textarea id="prOzellik" rows="4" maxlength="1500" placeholder="Gizli kulp&#10;LED aydınlatmalı vitrin">${esc((p.ozellikler || []).join('\n'))}</textarea></div>
        <div class="form-group tam"><label>Uygulama detayları</label><textarea id="prUygulama" rows="3" maxlength="2500">${esc(p.uygulama || '')}</textarea></div>
        <div class="form-group"><label>Öncesi fotoğrafları (her satıra bir adres)</label><textarea id="prOnce" rows="3" maxlength="3000" placeholder="assets/projeler/ornek-once.jpg">${esc((p.once || []).join('\n'))}</textarea></div>
        <div class="form-group"><label>Sonrası fotoğrafları (her satıra bir adres)</label><textarea id="prSonra" rows="3" maxlength="3000" placeholder="assets/projeler/ornek.jpg">${esc((p.sonra || []).join('\n'))}</textarea></div>
        <div class="form-group"><label>Sonrası fotoğraflarının açıklaması (alt metin, her satıra bir)</label><textarea id="prAltlar" rows="3" maxlength="1500" placeholder="Beyaz lake L mutfak, ada tezgâh görünümü">${esc((p.fotoAltlar || []).join('\n'))}</textarea></div>
        <div class="form-group"><label>Paylaşım görseli (boşsa ilk sonrası fotoğrafı)</label><input id="prOg" maxlength="400" value="${esc(p.ogGorsel || '')}" placeholder="assets/projeler/ornek.jpg"></div>
        <div class="form-group"><label>Arama başlığı (meta, isteğe bağlı)</label><input id="prMetaB" maxlength="70" value="${esc(p.metaBaslik || '')}"></div>
        <div class="form-group"><label>Arama açıklaması (meta, isteğe bağlı)</label><input id="prMetaA" maxlength="160" value="${esc(p.metaAciklama || '')}"></div>
      </div>
      <div style="border:1px solid var(--border);border-radius:12px;padding:10px;margin-top:8px">
        <label class="dm-kontrol" style="border:0;padding:0"><input type="checkbox" id="prIzin" ${p.izin ? 'checked' : ''}> Müşteri, fotoğrafların ve proje bilgilerinin yayınlanmasına izin verdi (ya da proje müşteriye ait değil)</label>
        <div class="form-group" style="margin-top:6px"><label>İzin nasıl alındı?</label><input id="prIzinNot" maxlength="200" value="${esc(p.izinNotu || '')}" placeholder="Örn: WhatsApp'tan yazılı onay, 12.12.2026"></div>
        <small id="prIzinIpucu" style="color:var(--text-muted)"></small>
      </div>
      <p style="font-size:12px;color:var(--text-muted)">Fotoğraf adresi https ile başlamalı ya da depodaki "assets/projeler/..." dosyası olmalı. Müşteri adı, telefon ve tam adres yazmayın; sayfa herkese açıktır. Yalnız gerçek proje bilgilerini girin.</p>
      ${!yeni ? `<div class="form-group"><label>Sayfa adresi</label><input readonly value="${esc(DM.projeLinki(p.slug))}" onclick="this.select()"></div>` : ''}`,
      `${!yeni && DM.yetkili('yonetici') ? `<button class="btn dm-ikincil" style="color:#b91c1c" onclick="DM.projeSil('${esc(p.slug)}')">Sil</button>` : ''}
       ${!yeni && p.yayinda ? `<a class="btn dm-ikincil" href="${esc(DM.projeLinki(p.slug))}" target="_blank" rel="noopener">Sayfayı aç</a>` : ''}
       <button class="btn dm-ikincil" onclick="DM.projeKaydet(${yeni ? 'null' : `'${esc(p.slug)}'`}, false)">Taslak kaydet</button>
       <button class="btn btn-primary" onclick="DM.projeKaydet(${yeni ? 'null' : `'${esc(p.slug)}'`}, true)">Yayınla</button>`);
    document.querySelector('#dmPencere .dm-pencere').classList.add('genis');
    let sec = document.getElementById('prSiparis');
    const ipucu = () => {
      let sid = sec.value, iz = sid && DM.fotoIzni ? DM.fotoIzni(sid) : '';
      document.getElementById('prIzinIpucu').textContent = !sid ? '' : iz === 'evet' ? 'Memnuniyet kaydında bu müşterinin fotoğraf izni var.' : iz === 'hayir' ? '⚠ Memnuniyet kaydında müşteri fotoğraf iznini REDDETMİŞ.' : 'Memnuniyet kaydında fotoğraf izni sorulmamış.';
    };
    sec.onchange = ipucu; ipucu();
  };

  DM.projeKaydet = async function (slug, yayinla) {
    let v = {
      baslik: DM.deger('prBaslik'), ilce: DM.deger('prIlce'), kategori: DM.deger('prKategori'), tamamlanma: DM.deger('prTarih'),
      aciklama: DM.deger('prAciklama'), malzemeler: satirlar('prMalzeme').slice(0, 20), ozellikler: satirlar('prOzellik').slice(0, 20), uygulama: DM.deger('prUygulama'),
      once: satirlar('prOnce').slice(0, 12), sonra: satirlar('prSonra').slice(0, 12), bolge: DM.deger('prBolge'), fotoAltlar: satirlar('prAltlar').slice(0, 12).map(x => x.slice(0, 120)), ogGorsel: DM.deger('prOg'), metaBaslik: DM.deger('prMetaB'), metaAciklama: DM.deger('prMetaA'),
      izin: document.getElementById('prIzin').checked, izinNotu: DM.deger('prIzinNot'), guncelleme: DM.zaman(), guncelleyen: DM.kullanici()
    };
    let siparisId = DM.deger('prSiparis');
    if (v.baslik.length < 5) { alert('Proje başlığı en az 5 karakter olmalı.'); return; }
    let kotu = v.once.concat(v.sonra, v.ogGorsel ? [v.ogGorsel] : []).find(u => !fotoGecerli(u));
    if (kotu) { alert('Geçersiz fotoğraf adresi: ' + kotu); return; }
    if (/\b0?5\d{2}\s?\d{3}\s?\d{2}\s?\d{2}\b/.test([v.baslik, v.aciklama, v.uygulama, v.bolge, v.fotoAltlar.join(' ')].join(' '))) { alert('Açıklamalarda telefon numarası var. Herkese açık sayfaya kişisel bilgi yazmayın.'); return; }
    if (v.izin && v.izinNotu.length < 3) { alert('İznin nasıl alındığını yazın.'); return; }
    if (siparisId && v.izin && DM.fotoIzni && DM.fotoIzni(siparisId) === 'hayir' && !confirm('Memnuniyet kaydında bu müşteri fotoğraf iznini reddetmiş görünüyor. Yeni izin aldıysanız devam edin. Devam edilsin mi?')) return;
    if (yayinla) {
      if (!v.izin) { alert('Müşteri izni olmadan proje yayınlanamaz. Taslak olarak kaydedebilirsiniz.'); return; }
      if (!v.sonra.length) { alert('Yayınlamak için en az bir "sonrası" fotoğrafı ekleyin.'); return; }
      if (v.aciklama.length < 50) { alert('Yayınlamak için proje açıklaması en az 50 karakter olmalı.'); return; }
      let ayni = projeler.find(x => x.slug !== slug && x.yayinda && (x.metaBaslik || x.baslik) === (v.metaBaslik || v.baslik));
      if (ayni) { alert('Bu başlık başka bir yayındaki projede de var. Arama motorları için her projenin başlığı farklı olmalı.'); return; }
    }
    v.yayinda = !!yayinla;
    try {
      if (slug) {
        await db.collection('projeler').doc(slug).set(v, { merge: true });
      } else {
        let kok = DMH.slug([v.baslik, v.ilce].filter(Boolean).join(' ')) || 'proje';
        if (kok.length < 3) kok = 'proje-' + kok;
        // Benzersiz adres: aynı adres varsa -2, -3 … eklenir (işlem içinde kontrol)
        for (let n = 1; n < 30 && !slug; n++) {
          let aday = n === 1 ? kok : kok + '-' + n, ref = db.collection('projeler').doc(aday);
          let oldu = await db.runTransaction(tr => tr.get(ref).then(d => { if (d.exists) return false; tr.set(ref, Object.assign({ olusturma: DM.zaman(), olusturan: DM.kullanici() }, v)); return true; }))
            .catch(e => { if (/permission/i.test(e.message)) return false; throw e; });
          if (oldu) slug = aday;
        }
        if (!slug) { alert('Sayfa adresi oluşturulamadı.'); return; }
      }
      await db.collection('projeler_ic').doc(slug).set({ siparisId: siparisId || null, guncelleme: DM.zaman() }, { merge: true });
      DM.pencereKapat(); setTimeout(() => DM.projeAc(slug), 400);
    } catch (e) { DM.hata(e); }
  };
  DM.projeSil = function (slug) {
    if (!confirm('Proje sayfası silinsin mi? Sayfa yayından kalkar. Bu işlem geri alınamaz.')) return;
    let b = db.batch(); b.delete(db.collection('projeler').doc(slug)); b.delete(db.collection('projeler_ic').doc(slug));
    b.commit().then(() => DM.pencereKapat()).catch(DM.hata);
  };
  // Statik SEO sayfaları için yayındaki projelerin verisi (scripts/proje-sayfalari.py bu dosyayı kullanır)
  DM.projeVerisiIndir = function () {
    let l = projeler.filter(p => p.yayinda && p.izin).map(p => { let x = Object.assign({}, p); delete x.guncelleme; delete x.olusturma; delete x.guncelleyen; delete x.olusturan; delete x.izinNotu; return x; });
    let a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(l, null, 2)], { type: 'application/json' }));
    a.download = 'projeler.json'; a.click();
  };

  DM.modul({
    id: 'projelerView', baslik: 'Proje Sayfaları', kisa: 'Projeler', sonra: 'isOrtaklariView',
    ikon: 'M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5l3.5-4.5z',
    roller: ['yonetici', 'ortak', 'personel'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">🖼 Proje Referans Sayfaları</h2><button class="btn btn-primary" onclick="DM.projeAc(null)">+ Yeni proje</button></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Tamamlanan işler için arama motoruna uygun ayrı sayfa. Her projenin kendi adresi, başlığı ve açıklaması olur. Müşteri izni olmadan yayınlanamaz.</p>
      <div class="dm-ozet" id="prOzet"></div><div id="prListe"></div>
      <div class="crm-aksiyon"><a class="btn dm-ikincil" href="projeler.html" target="_blank" rel="noopener">Katalog sayfası</a><button class="btn dm-ikincil" onclick="DM.projeVerisiIndir()">⬇ Statik sayfa verisi (JSON)</button></div></div>`,
    baslat, ac: ciz
  });
})();
