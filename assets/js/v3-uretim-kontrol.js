// ============================================================================
// V3 – Üretim kontrol noktaları
// uretim_kontrol/{siparisId}: asamalar{ kesim|bantlama|delik|mentese|govde|kapak|sevkiyat:
//   { maddeler{ i: true }, tamam, kim, zaman, not } }
// Atölye her aşamanın kontrol listesini işaretler; aşama tamamlanınca kim ve ne zaman kaydedilir.
// ============================================================================
(function () {
  'use strict';
  const ASAMALAR = [
    ['kesim', 'Kesim', ['Kesim listesi BOM ile karşılaştırıldı', 'Plaka, renk ve damar yönü doğru', 'Ölçüler ±1 mm kontrol edildi', 'Parçalar etiketlendi']],
    ['bantlama', 'Bantlama', ['Doğru renk ve kalınlıkta bant', 'Bant kalkma / taşma yok', 'Köşeler temiz pahlandı']],
    ['delik', 'Delik', ['Menteşe delikleri (35 mm) doğru mesafede', 'Raf pimi ve bağlantı delikleri tamam', 'Kulp delikleri şablonla açıldı']],
    ['mentese', 'Menteşe ve ray', ['Menteşe tipi (frenli / normal) doğru', 'Menteşe sayısı kapak boyuna uygun', 'Ray ve çekmece sistemi denendi']],
    ['govde', 'Gövde', ['Gövde gönyesinde (köşegenler ölçüldü)', 'Arkalık ve bağlantılar sağlam', 'Deneme kurulumu yapıldı']],
    ['kapak', 'Kapak', ['Kapak yüzeyi çiziksiz, boya akması yok', 'Kapak ölçüleri ve aralıkları doğru', 'Kulp ve aksesuarlar hazır']],
    ['sevkiyat', 'Sevkiyat', ['Parçalar koruyucuyla paketlendi', 'Vida, menteşe, kulp, aksesuar kutusu tam', 'Paket / parça sayısı BOM ile eşleşti', 'Montaj adresi ve tarihi teyit edildi']]
  ];
  DM.URETIM_ASAMALARI = ASAMALAR;
  let kayit = {};
  let dinleyici = null;
  function baslat() {
    if (dinleyici) return;
    dinleyici = db.collection('uretim_kontrol').onSnapshot(sn => { kayit = {}; sn.forEach(d => kayit[d.id] = d.data()); ciz(); if (DM.sdAcikId && DM.sdAcikId()) DM.sdYenile(); }, e => console.warn('Üretim kontrol:', e.message));
  }
  DM.uretimKontrol = id => kayit[id] || {};
  DM.uretimIlerleme = function (id) {
    let a = (kayit[id] || {}).asamalar || {};
    let biten = ASAMALAR.filter(([k]) => (a[k] || {}).tamam).length;
    return { biten, toplam: ASAMALAR.length, siradaki: (ASAMALAR.find(([k]) => !(a[k] || {}).tamam) || [null, null])[1] };
  };

  function sekmeCiz(g, s) {
    let a = (kayit[s.id] || {}).asamalar || {};
    let saha = DM.yetkili('yonetici', 'ortak', 'personel', 'atolye');
    let il = DM.uretimIlerleme(s.id);
    g.innerHTML = `<div class="dm-ozet"><span>İlerleme: <b>${il.biten}/${il.toplam}</b></span>${il.siradaki ? `<span>Sıradaki: <b>${esc(il.siradaki)}</b></span>` : '<span><b style="color:var(--success)">Tüm kontroller tamam</b></span>'}</div>
      ${ASAMALAR.map(([k, ad, maddeler]) => { let x = a[k] || {}; let m = x.maddeler || {};
        return `<div class="dm-fis" style="cursor:default"><b>${x.tamam ? '✅' : '⬜'} ${esc(ad)} ${x.tamam ? `<span class="dm-etiket yesil">${esc(x.kim || '')} · ${x.zaman ? new Date(x.zaman).toLocaleString('tr-TR') : ''}</span>` : ''}</b>
          ${maddeler.map((md, i) => `<label class="dm-kontrol"><input type="checkbox" ${m[i] ? 'checked' : ''} ${!saha || x.tamam ? 'disabled' : ''} onchange="DM.ukMadde('${esc(s.id)}','${k}',${i},this.checked)"> ${esc(md)}</label>`).join('')}
          ${x.not ? `<small>Not: ${esc(x.not)}</small>` : ''}
          ${saha ? `<div class="crm-aksiyon">${x.tamam ? `<button onclick="DM.ukGeriAl('${esc(s.id)}','${k}')">↺ Geri al</button>` : `<button class="koyu" onclick="DM.ukTamamla('${esc(s.id)}','${k}')">✓ ${esc(ad)} tamamlandı</button>`}</div>` : ''}</div>`; }).join('')}`;
  }
  DM.sdEkSekmeler.push({ k: 'kontrol', ad: 'Kontrol', ciz: sekmeCiz });

  DM.ukMadde = function (id, k, i, v) {
    db.collection('uretim_kontrol').doc(id).set({ asamalar: { [k]: { maddeler: { [i]: v } } }, guncelleme: DM.zaman() }, { merge: true }).catch(DM.hata);
  };
  DM.ukTamamla = function (id, k) {
    let as = ASAMALAR.find(x => x[0] === k);
    let m = (((kayit[id] || {}).asamalar || {})[k] || {}).maddeler || {};
    let eksik = as[2].filter((_, i) => !m[i]);
    let not = '';
    if (eksik.length) {
      not = prompt('İşaretlenmemiş maddeler var:\n• ' + eksik.join('\n• ') + '\n\nYine de tamamlamak için nedenini yazın:', '');
      if (!not || not.trim().length < 3) return;
    }
    let veri = { asamalar: { [k]: { tamam: true, kim: DM.kullanici(), zaman: new Date().toISOString(), not: not.slice(0, 300) } }, guncelleme: DM.zaman() };
    db.collection('uretim_kontrol').doc(id).set(veri, { merge: true }).then(() => {
      let s = DM.siparis(id);
      if (k === 'sevkiyat' && s && durumBilgi(s.durum).sira < 10 && confirm('Sevkiyat kontrolü tamam. Sipariş "Montaja Hazır" aşamasına alınsın mı?'))
        db.collection('ortak_teklifler').doc(id).update(durumVerisi('Montaja Hazır')).catch(DM.hata);
    }).catch(DM.hata);
  };
  DM.ukGeriAl = function (id, k) {
    if (!confirm('Bu aşamanın tamamlandı işareti kaldırılsın mı?')) return;
    db.collection('uretim_kontrol').doc(id).set({ asamalar: { [k]: { tamam: false } }, guncelleme: DM.zaman() }, { merge: true }).catch(DM.hata);
  };

  function ciz() {
    let k = document.getElementById('ukListe'); if (!k || !siparisSnapshot) return;
    let l = siparisleriListele().filter(s => { let b = durumBilgi(s.durum).sira; return b >= 7 && b <= 11; });
    k.innerHTML = l.map(s => { let il = DM.uretimIlerleme(s.id); let a = (kayit[s.id] || {}).asamalar || {};
      return `<tr onclick="DM.siparisDosyasiAc('${esc(s.id)}','kontrol')" style="cursor:pointer"><td><b>${esc(s.musteri)}</b><br><small style="color:var(--text-muted)">${esc(TUR_ADLARI[s.mobilyaTuru] || '')} · ${esc(durumBilgi(s.durum).ad)}</small></td>
        <td><div style="display:flex;gap:3px">${ASAMALAR.map(([kk, ad]) => `<span title="${esc(ad)}" style="flex:1;height:8px;border-radius:4px;background:${(a[kk] || {}).tamam ? 'var(--success)' : 'var(--border)'}"></span>`).join('')}</div><small>${il.biten}/${il.toplam}${il.siradaki ? ' · sıradaki: ' + esc(il.siradaki) : ''}</small></td></tr>`; }).join('')
      || '<tr><td colspan="2" class="dm-bos">Üretimde sipariş yok.</td></tr>';
  }
  DM.siparisDinle(ciz);
  DM.modul({
    id: 'uretimKontrolView', baslik: 'Üretim Kontrol', kisa: 'Kontrol', sonra: 'bomView',
    ikon: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
    roller: ['yonetici', 'ortak', 'personel', 'atolye', 'izleyici'],
    html: `<div class="card"><div class="card-header"><h2 class="card-title">✅ Üretim Kontrol Noktaları</h2></div>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Kesim → bantlama → delik → menteşe → gövde → kapak → sevkiyat. Bir siparişe dokunup kontrol listesini işaretleyin.</p>
      <div style="overflow-x:auto"><table class="dm-tablo"><thead><tr><th>Sipariş</th><th style="min-width:180px">İlerleme</th></tr></thead><tbody id="ukListe"></tbody></table></div></div>`,
    baslat, ac: ciz
  });
})();
