// ============================================================================
// V4 – e-Fatura / e-Arşiv entegratör adaptör ARAYÜZÜ (yalnız taslak; panelde yüklenmez, hiçbir şey göndermez)
// Ayrıntı: docs/E-FATURA-ENTEGRASYON.md
// Gerçek bir adaptör yalnız sunucu tarafında (Cloud Functions veya ayrı sunucu) yazılmalıdır:
// entegratör anahtarları tarayıcıya veya GitHub'a konmaz.
// ============================================================================
(function (kok) {
  'use strict';
  /**
   * Bir entegratör adaptörünün uygulaması gereken yöntemler.
   * @typedef {Object} EFaturaAdaptor
   * @property {string} ad                              Entegratör adı
   * @property {(talep: FaturaTalebi) => Promise<{ettn: string, belgeNo: string, pdfLink?: string}>} kes
   * @property {(ettn: string) => Promise<{durum: string}>} durumSorgula
   * @property {(ettn: string, neden: string) => Promise<void>} iptal
   */
  /**
   * Panelin Firestore'a yazacağı talep (fatura_talepleri/{id}).
   * @typedef {Object} FaturaTalebi
   * @property {string} siparisId
   * @property {'e-fatura'|'e-arsiv'} tur
   * @property {{ad: string, vkn_tckn: string, adres: string, vergiDairesi?: string, eposta?: string}} alici
   * @property {{aciklama: string, miktar: number, birimFiyat: number, kdvOrani: number}[]} kalemler
   * @property {string} not
   */
  const Bos = {
    ad: 'yapılandırılmamış',
    kes() { return Promise.reject(new Error('e-Fatura entegrasyonu yapılandırılmadı. Bkz. docs/E-FATURA-ENTEGRASYON.md')); },
    durumSorgula() { return Promise.reject(new Error('e-Fatura entegrasyonu yapılandırılmadı.')); },
    iptal() { return Promise.reject(new Error('e-Fatura entegrasyonu yapılandırılmadı.')); }
  };
  // Talep doğrulaması: sunucuya gönderilmeden önce de, sunucuda da aynı kontrol çalışır.
  function talepGecerli(t) {
    let h = [];
    if (!t || !t.siparisId) h.push('Sipariş yok');
    if (!t || !['e-fatura', 'e-arsiv'].includes(t.tur)) h.push('Tür e-fatura veya e-arsiv olmalı');
    if (!t || !t.alici || !t.alici.ad) h.push('Alıcı adı yok');
    if (!t || !t.alici || !/^\d{10,11}$/.test(String(t.alici.vkn_tckn || ''))) h.push('VKN (10) / TCKN (11) hane olmalı');
    if (!t || !Array.isArray(t.kalemler) || !t.kalemler.length) h.push('Kalem yok');
    else t.kalemler.forEach((k, i) => { if (!(k.miktar > 0) || !(k.birimFiyat >= 0) || !(k.kdvOrani >= 0)) h.push('Kalem ' + (i + 1) + ' geçersiz'); });
    return h;
  }
  const API = { adaptor: Bos, talepGecerli };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else kok.DMEFatura = API;
})(typeof window !== 'undefined' ? window : this);
