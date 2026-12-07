// ============================================================================
// Doğançay Mobilya – müşteriye özel sayfalar (V5)
//  teklif-sunum.html?k=ANAHTAR : paket seçenekleri (teklif_sunumlari, maliyetsiz kopya) + bir kez paket tercihi
//  secim.html?k=ANAHTAR        : malzeme ve tasarım seçimleri (secim_sayfalari, yalnız görüntüleme)
//  servis.html                 : servis başvurusu → WhatsApp mesajı (veritabanına anonim yazma YOK)
// Sayfalar yalnız anahtarla tek belgeyi okur; listeleme ve başka müşteriye erişim kurallarla kapalıdır.
// ============================================================================
(function () {
  'use strict';
  var kok = document.getElementById('dmMusteri'); if (!kok) return;
  var esc = DMS.esc, tur = kok.getAttribute('data-tur');
  var tl = function (n) { return (Math.round((+n || 0) * 100) / 100).toLocaleString('tr-TR') + ' ₺'; };
  var anahtar = new URLSearchParams(location.search).get('k') || '';
  var gecerli = /^[A-Za-z0-9]{24,64}$/.test(anahtar);
  var A = window.SITE_AYARLARI || {};
  var gorselGuvenli = function (u) { return typeof u === 'string' && u.length <= 400 && ((/^assets\/[A-Za-z0-9_\-./]+\.(jpe?g|png|webp|svg)$/i.test(u) && u.indexOf('..') < 0) || /^https:\/\/[^\s"'<>]+$/i.test(u)); };
  var ALAN = { malzeme: 'Malzeme', kapak: 'Kapak türü', govde: 'Gövde malzemesi', menteseRay: 'Menteşe ve ray', kulp: 'Kulp', tezgah: 'Tezgâh', aksesuar: 'Aksesuar' };
  function mesaj(baslik, metin) { kok.innerHTML = '<div class="dm-m-kutu"><h2>' + esc(baslik) + '</h2><p>' + esc(metin) + '</p><p><a class="btn btn-dark" href="./">Ana sayfa</a></p></div>'; }
  function yukleniyor() { kok.innerHTML = '<div class="dm-m-kutu"><p>⏳ Yükleniyor…</p></div>'; }

  // ------------------------------------------------------------------ paket seçenekleri
  function sunum() {
    if (!gecerli) return mesaj('Bağlantı geçersiz', 'Bağlantı eksik ya da hatalı. Lütfen size gönderilen bağlantıyı açın.');
    yukleniyor();
    DMS.firestore().then(function (db) {
      return Promise.all([db.collection('teklif_sunumlari').doc(anahtar).get(), db.collection('sunum_secimleri').doc(anahtar).get()]).then(function (r) {
        if (!r[0].exists) return mesaj('Teklif bulunamadı', 'Bu bağlantı artık geçerli değil. Güncel teklif için bizimle iletişime geçin.');
        var s = r[0].data(), secim = r[1].exists ? r[1].data() : null;
        var l = (s.alternatifler || []).slice(0, 6);
        kok.innerHTML = '<div class="dm-m-ust"><span class="eyebrow">Sayın ' + esc(s.musteriAdi || '') + '</span><h1>' + esc(s.baslik || 'Teklif seçenekleri') + '</h1>' +
          (s.gecerlilik ? '<p class="lead">Fiyatlar ' + esc(new Date(s.gecerlilik).toLocaleDateString('tr-TR')) + ' tarihine kadar geçerlidir.</p>' : '') +
          '<button class="btn btn-line dm-yazdir" onclick="print()">Yazdır / PDF</button></div>' +
          '<div class="dm-m-paketler">' + l.map(function (a) {
            var oz = a.ozellik || {};
            return '<article class="dm-m-paket' + (secim && secim.altId === a.id ? ' secili' : '') + '">' +
              (gorselGuvenli(a.gorsel) ? '<img src="' + esc(a.gorsel) + '" alt="' + esc(a.ad) + ' – ' + esc(a.paket) + '" loading="lazy">' : '') +
              '<span class="eyebrow">' + esc(a.paket) + '</span><h2>' + esc(a.ad) + '</h2><div class="dm-m-fiyat">' + tl(a.satisFiyat) + '</div>' +
              '<ul>' + Object.keys(ALAN).filter(function (k) { return oz[k]; }).map(function (k) { return '<li><span>' + ALAN[k] + '</span><b>' + esc(oz[k]) + '</b></li>'; }).join('') + '</ul>' +
              (a.aciklama ? '<p>' + esc(a.aciklama) + '</p>' : '') +
              (!secim && s.aktif ? '<button class="btn btn-dark dm-m-sec" data-id="' + esc(a.id) + '">Bu paketi tercih ediyorum</button>' : '') +
              (secim && secim.altId === a.id ? '<div class="dm-m-tamam">✓ Tercihiniz</div>' : '') + '</article>';
          }).join('') + '</div>' +
          (secim ? '<div class="dm-m-kutu"><p>Tercihiniz alındı. Ekibimiz sizi arayarak siparişi kesinleştirecek.</p></div>' :
            (!s.aktif ? '<div class="dm-m-kutu"><p>Bu teklif artık seçime açık değil. Güncel teklif için bizi arayabilirsiniz.</p></div>' : '')) +
          '<p class="dm-m-not">Bu sayfa bilgilendirme amaçlıdır; sözleşme veya yasal imza yerine geçmez. Fiyatlara montaj ve nakliye dahil olup olmadığı teklif görüşmesinde belirtilir.</p>';
        Array.prototype.forEach.call(kok.querySelectorAll('.dm-m-sec'), function (b) { b.onclick = function () { tercih(db, b.getAttribute('data-id'), l); }; });
      });
    }).catch(function () { mesaj('Bağlantı sorunu', 'Sayfa yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.'); });
  }
  function tercih(db, altId, l) {
    var a = l.filter(function (x) { return x.id === altId; })[0]; if (!a) return;
    var k = document.getElementById('dmTercih');
    if (!k) { k = document.createElement('div'); k.id = 'dmTercih'; k.className = 'dm-m-kutu'; kok.appendChild(k); }
    k.innerHTML = '<h2>"' + esc(a.ad) + '" paketini tercih ediyorsunuz</h2><form class="tf" novalidate><div class="tf-izgara">' +
      '<label>Adınız soyadınız<input name="ad" autocomplete="name" maxlength="80" required></label>' +
      '<label class="tam">Notunuz (isteğe bağlı)<textarea name="not" rows="2" maxlength="500"></textarea></label></div>' +
      '<button class="btn btn-dark" type="submit">Tercihimi gönder</button> <button class="btn btn-line" type="button" data-iptal>Vazgeç</button><div class="tf-hata" role="alert"></div></form>';
    k.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var f = k.querySelector('form');
    k.querySelector('[data-iptal]').onclick = function () { k.remove(); };
    f.onsubmit = function (e) {
      e.preventDefault();
      var ad = String(f.ad.value || '').trim().slice(0, 80), not = String(f.not.value || '').trim().slice(0, 500);
      if (ad.length < 2) { f.querySelector('.tf-hata').textContent = 'Lütfen adınızı yazın.'; return; }
      var b = f.querySelector('button[type=submit]'); if (b.disabled) return; b.disabled = true; b.textContent = 'Gönderiliyor…';
      db.collection('sunum_secimleri').doc(anahtar).set({ altId: altId, ad: ad, not: not, zaman: firebase.firestore.FieldValue.serverTimestamp() })
        .then(sunum).catch(function () { f.querySelector('.tf-hata').textContent = 'Tercihiniz kaydedilemedi. Daha önce seçim yapılmış ya da teklif kapanmış olabilir.'; b.disabled = false; b.textContent = 'Tercihimi gönder'; });
    };
  }

  // ------------------------------------------------------------------ malzeme seçimleri
  var KAT = { kapakRengi: 'Kapak rengi', kapakYuzeyi: 'Kapak yüzeyi', govdeRengi: 'Gövde rengi', ahsapDesen: 'Ahşap deseni', tezgah: 'Tezgâh', kulp: 'Kulp', mentese: 'Menteşe', ray: 'Ray', aydinlatma: 'Aydınlatma', aksesuar: 'Diğer aksesuarlar' };
  var DUR = { secildi: ['Seçildi', 'yesil'], beklemede: ['Karar bekleniyor', 'sari'], alternatif: ['Alternatif', ''] };
  function secim() {
    if (!gecerli) return mesaj('Bağlantı geçersiz', 'Bağlantı eksik ya da hatalı. Lütfen size gönderilen bağlantıyı açın.');
    yukleniyor();
    DMS.firestore().then(function (db) { return db.collection('secim_sayfalari').doc(anahtar).get(); }).then(function (d) {
      if (!d.exists || d.data().aktif === false) return mesaj('Sayfa bulunamadı', 'Bu bağlantı artık geçerli değil.');
      var s = d.data(), gr = {};
      (s.secimler || []).forEach(function (x) { (gr[x.kategori] = gr[x.kategori] || []).push(x); });
      kok.innerHTML = '<div class="dm-m-ust"><span class="eyebrow">Sayın ' + esc(s.musteriAdi || '') + '</span><h1>' + esc(s.baslik || 'Malzeme ve tasarım seçimleriniz') + '</h1>' +
        '<p class="lead">' + (s.onayli ? '✓ Seçimleriniz ekibimiz tarafından onaylandı ve üretim dosyasına aktarılacak.' : 'Seçimler henüz kesinleşmedi; değişiklik için bizimle iletişime geçin.') + '</p>' +
        '<button class="btn btn-line dm-yazdir" onclick="print()">Yazdır / PDF</button></div>' +
        Object.keys(KAT).filter(function (k) { return gr[k]; }).map(function (k) {
          return '<section class="dm-m-grup"><h2>' + KAT[k] + '</h2><div class="dm-m-secimler">' + gr[k].map(function (x) {
            var du = DUR[x.durum] || DUR.beklemede;
            return '<div class="dm-m-secim">' + (gorselGuvenli(x.gorsel) ? '<img src="' + esc(x.gorsel) + '" alt="' + esc(KAT[k] + ': ' + x.ad) + '" loading="lazy">' : '<div class="dm-m-bos"></div>') +
              '<b>' + esc(x.ad) + '</b>' + (x.kod ? '<small>' + esc(x.kod) + '</small>' : '') + '<span class="dm-m-etiket ' + du[1] + '">' + du[0] + '</span>' + (x.not ? '<small>' + esc(x.not) + '</small>' : '') + '</div>';
          }).join('') + '</div></section>';
        }).join('') + '<p class="dm-m-not">Ekrandaki renkler cihazınıza göre farklı görünebilir; son karar numune üzerinden verilir.</p>';
    }).catch(function () { mesaj('Bağlantı sorunu', 'Sayfa yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.'); });
  }

  // ------------------------------------------------------------------ servis başvurusu (WhatsApp)
  var KONULAR = ['Kapak / menteşe ayarı', 'Çekmece / ray', 'Yüzey hasarı (çizik, kabarma)', 'Kulp / aksesuar', 'Tezgâh', 'Su / nem hasarı', 'Montaj sonrası eksik', 'Diğer'];
  var ZAMAN = ['Hafta içi sabah', 'Hafta içi öğleden sonra', 'Hafta içi akşam', 'Cumartesi', 'Fark etmez'];
  function servis() {
    var sec = function (ad, l) { return '<select name="' + ad + '">' + l.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select>'; };
    kok.innerHTML = '<form class="tf" novalidate><div class="tf-izgara">' +
      '<label>Adınız soyadınız<input name="ad" autocomplete="name" maxlength="80" required></label>' +
      '<label>Telefon<input name="telefon" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="05xx xxx xx xx" required></label>' +
      '<label>Sipariş referansı (takip kodu, isteğe bağlı)<input name="ref" maxlength="40" placeholder="Takip bağlantısındaki kod"></label>' +
      '<label>Sorun konusu' + sec('konu', KONULAR) + '</label>' +
      '<label class="tam">Sorunu kısaca anlatın<textarea name="aciklama" rows="3" maxlength="800" required></textarea></label>' +
      '<label>Size ulaşmamız için uygun zaman' + sec('zaman', ZAMAN) + '</label>' +
      '</div><p class="tf-not">Fotoğraf varsa WhatsApp sohbetine ekleyebilirsiniz. Bilgileriniz yalnız servis talebiniz için kullanılır.</p>' +
      '<button class="btn btn-dark" type="submit">WhatsApp ile gönder</button><div class="tf-hata" role="alert"></div></form>';
    var f = kok.querySelector('form');
    f.onsubmit = function (e) {
      e.preventDefault();
      var v = {}; Array.prototype.forEach.call(f.elements, function (x) { if (x.name) v[x.name] = String(x.value || '').trim(); });
      var h = f.querySelector('.tf-hata');
      if (v.ad.length < 2) { h.textContent = 'Lütfen adınızı yazın.'; return; }
      if (v.telefon.replace(/\D/g, '').length < 10) { h.textContent = 'Lütfen geçerli bir telefon yazın.'; return; }
      if (v.aciklama.length < 5) { h.textContent = 'Lütfen sorunu kısaca anlatın.'; return; }
      h.textContent = '';
      var metin = 'SERVİS TALEBİ\nAd: ' + v.ad + '\nTelefon: ' + v.telefon + (v.ref ? '\nSipariş: ' + v.ref : '') + '\nKonu: ' + v.konu + '\nAçıklama: ' + v.aciklama + '\nUygun zaman: ' + v.zaman;
      var no = String(A.whatsapp || '').replace(/\D/g, '');
      if (!no) { h.textContent = 'WhatsApp numarası tanımlı değil; lütfen bizi arayın: ' + (A.telefon || ''); return; }
      window.open('https://wa.me/' + no + '?text=' + encodeURIComponent(metin), '_blank', 'noopener');
      kok.insertAdjacentHTML('beforeend', '<div class="dm-m-kutu"><p>WhatsApp açıldı. Mesajı gönderdiğinizde ekibimiz servis kaydınızı açıp size dönüş yapacak.</p></div>');
    };
  }

  if (tur === 'sunum') sunum(); else if (tur === 'secim') secim(); else if (tur === 'servis') servis();
})();
