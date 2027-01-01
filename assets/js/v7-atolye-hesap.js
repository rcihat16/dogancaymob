// ============================================================================
// V7 – Atölye tablet ekranı: saf hesaplar (window.DMH7, Node testinde require)
// Parça aşamaları (V5) ile kapasite istasyonlarını (V5) tablet istasyonlarına bağlar. Veri yazmaz.
// ============================================================================
(function (kok) {
  'use strict';
  const H5 = typeof module !== 'undefined' && module.exports ? require('./v5-hesap.js') : kok.DMH5;
  const H = {};
  // Kesim ve bantlama ebatlamacıda yapılır: içeride parça teslim alma, montaj (delik dahil) ve paketleme vardır.
  // hedef: okutulunca parçanın alınacağı aşama · kapasite: plandaki karşılık gelen istasyon(lar)
  H.ISTASYONLAR = [
    { k: 'teslim', ad: 'Parça teslim', hedef: 'bantlandi', yapildi: 'Geldi', kapasite: [] },
    { k: 'montaj', ad: 'Montaj', hedef: 'kontrol', yapildi: 'Montajı tamam', kapasite: ['govde', 'kapak'] },
    { k: 'paket', ad: 'Paketleme', hedef: 'paket', yapildi: 'Paketlendi', kapasite: ['paket'] }
  ];
  H.istasyon = k => H.ISTASYONLAR.find(x => x.k === k) || null;
  H.EKSIK_TURLERI = ['Parça yok', 'Menteşe', 'Çekmece rayı', 'Kulp', 'Vida / bağlantı', 'Kenar bandı', 'Plaka / malzeme', 'Diğer'];
  H.HASAR_TURLERI = ['Çizik', 'Kırık', 'Ezik / darbe', 'Bant açılmış', 'Yanlış ölçü', 'Yanlış delik', 'Boya / lake hatası', 'Diğer'];

  const asama = (t, kod) => ((t.durumlar || {})[kod] || {}).a || 'bekliyor';
  const sira = a => Math.max(0, H5.parcaSira(a));

  // Parçanın bu istasyondan önce geçmesi gereken ama okutulmamış istasyonları
  H.atlananlar = function (t, p, k) {
    let s = sira(asama(t, p.kod)), i = H.ISTASYONLAR.findIndex(x => x.k === k);
    return H.ISTASYONLAR.slice(0, Math.max(0, i)).filter(x => s < sira(x.hedef));
  };
  // Siparişin bir istasyondaki durumu; etiket oluşturulmamışsa null
  H.istasyonDurumu = function (t, k) {
    let ist = H.istasyon(k);
    if (!t || !ist || !(t.parcalar || []).length) return null;
    let parcalar = t.parcalar.map(p => {
      let bitti = sira(asama(t, p.kod)) >= sira(ist.hedef);
      let bekledigi = bitti ? [] : H.atlananlar(t, p, k);
      return { p, no: String(p.kod).slice(String(p.kod).lastIndexOf('-') + 1), durum: bitti ? 'bitti' : bekledigi.length ? 'bekliyor' : 'hazir', bekledigi: bekledigi.map(x => x.ad) };
    });
    let say = d => parcalar.filter(x => x.durum === d).length;
    let biten = say('bitti');
    return { parcalar, toplam: parcalar.length, biten, hazir: say('hazir'), kalan: parcalar.length - biten };
  };

  // plan: DMH5.kapasitePlani sonucu · takip(id): parca_takip belgesi · atolyede(id): sipariş atölye aşamasında mı
  // Teslim: ebatlamacıdan beklenen günü gelen ya da bir kısmı gelmiş işler bugündür.
  // Montaj / paketleme: etiketli işte parçası hazır olmayan iş bugüne alınmaz; bloke ve ileri tarihli işler sıradadır.
  H.gununIsleri = function (plan, takip, k, atolyede) {
    let ist = H.istasyon(k), gun = plan.gunler[0], bugun = [], sonra = [], biten = 0;
    plan.isler.filter(x => atolyede(x.id)).forEach(x => {
      let d = H.istasyonDurumu(takip(x.id), k);
      if (d && !d.kalan) { biten++; return; }
      let ebat = (takip(x.id) || {}).ebat || null;
      let g = k === 'teslim' ? (ebat && ebat.beklenen) || null : ist.kapasite.map(a => x.atama[a]).filter(Boolean).sort()[0] || null;
      let is = { id: x.id, musteri: x.musteri, sonGun: x.sonGun, risk: x.risk, blokaj: x.blokaj || '', gun: g, gecikti: !!g && g < gun, durum: d, ebat };
      let gunuGeldi = !!g && g <= gun, bugunMu;
      if (k === 'teslim') bugunMu = !!d && (gunuGeldi || d.biten > 0);
      else bugunMu = !is.blokaj && (d ? d.hazir > 0 && (gunuGeldi || k === 'paket') : gunuGeldi);
      (bugunMu ? bugun : sonra).push(is);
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

  // "Hepsi geldi": hakkında açık eksik / hasar bildirimi olan parçalar dışarıda kalır
  H.topluTeslim = function (t, bildirimler) {
    let l = H.istasyonDurumu(t, 'teslim').parcalar.filter(x => x.durum !== 'bitti').map(x => x.p);
    let sorunlu = p => (bildirimler || []).some(b => H.bildirimParcasi(b) === p.kod);
    return { gelen: l.filter(p => !sorunlu(p)), haric: l.filter(sorunlu) };
  };
  H.bildirimParcasi = b => { let m = String(b.aciklama || '').match(/ · Parça (\S+-\d{3,4}) /); return m ? m[1] : null; };

  // ------------------------------------------------------------------ elle ölçü listesi
  H.DOLAPLAR = ['Alt dolap', 'Üst dolap', 'Boy dolap', 'Çekmeceli dolap', 'Evye dolabı', 'Köşe dolap', 'Fırın dolabı', 'Ada', 'Gardırop', 'Vestiyer', 'Banyo dolabı', 'TV ünitesi', 'Kitaplık'];
  // [parça, BOM bileşeni, önerilen bant, önerilen kalınlık]
  H.PARCALAR = [['Yan', 'Gövde', '1B', 18], ['Alt', 'Gövde', '1B', 18], ['Üst', 'Gövde', '1B', 18], ['Dikme', 'Gövde', '1B', 18], ['Raf', 'Raf', '1B', 18], ['Arkalık', 'Arkalık', '0', 8], ['Kapak', 'Kapak', '2B2E', 18],
    ['Çekmece önü', 'Çekmece', '2B2E', 18], ['Çekmece yanı', 'Çekmece', '1B', 18], ['Çekmece arkası', 'Çekmece', '1B', 18], ['Çekmece tabanı', 'Çekmece', '0', 8], ['Kuşak', 'Gövde', '1B', 18], ['Baza', 'Baza', '1B', 18]];
  H.yeniDolapAdi = (tur, adlar) => { let n = 1; while ((adlar || []).includes(`${tur} ${n}`)) n++; return `${tur} ${n}`; };
  // Aynı dolabın parçaları yan yana; dolaplar ilk yazıldığı sırada
  H.dolapSirasi = function (satirlar) {
    let ad = p => p.dolap || p.bilesen || '', sira = [...new Set((satirlar || []).map(ad))];
    return sira.map(d => ({ dolap: d, satirlar: satirlar.map((p, i) => ({ p, i })).filter(x => ad(x.p) === d) }));
  };
  H.olcuHatasi = function (p) {
    if (!p.dolap) return 'Hangi dolap olduğunu seçin.';
    if (!p.ad) return 'Parçayı seçin (yan, alt, üst, dikme, raf…).';
    if (!(p.en >= 20 && p.en <= 3660 && p.boy >= 20 && p.boy <= 3660)) return 'Boyu ve eni mm olarak yazın (20 ile 3660 arası). Örnek: 56 cm için 560.';
    if (!(p.adet >= 1 && p.adet <= 200)) return 'Adet 1 ile 200 arasında olmalı.';
    return '';
  };
  // Liste → etiketler. Gönderilmiş ya da okutulmuş işte değişmeyen parçanın numarası korunur, yeni parça sıradaki numarayı alır.
  H.etiketleriGuncelle = function (id, t, satirlar) {
    let yeni = H5.parcaEtiketleriV5(id, H.dolapSirasi(satirlar || []).flatMap(g => g.satirlar.map(x => x.p)));
    let eski = (t && t.parcalar) || [], anahtar = p => JSON.stringify([p.ad, +p.en, +p.boy, +p.kalinlik || 0, p.malzeme || '', H5.bantCoz(p.bant, p.en, p.boy), p.damar || '']);
    let no = p => parseInt(String(p.kod).slice(String(p.kod).lastIndexOf('-') + 1), 10);
    let havuz = {}; eski.forEach(p => (havuz[anahtar(p)] = havuz[anahtar(p)] || []).push(p));
    let eslesen = yeni.map(p => (havuz[anahtar(p)] || []).shift() || null), cikan = Object.values(havuz).flat();
    let eklenen = eslesen.filter(x => !x).length, kilitli = !!t && (!!t.ebat || Object.keys(t.durumlar || {}).length > 0);
    let sonNo = Math.max(0, (t && t.sonNo) || 0, ...eski.map(no));
    if (!kilitli) return { parcalar: yeni, eklenen, cikan, sonNo: yeni.length };
    let parcalar = yeni.map((p, i) => Object.assign({}, p, { kod: eslesen[i] ? eslesen[i].kod : id + '-' + String(++sonNo).padStart(3, '0') })).sort((a, b) => no(a) - no(b));
    return { parcalar, eklenen, cikan, sonNo };
  };

  // Ebatlamacı listesi: aynı ölçü ve özellikteki parçalar tek satırda toplanır
  H.ebatListesi = function (parcalar) {
    let m = new Map();
    (parcalar || []).forEach(p => {
      let k = JSON.stringify([p.ad, p.en, p.boy, p.kalinlik, p.malzeme, p.bant, p.damar]), no = parseInt(String(p.kod).slice(String(p.kod).lastIndexOf('-') + 1), 10);
      if (!m.has(k)) m.set(k, { ad: p.ad || '', en: p.en, boy: p.boy, kalinlik: p.kalinlik, malzeme: p.malzeme || '', bant: p.bant || '0', damar: p.damar || '', no: [] });
      m.get(k).no.push(no);
    });
    return [...m.values()].map(x => {
      let a = [], bas = x.no[0], son = bas;
      x.no.slice(1).concat([null]).forEach(n => { if (n === son + 1) { son = n; return; } a.push(bas === son ? String(bas) : bas + '–' + son); bas = son = n; });
      return Object.assign(x, { adet: x.no.length, nolar: a.join(', ') });
    });
  };
  H.ebatMesaji = (id, bildirimler) => `Merhaba, ${id} kodlu siparişte eksik / hasarlı parçalar var:\n` + bildirimler.map(b => `- ${b.tur === 'hasar' ? 'Hasarlı' : 'Eksik'}: ${String(b.aciklama).replace(/^\[[^\]]*\] /, '')}`).join('\n') + '\nNe zaman gönderebilirsiniz?';

  // saha_bildirimleri.aciklama (3–600 karakter)
  H.bildirimMetni = function (b) {
    let adet = Math.max(1, Math.round(+b.adet || 1));
    return [`[Atölye · ${b.istasyon}] ${b.neden}${adet > 1 ? ' × ' + adet : ''}`, b.parca ? `Parça ${b.parca.kod} ${b.parca.ad} (${b.parca.boy}×${b.parca.en} mm)` : '', String(b.not || '').trim()]
      .filter(Boolean).join(' · ').slice(0, 600);
  };

  // ------------------------------------------------------------------ elle sipariş (v7-siparis.js): [kayıt durumu, düğmedeki ad]
  H.ELLE_ASAMALAR = [['Ölçü Alındı', 'Ölçü alındı'], ['Tasarım Hazırlanıyor', "Adeko'da çiziliyor"], ['Müşteri Onayı Bekleniyor', 'Müşteriye sunuldu'], ['Üretim Planlandı', 'Beğendi, kesime verilecek']];
  // "125.000", "125000", "125.000,50", "1250.5" → sayı; boş → 0; anlaşılmayan → NaN
  H.paraOku = function (m) {
    let s = String(m == null ? '' : m).replace(/[\s₺]|TL/gi, ''); if (!s) return 0;
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '');
    return /^\d+([.,]\d{1,2})?$/.test(s) ? parseFloat(s.replace(',', '.')) : NaN;
  };
  H.elleSiparisHatasi = function (f, alinan, kesin) {
    let t = H.paraOku(f.fiyat);
    if (String(f.ad || '').trim().length < 2) return 'Müşteri adını yazın.';
    if (isNaN(t) || isNaN(alinan)) return 'Tutarı rakamla yazın. Örnek: 125.000';
    if (kesin && !t) return 'Kesime verilecek iş için toplam fiyatı yazın.';
    if (t && alinan > t) return 'Alınan para toplam fiyattan fazla olamaz.';
    return '';
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = H; else kok.DMH7 = H;
})(typeof window !== 'undefined' ? window : globalThis);
