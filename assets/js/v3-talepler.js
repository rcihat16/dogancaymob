// ============================================================================
// V3 – Web sitesi teklif talepleri → Satış hunisine otomatik aday
// talepler/{id}: ad, telefon, ilgi, semt, mesaj, kaynak, sayfa, izin, zaman (sitedeki formdan, giriş gerekmez)
// Ofis rolündeki biri panele girdiğinde işlenmemiş talepler "adaylar/web_{talepId}" olarak eklenir.
// Belge kimliği sabit olduğu için iki kişi aynı anda açık olsa bile aday iki kez oluşmaz.
// ============================================================================
(function () {
  'use strict';
  const ILGI_ESLE = { 'Mutfak': 'Mutfak', 'Gardırop': 'Gardırop', 'Banyo': 'Banyo', 'TV ünitesi': 'TV ünitesi', 'Genç / çocuk odası': 'Çocuk / genç odası',
    'Yatak odası': 'Yatak odası', 'Vestiyer / antre': 'Vestiyer', 'Komple ev': 'Komple ev' };
  let talepler = [];
  let dinleyici = null;

  function kanal(kaynak) {
    let k = String(kaynak || '').toLowerCase();
    if (/insta/.test(k)) return 'Instagram';
    if (/facebook|fb/.test(k)) return 'Instagram';
    if (/whatsapp/.test(k)) return 'WhatsApp';
    if (/sahibinden|ilan/.test(k)) return 'Sahibinden / ilan';
    return 'Google / web sitesi';
  }
  DM.talepKanali = kanal;

  function isle(t) {
    let adayRef = db.collection('adaylar').doc('web_' + t.id);
    // İş ortağı kataloğundan gelen talep: kaynakta "ref=KOD"
    let ref = window.DMH ? DMH.refKodBul(t.kaynak) : '';
    let ortakRef = ref ? db.collection('is_ortaklari').doc(ref) : null;
    return db.runTransaction(tr => Promise.all([tr.get(adayRef), ortakRef ? tr.get(ortakRef) : Promise.resolve(null)]).then(([var_, ortak]) => {
      if (!var_.exists) {
        let ortakVar = !!(ortak && ortak.exists);
        tr.set(adayRef, {
          ad: t.ad || 'Web talebi', telefon: t.telefon || '', kanal: ortakVar ? 'Mimar / iş ortağı' : kanal(t.kaynak), ilgi: ILGI_ESLE[t.ilgi] || 'Diğer', asama: 'Yeni kayıt',
          isOrtagiId: ortakVar ? ref : null, talepZamani: t.zaman || null,
          adres: t.semt || '', not: [t.mesaj, t.ilgi && !ILGI_ESLE[t.ilgi] ? 'İlgi: ' + t.ilgi : ''].filter(Boolean).join('\n'),
          sonrakiAdim: 'Web talebi: geri ara', sonrakiTarih: DM.bugunIso(),
          talepId: t.id, kaynakDetay: t.kaynak || '', kaynakSayfa: t.sayfa || '', webFormu: true,
          gecmis: [{ asama: 'Yeni kayıt', tarih: new Date().toLocaleString('tr-TR'), kim: 'web formu' }],
          olusturma: DM.zaman(), olusturan: 'web formu', guncelleme: DM.zaman(), guncelleyen: DM.kullanici()
        });
      }
      tr.update(db.collection('talepler').doc(t.id), { islendi: true, adayId: adayRef.id, isleyen: DM.kullanici() });
    })).catch(e => console.warn('Talep işlenemedi:', e.message));
  }

  function baslat() {
    if (dinleyici) return;
    dinleyici = db.collection('talepler').orderBy('zaman', 'desc').limit(100).onSnapshot(sn => {
      talepler = [];
      sn.forEach(d => talepler.push({ id: d.id, ...d.data() }));
      talepler.filter(t => !t.islendi).forEach(isle);
      if (DM.kontrolYenile) DM.kontrolYenile();
    }, e => console.warn('Talepler okunamadı:', e.message));
  }
  DM.talepler = () => talepler;

  // Satış hunisi ekranına "web formu" özeti: kaynak sayfa ve dönüşüm
  DM.webFormuOzet = function () {
    let adaylar = (DM.adaylar ? DM.adaylar() : []).filter(a => a.webFormu);
    let sayfa = {};
    adaylar.forEach(a => {
      let k = (a.kaynakSayfa || '/').replace(/^.*\//, '') || 'ana sayfa';
      sayfa[k] = sayfa[k] || { t: 0, k: 0 }; sayfa[k].t++; if (a.asama === 'Kazanıldı') sayfa[k].k++;
    });
    return { toplam: adaylar.length, kazanilan: adaylar.filter(a => a.asama === 'Kazanıldı').length, sayfa };
  };

  // Satış hunisi açıldığında web formu özet tablosunu ekle
  let eklendi = false;
  function satisaEkle() {
    let hedef = document.getElementById('shKanallar');
    if (!hedef) return;
    if (!eklendi) {
      let kart = document.createElement('div');
      kart.className = 'card';
      kart.innerHTML = `<h3 class="gd-h">🌐 Web sitesi teklif formu</h3><p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px">Sitedeki formdan gelen talepler otomatik olarak "Yeni kayıt" aşamasına aday olarak düşer. Aşağıda hangi sayfadan kaç talep geldiği ve kaçının satışa döndüğü görünür.</p>
        <div class="dm-ozet" id="wfOzet"></div><table class="dm-tablo"><thead><tr><th>Sayfa</th><th class="sag">Talep</th><th class="sag">Kazanılan</th><th class="sag">Oran</th></tr></thead><tbody id="wfSayfa"></tbody></table>`;
      document.getElementById('satisView').appendChild(kart);
      eklendi = true;
    }
    let o = DM.webFormuOzet();
    document.getElementById('wfOzet').innerHTML = `<span>Formdan gelen: <b>${o.toplam}</b></span><span>Satışa dönen: <b>${o.kazanilan}</b></span><span>Dönüşüm: <b>${o.toplam ? Math.round(o.kazanilan / o.toplam * 100) + '%' : '-'}</b></span>`;
    document.getElementById('wfSayfa').innerHTML = Object.entries(o.sayfa).sort((a, b) => b[1].t - a[1].t)
      .map(([k, v]) => `<tr><td>${esc(k)}</td><td class="sag">${v.t}</td><td class="sag">${v.k}</td><td class="sag">${v.t ? Math.round(v.k / v.t * 100) : 0}%</td></tr>`).join('')
      || '<tr><td colspan="4" class="dm-bos">Henüz formdan talep gelmedi.</td></tr>';
  }
  const eskiSwitch = window.switchTab;
  window.switchTab = function (v, b) { eskiSwitch(v, b); if (v === 'satisView' && DM.yetkili('yonetici', 'ortak', 'personel')) setTimeout(satisaEkle, 50); };

  const eskiOturum = window.oturumAc;
  window.oturumAc = function (rol, ad, eposta) {
    let ilk = !oturumAcildi;
    eskiOturum(rol, ad, eposta);
    if (ilk && ['yonetici', 'ortak', 'personel'].includes(rol)) baslat();
  };
})();
