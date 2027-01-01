// ============================================================================
// V7 – Atölye tablet ekranı: saf hesaplar (window.DMH7, Node testinde require)
// Parça aşamaları (V5) ile kapasite istasyonlarını (V5) tablet istasyonlarına bağlar. Veri yazmaz.
// ============================================================================
(function (kok) {
  'use strict';
  const H5 = typeof module !== 'undefined' && module.exports ? require('./v5-hesap.js') : kok.DMH5;
  const H = {};
  // hedef: okutulunca parçanın alınacağı aşama · kapasite: plandaki karşılık gelen istasyon(lar)
  H.ISTASYONLAR = [
    { k: 'kesim', ad: 'Kesim', hedef: 'kesildi', yapildi: 'Kesildi', kapasite: ['kesim'] },
    { k: 'bantlama', ad: 'Bantlama', hedef: 'bantlandi', yapildi: 'Bantlandı', kapasite: ['bantlama'] },
    { k: 'delik', ad: 'Delik', hedef: 'delindi', yapildi: 'Delindi', kapasite: ['delik'] },
    { k: 'montaj', ad: 'Montaj', hedef: 'kontrol', yapildi: 'Montaj ve kontrol tamam', kapasite: ['govde', 'kapak'] },
    { k: 'paket', ad: 'Paketleme', hedef: 'paket', yapildi: 'Paketlendi', kapasite: ['paket'] }
  ];
  H.istasyon = k => H.ISTASYONLAR.find(x => x.k === k) || null;
  H.EKSIK_TURLERI = ['Parça yok', 'Menteşe', 'Çekmece rayı', 'Kulp', 'Vida / bağlantı', 'Kenar bandı', 'Plaka / malzeme', 'Diğer'];
  H.HASAR_TURLERI = ['Çizik', 'Kırık', 'Ezik / darbe', 'Bant açılmış', 'Yanlış ölçü', 'Yanlış delik', 'Boya / lake hatası', 'Diğer'];

  const asama = (t, kod) => ((t.durumlar || {})[kod] || {}).a || 'bekliyor';
  const sira = a => Math.max(0, H5.parcaSira(a));
  // Bant bilgisi hiç girilmemiş siparişte "bant yok" değerine güvenilmez: o zaman tüm parçalar bantlama ister.
  const bantBilgisiVar = t => (t.parcalar || []).some(p => p.bant && p.bant !== '0');
  const gerekli = (t, p, ist) => ist.k !== 'bantlama' || !bantBilgisiVar(t) || (!!p.bant && p.bant !== '0');

  // Parçanın bu istasyondan önce geçmesi gereken ama okutulmamış istasyonları
  H.atlananlar = function (t, p, k) {
    let s = sira(asama(t, p.kod)), i = H.ISTASYONLAR.findIndex(x => x.k === k);
    return H.ISTASYONLAR.slice(0, Math.max(0, i)).filter(x => gerekli(t, p, x) && s < sira(x.hedef));
  };
  // Siparişin bir istasyondaki durumu; etiket oluşturulmamışsa null
  H.istasyonDurumu = function (t, k) {
    let ist = H.istasyon(k);
    if (!t || !ist || !(t.parcalar || []).length) return null;
    let parcalar = t.parcalar.filter(p => gerekli(t, p, ist)).map(p => {
      let bitti = sira(asama(t, p.kod)) >= sira(ist.hedef);
      let bekledigi = bitti ? [] : H.atlananlar(t, p, k);
      return { p, no: String(p.kod).slice(String(p.kod).lastIndexOf('-') + 1), durum: bitti ? 'bitti' : bekledigi.length ? 'bekliyor' : 'hazir', bekledigi: bekledigi.map(x => x.ad) };
    });
    let say = d => parcalar.filter(x => x.durum === d).length;
    let biten = say('bitti');
    return { parcalar, toplam: parcalar.length, biten, hazir: say('hazir'), kalan: parcalar.length - biten };
  };

  // plan: DMH5.kapasitePlani sonucu · takip(id): parca_takip belgesi · atolyede(id): sipariş atölye aşamasında mı
  // Bugün: plan günü gelmiş ya da önceki istasyondan parçası hazır gelen işler. Bekleyen: bloke ya da günü gelmemiş işler.
  H.gununIsleri = function (plan, takip, k, atolyede) {
    let ist = H.istasyon(k), gun = plan.gunler[0], bugun = [], sonra = [], biten = 0;
    plan.isler.filter(x => atolyede(x.id)).forEach(x => {
      let d = H.istasyonDurumu(takip(x.id), k);
      if (d && !d.kalan) { biten++; return; }
      let g = ist.kapasite.map(a => x.atama[a]).filter(Boolean).sort()[0] || null;
      let is = { id: x.id, musteri: x.musteri, sonGun: x.sonGun, risk: x.risk, blokaj: x.blokaj || '', gun: g, gecikti: !!g && g < gun, durum: d };
      let hazirGeldi = k !== 'kesim' && !!d && d.hazir > 0;
      (!is.blokaj && ((g && g <= gun) || hazirGeldi) ? bugun : sonra).push(is);
    });
    let teslim = (a, b) => String(a.sonGun || '9999').localeCompare(String(b.sonGun || '9999'));
    bugun.sort((a, b) => (b.gecikti - a.gecikti) || teslim(a, b));
    sonra.sort((a, b) => (!!a.blokaj - !!b.blokaj) || String(a.gun || '9999').localeCompare(String(b.gun || '9999')) || teslim(a, b));
    return { gun, bugun, sonra, biten };
  };

  // Okutma kararı: V5 kararına "bu istasyonda zaten yapıldı" ve "önceki adım okutulmamış" ekler
  H.okutma = function (kod, t, k, beklenen) {
    let m = String(kod || '').match(/^(.+)-\d{3,4}$/);
    let v = H5.okutmaKarari(kod, m ? { [m[1]]: t } : {}, beklenen || null);
    if (v.tur !== 'ilerle' && v.tur !== 'son') return v;
    let ist = H.istasyon(k);
    if (sira(v.simdiki) >= sira(ist.hedef)) return Object.assign(v, { tur: 'zaten' });
    let atlanan = H.atlananlar(t, v.parca, k).map(x => x.ad);
    return Object.assign(v, { tur: atlanan.length ? 'atla' : 'ilerle', hedef: ist.hedef, atlanan });
  };
  // Tuş takımından girilen parça numarası → kod (009 ve 9 aynı parçadır)
  H.numaradanKod = (t, no) => { let n = parseInt(no, 10); let p = ((t && t.parcalar) || []).find(x => parseInt(String(x.kod).slice(String(x.kod).lastIndexOf('-') + 1), 10) === n); return p ? p.kod : null; };

  // saha_bildirimleri.aciklama (3–600 karakter)
  H.bildirimMetni = function (b) {
    let adet = Math.max(1, Math.round(+b.adet || 1));
    return [`[Atölye · ${b.istasyon}] ${b.neden}${adet > 1 ? ' × ' + adet : ''}`, b.parca ? `Parça ${b.parca.kod} ${b.parca.ad} (${b.parca.en}×${b.parca.boy} mm)` : '', String(b.not || '').trim()]
      .filter(Boolean).join(' · ').slice(0, 600);
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = H; else kok.DMH7 = H;
})(typeof window !== 'undefined' ? window : globalThis);
