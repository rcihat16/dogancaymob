// Firestore güvenlik kuralları testi (Firebase emülatörü).
// Çalıştırma: cd tests && npm i && npx firebase emulators:exec --only firestore --project demo-dm "node firestore-kurallar.test.js"
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const fs = require('fs');
const path = require('path');
const { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, addDoc, serverTimestamp, Timestamp } = require('firebase/firestore');

let gecen = 0, kalan = 0;
async function t(ad, fn) {
  try { await fn(); gecen++; console.log('  ✓ ' + ad); }
  catch (e) { kalan++; console.log('  ✗ ' + ad + '\n     ' + (e && e.message || e)); }
}

(async () => {
  const env = await initializeTestEnvironment({
    projectId: 'demo-dm',
    firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'docs', 'firestore.rules'), 'utf8'), host: '127.0.0.1', port: 8085 }
  });
  const KULLANICILAR = {
    'yonetici@x.com': 'yonetici', 'ortak@x.com': 'ortak', 'personel@x.com': 'personel',
    'atolye@x.com': 'atolye', 'izleyici@x.com': 'izleyici'
  };
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    for (const [e, r] of Object.entries(KULLANICILAR)) await setDoc(doc(db, 'kullanicilar', e), { ad: r, rol: r, aktif: true });
    await setDoc(doc(db, 'kullanicilar', 'pasif@x.com'), { ad: 'Pasif', rol: 'yonetici', aktif: false });
    await setDoc(doc(db, 'ortak_teklifler', 'S1'), { musteri: 'Ali', durum: 'Kaparo Alındı', toplamNum: 1000, odemeler: [], tasarim: { revNo: 2 } });
    await setDoc(doc(db, 'ortak_teklifler', 'dm_ABC1234'), { musteri: 'Tasarım: Ayşe', durum: 'Teklif Verildi', toplamNum: 500, kaparoNum: 0, odemeler: [] });
    await setDoc(doc(db, 'teklif_maliyet', 'S1'), { maliyet: 600, kar: 400 });
    await setDoc(doc(db, 'ayarlar_gizli', 'maliyet'), { govde: 55 });
    await setDoc(doc(db, 'ayarlar', 'malzeme_fiyatlari'), { lake: 3000 });
    await setDoc(doc(db, 'giderler', 'G1'), { tutar: 100 });
    await setDoc(doc(db, 'stok', 'K1'), { ad: 'Menteşe', miktar: 10, minimum: 2 });
    await setDoc(doc(db, 'denetim_kaydi', 'D1'), { kullanici: 'yonetici@x.com', islem: 'x' });
    await setDoc(doc(db, 'ortak_teklifler', 'S2'), { musteri: 'Veli', durum: 'Onaylandı / İmalatta', toplamNum: 2000, odemeler: [], ekIsBekleyen: 'E1' });
    await setDoc(doc(db, 'talepler', 'T1'), { ad: 'Ali', telefon: '05001112233', izin: true });
    await setDoc(doc(db, 'ek_is_maliyet', 'E1'), { malzeme: 300, iscilik: 200 });
    await setDoc(doc(db, 'fiyat_gecmisi', 'F1'), { malzeme: 'Lake', fiyat: 3000 });
    await setDoc(doc(db, 'proje_dosyalari', 'P1'), { siparisId: 'S1', ad: 'Plan', url: 'https://x', ekleyen: 'personel@x.com' });
  });
  const db = e => e ? env.authenticatedContext(e.replace(/\W/g, '_'), { email: e }).firestore() : env.unauthenticatedContext().firestore();
  const misafir = db(null), yon = db('yonetici@x.com'), ort = db('ortak@x.com'), per = db('personel@x.com'),
        ato = db('atolye@x.com'), izl = db('izleyici@x.com'), pas = db('pasif@x.com'), yabanci = db('kimse@x.com');

  console.log('Kullanıcılar ve roller');
  await t('kullanıcı kendi rol kaydını okur', () => assertSucceeds(getDoc(doc(per, 'kullanicilar', 'personel@x.com'))));
  await t('kullanıcı başkasının kaydını okuyamaz', () => assertFails(getDoc(doc(per, 'kullanicilar', 'ortak@x.com'))));
  await t('personel kendini yönetici yapamaz', () => assertFails(updateDoc(doc(per, 'kullanicilar', 'personel@x.com'), { rol: 'yonetici' })));
  await t('ortak kendini yönetici yapamaz', () => assertFails(setDoc(doc(ort, 'kullanicilar', 'ortak@x.com'), { rol: 'yonetici', aktif: true })));
  await t('kayıtsız hesap kendine rol yazamaz', () => assertFails(setDoc(doc(yabanci, 'kullanicilar', 'kimse@x.com'), { rol: 'yonetici' })));
  await t('yönetici kullanıcı ekler', () => assertSucceeds(setDoc(doc(yon, 'kullanicilar', 'yeni@x.com'), { rol: 'personel', aktif: true })));
  await t('pasif hesap siparişleri listeleyemez', () => assertFails(getDocs(collection(pas, 'ortak_teklifler'))));
  await t('rolü olmayan hesap siparişleri listeleyemez', () => assertFails(getDocs(collection(yabanci, 'ortak_teklifler'))));

  console.log('Siparişler');
  await t('müşteri kodla tek siparişi görür', () => assertSucceeds(getDoc(doc(misafir, 'ortak_teklifler', 'S1'))));
  await t('müşteri siparişleri listeleyemez', () => assertFails(getDocs(collection(misafir, 'ortak_teklifler'))));
  await t('müşteri siparişi değiştiremez', () => assertFails(updateDoc(doc(misafir, 'ortak_teklifler', 'S1'), { durum: 'Teslim Edildi' })));
  await t('müşteri siparişi silemez', () => assertFails(deleteDoc(doc(misafir, 'ortak_teklifler', 'S1'))));
  await t('izleyici listeler', () => assertSucceeds(getDocs(collection(izl, 'ortak_teklifler'))));
  await t('izleyici değiştiremez', () => assertFails(updateDoc(doc(izl, 'ortak_teklifler', 'S1'), { durum: 'x' })));
  await t('atölye aşamayı değiştirir', () => assertSucceeds(updateDoc(doc(ato, 'ortak_teklifler', 'S1'), { durum: 'Kesimde' })));
  await t('atölye tutarı değiştiremez', () => assertFails(updateDoc(doc(ato, 'ortak_teklifler', 'S1'), { toplamNum: 1 })));
  await t('personel siparişi günceller', () => assertSucceeds(updateDoc(doc(per, 'ortak_teklifler', 'S1'), { not: 'ok' })));
  await t('personel siparişi silemez', () => assertFails(deleteDoc(doc(per, 'ortak_teklifler', 'S1'))));
  const dm = { musteri: 'Tasarım: Veli', telefon: '555', durum: 'Teklif Verildi', kaparoNum: 0, odemeler: [], toplamNum: 10 };
  await t('müşteri Kendin Tasarla talebi oluşturur', () => assertSucceeds(setDoc(doc(misafir, 'ortak_teklifler', 'dm_XYZ9876'), dm)));
  await t('müşteri talebi kaparolu açamaz', () => assertFails(setDoc(doc(misafir, 'ortak_teklifler', 'dm_XYZ9877'), { ...dm, kaparoNum: 100 })));
  await t('müşteri talebi onaylı açamaz', () => assertFails(setDoc(doc(misafir, 'ortak_teklifler', 'dm_XYZ9878'), { ...dm, durum: 'Kaparo Alındı' })));
  await t('müşteri talebine yabancı alan ekleyemez', () => assertFails(setDoc(doc(misafir, 'ortak_teklifler', 'dm_XYZ9879'), { ...dm, rolHilesi: 1 })));
  await t('müşteri dm_ dışında belge açamaz', () => assertFails(setDoc(doc(misafir, 'ortak_teklifler', 'HACK1'), dm)));
  await t('müşteri onaysız tasarımını günceller', () => assertSucceeds(updateDoc(doc(misafir, 'ortak_teklifler', 'dm_ABC1234'), { detaylar: 'yeni', toplamNum: 600 })));
  await t('müşteri tasarımında ödeme ekleyemez', () => assertFails(updateDoc(doc(misafir, 'ortak_teklifler', 'dm_ABC1234'), { odemeler: [{ tutar: 1 }] })));
  await t('müşteri durumu değiştiremez', () => assertFails(updateDoc(doc(misafir, 'ortak_teklifler', 'dm_ABC1234'), { durum: 'Kaparo Alındı' })));

  console.log('Gizli maliyet ve finans');
  for (const [ad, c] of [['müşteri', misafir], ['personel', per], ['atölye', ato], ['izleyici', izl]]) {
    await t(ad + ' teklif maliyetini okuyamaz', () => assertFails(getDoc(doc(c, 'teklif_maliyet', 'S1'))));
    await t(ad + ' maliyet oranlarını okuyamaz', () => assertFails(getDoc(doc(c, 'ayarlar_gizli', 'maliyet'))));
    await t(ad + ' giderleri okuyamaz', () => assertFails(getDocs(collection(c, 'giderler'))));
    await t(ad + ' gerçek maliyeti okuyamaz', () => assertFails(getDoc(doc(c, 'gercek_maliyet', 'S1'))));
    await t(ad + ' tedarikçileri okuyamaz', () => assertFails(getDocs(collection(c, 'tedarikciler'))));
  }
  await t('ortak maliyeti okur', () => assertSucceeds(getDoc(doc(ort, 'teklif_maliyet', 'S1'))));
  await t('ortak maliyet kalemlerini kaydeder', () => assertSucceeds(setDoc(doc(ort, 'ayarlar_gizli', 'maliyet'), { yontem: 'detayli' }, { merge: true })));
  await t('personel teklif maliyetini yazar (okuyamaz)', () => assertSucceeds(setDoc(doc(per, 'teklif_maliyet', 'S2'), { maliyet: 1 })));
  await t('herkes satış fiyat listesini okur', () => assertSucceeds(getDoc(doc(misafir, 'ayarlar', 'malzeme_fiyatlari'))));
  await t('ortak satış fiyatını değiştiremez', () => assertFails(setDoc(doc(ort, 'ayarlar', 'malzeme_fiyatlari'), { lake: 1 })));

  console.log('Stok, satın alma, saha');
  await t('atölye stok miktarını değiştirir', () => assertSucceeds(updateDoc(doc(ato, 'stok', 'K1'), { miktar: 9 })));
  await t('atölye stok adını değiştiremez', () => assertFails(updateDoc(doc(ato, 'stok', 'K1'), { ad: 'x' })));
  await t('ortak satın alma kaydı açar', () => assertSucceeds(addDoc(collection(ort, 'satin_alma'), { toplam: 100 })));
  await t('personel satın alma kaydı açamaz', () => assertFails(addDoc(collection(per, 'satin_alma'), { toplam: 100 })));
  await t('atölye montaj kaydı günceller', () => assertSucceeds(setDoc(doc(ato, 'montajlar', 'S1'), { durum: 'tamam' })));
  await t('izleyici montaj kaydı yazamaz', () => assertFails(setDoc(doc(izl, 'montajlar', 'S1'), { durum: 'x' })));
  await t('müşteri montaj kaydını okuyamaz', () => assertFails(getDoc(doc(misafir, 'montajlar', 'S1'))));
  await t('personel aday müşteri ekler', () => assertSucceeds(addDoc(collection(per, 'adaylar'), { ad: 'Aday' })));
  await t('atölye aday müşterileri göremez', () => assertFails(getDocs(collection(ato, 'adaylar'))));
  await t('personel dosya kaydı ekler (kendi adıyla)', () => assertSucceeds(addDoc(collection(per, 'proje_dosyalari'), { ad: 'x', ekleyen: 'personel@x.com' })));
  await t('başkası adına dosya kaydı eklenemez', () => assertFails(addDoc(collection(per, 'proje_dosyalari'), { ad: 'x', ekleyen: 'yonetici@x.com' })));
  await t('personel dosya kaydını silemez', () => assertFails(deleteDoc(doc(per, 'proje_dosyalari', 'P1'))));
  await t('müşteri teknik arşivi göremez', () => assertFails(getDocs(collection(misafir, 'proje_dosyalari'))));

  console.log('Tasarım onayı');
  const onay = { siparisId: 'S1', revNo: 2, karar: 'onay', not: '', ad: 'Ali', zaman: serverTimestamp() };
  await t('müşteri güncel revizyonu onaylar', () => assertSucceeds(setDoc(doc(misafir, 'tasarim_onaylari', 'S1_r2'), onay)));
  await t('onay değiştirilemez', () => assertFails(setDoc(doc(misafir, 'tasarim_onaylari', 'S1_r2'), { ...onay, karar: 'revizyon' })));
  await t('eski revizyon onaylanamaz', () => assertFails(setDoc(doc(misafir, 'tasarim_onaylari', 'S1_r1'), { ...onay, revNo: 1 })));
  await t('onay tarihi sahte olamaz', () => assertFails(setDoc(doc(misafir, 'tasarim_onaylari', 'S1_r2b'), { ...onay, zaman: Timestamp.fromMillis(0) })));
  await t('olmayan siparişe onay yazılamaz', () => assertFails(setDoc(doc(misafir, 'tasarim_onaylari', 'YOK_r2'), { ...onay, siparisId: 'YOK' })));
  await t('müşteri onayları listeleyemez', () => assertFails(getDocs(collection(misafir, 'tasarim_onaylari'))));

  console.log('Denetim kaydı');
  const kayit = (e) => ({ kullanici: e, rol: 'x', zaman: serverTimestamp(), islem: 'güncelle', koleksiyon: 'ortak_teklifler', belge: 'S1', ozet: '' });
  await t('personel kendi adına kayıt ekler', () => assertSucceeds(addDoc(collection(per, 'denetim_kaydi'), kayit('personel@x.com'))));
  await t('başkası adına kayıt eklenemez', () => assertFails(addDoc(collection(per, 'denetim_kaydi'), kayit('yonetici@x.com'))));
  await t('müşteri kayıt ekleyemez', () => assertFails(addDoc(collection(misafir, 'denetim_kaydi'), kayit('x'))));
  await t('yönetici bile kaydı silemez', () => assertFails(deleteDoc(doc(yon, 'denetim_kaydi', 'D1'))));
  await t('personel kayıtları okuyamaz', () => assertFails(getDocs(collection(per, 'denetim_kaydi'))));
  await t('yönetici kayıtları okur', () => assertSucceeds(getDocs(collection(yon, 'denetim_kaydi'))));


  console.log('V3: teklif talep formu');
  const talep = (x) => Object.assign({ ad: 'Ayşe Yılmaz', telefon: '0542 111 22 33', ilgi: 'Mutfak', semt: 'Nilüfer', mesaj: 'Merhaba', kaynak: 'google', sayfa: '/mutfak-dolabi-bursa.html', izin: true, zaman: serverTimestamp() }, x || {});
  await t('ziyaretçi talep gönderir', () => assertSucceeds(addDoc(collection(misafir, 'talepler'), talep())));
  await t('KVKK onayı olmadan talep gönderilemez', () => assertFails(addDoc(collection(misafir, 'talepler'), talep({ izin: false }))));
  await t('fazladan alanla talep gönderilemez', () => assertFails(addDoc(collection(misafir, 'talepler'), talep({ durum: 'Kazanıldı' }))));
  await t('uzun mesajla talep gönderilemez', () => assertFails(addDoc(collection(misafir, 'talepler'), talep({ mesaj: 'x'.repeat(1600) }))));
  await t('sahte zamanla talep gönderilemez', () => assertFails(addDoc(collection(misafir, 'talepler'), talep({ zaman: Timestamp.fromDate(new Date(2020, 1, 1)) }))));
  await t('ziyaretçi talepleri okuyamaz', () => assertFails(getDocs(collection(misafir, 'talepler'))));
  await t('ziyaretçi tek talebi bile okuyamaz', () => assertFails(getDoc(doc(misafir, 'talepler', 'T1'))));
  await t('atölye talepleri okuyamaz', () => assertFails(getDocs(collection(ato, 'talepler'))));
  await t('personel talepleri okur', () => assertSucceeds(getDocs(collection(per, 'talepler'))));
  await t('personel talebi işlendi yapar', () => assertSucceeds(updateDoc(doc(per, 'talepler', 'T1'), { islendi: true, adayId: 'A1', isleyen: 'personel@x.com' })));
  await t('personel talep içeriğini değiştiremez', () => assertFails(updateDoc(doc(per, 'talepler', 'T1'), { telefon: '0' })));

  console.log('V3: keşif, parça listesi, kontrol, takip, memnuniyet');
  await t('atölye keşif formu yazar', () => assertSucceeds(setDoc(doc(ato, 'kesifler', 'K1'), { tur: 'mutfak' })));
  await t('izleyici keşif okur', () => assertSucceeds(getDoc(doc(izl, 'kesifler', 'K1'))));
  await t('izleyici keşif yazamaz', () => assertFails(setDoc(doc(izl, 'kesifler', 'K2'), { tur: 'mutfak' })));
  await t('müşteri keşif okuyamaz', () => assertFails(getDoc(doc(misafir, 'kesifler', 'K1'))));
  await t('atölye parça listesi yazar', () => assertSucceeds(setDoc(doc(ato, 'bom', 'S1'), { parcalar: [] })));
  await t('atölye parça şablonu yazamaz', () => assertFails(setDoc(doc(ato, 'parca_sablonlari', 'X'), { ad: 'x' })));
  await t('personel parça şablonu yazar', () => assertSucceeds(setDoc(doc(per, 'parca_sablonlari', 'X'), { ad: 'x' })));
  await t('atölye üretim kontrolü işaretler', () => assertSucceeds(setDoc(doc(ato, 'uretim_kontrol', 'S1'), { kesim: { tamam: true } })));
  await t('müşteri üretim kontrolünü değiştiremez', () => assertFails(setDoc(doc(misafir, 'uretim_kontrol', 'S1'), { kesim: { tamam: true } })));
  await t('personel teklif takibi yazar', () => assertSucceeds(setDoc(doc(per, 'teklif_takip', 'S1'), { adimlar: [] })));
  await t('atölye teklif takibini okuyamaz', () => assertFails(getDoc(doc(ato, 'teklif_takip', 'S1'))));
  await t('müşteri teklif takip notlarını okuyamaz', () => assertFails(getDoc(doc(misafir, 'teklif_takip', 'S1'))));
  await t('atölye memnuniyet kaydı yazar', () => assertSucceeds(setDoc(doc(ato, 'memnuniyet', 'S1'), { fotoIzni: false })));
  await t('müşteri memnuniyet kaydını okuyamaz', () => assertFails(getDoc(doc(misafir, 'memnuniyet', 'S1'))));

  console.log('V3: ek iş ve müşteri onayı');
  await t('personel ek iş ekler', () => assertSucceeds(setDoc(doc(per, 'ek_isler', 'E1'), { siparisId: 'S2', fiyat: 800 })));
  await t('atölye ek işi değiştiremez', () => assertFails(setDoc(doc(ato, 'ek_isler', 'E1'), { fiyat: 1 })));
  await t('personel ek iş maliyetini yazar', () => assertSucceeds(setDoc(doc(per, 'ek_is_maliyet', 'E2'), { malzeme: 1 })));
  await t('personel ek iş maliyetini okuyamaz', () => assertFails(getDoc(doc(per, 'ek_is_maliyet', 'E1'))));
  await t('ortak ek iş maliyetini okur', () => assertSucceeds(getDoc(doc(ort, 'ek_is_maliyet', 'E1'))));
  await t('müşteri ek iş maliyetini okuyamaz', () => assertFails(getDoc(doc(misafir, 'ek_is_maliyet', 'E1'))));
  const ekOnay = (x) => Object.assign({ siparisId: 'S2', ekIsId: 'E1', karar: 'onay', not: '', ad: 'Veli', zaman: serverTimestamp() }, x || {});
  await t('onaya sunulmamış ek iş onaylanamaz', () => assertFails(setDoc(doc(misafir, 'ek_is_onaylari', 'S2_E9'), ekOnay({ ekIsId: 'E9' }))));
  await t('yanlış kimlikle ek iş onayı yazılamaz', () => assertFails(setDoc(doc(misafir, 'ek_is_onaylari', 'X'), ekOnay())));
  await t('müşteri bekleyen ek işi onaylar', () => assertSucceeds(setDoc(doc(misafir, 'ek_is_onaylari', 'S2_E1'), ekOnay())));
  await t('ek iş onayı sonradan değiştirilemez', () => assertFails(setDoc(doc(misafir, 'ek_is_onaylari', 'S2_E1'), ekOnay({ karar: 'red' }))));
  await t('müşteri ek iş onaylarını listeleyemez', () => assertFails(getDocs(collection(misafir, 'ek_is_onaylari'))));

  console.log('V3: malzeme fiyat geçmişi');
  await t('ortak fiyat kaydı ekler', () => assertSucceeds(addDoc(collection(ort, 'fiyat_gecmisi'), { malzeme: 'Lake', fiyat: 3100 })));
  await t('personel fiyat geçmişini okuyamaz', () => assertFails(getDocs(collection(per, 'fiyat_gecmisi'))));
  await t('ortak fiyat geçmişini değiştiremez', () => assertFails(updateDoc(doc(ort, 'fiyat_gecmisi', 'F1'), { fiyat: 1 })));
  await t('müşteri fiyat geçmişini okuyamaz', () => assertFails(getDoc(doc(misafir, 'fiyat_gecmisi', 'F1'))));

  console.log('Yorumlar ve tanımsız koleksiyonlar');
  await t('müşteri var olan siparişe yorum yazar', () => assertSucceeds(setDoc(doc(misafir, 'reviews', 'S1'), { orderId: 'S1', rating: 5, comment: 'Harika' })));
  await t('olmayan siparişe yorum yazılamaz', () => assertFails(setDoc(doc(misafir, 'reviews', 'YOK'), { orderId: 'YOK', rating: 5, comment: 'x' })));
  await t('tanımsız koleksiyon kapalı', () => assertFails(setDoc(doc(yon, 'rastgele', 'x'), { a: 1 })));

  await env.cleanup();
  console.log(`\n${gecen} test geçti, ${kalan} test kaldı.`);
  process.exit(kalan ? 1 : 0);
})();
