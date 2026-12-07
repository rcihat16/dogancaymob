// ============================================================================
// V3 – Teklif takip otomasyonu
// Teklif verilen her sipariş için 2., 5. ve 10. gün takip adımları otomatik çıkar.
// teklif_takip/{siparisId}: adimlar{ g2|g5|g10: { yapildi, tarih, sonuc, kim } }, sonuc ('' | 'kaybedildi'), kayipNedeni
// Notlar müşterinin görebildiği sipariş belgesinde değil, ayrı (yalnız ofis) koleksiyonda tutulur.
// ============================================================================
(function () {
  'use strict';
  const ADIMLAR = [
    { k: 'g2', gun: 2, ad: '2. gün: ilk dönüş', mesaj: (s, ad, tur, link) => `Merhaba ${ad}, Doğançay Mobilya'dan yazıyorum. ${tur} teklifimizi inceleme fırsatınız oldu mu? Aklınıza takılan bir şey varsa memnuniyetle yardımcı olurum. Teklif ve tasarımınız: ${link}` },
    { k: 'g5', gun: 5, ad: '5. gün: ihtiyaç ve itiraz', mesaj: (s, ad, tur) => `Merhaba ${ad}, ${tur} projeniz için hazırladığımız teklifle ilgili düşüncenizi merak ettik. Ölçü, malzeme ya da ödeme planında değiştirmek istediğiniz bir şey varsa birlikte bakabiliriz.` },
    { k: 'g10', gun: 10, ad: '10. gün: son hatırlatma', mesaj: (s, ad, tur) => `Merhaba ${ad}, ${tur} teklifimiz hâlâ geçerli. Üretim takvimimizde yer ayırabilmemiz için dönüşünüzü rica ederiz. İyi günler dileriz, Doğançay Mobilya.` }
  ];
  let takip = {};
  let dinleyici = null;

  function baslat() {
    if (dinleyici) return;
    dinleyici = db.collection('teklif_takip').onSnapshot(sn => {
      takip = {}; sn.forEach(d => takip[d.id] = d.data());
      ciz(); if (DM.kontrolYenile) DM.kontrolYenile();
    }, e => console.warn('Teklif takip okunamadı:', e.message));
  }

  function teklifTarihi(s) {
    let g = (s.durumGecmisi || []).find(x => x.durum === 'Teklif Verildi');
    if (g && g.tarih) return new Date(g.tarih);
    return siparisTarihi(s);
  }
  function onayTarihi(s) {
    let g = (s.durumGecmisi || []).find(x => durumBilgi(x.durum).sira >= 7);
    return g && g.tarih ? new Date(g.tarih) : null;
  }
  const acikMi = s => { let b = durumBilgi(s.durum).sira; return b >= 5 && b <= 6 && !((takip[s.id] || {}).sonuc); };

  function plan(s) {
    let bas = gunBaslangic(teklifTarihi(s) || new Date());
    let t = takip[s.id] || {};
    return ADIMLAR.map(a => {
      let tarih = new Date(bas); tarih.setDate(tarih.getDate() + a.gun);
      let kayit = (t.adimlar || {})[a.k] || {};
      return { ...a, tarih, iso: isoGun(tarih), yapildi: !!kayit.yapildi, sonuc: kayit.sonuc || '', kim: kayit.kim || '' };
    });
  }
  DM.teklifTakipPlani = plan;
  function siradaki(s) { return plan(s).find(a => !a.yapildi) || null; }

  function waMesaj(s, a) {
    let ad = (s.musteri || '').replace(/^Tasarım:\s*/, '').split(' ')[0] || '';
    let tur = TUR_ADLARI[s.mobilyaTuru] || 'Mobilya';
    return a.mesaj(s, ad, tur, takipLinki(s.id));
  }

  function ciz() {
    let kutu = document.getElementById('ttListe'); if (!kutu || !siparisSnapshot) return;
    let bugun = DM.bugunIso();
    let acik = siparisleriListele().filter(acikMi).map(s => ({ s, a: siradaki(s) }));
    acik.sort((x, y) => (x.a ? x.a.iso : '9') < (y.a ? y.a.iso : '9') ? -1 : 1);
    kutu.innerHTML = acik.map(({ s, a }) => {
      let gec = a && a.iso < bugun, bugunMu = a && a.iso === bugun;
      let wa = waNumara(s.telefon);
      return `<div class="dm-fis" style="cursor:default"><b>${esc(s.musteri)} <span class="dm-etiket">${esc(TUR_ADLARI[s.mobilyaTuru] || '')}</span> ${DM.yetkili('yonetici', 'ortak') ? `<span class="dm-etiket">${tl(s.toplamNum || 0)}</span>` : ''}</b>
        <small>Teklif: ${(teklifTarihi(s) || new Date()).toLocaleDateString("tr-TR")} · ${esc(s.personel || '')} · ${esc(durumBilgi(s.durum).ad)}</small>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">${plan(s).map(p => `<span class="dm-etiket ${p.yapildi ? 'yesil' : (p.iso < bugun ? 'kirmizi' : (p.iso === bugun ? 'sari' : ''))}" title="${esc(p.sonuc)}">${p.yapildi ? '✓' : '○'} ${p.gun}. gün · ${p.tarih.toLocaleDateString('tr-TR')}</span>`).join('')}</div>
        ${a ? `<small><b>${gec ? '⚠️ Gecikti: ' : (bugunMu ? '📌 Bugün: ' : 'Sıradaki: ')}${esc(a.ad)}</b></small>` : '<small>Tüm takip adımları yapıldı.</small>'}
        <div class="crm-aksiyon">
          ${a && wa ? `<a class="btn dm-ikincil" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent(waMesaj(s, a))}">💬 Hazır mesaj</a>` : ''}
          ${a ? `<button onclick="DM.ttAdim('${esc(s.id)}','${a.k}')">✓ ${a.gun}. gün yapıldı</button>` : ''}
          <button onclick="DM.ttKayip('${esc(s.id)}')">✗ Kaybedildi</button>
          <button onclick="DM.siparisDosyasiAc('${esc(s.id)}')">📁</button>
        </div></div>`;
    }).join('') || '<div class="dm-bos">Takip bekleyen açık teklif yok.</div>';
    oranlariCiz();
  }

  // Dönüşüm oranları: teklif verilen siparişlerin kaçı kaparo / onay aşamasına geçti
  function oranlar() {
    let ay = {}, kisi = {};
    siparisleriListele().forEach(s => {
      let t = teklifTarihi(s); if (!t) return;
      let k = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0');
      let kazandi = durumBilgi(s.durum).sira >= 7, kayip = (takip[s.id] || {}).sonuc === 'kaybedildi';
      let o = onayTarihi(s), gun = kazandi && o ? Math.max(0, Math.round((o - t) / 864e5)) : null;
      [[ay, k], [kisi, s.personel || 'Belirtilmedi']].forEach(([m, a]) => {
        m[a] = m[a] || { t: 0, k: 0, l: 0, g: [] }; m[a].t++; if (kazandi) m[a].k++; if (kayip) m[a].l++; if (gun !== null) m[a].g.push(gun);
      });
    });
    return { ay, kisi };
  }
  DM.teklifDonusum = oranlar;
  function oranlariCiz() {
    let h = document.getElementById('ttOran'); if (!h) return;
    let o = oranlar();
    let satir = ([a, v]) => `<tr><td>${esc(a)}</td><td class="sag">${v.t}</td><td class="sag">${v.k}</td><td class="sag">${v.l}</td><td class="sag"><b>${v.t ? Math.round(v.k / v.t * 100) : 0}%</b></td><td class="sag">${v.g.length ? Math.round(v.g.reduce((x, y) => x + y, 0) / v.g.length) + ' gün' : '-'}</td></tr>`;
    let bas = '<thead><tr><th></th><th class="sag">Teklif</th><th class="sag">Siparişe dönen</th><th class="sag">Kaybedilen</th><th class="sag">Oran</th><th class="sag">Ort. karar süresi</th></tr></thead>';
    h.innerHTML = `<h4 class="mt-h">Aylara göre</h4><table class="dm-tablo">${bas}<tbody>${Object.entries(o.ay).sort((a, b) => b[0] < a[0] ? -1 : 1).slice(0, 12).map(satir).join('') || '<tr><td colspan="6" class="dm-bos">Veri yok</td></tr>'}</tbody></table>
      <h4 class="mt-h">Hazırlayana göre</h4><table class="dm-tablo">${bas}<tbody>${Object.entries(o.kisi).sort((a, b) => b[1].t - a[1].t).map(satir).join('')}</tbody></table>`;
    let tum = Object.values(o.ay).reduce((x, v) => ({ t: x.t + v.t, k: x.k + v.k }), { t: 0, k: 0 });
    let acik = siparisleriListele().filter(acikMi);
    let bugun = DM.bugunIso();
    document.getElementById('ttOzet').innerHTML = `<span>Açık teklif: <b>${acik.length}</b></span>
      <span>Bugün / geciken takip: <b style="color:#b45309">${acik.filter(s => { let a = siradaki(s); return a && a.iso <= bugun; }).length}</b></span>
      <span>Genel dönüşüm: <b>${tum.t ? Math.round(tum.k / tum.t * 100) + '%' : '-'}</b></span>`;
  }

  DM.ttAdim = function (id, k) {
    let sonuc = prompt('Görüşmenin sonucu (isteğe bağlı): örn. "düşünüyor, hafta sonu dönecek"', '');
    if (sonuc === null) return;
    db.collection('teklif_takip').doc(id).set({ adimlar: { [k]: { yapildi: true, tarih: new Date().toISOString(), sonuc: sonuc.slice(0, 500), kim: DM.kullanici() } }, guncelleme: DM.zaman() }, { merge: true }).catch(DM.hata);
  };
  DM.ttKayip = function (id) {
    let neden = prompt('Neden kaybedildi? (fiyat, süre, başka firma, vazgeçti…)', '');
    if (neden === null) return;
    db.collection('teklif_takip').doc(id).set({ sonuc: 'kaybedildi', kayipNedeni: neden.slice(0, 300), kapanis: new Date().toISOString(), kim: DM.kullanici(), guncelleme: DM.zaman() }, { merge: true }).catch(DM.hata);
  };

  // Kontrol merkezine bugünkü / geciken takipler
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push((gorev, bugun) => {
    if (!DM.yetkili('yonetici', 'ortak', 'personel')) return [];
    return siparisleriListele().filter(acikMi).map(s => ({ s, a: siradaki(s) })).filter(x => x.a && x.a.iso <= bugun)
      .map(({ s, a }) => ({ o: a.iso < bugun ? 0 : 1, h: gorev('📞', 'Teklif takibi: ' + esc(s.musteri), esc(a.ad), "switchTab('teklifTakipView', null)", a.iso < bugun) }));
  });

  DM.siparisDinle(ciz);
  DM.modul({
    id: 'teklifTakipView', baslik: 'Teklif Takibi', kisa: 'Takip', sonra: 'satisView',
    ikon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m1 11h-5v-2h3V6h2z',
    roller: ['yonetici', 'ortak', 'personel'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">📞 Teklif Takibi</h2></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 10px">Teklif verilen her müşteri için 2., 5. ve 10. günde takip planı otomatik oluşur. "Hazır mesaj" WhatsApp'ı müşteriye yazılmış metinle açar; gönderdikten sonra adımı "yapıldı" işaretleyin.</p>
      <div class="dm-ozet" id="ttOzet"></div><div id="ttListe"></div></div>
      <div class="card"><h3 class="gd-h">📈 Teklif → sipariş dönüşüm oranı</h3><div id="ttOran"></div></div>`,
    baslat, ac: ciz
  });
})();
