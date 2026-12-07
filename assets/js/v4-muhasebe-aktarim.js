// ============================================================================
// V4 – Muhasebe veri aktarımı (yalnız yönetici / ortak)
// Ayın gerçekleşen para hareketlerini muhasebeciye CSV, Excel uyumlu CSV ve PDF olarak verir:
//   tahsil edilen müşteri ödemeleri (yalnız onaylanmış siparişler), giderler, gidere işlenmemiş tedarikçi ödemeleri.
// Tahsil edilmemiş alacak ve teklif aşamasındaki ödemeler aktarıma girmez.
// Vergi alanlarını muhasebeci belirler: ayarlar_gizli/muhasebe { kdvOrani, kdvAyir, alanlar[{ad, giris, cikis}] }.
// Bu ekran e-Fatura / e-Arşiv DÜZENLEMEZ. İleride entegratör bağlantısı için: docs/E-FATURA-ENTEGRASYON.md ve assets/js/v4-efatura-arayuz.js.
// Okuma tasarrufu: veriler yalnız "Hazırla" ile, seçilen ayın tarih aralığından bir kez okunur (canlı dinleyici yok).
// ============================================================================
(function () {
  'use strict';
  let ayar = { kdvOrani: '', kdvAyir: false, alanlar: [] };
  let sonuc = null, sonAy = '';
  const sut = () => DMH.muhasebeSutunlari(ayar);

  function ayBas(ay) { let [y, m] = ay.split('-').map(Number); return new Date(y, m - 1, 1); }
  function ayVarsayilan() { let d = new Date(); d.setDate(0); return DMH.isoGun(d).slice(0, 7); }   // geçen ay
  function ayAdi(ay) { return ayBas(ay).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }); }

  async function ayarYukle() {
    try { let d = await db.collection('ayarlar_gizli').doc('muhasebe').get(); if (d.exists) ayar = Object.assign({ kdvOrani: '', kdvAyir: false, alanlar: [] }, d.data()); }
    catch (e) { console.warn('Muhasebe ayarı:', e.message); }
  }

  DM.maHazirla = async function () {
    let ay = DM.deger('maAy') || ayVarsayilan(); sonAy = ay;
    let el = document.getElementById('maSonuc'); el.innerHTML = '<p>Hazırlanıyor…</p>';
    try {
      let bas = ayBas(ay), son = new Date(bas.getFullYear(), bas.getMonth() + 1, 1);
      let pay = 86400000 * 2;   // gün sonu / saat dilimi kayması için iki gün pay; asıl süzme tarih alanıyla yapılır
      let [gs, os, ts] = await Promise.all([
        db.collection('giderler').where('timestamp', '>=', new Date(bas - pay)).where('timestamp', '<', new Date(+son + pay)).get(),
        db.collection('tedarikci_odemeleri').where('tarih', '>=', ay + '-01').where('tarih', '<=', ay + '-31').get(),
        db.collection('tedarikciler').get()
      ]);
      let ted = {}; ts.forEach(d => ted[d.id] = d.data().ad || '');
      let siparisler = siparisleriListele().map(s => Object.assign({}, s, { onayli: durumBilgi(s.durum).sira >= 7 }));
      let giderler = []; gs.forEach(d => giderler.push(d.data()));
      let tedarikciOdemeleri = []; os.forEach(d => { let o = d.data(); tedarikciOdemeleri.push(Object.assign({}, o, { tedarikci: ted[o.tedarikciId] || '' })); });
      sonuc = DMH.muhasebeSatirlari({ siparisler, giderler, tedarikciOdemeleri }, ay, ayar);
      ciz();
    } catch (e) { el.innerHTML = `<p style="color:#b91c1c">Veriler okunamadı: ${esc(e.message)}</p>`; }
  };

  function ciz() {
    let el = document.getElementById('maSonuc'); if (!el || !sonuc) return;
    let r = sonuc.satirlar, eksikYontem = r.filter(x => !x.yontem).length;
    el.innerHTML = `<div class="dm-ozet"><span>Kayıt: <b>${r.length}</b></span><span>Tahsilat: <b>${tl(sonuc.giris)}</b></span><span>Çıkış: <b>${tl(sonuc.cikis)}</b></span><span>Net: <b>${tl(sonuc.net)}</b></span></div>
      <p style="font-size:12px;color:var(--text-muted);margin:6px 0">Yalnız gerçekleşen tahsilat ve ödemeler. Tahsil edilmemiş alacaklar ve teklif aşamasındaki siparişler aktarıma girmez.${eksikYontem ? ` <b>${eksikYontem}</b> kaydın ödeme yöntemi belli değil; muhasebeciye bildirin.` : ''}</p>
      <div class="ma-butonlar"><button class="btn btn-primary" onclick="DM.maIndir('excel')">⬇ Excel (CSV)</button><button class="btn dm-ikincil" onclick="DM.maIndir('csv')">⬇ CSV</button><button class="btn dm-ikincil" onclick="DM.maPdf()">🖨 PDF</button></div>
      <div style="overflow-x:auto;margin-top:8px"><table class="dm-tablo" id="maTablo"><thead><tr><th>Tarih</th><th>İşlem</th><th>Kişi / firma</th><th style="text-align:right">Tutar</th><th>Yöntem</th><th>Sipariş</th></tr></thead><tbody>
      ${r.slice(0, 200).map(x => `<tr><td>${esc(x.tarih)}</td><td>${esc(x.tur)}</td><td>${esc(x.musteri || x.tedarikci || '')}<br><small>${esc(x.aciklama)}</small></td><td style="text-align:right;color:${x.yon === 'giris' ? '#15803d' : '#b91c1c'}">${x.yon === 'giris' ? '+' : '−'}${tl(x.tutar)}</td><td>${esc(x.yontem || '—')}</td><td>${esc(x.siparisNo)}</td></tr>`).join('') || '<tr><td colspan="6">Bu ayda kayıt yok.</td></tr>'}
      </tbody></table>${r.length > 200 ? `<p style="font-size:12px">İlk 200 kayıt gösteriliyor; dosyada ${r.length} kaydın tümü var.</p>` : ''}</div>`;
  }

  DM.maIndir = function (tur) {
    if (!sonuc) return;
    let metin = DMH.csv(sonuc.satirlar, sut(), tur === 'excel');
    let a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([metin], { type: 'text/csv;charset=utf-8' }));
    a.download = `dogancay-muhasebe-${sonAy}${tur === 'excel' ? '-excel' : ''}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
  };
  DM.maPdf = function () {
    if (!sonuc) return;
    let w = window.open('', '_blank'); if (!w) { alert('Açılır pencereye izin verin.'); return; }
    let s = sut();
    w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Muhasebe aktarımı ${esc(sonAy)}</title><style>@page{size:A4 landscape;margin:10mm}body{font-family:Arial,sans-serif;font-size:10px}h1{font-size:16px;margin:0 0 4px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:3px 4px;text-align:left;vertical-align:top}th{background:#f2efe9}.s{text-align:right;white-space:nowrap}</style></head><body>
      <h1>Doğançay Mobilya – Muhasebe aktarımı: ${esc(ayAdi(sonAy))}</h1>
      <p>Tahsilat: <b>${tl(sonuc.giris)}</b> · Çıkış: <b>${tl(sonuc.cikis)}</b> · Net: <b>${tl(sonuc.net)}</b> · Kayıt: ${sonuc.satirlar.length}. Yalnız gerçekleşen para hareketleri. Bu belge fatura değildir.</p>
      <table><thead><tr>${s.map(x => `<th>${esc(x[1])}</th>`).join('')}</tr></thead><tbody>${sonuc.satirlar.map(r => `<tr>${s.map(x => { let v = r[x[0]]; return typeof v === 'number' ? `<td class="s">${tl(v)}</td>` : `<td>${esc(v == null ? '' : v)}</td>`; }).join('')}</tr>`).join('')}</tbody></table>
      <p style="color:#555">Hazırlanma: ${new Date().toLocaleString('tr-TR')} · ${esc(DM.kullanici())}</p><script>setTimeout(()=>print(),400)<\/script></body></html>`);
    w.document.close();
  };

  // ---------------- Muhasebeci ayarları ----------------
  DM.maAyarAc = function () {
    DM.pencere('Muhasebe aktarım ayarları', `<p style="font-size:12.5px;color:var(--text-muted)">Bu alanları muhasebecinizle birlikte doldurun. Burada yazılanlar yalnız dosyaya eklenen sütunlardır; vergi hesabı ve beyanı muhasebecinin sorumluluğundadır.</p>
      <div class="form-group"><label><input type="checkbox" id="maKdvAyir" ${ayar.kdvAyir ? 'checked' : ''}> Tutarlar KDV dahil; matrah ve KDV sütunlarını ayır</label></div>
      <div class="form-group"><label>KDV oranı (%)</label><input type="number" id="maKdvOrani" inputmode="decimal" value="${esc(ayar.kdvOrani)}" placeholder="Muhasebecinin bildirdiği oran"></div>
      <div class="form-group"><label>Ek vergi / hesap alanları</label><textarea id="maAlanlar" rows="4" placeholder="Alan adı | tahsilatta değer | ödemede değer&#10;Örn: Hesap kodu | 600 | 770">${esc((ayar.alanlar || []).map(a => [a.ad, a.giris || '', a.cikis || ''].join(' | ')).join('\n'))}</textarea></div>`,
      `<button class="btn btn-primary" onclick="DM.maAyarKaydet()">Kaydet</button>`);
  };
  DM.maAyarKaydet = async function () {
    let oran = DM.deger('maKdvOrani'), ayir = document.getElementById('maKdvAyir').checked;
    if (ayir && !(parseFloat(oran) > 0 && parseFloat(oran) < 100)) { alert('KDV ayrılacaksa geçerli bir oran girin.'); return; }
    let alanlar = DM.deger('maAlanlar').split('\n').map(l => l.split('|').map(x => x.trim())).filter(x => x[0]).slice(0, 10)
      .map(([ad, giris, cikis]) => ({ ad: ad.slice(0, 40), giris: (giris || '').slice(0, 60), cikis: (cikis || '').slice(0, 60) }));
    let yeni = { kdvOrani: oran, kdvAyir: ayir, alanlar, guncelleyen: DM.kullanici(), guncelleme: DM.zaman() };
    try { await db.collection('ayarlar_gizli').doc('muhasebe').set(yeni); ayar = yeni; DM.pencereKapat(); if (sonAy) DM.maHazirla(); }
    catch (e) { DM.hata(e); }
  };

  DM.modul({
    id: 'muhasebeAktarView', baslik: 'Muhasebe Aktarımı', kisa: 'Muhasebeci', sonra: 'muhasebeView',
    ikon: 'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm-1 7V3.5L18.5 9H13zM8 13h8v2H8v-2zm0 4h5v2H8v-2z',
    roller: ['yonetici', 'ortak'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">🧾 Muhasebeciye Aktarım</h2><button class="btn dm-ikincil" onclick="DM.maAyarAc()">⚙ Vergi alanları</button></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Ayı seçin, "Hazırla"ya basın, dosyayı muhasebecinize gönderin. Bu ekran fatura, e-Fatura veya e-Arşiv düzenlemez.</p>
      <div class="dm-ust-arac" style="margin-bottom:10px"><input type="month" id="maAy"><button class="btn btn-primary" onclick="DM.maHazirla()">Hazırla</button></div>
      <div id="maSonuc"></div></div>
      <style>.ma-butonlar{display:flex;gap:8px;flex-wrap:wrap}.ma-butonlar .btn{min-height:46px;flex:1 1 140px}</style>`,
    baslat() { ayarYukle(); },
    ac() { let a = document.getElementById('maAy'); if (a && !a.value) a.value = ayVarsayilan(); }
  });
})();
