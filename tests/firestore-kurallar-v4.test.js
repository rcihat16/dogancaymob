// V4 Firestore güvenlik kuralları testi (Firebase emülatörü). Mevcut 119 test ayrı dosyada korunur.
// Çalıştırma: firebase emulators:exec --only firestore --project demo-dm "node tests/firestore-kurallar-v4.test.js"
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const fs = require('fs');
const path = require('path');
const { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, addDoc, query, where, serverTimestamp, writeBatch, arrayUnion } = require('firebase/firestore');

let gecen = 0, kalan = 0;
async function t(ad, fn) {
  try { await fn(); gecen++; console.log('  ✓ ' + ad); }
  catch (e) { kalan++; console.log('  ✗ ' + ad + '\n     ' + (e && e.message || e)); }
}

(async () => {
  const env = await initializeTestEnvironment({
    projectId: 'demo-dm-v4',
    firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'docs', 'firestore.rules'), 'utf8'), host: '127.0.0.1', port: 8085 }
  });
  const KULLANICILAR = { 'yonetici@x.com': 'yonetici', 'ortak@x.com': 'ortak', 'personel@x.com': 'personel', 'atolye@x.com': 'atolye', 'izleyici@x.com': 'izleyici', 'atolye2@x.com': 'atolye' };
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    for (const [e, r] of Object.entries(KULLANICILAR)) await setDoc(doc(db, 'kullanicilar', e), { ad: r, rol: r, aktif: true });
    await setDoc(doc(db, 'ortak_teklifler', 'S1'), { musteri: 'Ali', durum: 'Kaparo Alındı', toplamNum: 1000, odemeler: [], olcuOnay: { surum: 2, hash: 'a'.repeat(64) } });
    await setDoc(doc(db, 'is_ortaklari', 'MIMAB12'), { refKod: 'MIMAB12', firma: 'Mimarlık', tur: 'Mimar' });
    await setDoc(doc(db, 'adaylar', 'A1'), { ad: 'Aday', asama: 'Yeni kayıt' });
    await setDoc(doc(db, 'randevular', 'R1'), { ad: 'Müşteri', durum: 'talep', tarih: '2030-01-10', aralik: '09:00-11:00' });
    await setDoc(doc(db, 'randevular', 'R2'), { ad: 'Onaylı', durum: 'onaylandi', tarih: '2030-01-10', aralik: '09:00-11:00', onaylayan: 'yonetici@x.com' });
    await setDoc(doc(db, 'projeler', 'yayinda-proje'), { baslik: 'Yayında proje', yayinda: true, izin: true, izinNotu: 'yazılı', sonra: ['assets/a.jpg'] });
    await setDoc(doc(db, 'projeler', 'taslak-proje'), { baslik: 'Taslak proje', yayinda: false, izin: false, sonra: [] });
    await setDoc(doc(db, 'projeler_ic', 'yayinda-proje'), { siparisId: 'S1' });
    await setDoc(doc(db, 'olcu_surumleri', 'S1_s1'), { siparisId: 'S1', surum: 1, ozet: { olculer: [] }, hash: 'b'.repeat(64), yayinlayan: 'personel@x.com', zaman: new Date() });
    await setDoc(doc(db, 'olcu_surumleri', 'S1_s2'), { siparisId: 'S1', surum: 2, ozet: { olculer: [{ b: 'En', d: '300 cm' }] }, hash: 'a'.repeat(64), yayinlayan: 'personel@x.com', zaman: new Date() });
    // SEED-SON
  });
  const db = e => e ? env.authenticatedContext(e.replace(/\W/g, '_'), { email: e }).firestore() : env.unauthenticatedContext().firestore();
  const C = { misafir: db(null), yon: db('yonetici@x.com'), ort: db('ortak@x.com'), per: db('personel@x.com'), ato: db('atolye@x.com'), ato2: db('atolye2@x.com'), izl: db('izleyici@x.com') };
  const { misafir, yon, ort, per, ato, izl } = C;

  console.log('V4-1: iş ortakları');
  await t('personel iş ortağı ekler (kimlik = kod)', () => assertSucceeds(setDoc(doc(per, 'is_ortaklari', 'ICMZZ99'), { refKod: 'ICMZZ99', firma: 'İç Mimar' })));
  await t('kod ile belge kimliği farklıysa eklenemez', () => assertFails(setDoc(doc(per, 'is_ortaklari', 'ICMZZ98'), { refKod: 'XXXXXXX' })));
  await t('geçersiz biçimli kod eklenemez', () => assertFails(setDoc(doc(per, 'is_ortaklari', 'abc'), { refKod: 'abc' })));
  await t('referans kodu sonradan değiştirilemez', () => assertFails(updateDoc(doc(per, 'is_ortaklari', 'MIMAB12'), { refKod: 'MIMZZ00' })));
  await t('personel görüşme notu ekler', () => assertSucceeds(updateDoc(doc(per, 'is_ortaklari', 'MIMAB12'), { gorusmeler: arrayUnion({ not: 'x' }) })));
  await t('atölye iş ortaklarını okuyamaz', () => assertFails(getDocs(collection(ato, 'is_ortaklari'))));
  await t('izleyici iş ortaklarını okuyamaz', () => assertFails(getDocs(collection(izl, 'is_ortaklari'))));
  await t('müşteri iş ortağını okuyamaz', () => assertFails(getDoc(doc(misafir, 'is_ortaklari', 'MIMAB12'))));
  await t('personel iş ortağını silemez', () => assertFails(deleteDoc(doc(per, 'is_ortaklari', 'MIMAB12'))));
  await t('yönetici iş ortağını siler', () => assertSucceeds(deleteDoc(doc(yon, 'is_ortaklari', 'ICMZZ99'))));

  console.log('V4-2: hızlı dönüş');
  await t('personel ilk dönüşü kaydeder', () => assertSucceeds(updateDoc(doc(per, 'adaylar', 'A1'), { ilkIletisim: serverTimestamp(), iletisimDurum: 'gorusuldu', denemeler: arrayUnion({ sonuc: 'gorusuldu' }) })));
  await t('atölye aday dönüşü yazamaz', () => assertFails(updateDoc(doc(ato, 'adaylar', 'A1'), { iletisimDurum: 'ulasilamadi' })));
  await t('izleyici adayları okuyamaz', () => assertFails(getDocs(collection(izl, 'adaylar'))));
  await t('personel dönüş hedeflerini değiştiremez', () => assertFails(setDoc(doc(per, 'ayarlar_ic', 'donus'), { hedefDk: 999 })));
  await t('ortak dönüş hedeflerini değiştirir', () => assertSucceeds(setDoc(doc(ort, 'ayarlar_ic', 'donus'), { hedefDk: 15, uyariDk: 60, kritikDk: 1440 })));
  await t('personel dönüş hedeflerini okur', () => assertSucceeds(getDoc(doc(per, 'ayarlar_ic', 'donus'))));
  await t('müşteri dönüş hedeflerini okuyamaz', () => assertFails(getDoc(doc(misafir, 'ayarlar_ic', 'donus'))));

  console.log('V4-3: keşif randevusu');
  const rdv = x => Object.assign({ ad: 'Ayşe Demir', telefon: '05421112233', tur: 'Mutfak', ilce: 'Nilüfer', adres: 'Görükle Mah. 1. Sok', tarih: '2030-01-11', aralik: '11:00-13:00', not: '', kaynak: 'direkt', izin: true, durum: 'talep', zaman: serverTimestamp() }, x || {});
  await t('müşteri randevu talebi bırakır', () => assertSucceeds(addDoc(collection(misafir, 'randevular'), rdv())));
  await t('müşteri onaylı randevu oluşturamaz', () => assertFails(addDoc(collection(misafir, 'randevular'), rdv({ durum: 'onaylandi' }))));
  await t('KVKK onayı olmadan talep yazılamaz', () => assertFails(addDoc(collection(misafir, 'randevular'), rdv({ izin: false }))));
  await t('geçersiz saat aralığı reddedilir', () => assertFails(addDoc(collection(misafir, 'randevular'), rdv({ aralik: '22:00-23:00' }))));
  await t('bozuk tarih reddedilir', () => assertFails(addDoc(collection(misafir, 'randevular'), rdv({ tarih: '11.01.2030' }))));
  await t('fazladan alan reddedilir', () => assertFails(addDoc(collection(misafir, 'randevular'), rdv({ onaylayan: 'x' }))));
  await t('istemci saatiyle talep reddedilir', () => assertFails(addDoc(collection(misafir, 'randevular'), rdv({ zaman: new Date() }))));
  await t('müşteri randevuları okuyamaz', () => assertFails(getDocs(collection(misafir, 'randevular'))));
  await t('müşteri talebi değiştiremez', () => assertFails(updateDoc(doc(misafir, 'randevular', 'R1'), { durum: 'iptal' })));
  await t('personel randevuyu onaylayamaz', () => assertFails(updateDoc(doc(per, 'randevular', 'R1'), { durum: 'onaylandi', onaylayan: 'personel@x.com', onayZamani: serverTimestamp() })));
  await t('personel talebin gününü değiştirir', () => assertSucceeds(updateDoc(doc(per, 'randevular', 'R1'), { tarih: '2030-01-12', aralik: '13:00-15:00' })));
  await t('personel onaylı randevunun gününü değiştiremez', () => assertFails(updateDoc(doc(per, 'randevular', 'R2'), { tarih: '2030-01-15' })));
  await t('personel onaylı randevuya ofis notu yazar', () => assertSucceeds(updateDoc(doc(per, 'randevular', 'R2'), { ofisNotu: 'Kapı kodu 12' })));
  await t('yönetici başkası adına onaylayamaz', () => assertFails(updateDoc(doc(yon, 'randevular', 'R1'), { durum: 'onaylandi', onaylayan: 'ortak@x.com', onayZamani: serverTimestamp() })));
  await t('yönetici kendi adıyla onaylar', () => assertSucceeds(updateDoc(doc(yon, 'randevular', 'R1'), { durum: 'onaylandi', onaylayan: 'yonetici@x.com', onayZamani: serverTimestamp() })));
  await t('atölye randevuları okuyamaz', () => assertFails(getDocs(collection(ato, 'randevular'))));
  await t('personel telefonla gelen talebi ekler', () => assertSucceeds(addDoc(collection(per, 'randevular'), { ad: 'Tel', tarih: '2030-01-13', aralik: '09:00-11:00', durum: 'talep', zaman: serverTimestamp(), ofisNotu: '' })));
  await t('personel randevuyu silemez', () => assertFails(deleteDoc(doc(per, 'randevular', 'R2'))));

  console.log('V4-4: proje sayfaları');
  const pr = x => Object.assign({ baslik: 'Nilüfer beyaz mutfak', kategori: 'Mutfak', aciklama: 'x', once: [], sonra: ['assets/projeler/a.jpg'], yayinda: false, izin: false }, x || {});
  await t('müşteri yayındaki projeyi okur', () => assertSucceeds(getDoc(doc(misafir, 'projeler', 'yayinda-proje'))));
  await t('müşteri taslak projeyi okuyamaz', () => assertFails(getDoc(doc(misafir, 'projeler', 'taslak-proje'))));
  await t('müşteri yayındakileri sorguyla listeler', () => assertSucceeds(getDocs(query(collection(misafir, 'projeler'), where('yayinda', '==', true)))));
  await t('müşteri tüm projeleri listeleyemez', () => assertFails(getDocs(collection(misafir, 'projeler'))));
  await t('müşteri proje yazamaz', () => assertFails(setDoc(doc(misafir, 'projeler', 'sahte-proje'), pr({ yayinda: true, izin: true, izinNotu: 'abc' }))));
  await t('personel taslak proje ekler', () => assertSucceeds(setDoc(doc(per, 'projeler', 'nilufer-mutfak'), pr())));
  await t('izinsiz proje yayınlanamaz', () => assertFails(setDoc(doc(per, 'projeler', 'nilufer-mutfak'), pr({ yayinda: true }))));
  await t('izin notu olmadan yayınlanamaz', () => assertFails(setDoc(doc(per, 'projeler', 'nilufer-mutfak'), pr({ yayinda: true, izin: true }))));
  await t('fotoğrafsız proje yayınlanamaz', () => assertFails(setDoc(doc(per, 'projeler', 'nilufer-mutfak'), pr({ yayinda: true, izin: true, izinNotu: 'yazılı onay', sonra: [] }))));
  await t('izinli proje yayınlanır', () => assertSucceeds(setDoc(doc(per, 'projeler', 'nilufer-mutfak'), pr({ yayinda: true, izin: true, izinNotu: 'yazılı onay' }))));
  await t('herkese açık belgeye kişisel alan yazılamaz', () => assertFails(setDoc(doc(per, 'projeler', 'nilufer-mutfak-2'), pr({ telefon: '0542' }))));
  await t('geçersiz adres (slug) reddedilir', () => assertFails(setDoc(doc(per, 'projeler', 'Büyük Harf'), pr())));
  await t('atölye proje yazamaz', () => assertFails(setDoc(doc(ato, 'projeler', 'atolye-proje'), pr())));
  await t('müşteri bağlı siparişi (projeler_ic) okuyamaz', () => assertFails(getDoc(doc(misafir, 'projeler_ic', 'yayinda-proje'))));
  await t('personel proje silemez', () => assertFails(deleteDoc(doc(per, 'projeler', 'taslak-proje'))));

  console.log('V4-5: modül kütüphanesi');
  await t('atölye standart modül kaydeder', () => assertSucceeds(setDoc(doc(ato, 'modul_kayitlari', 'M1'), { modulId: 'alt_kapakli', ad: 'Bizim 60', olcu: { G: 600 } })));
  await t('izleyici standart modülleri okur', () => assertSucceeds(getDocs(collection(izl, 'modul_kayitlari'))));
  await t('izleyici standart modül yazamaz', () => assertFails(setDoc(doc(izl, 'modul_kayitlari', 'M2'), { modulId: 'x', ad: 'x' })));
  await t('müşteri modül kütüphanesini okuyamaz', () => assertFails(getDocs(collection(misafir, 'modul_kayitlari'))));
  await t('atölye standart modülü silemez', () => assertFails(deleteDoc(doc(ato, 'modul_kayitlari', 'M1'))));
  await t('atölye BOM\'a modül parçası ekler', () => assertSucceeds(setDoc(doc(ato, 'bom', 'S1'), { parcalar: [{ ad: 'Yan', en: 720, boy: 560, adet: 2 }], donanim: [{ ad: 'Menteşe', adet: 4 }] })));

  console.log('V4-6: iş süreleri');
  const { serverTimestamp: st } = require('firebase/firestore');
  const basla = async (c, eposta, id, ekKilit) => { const b = writeBatch(c); b.set(doc(c, 'is_sureleri', id), { siparisId: 'S1', asama: 'kesim', personel: eposta, durum: 'aktif', baslangic: st() }); b.set(doc(c, 'sure_kilit', eposta), Object.assign({ aktif: id }, ekKilit || {})); return b.commit(); };
  const bitir = async (c, eposta, id) => { const b = writeBatch(c); b.update(doc(c, 'is_sureleri', id), { durum: 'bitti', bitis: st() }); b.set(doc(c, 'sure_kilit', eposta), { aktif: '' }); return b.commit(); };
  await t('atölye kendi süresini başlatır', () => assertSucceeds(basla(ato, 'atolye@x.com', 'Z1')));
  await t('açık süre varken ikinci süre başlatılamaz', () => assertFails(basla(ato, 'atolye@x.com', 'Z2')));
  await t('kilitsiz tek başına süre kaydı açılamaz', () => assertFails(setDoc(doc(ato, 'is_sureleri', 'Z3'), { siparisId: 'S1', asama: 'kesim', personel: 'atolye@x.com', durum: 'aktif', baslangic: st() })));
  await t('başkası adına süre başlatılamaz', () => assertFails(basla(ato, 'atolye2@x.com', 'Z4')));
  await t('istemci saatiyle başlatılamaz', async () => { const b = writeBatch(C.ato2); b.set(doc(C.ato2, 'is_sureleri', 'Z5'), { siparisId: 'S1', asama: 'kesim', personel: 'atolye2@x.com', durum: 'aktif', baslangic: new Date(2020, 0, 1) }); b.set(doc(C.ato2, 'sure_kilit', 'atolye2@x.com'), { aktif: 'Z5' }); return assertFails(b.commit()); });
  await t('geçersiz aşama reddedilir', async () => { const b = writeBatch(C.ato2); b.set(doc(C.ato2, 'is_sureleri', 'Z6'), { siparisId: 'S1', asama: 'kahve', personel: 'atolye2@x.com', durum: 'aktif', baslangic: st() }); b.set(doc(C.ato2, 'sure_kilit', 'atolye2@x.com'), { aktif: 'Z6' }); return assertFails(b.commit()); });
  await t('çalışan başkasının süresini okuyamaz', () => assertFails(getDoc(doc(C.ato2, 'is_sureleri', 'Z1'))));
  await t('çalışan kendi kayıtlarını sorgular', () => assertSucceeds(getDocs(query(collection(ato, 'is_sureleri'), where('personel', '==', 'atolye@x.com')))));
  await t('çalışan tüm kayıtları listeleyemez', () => assertFails(getDocs(collection(ato, 'is_sureleri'))));
  await t('kilidi bitirmeden boşaltmak engellenir', () => assertFails(setDoc(doc(ato, 'sure_kilit', 'atolye@x.com'), { aktif: '' })));
  await t('çalışan başlangıç saatini değiştiremez', () => assertFails(updateDoc(doc(ato, 'is_sureleri', 'Z1'), { baslangic: new Date(2030, 0, 1) })));
  await t('çalışan süresini bitirir', () => assertSucceeds(bitir(ato, 'atolye@x.com', 'Z1')));
  await t('bitince yeni süre başlatılır', () => assertSucceeds(basla(ato, 'atolye@x.com', 'Z7')));
  await t('ortak tüm süreleri okur', () => assertSucceeds(getDocs(collection(ort, 'is_sureleri'))));
  await t('ortak unutulan süreyi düzeltir ve kilidi açar', async () => { const b = writeBatch(ort); b.update(doc(ort, 'is_sureleri', 'Z7'), { durum: 'bitti', sureDk: 45, bitis: st() }); b.set(doc(ort, 'sure_kilit', 'atolye@x.com'), { aktif: '' }); return assertSucceeds(b.commit()); });
  await t('personel başkasının süresini düzeltemez', () => assertFails(updateDoc(doc(per, 'is_sureleri', 'Z7'), { sureDk: 1 })));
  await t('izleyici süre başlatamaz', () => assertFails(basla(izl, 'izleyici@x.com', 'Z8')));
  await t('personel saat ücretini okuyamaz', () => assertFails(getDoc(doc(per, 'ayarlar_gizli', 'iscilik'))));
  await t('ortak saat ücretini yazar', () => assertSucceeds(setDoc(doc(ort, 'ayarlar_gizli', 'iscilik'), { saatUcret: 250 })));
  await t('personel süre tahminini değiştiremez', () => assertFails(setDoc(doc(per, 'ayarlar_ic', 'sure_tahmin'), { kesim: 1 })));

  console.log('V4-7: fire ve hata');
  const hk = x => Object.assign({ siparisId: 'S1', kategori: 'Yanlış kesim', asama: 'kesim', tarih: '2026-12-07', aciklama: 'Yan ters kesildi', ekIscilikDk: 30, durum: 'acik', kaydeden: 'atolye@x.com', zaman: serverTimestamp() }, x || {});
  await t('atölye hata kaydı ekler', () => assertSucceeds(setDoc(doc(ato, 'uretim_hatalari', 'H1'), hk())));
  await t('başkası adına hata kaydı eklenemez', () => assertFails(setDoc(doc(ato, 'uretim_hatalari', 'H2'), hk({ kaydeden: 'personel@x.com' }))));
  // V5 şartnamesi 'Diğer' türünü ekledi; tanımsız tür testi gerçekten tanımsız bir değerle sürer.
  await t('tanımsız hata türü reddedilir', () => assertFails(setDoc(doc(ato, 'uretim_hatalari', 'H3'), hk({ kategori: 'Uydurma tür' }))));
  await t('kaydeden sonradan değiştirilemez', () => assertFails(updateDoc(doc(ato, 'uretim_hatalari', 'H1'), { kaydeden: 'ortak@x.com' })));
  await t('atölye hatayı çözüldü yapar', () => assertSucceeds(updateDoc(doc(ato, 'uretim_hatalari', 'H1'), { durum: 'cozuldu', cozum: 'Yeniden kesildi' })));
  await t('izleyici hataları okur ama yazamaz', async () => { await assertSucceeds(getDocs(collection(izl, 'uretim_hatalari'))); return assertFails(setDoc(doc(izl, 'uretim_hatalari', 'H4'), hk({ kaydeden: 'izleyici@x.com' }))); });
  await t('atölye hata maliyetini okuyamaz', () => assertFails(getDoc(doc(ato, 'hata_maliyet', 'H1'))));
  await t('personel hata maliyetini yazamaz', () => assertFails(setDoc(doc(per, 'hata_maliyet', 'H1'), { ekMalzeme: 1 })));
  await t('ortak hata maliyetini yazar', () => assertSucceeds(setDoc(doc(ort, 'hata_maliyet', 'H1'), { ekMalzeme: 900 })));
  await t('müşteri hataları okuyamaz', () => assertFails(getDocs(collection(misafir, 'uretim_hatalari'))));
  await t('atölye hata kaydını silemez', () => assertFails(deleteDoc(doc(ato, 'uretim_hatalari', 'H1'))));

  console.log('V4-8: parça QR');
  await t('atölye etiketleri oluşturur', () => assertSucceeds(setDoc(doc(ato, 'parca_takip', 'S1'), { parcalar: [{ kod: 'S1-001', ad: 'Yan', en: 720, boy: 560 }], durumlar: {} })));
  // V5: aşama okutma ile ve değiştirilemez hareket kaydıyla birlikte işaretlenir (kayıtsız doğrudan yazma artık reddedilir).
  await t('atölye parça aşamasını işaretler', async () => { const b = writeBatch(ato);
    b.update(doc(ato, 'parca_takip', 'S1'), { 'durumlar.S1-001': { a: 'kesildi', t: 'x', k: 'atolye@x.com' }, sonKod: 'S1-001' });
    b.set(doc(ato, 'parca_hareketleri', 'S1-001_kesildi'), { kod: 'S1-001', siparisId: 'S1', onceki: 'bekliyor', yeni: 'kesildi', kullanici: 'atolye@x.com', zaman: serverTimestamp() });
    return assertSucceeds(b.commit()); });
  await t('izleyici parça bilgisini okur', () => assertSucceeds(getDoc(doc(izl, 'parca_takip', 'S1'))));
  await t('izleyici aşama değiştiremez', () => assertFails(updateDoc(doc(izl, 'parca_takip', 'S1'), { 'durumlar.S1-001': { a: 'paket' } })));
  await t('QR okutan yetkisiz kişi parçayı göremez', () => assertFails(getDoc(doc(misafir, 'parca_takip', 'S1'))));
  await t('giriş yapmış ama rolsüz hesap göremez', () => assertFails(getDoc(doc(db('kimse@x.com'), 'parca_takip', 'S1'))));
  await t('parça listesi silinemez (map yerine)', () => assertFails(updateDoc(doc(ato, 'parca_takip', 'S1'), { parcalar: 'x' })));
  await t('atölye parça takibini silemez', () => assertFails(deleteDoc(doc(ato, 'parca_takip', 'S1'))));

  console.log('V4-9: dijital ölçü onayı');
  const HA = 'a'.repeat(64), HB = 'b'.repeat(64);
  const sur = (c, n, x) => setDoc(doc(c, 'olcu_surumleri', 'S1_s' + n), Object.assign({ siparisId: 'S1', surum: n, ozet: { olculer: [{ b: 'En', d: '310 cm' }] }, hash: 'c'.repeat(64), yayinlayan: 'personel@x.com', zaman: serverTimestamp() }, x || {}));
  const ony = (c, id, x) => setDoc(doc(c, 'olcu_onaylari', id || 'S1_s2'), Object.assign({ siparisId: 'S1', surum: 2, hash: HA, karar: 'onay', ad: 'Ali Veli', not: '', zaman: serverTimestamp() }, x || {}));
  await t('personel yeni ölçü sürümü yayınlar', () => assertSucceeds(sur(per, 3)));
  await t('yayınlanan sürüm değiştirilemez', () => assertFails(updateDoc(doc(yon, 'olcu_surumleri', 'S1_s2'), { hash: HB })));
  await t('yayınlanan sürüm yönetici tarafından da silinemez', () => assertFails(deleteDoc(doc(yon, 'olcu_surumleri', 'S1_s2'))));
  await t('var olan sürümün üzerine yazılamaz', () => assertFails(sur(yon, 2, { yayinlayan: 'yonetici@x.com' })));
  await t('başkası adına yayınlanamaz', () => assertFails(sur(yon, 4)));
  await t('istemci saatiyle yayınlanamaz', () => assertFails(sur(per, 5, { zaman: new Date(2020, 0, 1) })));
  await t('belge kimliği sürümle uyuşmazsa yayınlanamaz', () => assertFails(setDoc(doc(per, 'olcu_surumleri', 'S1_s9'), { siparisId: 'S1', surum: 6, ozet: {}, hash: HB, yayinlayan: 'personel@x.com', zaman: serverTimestamp() })));
  await t('atölye sürüm yayınlayamaz', () => assertFails(sur(ato, 7, { yayinlayan: 'atolye@x.com' })));
  await t('müşteri sürüm yayınlayamaz', () => assertFails(sur(misafir, 8)));
  await t('müşteri sürüm kopyalarını okuyamaz', () => assertFails(getDoc(doc(misafir, 'olcu_surumleri', 'S1_s2'))));
  await t('atölye sürümleri okur', () => assertSucceeds(getDocs(collection(ato, 'olcu_surumleri'))));
  await t('eski sürüm (1) onaylanamaz', () => assertFails(ony(misafir, 'S1_s1', { surum: 1, hash: HB })));
  await t('farklı özet koduyla onaylanamaz', () => assertFails(ony(misafir, null, { hash: HB })));
  await t('ad olmadan onaylanamaz', () => assertFails(ony(misafir, null, { ad: '' })));
  await t('geçersiz karar reddedilir', () => assertFails(ony(misafir, null, { karar: 'belki' })));
  await t('istemci saatiyle onaylanamaz', () => assertFails(ony(misafir, null, { zaman: new Date(2020, 0, 1) })));
  await t('fazladan alan eklenemez', () => assertFails(ony(misafir, null, { imza: 'x' })));
  await t('müşteri güncel sürümü onaylar', () => assertSucceeds(ony(misafir)));
  await t('onay değiştirilemez', () => assertFails(ony(misafir, null, { karar: 'duzeltme', not: 'x' })));
  await t('yönetici onayı değiştiremez', () => assertFails(updateDoc(doc(yon, 'olcu_onaylari', 'S1_s2'), { karar: 'duzeltme' })));
  await t('yönetici onayı silemez', () => assertFails(deleteDoc(doc(yon, 'olcu_onaylari', 'S1_s2'))));
  await t('müşteri kendi kararını okur', () => assertSucceeds(getDoc(doc(misafir, 'olcu_onaylari', 'S1_s2'))));
  await t('müşteri onayları listeleyemez', () => assertFails(getDocs(collection(misafir, 'olcu_onaylari'))));
  await t('personel onayları listeler', () => assertSucceeds(getDocs(collection(per, 'olcu_onaylari'))));
  await t('personel yeni sürümü siparişe bağlar', () => assertSucceeds(updateDoc(doc(per, 'ortak_teklifler', 'S1'), { olcuOnay: { surum: 3, hash: 'c'.repeat(64), ozet: {}, tarih: 'x' } })));
  await t('yeni sürüme düzeltme isteği', () => assertSucceeds(ony(misafir, 'S1_s3', { surum: 3, hash: 'c'.repeat(64), karar: 'duzeltme', not: 'Dolap 5 cm kısa olsun' })));
  await t('atölye siparişin ölçü sürümünü değiştiremez', () => assertFails(updateDoc(doc(ato, 'ortak_teklifler', 'S1'), { olcuOnay: { surum: 9, hash: HB } })));

  console.log('V4-10: muhasebe aktarımı');
  await t('ortak muhasebe vergi alanlarını kaydeder', () => assertSucceeds(setDoc(doc(ort, 'ayarlar_gizli', 'muhasebe'), { kdvOrani: '20', kdvAyir: true, alanlar: [{ ad: 'Hesap kodu', giris: '600', cikis: '770' }] })));
  await t('yönetici muhasebe ayarını okur', () => assertSucceeds(getDoc(doc(yon, 'ayarlar_gizli', 'muhasebe'))));
  await t('personel muhasebe ayarını okuyamaz', () => assertFails(getDoc(doc(per, 'ayarlar_gizli', 'muhasebe'))));
  await t('personel muhasebe ayarını değiştiremez', () => assertFails(setDoc(doc(per, 'ayarlar_gizli', 'muhasebe'), { kdvOrani: '1' })));
  await t('atölye giderleri okuyamaz (aktarım verisi)', () => assertFails(getDocs(collection(ato, 'giderler'))));
  await t('personel tedarikçi ödemelerini okuyamaz', () => assertFails(getDocs(collection(per, 'tedarikci_odemeleri'))));
  await t('izleyici giderleri okuyamaz', () => assertFails(getDocs(collection(izl, 'giderler'))));
  await t('müşteri giderleri okuyamaz', () => assertFails(getDocs(collection(misafir, 'giderler'))));
  await t('ortak ödeme yöntemiyle gider ekler', () => assertSucceeds(addDoc(collection(ort, 'giderler'), { tur: 'Malzeme', tutar: 100, yontem: 'Nakit', tarih: '1.12.2026', timestamp: serverTimestamp() })));
  await t('ortak aylık gider aralığını sorgular', () => assertSucceeds(getDocs(query(collection(ort, 'giderler'), where('timestamp', '>=', new Date(2026, 10, 29)), where('timestamp', '<', new Date(2027, 0, 3))))));
  await t('fatura_talepleri koleksiyonu henüz kapalı (e-Fatura yok)', () => assertFails(setDoc(doc(yon, 'fatura_talepleri', 'F1'), { siparisId: 'S1' })));

  // TEST-SON

  await env.cleanup();
  console.log(`\nV4 kuralları: ${gecen} test geçti, ${kalan} test kaldı.`);
  process.exit(kalan ? 1 : 0);
})();
