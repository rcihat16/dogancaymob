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
let d = H.istasyonDurumu(T(), 'teslim');
t('Teslim: bantsız parça dahil hepsi beklenir', d.toplam === 3 && d.hazir === 3 && d.biten === 0, d);
d = H.istasyonDurumu(T({ 1: 'bantlandi', 2: 'kesildi' }), 'montaj');
t('Montaj: yalnız gelen parça hazır', d.toplam === 3 && d.hazir === 1 && d.parcalar[1].bekledigi[0] === 'Parça teslim', d);
t('İleri aşamadaki parça gelmiş sayılır', H.istasyonDurumu(T({ 1: 'paket' }), 'teslim').biten === 1);

let o = H.okutma('S1-001', T(), 'teslim');
t('Okutma: ilerle ve hedef', o.tur === 'ilerle' && o.hedef === 'bantlandi', o);
t('Okutma: zaten', H.okutma('S1-001', T({ 1: 'delindi' }), 'teslim').tur === 'zaten' && H.okutma('S1-001', T({ 1: 'paket' }), 'paket').tur === 'zaten');
o = H.okutma('S1-001', T(), 'paket');
t('Okutma: atlanan istasyonlar', o.tur === 'atla' && o.atlanan.join() === 'Parça teslim,Montaj', o);
t('Okutma: yanlış iş / geçersiz / bulunamadı', H.okutma('S1-001', T(), 'teslim', 'S2').tur === 'yanlis_siparis' && H.okutma('abc', null, 'teslim').tur === 'gecersiz' && H.okutma('S9-001', null, 'teslim').tur === 'bulunamadi');
t('Numaradan kod', H.numaradanKod(T(), '2') === 'S1-002' && H.numaradanKod(T(), '003') === 'S1-003' && H.numaradanKod(T(), '9') === null);

// Dış kesim: iç istasyon katsayıları 0
const DIS = { dkM2: { kesim: 0, bantlama: 0, delik: 0, govde: 25, kapak: 10, paket: 6, saha: 45 } };
let pzt = new Date(2027, 0, 4);
const is = (id, ek) => Object.assign({ id, musteri: id, m2: 3, teslim: '2027-02-20', plan: {} }, ek);
let plan = H5.kapasitePlani([is('A'), is('B', { enErken: '2027-01-07' }), is('C', { plan: { blokaj: 'malzeme' } }), is('D'), is('E'), is('F', { enErken: '2027-01-10' })], DIS, pzt, 24);
const bul = id => plan.isler.find(x => x.id === id);
t('Plan: dış istasyon yerleşmez; montaj beklenen günden önce değil (pazar → pazartesi)', !bul('A').atama.kesim && bul('A').atama.govde === '2027-01-04' && bul('B').atama.govde === '2027-01-07' && bul('F').atama.govde === '2027-01-11', plan.isler);
const E = (beklenen, a) => ({ ebat: beklenen && { beklenen }, parcalar: [{ kod: 'X-001' }, { kod: 'X-002' }], durumlar: a ? Object.fromEntries(a.map((x, i) => ['X-00' + (i + 1), { a: x }])) : {} });
const kayit = { A: E('2027-01-04'), B: E('2027-01-07'), D: E('2027-01-02', ['bantlandi']), E: E('2027-01-03', ['bantlandi', 'bantlandi']) };
let g = H.gununIsleri(plan, id => kayit[id] || null, 'teslim', () => true);
t('Teslim bugün: geciken önde; sonrası sırada; biten sayılır', g.bugun.map(x => x.id).join() === 'D,A' && g.bugun[0].gecikti && g.sonra[0].id === 'B' && g.biten === 1, g);
g = H.gununIsleri(plan, id => kayit[id] || null, 'montaj', id => id !== 'F');
t('Montaj bugün: parçası gelenler; gelmeyen ve bloke sırada', g.bugun.map(x => x.id).sort().join() === 'D,E' && g.sonra.map(x => x.id).join() === 'A,B,C', g);

const B = (kod, tur) => ({ tur, aciklama: H.bildirimMetni({ istasyon: 'Parça teslim', neden: 'Parça yok', parca: { kod, ad: 'Yan', en: 1, boy: 2 } }) });
let tp = H.topluTeslim(T({ 1: 'bantlandi' }), [B('S1-002', 'eksik')]);
t('Hepsi geldi: gelmiş ve bildirilmiş parçalar hariç', tp.gelen.map(p => p.kod).join() === 'S1-003' && tp.haric.map(p => p.kod).join() === 'S1-002', tp);
let el = H.ebatListesi([P(1, '1U'), P(2, '1U'), P(3, '1U'), P(4, '0'), P(5, '1U')].map(p => Object.assign(p, { ad: 'Yan' })));
t('Ebat listesi: aynı ölçüler tek satır', el.length === 2 && el[0].adet === 4 && el[0].nolar === '1–3, 5' && el[1].nolar === '4', el);
t('Ebatlamacı mesajı', /- Eksik: Parça yok · Parça S1-002 Yan/.test(H.ebatMesaji('S1', [B('S1-002', 'eksik')])) && !/Atölye/.test(H.ebatMesaji('S1', [B('S1-002', 'eksik')])));

let m = H.bildirimMetni({ istasyon: 'Kesim', neden: 'Menteşe', adet: 2, parca: P(1), not: ' sol ' });
t('Bildirim metni', m === '[Atölye · Kesim] Menteşe × 2 · Parça S1-001 Parça 1 (100×200 mm) · sol', m);
t('Bildirim metni 600 karakteri aşmaz', H.bildirimMetni({ istasyon: 'Kesim', neden: 'x', not: 'a'.repeat(900) }).length === 600);
console.log(`${gecen} kontrol geçti, ${kalan} kaldı.`); process.exit(kalan ? 1 : 0);
