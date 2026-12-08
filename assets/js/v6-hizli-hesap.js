// ============================================================================
// Doğançay Mobilya V6 – Hızlı teklif sihirbazı: saf hesap işlevleri (DOM ve Firebase kullanmaz)
// Tarayıcıda window.DMH6, Node testlerinde require() ile kullanılır. tests/unit/v6-hizli.test.js test eder.
//
// Akış: ölçü (cm) → yerlesim(): modül kütüphanesinden dolap listesi (DMH.MODULLER)
//       → hesapla(): parça listesi, liste (satış) fiyatı, maliyet bileşenleri → V5 fiyat kuralıyla min/hedef fiyat.
// Liste fiyatı panelin fiyat listesiyle (ayarlar/malzeme_fiyatlari) aynı mantıkla hesaplanır.
// Maliyet yalnız yönetici/ortak ekranında kullanılır; müşteriye giden alanlara asla yazılmaz.
// ============================================================================
(function (kok) {
  'use strict';
  const D4 = typeof module !== 'undefined' && module.exports ? require('./v4-hesap.js') : kok.DMH;
  const D5 = typeof module !== 'undefined' && module.exports ? require('./v5-hesap.js') : kok.DMH5;
  const H = {};
  const yuv = (n, b = 0) => { let k = Math.pow(10, b); return Math.round((+n || 0) * k) / k; };
  const sayi = v => { let n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : +v; return isFinite(n) ? n : 0; };
  const tam = v => Math.max(0, Math.round(sayi(v)));

  // ---------------------------------------------------------------- seçenekler
  H.TURLER = [
    { id: 'mutfak', ad: 'Mutfak', ikon: '🍳', kayitTuru: 'mutfak' },
    { id: 'gardirop', ad: 'Gardırop', ikon: '🚪', kayitTuru: 'gardırop' },
    { id: 'banyo', ad: 'Banyo dolabı', ikon: '🛁', kayitTuru: 'banyo' },
    { id: 'raf', ad: 'Raf / kitaplık', ikon: '📚', kayitTuru: 'ozel' }];
  H.KAPAKLAR = [['lake', 'Lake kapak'], ['mdf', 'MDF Lam kapak'], ['cam', 'Alüminyum çerçeveli cam kapak'], ['kapaksiz', 'Kapaksız / açık']];
  H.RAYLAR = [['r_tele', 'Teleskopik klasik ray'], ['r_tandem', 'Frenli tandem gizli ray'], ['r_blum', 'Blum Movento ray']];
  H.MENTESELER = [['samet', 'Samet frenli'], ['blum', 'Blum premium']];
  H.TEZGAHLAR = [['yok', 'Tezgah yok'], ['laminat', 'Laminat tezgah'], ['ahsap', 'Masif ahşap tezgah'], ['granit', 'Granit tezgah'], ['cimstone', 'Çimstone / kuvars tezgah']];
  H.VARSAYILAN = {
    mutfak: { alt: 300, ust: 240, ustY: 72, evye: true, firin: true, cekmeceli: 1, boy: 0 },
    gardirop: { G: 240, Y: 230, D: 60, cekmece: 2 },
    banyo: { G: 80, ayna: true },
    raf: { G: 180, Y: 200, D: 30 }
  };
  H.SECIM_VARSAYILAN = { kapak: 'lake', ray: 'r_tandem', mentese: 'samet', tezgah: 'granit', kulpFiyat: 0, nakliye: 0 };
  const ad = (liste, k) => (liste.find(x => x[0] === k) || [k, k])[1];
  H.ad = ad;
  const modulAd = id => (D4.MODULLER.find(m => m.id === id) || {}).ad || id;

  // ---------------------------------------------------------------- 1. ölçüden dolap yerleşimi
  // Uzunluğu eşit genişlikte, en fazla `enFazla` mm olan parçalara böler. Artan mm dolgu payı olarak döner.
  H.bol = function (mm, enFazla) {
    mm = Math.max(0, Math.round(mm)); if (!mm) return { n: 0, w: 0, artan: 0 };
    let n = Math.max(1, Math.ceil(mm / enFazla)), w = Math.floor(mm / n);
    return { n, w, artan: mm - n * w };
  };
  const kapakSay = w => w >= 600 ? 2 : 1;

  // girdi: cm cinsinden. Dönüş: { moduller:[{modulId, ad, konum, olcu:{G,Y,D,K,C,R}}], uyarilar:[{tur, metin}], ozet }
  H.yerlesim = function (tur, girdi) {
    let g = Object.assign({}, H.VARSAYILAN[tur] || {}, girdi || {});
    let m = [], u = [];
    const ekle = (modulId, konum, olcu) => m.push({ modulId, ad: modulAd(modulId), konum, olcu: Object.assign({}, (D4.MODULLER.find(x => x.id === modulId) || {}).std, olcu) });
    const uyar = (tur, metin) => u.push({ tur, metin });
    if (tur === 'mutfak') {
      let alt = sayi(g.alt) * 10, ust = sayi(g.ust) * 10, boy = tam(g.boy), cek = tam(g.cekmeceli);
      if (alt <= 0 && ust <= 0) uyar('hata', 'Alt ya da üst dolap uzunluğunu girin.');
      let sabit = (g.evye ? 800 : 0) + (g.firin ? 600 : 0) + cek * 600 + boy * 600;
      if (alt > 0 && sabit > alt) uyar('hata', `Evye, fırın, çekmeceli ve boy dolaplar ${sabit / 10} cm tutuyor; alt hat ${alt / 10} cm. Uzunluğu artırın ya da dolap sayısını azaltın.`);
      else if (alt > 0) {
        for (let i = 0; i < boy; i++) ekle('boy', 'Boy', { G: 600 });
        if (g.evye) ekle('evye', 'Alt', { G: 800 });
        if (g.firin) ekle('firin', 'Alt', { G: 600 });
        for (let i = 0; i < cek; i++) ekle('alt_cekmeceli', 'Alt', { G: 600, C: 3 });
        let kalan = alt - sabit;
        if (kalan >= 150) {
          let b = H.bol(kalan, 900);
          for (let i = 0; i < b.n; i++) ekle('alt_kapakli', 'Alt', { G: b.w, K: kapakSay(b.w), R: 1 });
          if (b.w < 300) uyar('uyari', `Kalan ${Math.round(kalan / 10)} cm için dar (${b.w / 10} cm) kapaklı dolap kondu; dolgu paneli de düşünülebilir.`);
          if (b.artan) uyar('bilgi', `${b.artan} mm dolgu payı kaldı.`);
        } else if (kalan > 0) uyar('bilgi', `Alt hatta ${Math.round(kalan / 10)} cm dolgu paneli kalır.`);
      }
      if (ust > 0) {
        let y = Math.round(sayi(g.ustY) * 10) || 720, b = H.bol(ust, 900);
        for (let i = 0; i < b.n; i++) ekle('ust', 'Üst', { G: b.w, Y: y, K: kapakSay(b.w), R: 1 });
        if (b.w < 300) uyar('uyari', `Üst dolaplar çok dar (${b.w / 10} cm).`);
      }
    } else if (tur === 'gardirop') {
      let G = sayi(g.G) * 10, Y = sayi(g.Y) * 10, Dd = (sayi(g.D) || 60) * 10, cek = tam(g.cekmece);
      if (G <= 0 || Y <= 0) uyar('hata', 'Gardırop genişliğini ve yüksekliğini girin.');
      else {
        let b = H.bol(G, 1000);
        for (let i = 0; i < b.n; i++) {
          let c = Math.min(3, Math.floor(cek / b.n) + (i < cek % b.n ? 1 : 0));
          ekle('gardirop', 'Gövde', { G: b.w, Y, D: Dd, K: kapakSay(b.w), C: c, R: 2 });
        }
        if (cek > b.n * 3) uyar('uyari', `Modül başına en fazla 3 iç çekmece; ${b.n * 3} çekmece kondu.`);
      }
    } else if (tur === 'banyo') {
      let G = sayi(g.G) * 10;
      if (G <= 0) uyar('hata', 'Banyo dolabı genişliğini girin.');
      else {
        let b = H.bol(G, 1400);
        for (let i = 0; i < b.n; i++) ekle('banyo_alt', 'Alt', { G: b.w, K: kapakSay(b.w) });
        if (g.ayna) { let a = H.bol(G, 1200); for (let i = 0; i < a.n; i++) ekle('banyo_ust', 'Üst', { G: a.w, K: kapakSay(a.w) }); }
      }
    } else if (tur === 'raf') {
      let G = sayi(g.G) * 10, Y = sayi(g.Y) * 10, Dd = (sayi(g.D) || 30) * 10;
      if (G <= 0 || Y <= 0) uyar('hata', 'Raf genişliğini ve yüksekliğini girin.');
      else {
        let b = H.bol(G, 900);
        let r = Math.max(1, Math.min(8, Math.round(Y / 350) - 1));
        for (let i = 0; i < b.n; i++) ekle('raf', 'Gövde', { G: b.w, Y, D: Dd, R: r });
      }
    } else uyar('hata', 'Bilinmeyen mobilya türü.');
    return { moduller: m, uyarilar: u, girdi: g };
  };

  // ---------------------------------------------------------------- 2. parça, satış ve maliyet hesabı
  const TABAKA_M2 = 2.8 * 2.1, YERLESIM_VERIMI = 0.85;
  H.tabaka = m2 => m2 > 0 ? Math.ceil(m2 / (TABAKA_M2 * YERLESIM_VERIMI)) : 0;
  H.bantMetre = function (p) {
    let uz = Math.max(p.en, p.boy), ks = Math.min(p.en, p.boy);
    let k = { '0': 0, '1U': uz, '2U': 2 * uz, '1U1K': uz + ks, '2U1K': 2 * uz + ks, '2U2K': 2 * uz + 2 * ks }[p.bant] || 0;
    return k * p.adet / 1000;
  };
  const alan = p => p.en * p.boy * p.adet / 1e6;
  const sabitVarsayilan = { lake: 4800, mdf: 3200, cam: 1200, ark4: 450, r_tele: 400, r_tandem: 950, r_blum: 1800, samet: 80, blum: 180, montaj: 3500, kesim_m2: 350,
    tezgah_laminat: 1500, tezgah_ahsap: 3000, tezgah_granit: 5000, tezgah_cimstone: 7500, banyo_m2: 4000, kapaksiz: 6350 };

  // secim: {kapak, ray, mentese, tezgah, kulpFiyat, nakliye}; fiyatlar: panelin satış fiyat listesi
  // gizli (yalnız yönetici/ortak): { kalemler, oranlar, kural }. Verilmezse maliyet hesaplanmaz.
  H.hesapla = function (tur, yer, secim, fiyatlar, gizli) {
    let s = Object.assign({}, H.SECIM_VARSAYILAN, secim || {});
    if (tur === 'raf') s.kapak = 'kapaksiz';
    let F = Object.assign({}, sabitVarsayilan, fiyatlar || {});
    let parcalar = [], donanimH = {}, uyarilar = (yer.uyarilar || []).slice(), satirlar = [];
    let cepheM2 = 0, altMm = 0, tekrar = {};
    yer.moduller.forEach((md, i) => {
      let r = D4.modulHesapla(md.modulId, md.olcu);
      let et = `${i + 1}. ${md.ad} ${r.degerler.G}×${r.degerler.Y}`;
      // Aynı ölçüdeki modüllerin aynı uyarısı tek satırda toplanır ("1, 2, 3. Gardırop modülü 800×2300: …")
      r.uyarilar.forEach(x => {
        let anahtar = `${md.ad} ${r.degerler.G}×${r.degerler.Y}|${x.tur}|${x.metin}`, var_ = tekrar[anahtar];
        if (var_) { var_.no.push(i + 1); var_.u.metin = `${var_.no.join(', ')}. ${md.ad} ${r.degerler.G}×${r.degerler.Y}: ${x.metin}`; return; }
        let u = { tur: x.tur, metin: `${et}: ${x.metin}` }; tekrar[anahtar] = { no: [i + 1], u }; uyarilar.push(u);
      });
      r.parcalar.forEach(p => parcalar.push(Object.assign({}, p, { modul: et, ad: `${et}: ${p.ad}` })));
      r.donanim.forEach(d => { donanimH[d.ad] = yuv((donanimH[d.ad] || 0) + d.adet, 2); });
      cepheM2 += r.degerler.G * r.degerler.Y / 1e6;
      if (md.konum === 'Alt' && tur === 'mutfak') altMm += r.degerler.G;
      satirlar.push({ et, modulId: md.modulId, konum: md.konum, G: r.degerler.G, Y: r.degerler.Y, D: r.degerler.D, K: r.degerler.K, C: r.degerler.C, R: r.degerler.R });
    });
    // Kapaksız rafta "Kapak" parçası yoktur; cam kapakta kapak cam olarak sayılır
    let kapakP = parcalar.filter(p => p.malzeme === 'Kapak'), govdeP = parcalar.filter(p => p.malzeme === 'Gövde'), arkP = parcalar.filter(p => p.malzeme === 'Arkalık');
    let kapakM2 = kapakP.reduce((t, p) => t + alan(p), 0), govdeM2 = govdeP.reduce((t, p) => t + alan(p), 0), arkM2 = arkP.reduce((t, p) => t + alan(p), 0);
    let bantMt = parcalar.filter(p => p.malzeme !== 'Cam').reduce((t, p) => t + H.bantMetre(p), 0);
    let donanim = Object.entries(donanimH).map(([ad, adet]) => ({ ad, adet }));
    const say = re => donanim.filter(d => re.test(d.ad)).reduce((t, d) => t + d.adet, 0);
    let mentese = say(/^Menteşe$/), ray = say(/ray \(takım\)/), kulp = say(/^Kulp$/), ayna = say(/^Ayna/);
    let adet = { mentese, ray, kulp, ayna, modul: yer.moduller.length, kapak: kapakP.filter(p => p.bilesen === 'Kapak').reduce((t, p) => t + p.adet, 0) };

    // Satış (liste) fiyatı – panelin teklif ekranıyla aynı birim fiyatlar
    let m2Fiyat = tur === 'banyo' ? F.banyo_m2 : F[s.kapak] != null ? F[s.kapak] : F.mdf;
    let altM = altMm / 1000;
    let satis = {
      dolap: yuv(cepheM2 * m2Fiyat), arkalik: yuv(arkM2 * F.ark4), cekmece: yuv(ray * (F[s.ray] || 0)),
      mentese: yuv(mentese * (tur === 'banyo' ? F.samet : (F[s.mentese] || 0))),
      tezgah: tur === 'mutfak' && s.tezgah !== 'yok' ? yuv(altM * (F['tezgah_' + s.tezgah] || 0)) : 0,
      ayna: tur === 'banyo' && ayna ? 800 : 0,
      kulp: yuv(kulp * Math.max(0, sayi(s.kulpFiyat))),
      montaj: yuv((F.montaj || 0) * (tur === 'banyo' || tur === 'raf' ? 0.5 : 1)),
      nakliye: yuv(Math.max(0, sayi(s.nakliye)))
    };
    let liste = Object.values(satis).reduce((t, x) => t + x, 0);
    let sonuc = {
      tur, secim: s, satirlar, parcalar, donanim, uyarilar, adet,
      olcu: { cepheM2: yuv(cepheM2, 2), kapakM2: yuv(kapakM2, 2), govdeM2: yuv(govdeM2, 2), arkalikM2: yuv(arkM2, 2), bantMt: yuv(bantMt, 1), altM: yuv(altM, 2) },
      satis, liste: yuv(liste), onerilen: Math.ceil(liste / 100) * 100,
      gecerli: yer.moduller.length > 0 && !uyarilar.some(x => x.tur === 'hata')
    };
    if (gizli) sonuc.maliyet = H.maliyet(sonuc, F, gizli);
    return sonuc;
  };

  // Maliyet: işletmenin alış fiyatları (ayarlar_gizli/maliyet.kalemler); girilmeyen kalemde satış × oran kullanılır.
  // Dönüş V5 bileşenleriyle aynı anahtarlar + fiyatHesapla sonucu + kaynak (hangi kalem fiyattan, hangisi oranla).
  H.maliyet = function (r, F, gizli) {
    let km = (gizli && gizli.kalemler) || {}, mo = Object.assign({ govde: 55, donanim: 70, mentese: 70, ekstra: 75, montaj: 60 }, (gizli && gizli.oranlar) || {});
    let f = k => typeof km[k] === 'number' ? km[k] : null;
    let o = r.olcu, s = r.secim, sat = r.satis, kaynak = {};
    let b = { levha: 0, bant: 0, kesim: 0, menteseRay: 0, kulpAksesuar: 0, iscilik: 0, montaj: 0, nakliye: 0, fire: 0, beklenmeyen: 0 };
    let govdeOran = s.kapak === 'lake' && typeof mo.govde_lake === 'number' ? mo.govde_lake : s.kapak === 'mdf' && typeof mo.govde_mdf === 'number' ? mo.govde_mdf : mo.govde;
    let govdeTab = H.tabaka(o.govdeM2), kapakTab = ['lake', 'mdf'].includes(s.kapak) ? H.tabaka(o.kapakM2) : 0, arkTab = H.tabaka(o.arkalikM2);
    let tabaka = { govde: govdeTab, kapak: kapakTab, arkalik: arkTab };
    if (f('tabaka_govde') !== null) {
      b.levha += govdeTab * f('tabaka_govde');
      let kf = s.kapak === 'lake' ? f('tabaka_lake') : s.kapak === 'mdf' ? f('tabaka_mdfkapak') : null;
      if (kapakTab) b.levha += kapakTab * (kf != null ? kf : f('tabaka_govde'));
      if (s.kapak === 'cam') b.levha += o.kapakM2 * (f('cam_m2') || 0);
      b.levha += arkTab * (f('tabaka_ark4') != null ? f('tabaka_ark4') : 0);
      kaynak.levha = 'fiyat';
    } else { b.levha = (sat.dolap + sat.arkalik) * govdeOran / 100; kaynak.levha = 'oran'; }
    if (f('bant_mt') !== null) { b.bant = o.bantMt * f('bant_mt'); kaynak.bant = 'fiyat'; }
    if (f('kesim_tabaka') !== null) { b.kesim = (govdeTab + kapakTab + arkTab) * f('kesim_tabaka'); kaynak.kesim = 'fiyat'; }
    else { b.kesim = o.cepheM2 * (F.kesim_m2 || 0); kaynak.kesim = 'liste'; }
    if (s.kapak !== 'cam' && s.kapak !== 'kapaksiz' && f('cnc_m2') !== null) b.kesim += o.kapakM2 * f('cnc_m2');
    if (s.kapak === 'lake' && f('boya_m2') !== null) b.kesim += o.kapakM2 * f('boya_m2');
    let rf = f({ r_tele: 'ray_tele', r_tandem: 'ray_tandem', r_blum: 'ray_blum' }[s.ray]), mf = f(s.mentese === 'blum' ? 'mentese_blum' : 'mentese_samet');
    b.menteseRay = (rf !== null ? r.adet.ray * rf : sat.cekmece * mo.donanim / 100) + (mf !== null ? r.adet.mentese * mf : sat.mentese * mo.mentese / 100);
    kaynak.menteseRay = rf !== null && mf !== null ? 'fiyat' : 'oran';
    let aksY = f('aksesuar_yuzde') !== null ? f('aksesuar_yuzde') : mo.ekstra;
    b.kulpAksesuar = (f('kulp_adet') !== null && sat.kulp ? r.adet.kulp * f('kulp_adet') : sat.kulp * mo.ekstra / 100) + (sat.tezgah + sat.ayna) * aksY / 100;
    if (f('iscilik_m2') !== null) { b.iscilik = o.cepheM2 * f('iscilik_m2'); kaynak.iscilik = 'fiyat'; }
    if (f('montaj_is') !== null || f('montaj_m2') !== null) { b.montaj = (f('montaj_is') || 0) + o.cepheM2 * (f('montaj_m2') || 0); kaynak.montaj = 'fiyat'; }
    else { b.montaj = sat.montaj * mo.montaj / 100; kaynak.montaj = 'oran'; }
    if (f('nakliye_is') !== null) { b.nakliye = f('nakliye_is'); kaynak.nakliye = 'fiyat'; }
    else b.nakliye = sat.nakliye * mo.montaj / 100;
    // Genel gider payı (satışın yüzdesi) + kuralın beklenmeyen yüzdesi
    let kural = Object.assign({}, D5.FIYAT_KURALI_VARSAYILAN, (gizli && gizli.kural) || {});
    let genel = f('genel_gider_yuzde') !== null ? r.onerilen * f('genel_gider_yuzde') / 100 : 0;
    if (genel) {
      let fire = (b.levha + b.bant) * kural.fireYuzde / 100;
      let ara = Object.keys(b).filter(k => k !== 'beklenmeyen').reduce((t, k) => t + b[k], 0) + fire;
      b.fire = fire; b.beklenmeyen = genel + ara * kural.beklenmeyenYuzde / 100;
    }
    Object.keys(b).forEach(k => b[k] = yuv(b[k], 2));
    let h = D5.fiyatHesapla(b, kural);
    h.kaynak = kaynak; h.tabaka = tabaka; h.kuralVar = !!(gizli && gizli.kural); h.genel = yuv(genel, 2);
    h.oranlaHesaplanan = Object.entries(kaynak).filter(([, v]) => v !== 'fiyat').map(([k]) => k);
    return h;
  };

  // Teklif maliyet dökümü (teklif_maliyet.detay): V5 fiyat onayı penceresi bu satırları 10 bileşene geri dağıtır.
  H.DETAY_ADLARI = { levha: 'Levha ve ahşap malzeme', bant: 'Kenar bandı', kesim: 'Kesim ve işleme', menteseRay: 'Menteşe ve ray',
    kulpAksesuar: 'Kulp ve aksesuar', iscilik: 'Atölye işçiliği', montaj: 'Montaj', nakliye: 'Nakliye', fire: 'Fire', beklenmeyen: 'Beklenmeyen gider' };
  H.maliyetDetayi = function (m) {
    let d = {};
    D5.MALIYET_BILESENLERI.forEach(([k], i) => { if (m.bilesenler[k]) d['k' + String(i).padStart(2, '0') + '_' + H.DETAY_ADLARI[k]] = m.bilesenler[k]; });
    return d;
  };

  // Aynı ölçüyle diğer kapak malzemelerinin liste fiyatı (müşteriye seçenek göstermek için; maliyet içermez)
  H.malzemeKarsilastir = function (tur, yer, secim, fiyatlar) {
    if (tur === 'raf' || tur === 'banyo') return [];
    return H.KAPAKLAR.filter(([k]) => k !== 'kapaksiz').map(([k, a]) => { let r = H.hesapla(tur, yer, Object.assign({}, secim, { kapak: k }), fiyatlar); return { kapak: k, ad: a, fiyat: r.onerilen }; });
  };

  // ---------------------------------------------------------------- 3. kayıt verisi
  // Müşterinin okuyabildiği sipariş belgesine giden alanlar. Maliyet, kâr, min/hedef fiyat ASLA burada yer almaz.
  H.ozetMetni = function (tur, g, r) {
    let s = r.secim, say = k => r.satirlar.filter(x => x.konum === k).length;
    let parca = [];
    if (tur === 'mutfak') {
      parca.push(`Alt hat ${sayi(g.alt)} cm` + (sayi(g.ust) ? `, üst ${sayi(g.ust)} cm` : ''));
      parca.push(`${say('Alt')} alt` + (say('Üst') ? `, ${say('Üst')} üst` : '') + (say('Boy') ? `, ${say('Boy')} boy` : '') + ' dolap');
      if (s.tezgah !== 'yok') parca.push(ad(H.TEZGAHLAR, s.tezgah));
    } else if (tur === 'gardirop') parca.push(`${sayi(g.G)} × ${sayi(g.Y)} cm, ${r.satirlar.length} modül, ${r.adet.kapak} kapak` + (r.adet.ray ? `, ${r.adet.ray} iç çekmece` : ''));
    else if (tur === 'banyo') parca.push(`${sayi(g.G)} cm alt dolap` + (g.ayna ? ' + aynalı üst dolap' : ''));
    else if (tur === 'raf') parca.push(`${sayi(g.G)} × ${sayi(g.Y)} cm, ${r.satirlar.length} modül`);
    if (tur !== 'raf') parca.push(ad(H.KAPAKLAR, s.kapak));
    if (r.adet.ray) parca.push(ad(H.RAYLAR, s.ray));
    if (r.adet.mentese && tur !== 'banyo') parca.push(ad(H.MENTESELER, s.mentese) + ' menteşe');
    parca.push('Montaj dahil');
    return 'Hızlı teklif · ' + parca.join(' · ');
  };
  // Eski teklif ekranının alanları da doldurulur (üretim ve kesim ekranları bu alanları okur)
  H.eskiAlanlar = function (tur, g, r, fiyat) {
    let s = r.secim, k = r.adet;
    if (tur === 'mutfak') return { k_lower_len: yuv(sayi(g.alt) / 100, 2), k_upper_len: yuv(sayi(g.ust) / 100, 2), k_material: s.kapak === 'kapaksiz' ? 'mdf' : s.kapak, k_drawers: k.ray, k_ray: s.ray, k_hinges: k.mentese, k_hinge_type: s.mentese, k_countertop: s.tezgah, k_advance: 0 };
    if (tur === 'gardirop') return { g_width: yuv(sayi(g.G) / 100, 2), g_height: yuv(sayi(g.Y) / 100, 2), g_doors: k.kapak, g_drawers: k.ray, g_ray: s.ray, g_material: s.kapak, g_back: 'ark4', g_hinges: k.mentese, g_hinge_type: s.mentese, g_advance: 0 };
    if (tur === 'banyo') return { b_width: yuv(sayi(g.G) / 100, 2), b_height: 0.55, b_material: s.kapak === 'kapaksiz' ? 'mdf' : s.kapak, b_drawers: 0, b_ray: s.ray, b_hinges: k.mentese, b_extras: g.ayna ? 'ayna' : 'yok', b_advance: 0 };
    return { o_desc: 'Raf / kitaplık (hızlı teklif)', o_method: 'sabit', o_qty: 1, o_unit_price: fiyat, o_extras: 0, o_advance: 0, o_kategori: 'Özel Tasarım' };
  };
  // Üretim (BOM) satırları: modül kütüphanesindeki biçimle aynı
  H.bomVerisi = function (r) {
    return {
      parcalar: r.parcalar.map(p => ({ bilesen: p.bilesen, ad: p.ad, malzeme: p.malzeme, kalinlik: p.kalinlik, en: p.en, boy: p.boy, adet: p.adet, bant: p.bant, damar: !!p.damar })),
      donanim: r.donanim.map(d => ({ ad: d.ad, adet: d.adet })),
      moduller: r.satirlar.map(x => `${x.et.replace(/^\d+\. /, '')}×${x.D}`)
    };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = H;
  else kok.DMH6 = H;
})(typeof window !== 'undefined' ? window : this);
