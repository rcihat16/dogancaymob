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
    await setDoc(doc(db, 'ortak_teklifler', 'S1'), { musteri: 'Ali', durum: 'Kaparo Alındı', toplamNum: 1000, odemeler: [], olcuOnay: { surum: 2, hash: 'h2' } });
    await setDoc(doc(db, 'is_ortaklari', 'MIMAB12'), { refKod: 'MIMAB12', firma: 'Mimarlık', tur: 'Mimar' });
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

  // TEST-SON

  await env.cleanup();
  console.log(`\nV4 kuralları: ${gecen} test geçti, ${kalan} test kaldı.`);
  process.exit(kalan ? 1 : 0);
})();
