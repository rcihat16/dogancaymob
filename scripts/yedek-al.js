// Firestore'un tamamını JSON olarak dışa aktarır (GitHub Actions "Günlük yedek" iş akışı kullanır).
// Gerekli ortam değişkeni: FIREBASE_SERVICE_ACCOUNT (hizmet hesabı JSON'u, GitHub Secrets'ta saklanır).
const admin = require('firebase-admin');
const fs = require('fs');
const hesap = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
admin.initializeApp({ credential: admin.credential.cert(hesap) });
const db = admin.firestore();
function duzle(v) {
  if (v instanceof admin.firestore.Timestamp) return { __zaman: v.toDate().toISOString() };
  if (Array.isArray(v)) return v.map(duzle);
  if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = duzle(v[k]); return o; }
  return v;
}
(async () => {
  const yedek = { olusturma: new Date().toISOString(), koleksiyonlar: {} };
  let toplam = 0;
  for (const kol of await db.listCollections()) {
    const snap = await kol.get();
    yedek.koleksiyonlar[kol.id] = {};
    snap.forEach(d => { yedek.koleksiyonlar[kol.id][d.id] = duzle(d.data()); toplam++; });
  }
  fs.writeFileSync('yedek.json', JSON.stringify(yedek));
  console.log(`${Object.keys(yedek.koleksiyonlar).length} koleksiyon, ${toplam} belge yedeklendi.`);
})().catch(e => { console.error('Yedek alınamadı:', e.message); process.exit(1); });
