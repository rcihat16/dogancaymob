// ============================================================================
// V5 ortak arayüz yardımcıları (DM5)
// - kilitle(düğmeId, promise): işlem bitene kadar düğmeyi kapatır (çift tıklamayla mükerrer kayıt olmaz)
// - bildir(metin, tur): kısa bilgi şeridi
// - İnternet bağlantısı kesilince üstte uyarı şeridi
// - Kaydedilmemiş form uyarısı: data-v5-form işaretli pencerede değişiklik varsa kapatırken sorar
// - arama(fn): debounce'lu arama
// ============================================================================
(function () {
  'use strict';
  const kilitler = {};
  const DM5 = {
    // fn: işlemi başlatan işlev (promise döndürür). Düğme kilitliyken fn hiç çağrılmaz.
    kilitle(id, fn) {
      let b = typeof id === 'string' ? document.getElementById(id) : id;
      let anahtar = typeof id === 'string' ? id : '';
      if ((b && b.dataset.kilit === '1') || (anahtar && kilitler[anahtar])) return new Promise(() => {});   // ikinci tıklama sessizce yok sayılır
      if (anahtar) kilitler[anahtar] = true;
      if (b) { b.dataset.kilit = '1'; b.disabled = true; b.dataset.eski = b.textContent; b.textContent = 'Kaydediliyor…'; }
      const ac = () => { if (anahtar) delete kilitler[anahtar]; if (b && b.isConnected) { b.dataset.kilit = ''; b.disabled = false; if (b.dataset.eski) b.textContent = b.dataset.eski; } };
      let p; try { p = typeof fn === 'function' ? fn() : fn; } catch (e) { ac(); return Promise.reject(e); }
      return Promise.resolve(p).then(x => { ac(); return x; }, e => { ac(); throw e; });
    },
    bildir(metin, tur) {
      let k = document.getElementById('v5Bildirim');
      if (!k) { k = document.createElement('div'); k.id = 'v5Bildirim'; k.setAttribute('role', 'status'); document.body.appendChild(k); }
      k.textContent = metin; k.className = 'v5-bildirim ' + (tur || 'tamam'); k.style.display = 'block';
      clearTimeout(k._t); k._t = setTimeout(() => { k.style.display = 'none'; }, 3200);
    },
    arama(fn, ms) { let t = null; return function () { let a = arguments; clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms || 300); }; },
    yukleniyor(id, metin) { let k = document.getElementById(id); if (k) k.innerHTML = `<div class="dm-bos">⏳ ${metin || 'Yükleniyor…'}</div>`; },
    tl: n => (Math.round((+n || 0) * 100) / 100).toLocaleString('tr-TR') + ' ₺'
  };
  window.DM5 = DM5;

  // Bağlantı durumu
  function baglanti() {
    let k = document.getElementById('v5Cevrimdisi');
    if (!k) { k = document.createElement('div'); k.id = 'v5Cevrimdisi'; k.textContent = '📡 İnternet bağlantısı yok. Kayıtlar bağlantı gelince gönderilir; önemli işlemleri bağlantı gelince tekrar kontrol edin.'; document.body.appendChild(k); }
    k.style.display = navigator.onLine ? 'none' : 'block';
  }
  window.addEventListener('online', baglanti); window.addEventListener('offline', baglanti);
  document.addEventListener('DOMContentLoaded', baglanti); setTimeout(baglanti, 0);

  // Kaydedilmemiş form uyarısı (V5 pencereleri: data-v5-form)
  let degisti = false;
  document.addEventListener('input', e => { if (e.target.closest && e.target.closest('[data-v5-form]')) degisti = true; }, true);
  if (window.DM && DM.pencereKapat) {
    const eski = DM.pencereKapat;
    DM.pencereKapat = function (zorla) {
      if (degisti && zorla !== true && document.querySelector('#dmPencere [data-v5-form]') && document.getElementById('dmPencere').style.display !== 'none') {
        if (!confirm('Kaydedilmemiş değişiklikler var. Kapatılsın mı?')) return;
      }
      degisti = false; return eski();
    };
    const eskiP = DM.pencere;
    DM.pencere = function () { degisti = false; return eskiP.apply(this, arguments); };
    DM5.kaydedildi = () => { degisti = false; };
  }
  window.addEventListener('beforeunload', e => { if (degisti && document.querySelector('#dmPencere [data-v5-form]')) { e.preventDefault(); e.returnValue = ''; } });

  const css = document.createElement('style');
  css.textContent = `.v5-bildirim{position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:3000;background:#202326;color:#F5F4F0;padding:12px 18px;border-radius:12px;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.25);max-width:92vw;display:none}
    .v5-bildirim.hata{background:#b91c1c;color:#fff}
    #v5Cevrimdisi{position:fixed;top:0;left:0;right:0;z-index:3001;background:#b45309;color:#fff;font-size:13px;padding:8px 12px;text-align:center;display:none}
    body[data-rol="personel"] .yalniz-patron, body[data-rol="atolye"] .yalniz-patron, body[data-rol="izleyici"] .yalniz-patron{display:none}
    .v5-adim{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px;font-size:12px}.v5-adim span{padding:4px 10px;border-radius:999px;background:#f1f5f9;color:#64748b}.v5-adim span.aktif{background:#202326;color:#F5F4F0}.v5-adim span.tamam{background:#e7f5ec;color:#15803d}
    .v5-buyuk .btn,.v5-buyuk button{min-height:48px;font-size:15px}
    @media (max-width:640px){.dm-form-grid{grid-template-columns:1fr !important}.dm-pencere .btn{min-height:46px}}`;
  document.head.appendChild(css);
})();
