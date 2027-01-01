// V7 atölye tablet ekranı saf hesap testleri – çalıştırma: node tests/unit/v7-atolye.test.js
const H = require('../../assets/js/v7-atolye-hesap.js');
const H5 = require('../../assets/js/v5-hesap.js');
let gecen = 0, kalan = 0;
function t(ad, kosul, ek) { if (kosul) gecen++; else { kalan++; console.log('  ✗ ' + ad + (ek !== undefined ? ' → ' + JSON.stringify(ek).slice(0, 400) : '')); } }
const P = (n, bant) => ({ kod: 'S1-00' + n, ad: 'Parça ' + n, en: 100, boy: 200, bant });
const T = (durumlar, bantlar) => ({ parcalar: (bantlar || ['1U', '1U', '0']).map((b, i) => P(i + 1, b)), durumlar: Object.fromEntries(Object.entries(durumlar || {}).map(([k, a]) => ['S1-00' + k, { a }])) });

t('Her istasyonun hedefi geçerli ve artan bir parça aşaması', H.ISTASYONLAR.every((x, i, l) => H5.parcaSira(x.hedef) > (i ? H5.parcaSira(l[i - 1].hedef) : 0)));
t('Kapasite istasyonları V5 listesinde var', H.ISTASYONLAR.every(x => x.kapasite.every(k => H5.ISTASYONLAR.some(y => y[0] === k))));
t('Etiketsiz sipariş → null', H.istasyonDurumu(null, 'kesim') === null && H.istasyonDurumu({ parcalar: [] }, 'kesim') === null);
let d = H.istasyonDurumu(T(), 'kesim');
t('Kesim: hepsi hazır', d.toplam === 3 && d.hazir === 3 && d.biten === 0, d);
d = H.istasyonDurumu(T({ 1: 'kesildi' }), 'bantlama');
t('Bantlama: bantsız parça sayılmaz, yalnız kesilen hazır', d.toplam === 2 && d.hazir === 1 && d.parcalar[1].bekledigi[0] === 'Kesim', d);
t('Hiç bant bilgisi yoksa tüm parçalar bantlamada', H.istasyonDurumu(T({}, ['0', '0']), 'bantlama').toplam === 2);
d = H.istasyonDurumu(T({ 1: 'bantlandi', 2: 'kesildi', 3: 'kesildi' }), 'delik');
t('Delik: bantsız parça kesimden sonra hazır, bantlı parça bantlamayı bekler', d.parcalar.map(x => x.durum).join() === 'hazir,bekliyor,hazir', d);
t('İleri aşamadaki parça önceki istasyonda bitmiş sayılır', H.istasyonDurumu(T({ 1: 'paket' }), 'kesim').biten === 1);

let o = H.okutma('S1-001', T(), 'kesim');
t('Okutma: ilerle ve hedef', o.tur === 'ilerle' && o.hedef === 'kesildi', o);
t('Okutma: zaten', H.okutma('S1-001', T({ 1: 'kesildi' }), 'kesim').tur === 'zaten' && H.okutma('S1-001', T({ 1: 'paket' }), 'paket').tur === 'zaten');
o = H.okutma('S1-001', T(), 'paket');
t('Okutma: atlanan istasyonlar', o.tur === 'atla' && o.atlanan.join() === 'Kesim,Bantlama,Delik,Montaj', o);
t('Okutma: yanlış iş / geçersiz / bulunamadı', H.okutma('S1-001', T(), 'kesim', 'S2').tur === 'yanlis_siparis' && H.okutma('abc', null, 'kesim').tur === 'gecersiz' && H.okutma('S9-001', null, 'kesim').tur === 'bulunamadi');
t('Numaradan kod', H.numaradanKod(T(), '2') === 'S1-002' && H.numaradanKod(T(), '003') === 'S1-003' && H.numaradanKod(T(), '9') === null);

let pzt = new Date(2027, 0, 4);
let isler = [{ id: 'A', musteri: 'A', m2: 3, teslim: '2027-01-20', plan: { gunler: { kesim: '2027-01-04' } } }, { id: 'B', musteri: 'B', m2: 3, teslim: '2027-01-10', plan: { gunler: { kesim: '2027-01-08' } } },
  { id: 'C', musteri: 'C', m2: 3, teslim: '2027-01-08', plan: { blokaj: 'malzeme', gunler: { kesim: '2027-01-04' } } }, { id: 'D', musteri: 'D', m2: 3, teslim: '', plan: { gunler: { kesim: '2027-01-02' } } },
  { id: 'E', musteri: 'E', m2: 3, teslim: '', plan: {} }, { id: 'F', musteri: 'F', m2: 3, teslim: '', plan: {} }];
let plan = H5.kapasitePlani(isler, null, pzt, 24);
let bitmis = { E: { parcalar: [{ kod: 'E-001', bant: '1U' }], durumlar: { 'E-001': { a: 'kesildi' } } } };
let g = H.gununIsleri(plan, id => bitmis[id] || null, 'kesim', id => id !== 'F');
t('Bugün: gecikmiş iş önde, günü gelen işler', g.bugun.map(x => x.id).join() === 'D,A' && g.bugun[0].gecikti, g);
t('Sırada: ileri tarihli, bloke iş en sonda', g.sonra.map(x => x.id).join() === 'B,C', g.sonra);
t('Biten sayılır; atölyede olmayan iş listelenmez', g.biten === 1, g);
g = H.gununIsleri(plan, id => bitmis[id] || null, 'bantlama', () => true);
t('Önceki istasyondan parçası gelen iş bugüne çıkar', g.bugun.some(x => x.id === 'E'), g);
t('Pazar günü sıradaki iş günü gösterilir', H.gununIsleri(H5.kapasitePlani(isler, null, new Date(2027, 0, 3), 24), () => null, 'kesim', () => true).gun === '2027-01-04');

let m = H.bildirimMetni({ istasyon: 'Kesim', neden: 'Menteşe', adet: 2, parca: P(1), not: ' sol ' });
t('Bildirim metni', m === '[Atölye · Kesim] Menteşe × 2 · Parça S1-001 Parça 1 (100×200 mm) · sol', m);
t('Bildirim metni 600 karakteri aşmaz', H.bildirimMetni({ istasyon: 'Kesim', neden: 'x', not: 'a'.repeat(900) }).length === 600);
console.log(`${gecen} kontrol geçti, ${kalan} kaldı.`); process.exit(kalan ? 1 : 0);
