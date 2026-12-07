// V5 Firestore güvenlik kuralları testi (Firebase emülatörü). Eski 119 ve V4 133 test ayrı dosyalarda korunur.
// Çalıştırma: firebase emulators:exec --only firestore --project demo-dm "node tests/firestore-kurallar-v5.test.js"
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const fs = require('fs');
const path = require('path');
const { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, addDoc, serverTimestamp, writeBatch, Timestamp, deleteField } = require('firebase/firestore');

let gecen = 0, kalan = 0;
async function t(ad, fn) {
  try { await fn(); gecen++; console.log('  ✓ ' + ad); }
  catch (e) { kalan++; console.log('  ✗ ' + ad + '\n     ' + (e && e.message || e)); }
}
const A1 = 'AbCdEfGhJkLmNpQrStUvWxYz23456789', A2 = 'ZzYyXxWwVvUuTtSsRrQqPpNnMmKk2345';

(async () => {
  const env = await initializeTestEnvironment({
    projectId: 'demo-dm-v5',
    firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'docs', 'firestore.rules'), 'utf8'), host: '127.0.0.1', port: 8085 }
  });
  const KULLANICILAR = { 'yonetici@x.com': 'yonetici', 'ortak@x.com': 'ortak', 'personel@x.com': 'personel', 'atolye@x.com': 'atolye', 'izleyici@x.com': 'izleyici' };
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    for (const [e, r] of Object.entries(KULLANICILAR)) await setDoc(doc(db, 'kullanicilar', e), { ad: r, rol: r, aktif: true });
    await setDoc(doc(db, 'ayarlar_gizli', 'fiyat_kurali'), { hedefKar: 30, minKar: 20, fireYuzde: 5, beklenmeyenYuzde: 3, surum: 1, guncelleyen: 'yonetici@x.com' });
    await setDoc(doc(db, 'ortak_teklifler', 'T1'), { musteri: 'Teklif Müşteri', durum: 'Teklif Verildi', toplamNum: 100000, odemeler: [] });
    await setDoc(doc(db, 'ortak_teklifler', 'T2'), { musteri: 'Onaylı Teklif', durum: 'Müşteri Onayı Bekleniyor', toplamNum: 50000, odemeler: [] });
    await setDoc(doc(db, 'ortak_teklifler', 'T3'), { musteri: 'Eski Kesin', durum: 'Onaylandı / İmalatta', toplamNum: 80000, odemeler: [{ tutar: 30000, tarih: '1.12.2026' }] });
    await setDoc(doc(db, 'ortak_teklifler', 'T4'), { musteri: 'Atölye Teklif', durum: 'Teklif Verildi', toplamNum: 40000, odemeler: [] });
    await setDoc(doc(db, 'fiyat_onaylari', 'T2'), { siparisId: 'T2', satisFiyat: 50000, durum: 'uygun', onaylayan: 'ortak@x.com', no: 1, kuralSurum: 1 });
    await setDoc(doc(db, 'fiyat_onay_maliyet', 'T2'), { siparisId: 'T2', maliyet: 30000, minFiyat: 37500, kuralSurum: 1 });
    await setDoc(doc(db, 'teklif_alternatifleri', 'ALT1'), { siparisId: 'T1', ad: 'Standart mutfak', paket: 'Standart', satisFiyat: 100000 });
    await setDoc(doc(db, 'alternatif_maliyet', 'ALT1'), { maliyet: 70000, not: 'iç not' });
    await setDoc(doc(db, 'teklif_sunumlari', A1), { musteriAdi: 'Ali', baslik: 'Mutfak', aktif: true, alternatifler: [{ id: 'ALT1', ad: 'Standart', paket: 'Standart', satisFiyat: 100000, ozellik: { kapak: 'Lake' } }, { id: 'ALT2', ad: 'Premium', paket: 'Premium', satisFiyat: 140000 }] });
    await setDoc(doc(db, 'teklif_sunumlari', A2), { musteriAdi: 'Veli', baslik: 'Gardırop', aktif: false, alternatifler: [{ id: 'ALT9', ad: 'Ekonomik', paket: 'Ekonomik', satisFiyat: 1 }] });
    await setDoc(doc(db, 'malzeme_katalogu', 'K1'), { kategori: 'kapakRengi', ad: 'Antrasit lake', kod: 'L-202', gorsel: 'assets/projeler/a.jpg', aktif: true });
    await setDoc(doc(db, 'malzeme_secimleri', 'T3'), { siparisId: 'T3', secimler: [{ kategori: 'kapakRengi', katalogId: 'K1', durum: 'secildi' }] });
    await setDoc(doc(db, 'secim_sayfalari', A1), { musteriAdi: 'Ali', baslik: 'Seçimler', secimler: [{ kategori: 'kapakRengi', ad: 'Antrasit lake', durum: 'secildi' }], aktif: true });
    await setDoc(doc(db, 'saha_is_emirleri', 'T3'), { siparisId: 'T3', durum: 'hazirlaniyor', kontrol: {} });
    await setDoc(doc(db, 'saha_bildirimleri', 'B1'), { siparisId: 'T3', tur: 'eksik', aciklama: 'Kulp eksik', durum: 'acik', kaydeden: 'atolye@x.com' });
    await setDoc(doc(db, 'parca_takip', 'T3'), { siparisId: 'T3', parcalar: [{ kod: 'T3-001', ad: 'Yan' }, { kod: 'T3-002', ad: 'Raf' }], durumlar: { 'T3-002': { a: 'kesildi', k: 'atolye@x.com' } } });
    await setDoc(doc(db, 'uretim_hatalari', 'H0'), { siparisId: 'T3', kategori: 'Malzeme kusuru', asama: 'kesim', tarih: '2026-11-01', aciklama: 'Eski kayıt', durum: 'acik', kaydeden: 'atolye@x.com', zaman: new Date() });
    await setDoc(doc(db, 'kapasite_plan', 'T3'), { siparisId: 'T3', sureler: { kesim: 100 }, gunler: {}, blokaj: '' });
    await setDoc(doc(db, 'nakit_plan', 'N1'), { tur: 'gider', tutar: 5000, tarih: '2026-12-20', aciklama: 'Kira' });
  });
  const db = e => e ? env.authenticatedContext(e.replace(/\W/g, '_'), { email: e }).firestore() : env.unauthenticatedContext().firestore();
  const misafir = db(null), yon = db('yonetici@x.com'), ort = db('ortak@x.com'), per = db('personel@x.com'), ato = db('atolye@x.com'), izl = db('izleyici@x.com');
  const st = serverTimestamp;

  // ------------------------------------------------------------------ 1
  console.log('V5-1: fiyat kuralı ve minimum kâr');
  const kural = (c, surum, x) => { const b = writeBatch(c); const v = Object.assign({ hedefKar: 32, minKar: 18, fireYuzde: 5, beklenmeyenYuzde: 3, surum, guncelleyen: c === yon ? 'yonetici@x.com' : 'ortak@x.com', guncelleme: st() }, x || {});
    b.set(doc(c, 'ayarlar_gizli', 'fiyat_kurali'), v); b.set(doc(c, 'fiyat_kurali_gecmis', 'v' + surum), Object.assign({}, v)); return b.commit(); };
  await t('personel fiyat kuralını okuyamaz', () => assertFails(getDoc(doc(per, 'ayarlar_gizli', 'fiyat_kurali'))));
  await t('atölye fiyat kuralını okuyamaz', () => assertFails(getDoc(doc(ato, 'ayarlar_gizli', 'fiyat_kurali'))));
  await t('personel fiyat kuralını değiştiremez', () => assertFails(kural(per, 2)));
  await t('ortak kuralı yeni sürümle kaydeder (geçmişe yazılır)', () => assertSucceeds(kural(ort, 2)));
  await t('sürüm atlanamaz', () => assertFails(kural(ort, 5)));
  await t('minimum kâr hedeften büyük olamaz', () => assertFails(kural(ort, 3, { minKar: 40, hedefKar: 30 })));
  await t('negatif oran reddedilir', () => assertFails(kural(ort, 3, { fireYuzde: -1 })));
  await t('geçmiş kaydı olmadan kural değişmez', () => assertFails(setDoc(doc(ort, 'ayarlar_gizli', 'fiyat_kurali'), { hedefKar: 30, minKar: 18, fireYuzde: 5, beklenmeyenYuzde: 3, surum: 3, guncelleyen: 'ortak@x.com', guncelleme: st() })));
  await t('kural geçmişi değiştirilemez', () => assertFails(updateDoc(doc(ort, 'fiyat_kurali_gecmis', 'v2'), { minKar: 1 })));
  await t('kural geçmişi silinemez', () => assertFails(deleteDoc(doc(yon, 'fiyat_kurali_gecmis', 'v2'))));
  await t('personel kural geçmişini okuyamaz', () => assertFails(getDoc(doc(per, 'fiyat_kurali_gecmis', 'v2'))));
  // kural artık sürüm 2, minKar 18
  const onay = (c, sid, x, m, no) => {
    const b = writeBatch(c); const e = c === yon ? 'yonetici@x.com' : (c === ort ? 'ortak@x.com' : 'personel@x.com');
    const mal = Object.assign({ siparisId: sid, bilesenler: { levha: 60000 }, maliyet: 70000, minFiyat: 85366, hedefFiyat: 102942, minKar: 18, hedefKar: 32, kuralSurum: 2, guncelleyen: e, zaman: st() }, m || {});
    const o = Object.assign({ siparisId: sid, satisFiyat: 100000, durum: 'uygun', onaylayan: e, zaman: st(), kuralSurum: 2, no: no || 1 }, x || {});
    b.set(doc(c, 'fiyat_onay_maliyet', sid), mal); b.set(doc(c, 'fiyat_onaylari', sid), o);
    b.set(doc(c, 'fiyat_onay_gecmisi', sid + '_' + (no || 1)), Object.assign({}, o, { maliyet: mal.maliyet, minFiyat: mal.minFiyat }));
    return b.commit();
  };
  await t('personel fiyat onayı veremez', () => assertFails(onay(per, 'T1')));
  await t('min. fiyat kâr kuralından düşük hesaplanamaz', () => assertFails(onay(ort, 'T1', {}, { minFiyat: 70000 })));
  await t('eski kural sürümüyle onay verilemez', () => assertFails(onay(ort, 'T1', { kuralSurum: 1 }, { kuralSurum: 1 })));
  await t('minimum kâr kuralla aynı olmalı', () => assertFails(onay(ort, 'T1', {}, { minKar: 5, minFiyat: 73685 })));
  await t('minimum altı fiyat "uygun" diye onaylanamaz', () => assertFails(onay(ort, 'T1', { satisFiyat: 80000 })));
  await t('gerekçesiz istisna verilemez', () => assertFails(onay(ort, 'T1', { satisFiyat: 80000, durum: 'istisna', gerekce: 'kısa' })));
  await t('başkası adına onay verilemez', () => assertFails(onay(ort, 'T1', { onaylayan: 'yonetici@x.com' })));
  await t('geçmiş kaydı olmadan onay verilemez', async () => { const b = writeBatch(ort);
    b.set(doc(ort, 'fiyat_onay_maliyet', 'T1'), { siparisId: 'T1', bilesenler: {}, maliyet: 70000, minFiyat: 85366, minKar: 18, kuralSurum: 2, guncelleyen: 'ortak@x.com', zaman: st() });
    b.set(doc(ort, 'fiyat_onaylari', 'T1'), { siparisId: 'T1', satisFiyat: 100000, durum: 'uygun', onaylayan: 'ortak@x.com', zaman: st(), kuralSurum: 2, no: 1 }); return assertFails(b.commit()); });
  await t('ortak uygun fiyatı onaylar', () => assertSucceeds(onay(ort, 'T1')));
  await t('aynı onay numarası tekrar yazılamaz', () => assertFails(onay(ort, 'T1', {}, {}, 1)));
  await t('yönetici gerekçeli istisna verir (no 2)', () => assertSucceeds(onay(yon, 'T1', { satisFiyat: 80000, durum: 'istisna', gerekce: 'Referans müşteri, sezon sonu indirimi' }, {}, 2)));
  await t('onay geçmişi değiştirilemez', () => assertFails(updateDoc(doc(yon, 'fiyat_onay_gecmisi', 'T1_1'), { satisFiyat: 1 })));
  await t('onay silinemez', () => assertFails(deleteDoc(doc(yon, 'fiyat_onaylari', 'T1'))));
  await t('personel onayı okur (maliyetsiz)', () => assertSucceeds(getDoc(doc(per, 'fiyat_onaylari', 'T1'))));
  await t('personel onay maliyetini okuyamaz', () => assertFails(getDoc(doc(per, 'fiyat_onay_maliyet', 'T1'))));
  await t('atölye onay maliyetini okuyamaz', () => assertFails(getDoc(doc(ato, 'fiyat_onay_maliyet', 'T1'))));
  await t('müşteri onayı okuyamaz', () => assertFails(getDoc(doc(misafir, 'fiyat_onaylari', 'T1'))));
  await t('müşteri onay maliyetini okuyamaz', () => assertFails(getDoc(doc(misafir, 'fiyat_onay_maliyet', 'T1'))));
  await t('izleyici onay maliyetini okuyamaz', () => assertFails(getDoc(doc(izl, 'fiyat_onay_maliyet', 'T1'))));
  console.log('V5-1: sipariş fiyat kapısı');
  await t('personel onaysız teklifi kesin siparişe geçiremez', () => assertFails(updateDoc(doc(per, 'ortak_teklifler', 'T4'), { durum: 'Kaparo Alındı' })));
  await t('atölye onaysız teklifi kesin siparişe geçiremez', () => assertFails(updateDoc(doc(ato, 'ortak_teklifler', 'T4'), { durum: 'Onaylandı / İmalatta' })));
  await t('personel onaylı fiyattan farklı tutarla geçiremez', () => assertFails(updateDoc(doc(per, 'ortak_teklifler', 'T2'), { durum: 'Kaparo Alındı', toplamNum: 40000 })));
  await t('personel onaylı teklifi kesin siparişe geçirir', () => assertSucceeds(updateDoc(doc(per, 'ortak_teklifler', 'T2'), { durum: 'Kaparo Alındı' })));
  await t('personel kesin siparişte fiyatı onaysız düşüremez', () => assertFails(updateDoc(doc(per, 'ortak_teklifler', 'T3'), { toplamNum: 60000 })));
  await t('personel kesin siparişe ek iş tutarı ekler (artış)', () => assertSucceeds(updateDoc(doc(per, 'ortak_teklifler', 'T3'), { toplamNum: 85000 })));
  await t('personel teklif evresinde fiyatı düzenler', () => assertSucceeds(updateDoc(doc(per, 'ortak_teklifler', 'T4'), { toplamNum: 38000 })));
  await t('personel onaysız kesin sipariş açamaz', () => assertFails(setDoc(doc(per, 'ortak_teklifler', 'T9'), { musteri: 'X', durum: 'Kaparo Alındı', toplamNum: 1000, odemeler: [] })));
  await t('personel teklif evresinde sipariş açar', () => assertSucceeds(setDoc(doc(per, 'ortak_teklifler', 'T8'), { musteri: 'X', durum: 'Teklif Verildi', toplamNum: 1000, odemeler: [] })));
  await t('yönetici aşamayı değiştirir (yetkili)', () => assertSucceeds(updateDoc(doc(yon, 'ortak_teklifler', 'T4'), { durum: 'Kaparo Alındı' })));
  await t('personel siparişi iptal işaretleyemez', () => assertFails(updateDoc(doc(per, 'ortak_teklifler', 'T3'), { iptal: { neden: 'x' } })));
  await t('ortak siparişi iptal işaretler', () => assertSucceeds(updateDoc(doc(ort, 'ortak_teklifler', 'T8'), { iptal: { neden: 'Müşteri vazgeçti', kim: 'ortak@x.com' } })));
  await t('atölye fiyatı değiştiremez', () => assertFails(updateDoc(doc(ato, 'ortak_teklifler', 'T3'), { toplamNum: 1 })));
  await t('izleyici veri değiştiremez', () => assertFails(updateDoc(doc(izl, 'ortak_teklifler', 'T3'), { durum: 'Tamamlandı' })));

  // ------------------------------------------------------------------ 2
  console.log('V5-2: alternatifli teklif');
  const alt = x => Object.assign({ siparisId: 'T1', ad: 'Premium mutfak', paket: 'Premium', kapak: 'Akrilik', satisFiyat: 140000, aciklama: 'Blum ray', olusturan: 'personel@x.com' }, x || {});
  await t('personel alternatif ekler', () => assertSucceeds(setDoc(doc(per, 'teklif_alternatifleri', 'ALT2'), alt())));
  await t('alternatife maliyet alanı yazılamaz', () => assertFails(setDoc(doc(per, 'teklif_alternatifleri', 'ALT3'), alt({ maliyet: 90000 }))));
  await t('alternatife kâr alanı yazılamaz', () => assertFails(setDoc(doc(per, 'teklif_alternatifleri', 'ALT3'), alt({ kar: 1 }))));
  await t('tanımsız paket reddedilir', () => assertFails(setDoc(doc(per, 'teklif_alternatifleri', 'ALT3'), alt({ paket: 'Lüks' }))));
  await t('negatif fiyat reddedilir', () => assertFails(setDoc(doc(per, 'teklif_alternatifleri', 'ALT3'), alt({ satisFiyat: -5 }))));
  await t('atölye alternatif yazamaz', () => assertFails(setDoc(doc(ato, 'teklif_alternatifleri', 'ALT3'), alt())));
  await t('izleyici alternatifleri okuyamaz', () => assertFails(getDocs(collection(izl, 'teklif_alternatifleri'))));
  await t('personel alternatif maliyetini okuyamaz', () => assertFails(getDoc(doc(per, 'alternatif_maliyet', 'ALT1'))));
  await t('ortak alternatif maliyetini yazar', () => assertSucceeds(setDoc(doc(ort, 'alternatif_maliyet', 'ALT2'), { maliyet: 95000 })));
  const sun = x => Object.assign({ musteriAdi: 'Ali', baslik: 'Mutfak seçenekleri', aktif: true, alternatifler: [{ id: 'ALT1', ad: 'Standart', paket: 'Standart', satisFiyat: 100000, ozellik: { kapak: 'Lake' } }] }, x || {});
  await t('personel müşteri sunumu oluşturur', () => assertSucceeds(setDoc(doc(per, 'teklif_sunumlari', 'Qw3rTy7uIoPaSdFgHjKlZxCvBnM45678'), sun())));
  await t('sunuma maliyet sızamaz (paket alanı)', () => assertFails(setDoc(doc(per, 'teklif_sunumlari', 'Qw3rTy7uIoPaSdFgHjKlZxCvBnM45679'), sun({ alternatifler: [{ id: 'A', ad: 'x', paket: 'Standart', satisFiyat: 1, maliyet: 5 }] }))));
  await t('sunuma kâr sızamaz (6. paket de denetlenir)', () => assertFails(setDoc(doc(per, 'teklif_sunumlari', 'Qw3rTy7uIoPaSdFgHjKlZxCvBnM4567A'), sun({ alternatifler: [1, 2, 3, 4, 5].map(i => ({ id: 'A' + i, ad: 'x', paket: 'Standart', satisFiyat: 1 })).concat([{ id: 'A6', ad: 'x', paket: 'Standart', satisFiyat: 1, kar: 9 }]) }))));
  await t('sunuma iç not alanı eklenemez', () => assertFails(setDoc(doc(per, 'teklif_sunumlari', 'Qw3rTy7uIoPaSdFgHjKlZxCvBnM4567B'), sun({ icNot: 'pazarlık payı var' }))));
  await t('özellik içine maliyet gizlenemez', () => assertFails(setDoc(doc(per, 'teklif_sunumlari', 'Qw3rTy7uIoPaSdFgHjKlZxCvBnM4567C'), sun({ alternatifler: [{ id: 'A', ad: 'x', paket: 'Standart', satisFiyat: 1, ozellik: { maliyet: '5' } }] }))));
  await t('kısa (tahmin edilebilir) anahtar kabul edilmez', () => assertFails(setDoc(doc(per, 'teklif_sunumlari', 'abc123'), sun())));
  await t('müşteri anahtarla sunumu görür', () => assertSucceeds(getDoc(doc(misafir, 'teklif_sunumlari', A1))));
  await t('müşteri sunumları listeleyemez', () => assertFails(getDocs(collection(misafir, 'teklif_sunumlari'))));
  await t('müşteri sunumu değiştiremez', () => assertFails(updateDoc(doc(misafir, 'teklif_sunumlari', A1), { aktif: false })));
  await t('müşteri alternatif listesini okuyamaz', () => assertFails(getDocs(collection(misafir, 'teklif_alternatifleri'))));
  const sec = x => Object.assign({ altId: 'ALT2', ad: 'Ali Yılmaz', not: 'Bu olsun', zaman: st() }, x || {});
  await t('müşteri sunumda olmayan paketi seçemez', () => assertFails(setDoc(doc(misafir, 'sunum_secimleri', A1), sec({ altId: 'ALT7' }))));
  await t('müşteri pasif sunumda seçim yapamaz', () => assertFails(setDoc(doc(misafir, 'sunum_secimleri', A2), sec({ altId: 'ALT9' }))));
  await t('müşteri sahte zamanla seçemez', () => assertFails(setDoc(doc(misafir, 'sunum_secimleri', A1), sec({ zaman: Timestamp.fromMillis(0) }))));
  await t('müşteri seçime fiyat ekleyemez', () => assertFails(setDoc(doc(misafir, 'sunum_secimleri', A1), sec({ satisFiyat: 1 }))));
  await t('müşteri paketi seçer', () => assertSucceeds(setDoc(doc(misafir, 'sunum_secimleri', A1), sec())));
  await t('seçim sonradan değiştirilemez (mükerrer yok)', () => assertFails(setDoc(doc(misafir, 'sunum_secimleri', A1), sec({ altId: 'ALT1' }))));
  await t('olmayan sunuma seçim yazılamaz', () => assertFails(setDoc(doc(misafir, 'sunum_secimleri', 'YokYokYokYokYokYokYokYokYok12345'), sec())));
  await t('müşteri seçimleri listeleyemez', () => assertFails(getDocs(collection(misafir, 'sunum_secimleri'))));
  const sur = c => setDoc(doc(c, 'teklif_surumleri', 'SR' + Math.random().toString(36).slice(2)), { siparisId: 'T1', tur: 'siparis', olusturan: 'personel@x.com', zaman: st(), alternatif: { id: 'ALT2' } });
  await t('personel teklif sürümü kaydeder', () => assertSucceeds(sur(per)));
  await t('teklif sürümü değiştirilemez', async () => { await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'teklif_surumleri', 'SRX'), { siparisId: 'T1', tur: 'sunum' })); return assertFails(updateDoc(doc(per, 'teklif_surumleri', 'SRX'), { tur: 'siparis' })); });
  await t('teklif sürümü silinemez', () => assertFails(deleteDoc(doc(yon, 'teklif_surumleri', 'SRX'))));

  // ------------------------------------------------------------------ 3
  console.log('V5-3: fire ve yeniden işleme');
  const hk = x => Object.assign({ siparisId: 'T3', kategori: 'Nakliye hasarı', neden: 'Taşıma / paketleme', asama: 'sevkiyat', tarih: '2026-12-07', aciklama: 'Kapak çizildi', ekIscilikDk: 40, durum: 'acik', kaydeden: 'atolye@x.com', zaman: st() }, x || {});
  await t('atölye "Nakliye hasarı" kaydı ekler', () => assertSucceeds(setDoc(doc(ato, 'uretim_hatalari', 'H5'), hk())));
  await t('"Yanlış malzeme" ve "Diğer" türleri geçerli', async () => { await assertSucceeds(setDoc(doc(ato, 'uretim_hatalari', 'H6'), hk({ kategori: 'Yanlış malzeme' }))); return assertSucceeds(setDoc(doc(ato, 'uretim_hatalari', 'H7'), hk({ kategori: 'Diğer' }))); });
  await t('tanımsız neden reddedilir', () => assertFails(setDoc(doc(ato, 'uretim_hatalari', 'H8'), hk({ neden: 'Ahmet yaptı' }))));
  await t('eski türdeki kayıt güncellenebilir (geriye uyum)', () => assertSucceeds(updateDoc(doc(ato, 'uretim_hatalari', 'H0'), { durum: 'cozuldu', cozum: 'Değişti' })));
  await t('güncellemede tür tanımsız yapılamaz', () => assertFails(updateDoc(doc(ato, 'uretim_hatalari', 'H5'), { kategori: 'Uydurma' })));
  await t('izleyici hata kaydı yazamaz', () => assertFails(setDoc(doc(izl, 'uretim_hatalari', 'H9'), hk({ kaydeden: 'izleyici@x.com' }))));
  await t('personel hata maliyetini okuyamaz', () => assertFails(getDoc(doc(per, 'hata_maliyet', 'H5'))));

  // ------------------------------------------------------------------ 4
  console.log('V5-4: malzeme seçim panosu');
  const kat = x => Object.assign({ kategori: 'kulp', ad: 'Siyah gömme kulp', kod: 'K-12', gorsel: 'assets/projeler/b.jpg', aktif: true }, x || {});
  await t('personel kataloğa ürün ekler', () => assertSucceeds(setDoc(doc(per, 'malzeme_katalogu', 'K2'), kat())));
  await t('katalogda fiyat alanı olamaz', () => assertFails(setDoc(doc(per, 'malzeme_katalogu', 'K3'), kat({ alisFiyati: 50 }))));
  await t('tanımsız kategori reddedilir', () => assertFails(setDoc(doc(per, 'malzeme_katalogu', 'K3'), kat({ kategori: 'mutfakRobotu' }))));
  await t('atölye kataloğu okur, yazamaz', async () => { await assertSucceeds(getDocs(collection(ato, 'malzeme_katalogu'))); return assertFails(setDoc(doc(ato, 'malzeme_katalogu', 'K4'), kat())); });
  await t('müşteri kataloğu listeleyemez', () => assertFails(getDocs(collection(misafir, 'malzeme_katalogu'))));
  const sl = [{ kategori: 'kapakRengi', katalogId: 'K1', durum: 'secildi' }, { kategori: 'kulp', katalogId: 'K2', durum: 'beklemede' }];
  await t('personel seçim listesini günceller', () => assertSucceeds(updateDoc(doc(per, 'malzeme_secimleri', 'T3'), { secimler: sl, guncelleyen: 'personel@x.com' })));
  await t('personel seçimleri onaylayamaz', () => assertFails(updateDoc(doc(per, 'malzeme_secimleri', 'T3'), { onay: { onaylayan: 'personel@x.com', zaman: st() } })));
  await t('onaysız üretime aktarılamaz', () => assertFails(updateDoc(doc(per, 'malzeme_secimleri', 'T3'), { uretimeAktarim: { kim: 'personel@x.com' } })));
  await t('ortak başkası adına onaylayamaz', () => assertFails(updateDoc(doc(ort, 'malzeme_secimleri', 'T3'), { onay: { onaylayan: 'yonetici@x.com', zaman: st() } })));
  await t('ortak seçimleri onaylar', () => assertSucceeds(updateDoc(doc(ort, 'malzeme_secimleri', 'T3'), { onay: { onaylayan: 'ortak@x.com', zaman: st() } })));
  await t('onaylı listede seçim onay kaldırılmadan değişemez', () => assertFails(updateDoc(doc(per, 'malzeme_secimleri', 'T3'), { secimler: sl.slice(0, 1) })));
  await t('onaylı liste üretime aktarılır', () => assertSucceeds(updateDoc(doc(per, 'malzeme_secimleri', 'T3'), { uretimeAktarim: { kim: 'personel@x.com', tarih: '2026-12-07' } })));
  await t('seçim değişince onay kaldırılır (izinli)', () => assertSucceeds(updateDoc(doc(per, 'malzeme_secimleri', 'T3'), { secimler: sl.slice(0, 1), onay: deleteField(), uretimeAktarim: deleteField() })));
  await t('seçim listesine fiyat alanı eklenemez', () => assertFails(updateDoc(doc(per, 'malzeme_secimleri', 'T3'), { maliyet: 5 })));
  await t('izleyici seçimleri okur, yazamaz', async () => { await assertSucceeds(getDoc(doc(izl, 'malzeme_secimleri', 'T3'))); return assertFails(updateDoc(doc(izl, 'malzeme_secimleri', 'T3'), { secimler: [] })); });
  await t('seçim geçmişi eklenir, değiştirilemez', async () => { await assertSucceeds(setDoc(doc(per, 'secim_gecmisi', 'G1'), { siparisId: 'T3', kullanici: 'personel@x.com', zaman: st(), islem: 'güncelle' })); return assertFails(updateDoc(doc(per, 'secim_gecmisi', 'G1'), { islem: 'x' })); });
  await t('müşteri seçim sayfasını anahtarla görür', () => assertSucceeds(getDoc(doc(misafir, 'secim_sayfalari', A1))));
  await t('müşteri seçim sayfalarını listeleyemez', () => assertFails(getDocs(collection(misafir, 'secim_sayfalari'))));
  await t('müşteri seçim sayfasına yazamaz', () => assertFails(updateDoc(doc(misafir, 'secim_sayfalari', A1), { onayli: true })));
  await t('müşteri iç seçim listesini okuyamaz', () => assertFails(getDoc(doc(misafir, 'malzeme_secimleri', 'T3'))));
  await t('seçim sayfasına özel not alanı eklenemez', () => assertFails(setDoc(doc(per, 'secim_sayfalari', 'Pp2Qq3Rr4Ss5Tt6Uu7Vv8Ww9Xx2Yy3Zz'), { musteriAdi: 'A', secimler: [], aktif: true, icNot: 'x' })));

  // ------------------------------------------------------------------ 5
  console.log('V5-5: montaj saha iş emri');
  const kontrol = n => Object.fromEntries(['yukleme', 'parcalar', 'aksesuar', 'montaj', 'ayar', 'temizlik', 'eksikler', 'teslim'].slice(0, n).map(k => [k, { ok: true, k: 'atolye@x.com' }]));
  await t('atölye iş emrini günceller', () => assertSucceeds(updateDoc(doc(ato, 'saha_is_emirleri', 'T3'), { urunler: [{ oda: 'Mutfak', urun: 'Alt dolap' }], sorumlu: 'Usta Ali' })));
  await t('araç yüklenmeden "yüklendi" yapılamaz', () => assertFails(updateDoc(doc(ato, 'saha_is_emirleri', 'T3'), { durum: 'yuklendi' })));
  await t('yükleme kontrolüyle "yüklendi" olur', () => assertSucceeds(updateDoc(doc(ato, 'saha_is_emirleri', 'T3'), { durum: 'yuklendi', kontrol: kontrol(1) })));
  await t('kontroller eksikken "tamamlandı" yapılamaz', () => assertFails(updateDoc(doc(ato, 'saha_is_emirleri', 'T3'), { durum: 'tamamlandi', kontrol: kontrol(7) })));
  await t('atölye durumu geri alamaz', () => assertFails(updateDoc(doc(ato, 'saha_is_emirleri', 'T3'), { durum: 'hazirlaniyor' })));
  await t('8 kontrol tamamsa "tamamlandı" olur', () => assertSucceeds(updateDoc(doc(ato, 'saha_is_emirleri', 'T3'), { durum: 'tamamlandi', kontrol: kontrol(8) })));
  await t('yönetici durumu düzeltebilir', () => assertSucceeds(updateDoc(doc(yon, 'saha_is_emirleri', 'T3'), { durum: 'sahada' })));
  await t('iş emrine fiyat alanı eklenemez', () => assertFails(updateDoc(doc(ato, 'saha_is_emirleri', 'T3'), { toplamNum: 5 })));
  await t('izleyici iş emrini okur, yazamaz', async () => { await assertSucceeds(getDoc(doc(izl, 'saha_is_emirleri', 'T3'))); return assertFails(updateDoc(doc(izl, 'saha_is_emirleri', 'T3'), { sorumlu: 'x' })); });
  await t('müşteri iş emrini okuyamaz', () => assertFails(getDoc(doc(misafir, 'saha_is_emirleri', 'T3'))));
  const bil = x => Object.assign({ siparisId: 'T3', tur: 'hasar', aciklama: 'Tezgah köşesi kırık', fotoLink: 'https://drive.google.com/x', durum: 'acik', kaydeden: 'atolye@x.com', zaman: st() }, x || {});
  await t('atölye hasar bildirir', () => assertSucceeds(setDoc(doc(ato, 'saha_bildirimleri', 'B2'), bil())));
  await t('başkası adına bildirim yapılamaz', () => assertFails(setDoc(doc(ato, 'saha_bildirimleri', 'B3'), bil({ kaydeden: 'yonetici@x.com' }))));
  await t('tanımsız bildirim türü reddedilir', () => assertFails(setDoc(doc(ato, 'saha_bildirimleri', 'B3'), bil({ tur: 'şikayet' }))));
  await t('bildirim çözülür (kim ve ne zaman)', () => assertSucceeds(updateDoc(doc(ato, 'saha_bildirimleri', 'B1'), { durum: 'cozuldu', cozum: 'Kulp götürüldü', cozen: 'atolye@x.com', cozumZamani: st() })));
  await t('bildirim metni değiştirilemez', () => assertFails(updateDoc(doc(ato, 'saha_bildirimleri', 'B2'), { aciklama: 'yok' })));
  await t('bildirim silinemez', () => assertFails(deleteDoc(doc(yon, 'saha_bildirimleri', 'B2'))));

  // ------------------------------------------------------------------ 6
  console.log('V5-6: QR parça hareketleri');
  const okut = (c, e, kod, onceki, yeni, x) => { const b = writeBatch(c);
    b.update(doc(c, 'parca_takip', 'T3'), Object.assign({ ['durumlar.' + kod]: { a: yeni, t: 'x', k: e }, sonKod: kod }, x || {}));
    b.set(doc(c, 'parca_hareketleri', kod + '_' + yeni), { kod, siparisId: 'T3', onceki, yeni, kullanici: e, zaman: st() }); return b.commit(); };
  await t('atölye parçayı okutup ilerletir', () => assertSucceeds(okut(ato, 'atolye@x.com', 'T3-001', 'bekliyor', 'kesildi')));
  await t('aynı okutma ikinci kez kaydedilemez', () => assertFails(okut(ato, 'atolye@x.com', 'T3-001', 'bekliyor', 'kesildi')));
  await t('geri aşamaya okutulamaz', () => assertFails(okut(ato, 'atolye@x.com', 'T3-002', 'kesildi', 'bekliyor')));
  await t('önceki aşama yanlış yazılamaz', () => assertFails(okut(ato, 'atolye@x.com', 'T3-002', 'bantlandi', 'delindi')));
  await t('hareket kaydı olmadan aşama değişmez', () => assertFails(updateDoc(doc(ato, 'parca_takip', 'T3'), { 'durumlar.T3-002': { a: 'paket', k: 'atolye@x.com' }, sonKod: 'T3-002' })));
  await t('başkası adına okutulamaz', () => assertFails(okut(ato, 'personel@x.com', 'T3-002', 'kesildi', 'bant_bekliyor')));
  await t('tek okutmada iki parça değişemez', () => assertFails(okut(ato, 'atolye@x.com', 'T3-002', 'kesildi', 'bantlandi', { 'durumlar.T3-001': { a: 'paket', k: 'atolye@x.com' } })));
  await t('atölye toplu aşama yapamaz', () => assertFails(updateDoc(doc(ato, 'parca_takip', 'T3'), { durumlar: {} })));
  await t('personel ileri istasyona atlatır (kesildi→bantlandı)', () => assertSucceeds(okut(per, 'personel@x.com', 'T3-002', 'kesildi', 'bantlandi')));
  await t('izleyici okutamaz', () => assertFails(okut(izl, 'izleyici@x.com', 'T3-002', 'bantlandi', 'delindi')));
  await t('hareket kaydı değiştirilemez', () => assertFails(updateDoc(doc(ato, 'parca_hareketleri', 'T3-001_kesildi'), { yeni: 'paket' })));
  await t('hareket kaydı silinemez', () => assertFails(deleteDoc(doc(yon, 'parca_hareketleri', 'T3-001_kesildi'))));
  await t('ortak toplu düzeltme yapar', () => assertSucceeds(updateDoc(doc(ort, 'parca_takip', 'T3'), { 'durumlar.T3-001': { a: 'bekliyor', k: 'ortak@x.com' } })));
  await t('müşteri hareketleri okuyamaz', () => assertFails(getDocs(collection(misafir, 'parca_hareketleri'))));

  // ------------------------------------------------------------------ 7
  console.log('V5-7: kapasite planı');
  await t('personel işi başka güne taşır', () => assertSucceeds(updateDoc(doc(per, 'kapasite_plan', 'T3'), { gunler: { kesim: '2026-12-10' }, guncelleyen: 'personel@x.com' })));
  await t('personel süre tahminini değiştiremez', () => assertFails(updateDoc(doc(per, 'kapasite_plan', 'T3'), { sureler: { kesim: 5 } })));
  await t('personel yeni planda süre yazamaz', () => assertFails(setDoc(doc(per, 'kapasite_plan', 'T4'), { siparisId: 'T4', sureler: { kesim: 5 }, gunler: {} })));
  await t('yönetici süre tahminini düzenler', () => assertSucceeds(updateDoc(doc(yon, 'kapasite_plan', 'T3'), { sureler: { kesim: 140 } })));
  await t('tanımsız bloke nedeni reddedilir', () => assertFails(updateDoc(doc(per, 'kapasite_plan', 'T3'), { blokaj: 'canim istemedi' })));
  await t('malzeme bekliyor işaretlenir', () => assertSucceeds(updateDoc(doc(per, 'kapasite_plan', 'T3'), { blokaj: 'malzeme', blokajNot: 'Kapak gelmedi' })));
  await t('atölye planı okur, yazamaz', async () => { await assertSucceeds(getDoc(doc(ato, 'kapasite_plan', 'T3'))); return assertFails(updateDoc(doc(ato, 'kapasite_plan', 'T3'), { blokaj: '' })); });
  await t('personel kapasite ayarını değiştiremez', () => assertFails(setDoc(doc(per, 'ayarlar_ic', 'kapasite'), { gunlukDk: {} })));
  await t('ortak kapasite ayarını kaydeder', () => assertSucceeds(setDoc(doc(ort, 'ayarlar_ic', 'kapasite'), { gunlukDk: { kesim: 480 } })));

  // ------------------------------------------------------------------ 8
  console.log('V5-8: servis başvurusu (anonim yazma yok)');
  await t('müşteri servis kaydı açamaz', () => assertFails(addDoc(collection(misafir, 'servis_kayitlari'), { musteri: 'X', aciklama: 'Kapak düştü' })));
  await t('müşteri servis kayıtlarını okuyamaz', () => assertFails(getDocs(collection(misafir, 'servis_kayitlari'))));
  await t('personel WhatsApp başvurusundan kayıt açar', () => assertSucceeds(addDoc(collection(per, 'servis_kayitlari'), { musteri: 'X', telefon: '05001112233', kaynak: 'whatsapp', durum: 'yeni', oncelik: 'normal', olusturma: st() })));
  await t('servis kaydında tanımsız öncelik reddedilir', () => assertFails(addDoc(collection(per, 'servis_kayitlari'), { musteri: 'X', durum: 'yeni', oncelik: 'cok-acil' })));
  await t('servis kaydında tanımsız durum reddedilir', () => assertFails(addDoc(collection(per, 'servis_kayitlari'), { musteri: 'X', durum: 'silindi' })));
  await t('eski biçim servis kaydı (V2 alanları) hâlâ yazılır', () => assertSucceeds(addDoc(collection(ato, 'servis_kayitlari'), { musteri: 'X', tip: 'servis', durum: 'islemde', aciklama: 'Ray', sorumlu: 'Ali' })));
  await t('izleyici servis kaydı açamaz', () => assertFails(addDoc(collection(izl, 'servis_kayitlari'), { musteri: 'X' })));

  // ------------------------------------------------------------------ 9
  console.log('V5-9: proje sayfaları');
  const pr = x => Object.assign({ baslik: 'Nilüfer antrasit mutfak', ilce: 'Nilüfer', bolge: 'Nilüfer, Bursa', yayinda: true, izin: true, izinNotu: 'WhatsApp yazılı izin', sonra: ['assets/projeler/a.jpg'], fotoAltlar: ['Antrasit mutfak'] }, x || {});
  await t('personel hizmet bölgesiyle proje kaydeder', () => assertSucceeds(setDoc(doc(per, 'projeler', 'niluefer-antrasit-mutfak'), pr())));
  await t('izinsiz proje yayına alınamaz', () => assertFails(setDoc(doc(per, 'projeler', 'izinsiz-proje'), pr({ izin: false }))));
  await t('projeye müşteri adı / adres alanı eklenemez', () => assertFails(setDoc(doc(per, 'projeler', 'adresli-proje'), pr({ adres: 'Ata Cd. No 5' }))));
  await t('ziyaretçi yayındaki projeyi okur', () => assertSucceeds(getDoc(doc(misafir, 'projeler', 'niluefer-antrasit-mutfak'))));

  // ------------------------------------------------------------------ 10
  console.log('V5-10: nakit akışı tahmini');
  const np = x => Object.assign({ tur: 'odeme', tutar: 12000, tarih: '2026-12-21', aciklama: 'Levha tedarikçisi' }, x || {});
  await t('ortak planlı ödeme ekler', () => assertSucceeds(setDoc(doc(ort, 'nakit_plan', 'N2'), np())));
  await t('personel nakit planını okuyamaz', () => assertFails(getDocs(collection(per, 'nakit_plan'))));
  await t('personel nakit planı yazamaz', () => assertFails(setDoc(doc(per, 'nakit_plan', 'N3'), np())));
  await t('atölye nakit planını okuyamaz', () => assertFails(getDoc(doc(ato, 'nakit_plan', 'N1'))));
  await t('müşteri nakit planını okuyamaz', () => assertFails(getDoc(doc(misafir, 'nakit_plan', 'N1'))));
  await t('sıfır / negatif tutar reddedilir', () => assertFails(setDoc(doc(ort, 'nakit_plan', 'N3'), np({ tutar: 0 }))));
  await t('tanımsız tür reddedilir', () => assertFails(setDoc(doc(ort, 'nakit_plan', 'N3'), np({ tur: 'gelir' }))));
  await t('tarih biçimi zorunlu', () => assertFails(setDoc(doc(ort, 'nakit_plan', 'N3'), np({ tarih: '21.12.2026' }))));
  await t('personel başlangıç kasasını okuyamaz', () => assertFails(getDoc(doc(per, 'ayarlar_gizli', 'nakit'))));
  await t('ortak başlangıç kasasını yazar', () => assertSucceeds(setDoc(doc(ort, 'ayarlar_gizli', 'nakit'), { baslangicBakiye: 25000, tarih: '2026-12-07' })));
  await t('tahmin gerçek giderlere yazılmaz (personel gider okuyamaz)', () => assertFails(getDocs(collection(per, 'giderler'))));

  await env.cleanup();
  console.log(`\nV5 kuralları: ${gecen} test geçti, ${kalan} test kaldı.`);
  process.exit(kalan ? 1 : 0);
})();
