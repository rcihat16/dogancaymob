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
  const BANT = { '0': 'Yok', '1U': '1 uzun', '2U': '2 uzun', '1U1K': '1 uzun + 1 kısa', '2U1K': '2 uzun + 1 kısa', '2U2K': '4 kenar' };
  const BASLIK = ['Etiket no', 'Parça', 'En (mm)', 'Boy (mm)', 'Adet', 'Kalınlık', 'Malzeme', 'Kenar bandı', 'Damar'];
  const satirlar = t => H.ebatListesi(t.parcalar).map(x => [x.nolar, x.ad, x.en, x.boy, x.adet, x.kalinlik || '', x.malzeme, BANT[x.bant] || x.bant, x.damar === 'en' ? 'Enine' : x.damar ? 'Boyuna' : '-']);
  const acikParca = id => (DM.sahaBildirimleri ? DM.sahaBildirimleri() : []).filter(b => b.siparisId === id && b.durum === 'acik' && b.aciklama.includes('Parça ' + id + '-'));

  function ciz(g, s) {
    let t = DM.parcaTakip(s.id);
    if (!t) { g.innerHTML = `<div class="dm-bos">Ebatlamacı listesi, parça etiketlerinden oluşur. Bu siparişin etiketleri henüz yok.</div><div class="crm-aksiyon"><button class="btn btn-primary" onclick="DM.pencereKapat(); switchTab('parcaView', null)">Parça Etiketleri ekranını aç</button></div>`; return; }
    let e = t.ebat || {}, d = H.istasyonDurumu(t, 'teslim'), l = satirlar(t), sorun = acikParca(s.id);
    g.innerHTML = `<div class="dm-ozet"><span>Parça: <b>${d.toplam}</b></span><span>Gelen: <b>${d.biten}</b></span><span>Gönderim: <b>${e.gonderim ? esc(DM.tarihYaz(e.gonderim)) : 'kaydedilmedi'}</b></span><span>Beklenen: <b>${e.beklenen ? esc(DM.tarihYaz(e.beklenen)) : '-'}</b></span></div>
      <div class="crm-aksiyon"><button class="btn btn-primary" onclick="DM.ebatYazdir('${esc(s.id)}')">🖨 Ölçü listesi (yazdır / PDF)</button><button class="btn dm-ikincil" onclick="DM.ebatCsv('${esc(s.id)}')">Excel (CSV) indir</button>
        ${sorun.length ? `<a class="btn dm-ikincil" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=${encodeURIComponent(H.ebatMesaji(s.id, sorun))}">💬 Eksik / hasarlıları yaz (${sorun.length})</a>` : ''}</div>
      ${patron() ? `<div class="dm-form-grid" style="margin-top:14px"><div class="form-group"><label>Ebatlamacı</label><input id="ebFirma" maxlength="80" value="${esc(e.firma || sonFirma())}"></div>
        <div class="form-group"><label>Gönderim günü</label><input id="ebGonderim" type="date" value="${esc(e.gonderim || DM.bugunIso())}"></div>
        <div class="form-group"><label>Parçaların geleceği gün</label><input id="ebBeklenen" type="date" value="${esc(e.beklenen || '')}"></div></div>
        <div class="crm-aksiyon"><button class="koyu" id="ebKaydetBtn" onclick="DM.ebatKaydet('${esc(s.id)}')">Gönderildi olarak kaydet</button></div>` : ''}
      <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr>${BASLIK.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${l.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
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
    DM5.kilitle('ebKaydetBtn', () => db.collection('parca_takip').doc(id).update({ ebat, guncelleme: DM.zaman() })).then(() => { DM5.bildir('Ebatlamacı kaydı tamam.'); DM.sdYenile(); }).catch(DM.hata);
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
  DM.sdEkSekmeler.push({ k: 'ebat', ad: 'Ebatlamacı', ciz });
  // Kontrol Merkezi: geleceği gün geçen, tamamı teslim alınmamış parçalar
  (DM.kontrolEkGorevler = DM.kontrolEkGorevler || []).push(gorev => siparisSnapshot ? siparisleriListele().filter(s => {
    let t = DM.parcaTakip(s.id), e = t && t.ebat; if (!e || !e.beklenen || e.beklenen >= DM.bugunIso() || s.iptal || durumBilgi(s.durum).sira > 9) return false;
    let d = H.istasyonDurumu(t, 'teslim'); return !!d && d.kalan > 0;
  }).slice(0, 4).map(s => ({ o: 1, h: gorev('🪚', `Ebatlamacıdan gecikti: ${esc(s.musteri)}`, 'Beklenen gün: ' + esc(DM.tarihYaz(DM.parcaTakip(s.id).ebat.beklenen)), `DM.siparisDosyasiAc('${esc(s.id)}','ebat')`) })) : []);
})();
