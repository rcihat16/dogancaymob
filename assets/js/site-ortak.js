// ============================================================================
// Doğançay Mobilya – herkese açık sayfaların ortak işlevleri
// - Teklif talep formu (.dm-talep-formu) → Firestore "talepler" (panelde otomatik aday olur)
// - Ziyaretçi kaynağı (utm, Google Ads, Instagram/Facebook, yönlendiren site) → talebe eklenir
// - Google Analytics 4: site-ayarlar.js'de ga4Id doluysa ve ziyaretçi çerez onayı verirse yüklenir
// - Mobilde alt iletişim çubuğu (Ara · WhatsApp · Teklif iste)
// Bu dosyada gizli bilgi yoktur; Firebase web yapılandırması gizli değildir, erişimi güvenlik kuralları sınırlar.
// ============================================================================
(function () {
    'use strict';
    var A = window.SITE_AYARLARI || {};
    var FB = {
        apiKey: "AIzaSyAeGphNHF2187BaItx7lVReI006sCWUI04",
        authDomain: "dogancaymob.firebaseapp.com",
        projectId: "dogancaymob",
        storageBucket: "dogancaymob.firebasestorage.app",
        messagingSenderId: "1061997080500",
        appId: "1:1061997080500:web:5e813f760ddaca4b948ce1"
    };
    function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function yukle(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
    var fsSoz = null;
    function firestore() {
        if (fsSoz) return fsSoz;
        fsSoz = (window.firebase && firebase.firestore ? Promise.resolve() :
            yukle('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js')
                .then(function () { return yukle('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore-compat.js'); }))
            .then(function () { var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(FB); return app.firestore(); });
        fsSoz.catch(function () { fsSoz = null; });
        return fsSoz;
    }

    // ---------------- Ziyaretçi kaynağı (ilk girişte bir kez belirlenir) ----------------
    function kaynakBul() {
        try { var k = sessionStorage.getItem('dm_kaynak'); if (k) return k; } catch (e) { }
        var q = new URLSearchParams(location.search), sonuc;
        if (q.get('utm_source')) sonuc = [q.get('utm_source'), q.get('utm_medium'), q.get('utm_campaign')].filter(Boolean).join(' / ');
        else if (q.get('gclid')) sonuc = 'google-reklam';
        else if (q.get('fbclid')) sonuc = 'facebook-instagram';
        else if (document.referrer) {
            var h = ''; try { h = new URL(document.referrer).hostname.replace(/^www\./, ''); } catch (e) { }
            if (h && h !== location.hostname) sonuc = /google\./.test(h) ? 'google' : /instagram|facebook|fb\.|t\.co|twitter|tiktok/.test(h) ? h.split('.')[0] : 'site:' + h;
        }
        sonuc = String(sonuc || 'direkt').slice(0, 120);
        try { sessionStorage.setItem('dm_kaynak', sonuc); sessionStorage.setItem('dm_giris', location.pathname); } catch (e) { }
        return sonuc;
    }
    // İş ortağı referans kodu (?ref=MIMAB12): oturum boyunca saklanır ve kaynağın başına eklenir
    function refBul() {
        var r = String(new URLSearchParams(location.search).get('ref') || '').toUpperCase();
        if (/^[A-Z]{3}[A-Z0-9]{4}$/.test(r)) { try { sessionStorage.setItem('dm_ref', r); } catch (e) { } return r; }
        try { return sessionStorage.getItem('dm_ref') || ''; } catch (e) { return ''; }
    }
    var REF = refBul();
    var KAYNAK = kaynakBul();
    if (REF && KAYNAK.indexOf('ref=') !== 0) KAYNAK = ('ref=' + REF + ' / ' + KAYNAK).slice(0, 190);
    window.DMS = { kaynak: KAYNAK, ref: REF, firestore: firestore, olay: olay, esc: esc };

    // ---------------- Google Analytics 4 (izinli) ----------------
    var gaId = String(A.ga4Id || '').trim();
    function gaYukle() {
        if (!/^G-[A-Z0-9]+$/.test(gaId) || window.gtag) return;
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { dataLayer.push(arguments); };
        gtag('js', new Date());
        gtag('config', gaId, { anonymize_ip: true });
        yukle('https://www.googletagmanager.com/gtag/js?id=' + gaId);
    }
    function olay(ad, veri) { if (window.gtag) try { gtag('event', ad, veri || {}); } catch (e) { } }
    if (gaId) {
        var secim = null; try { secim = localStorage.getItem('dm_cerez'); } catch (e) { }
        if (secim === 'kabul') gaYukle();
        else if (!secim) document.addEventListener('DOMContentLoaded', function () {
            var b = document.createElement('div');
            b.className = 'dm-cerez';
            b.innerHTML = '<p>Sitemizi geliştirmek için ziyaret istatistikleri (Google Analytics) kullanmak istiyoruz. Kişisel bilgileriniz satılmaz.</p><div><button type="button" data-c="red">Reddet</button><button type="button" data-c="kabul" class="ana">Kabul et</button></div>';
            b.addEventListener('click', function (e) {
                var c = e.target.getAttribute('data-c'); if (!c) return;
                try { localStorage.setItem('dm_cerez', c); } catch (x) { }
                if (c === 'kabul') gaYukle();
                b.remove();
            });
            document.body.appendChild(b);
        });
    }
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a');
        if (!a) return;
        var h = a.getAttribute('href') || '';
        if (/wa\.me|whatsapp/.test(h) || a.classList.contains('js-wa')) olay('whatsapp_tikla', { sayfa: location.pathname });
        else if (/^tel:/.test(h)) olay('telefon_tikla', { sayfa: location.pathname });
    });

    // ---------------- Teklif talep formu ----------------
    var ILGILER = ['Mutfak', 'Gardırop', 'Banyo', 'TV ünitesi', 'Kahve köşesi / vitrin', 'Genç / çocuk odası', 'Yatak odası', 'Vestiyer / antre', 'Komple ev', 'Diğer'];
    function formCiz(kutu) {
        var ilgi = kutu.getAttribute('data-ilgi') || '';
        kutu.innerHTML =
            '<form class="tf" novalidate>' +
            '<div class="tf-izgara">' +
            '<label>Adınız soyadınız<input name="ad" autocomplete="name" maxlength="80" required></label>' +
            '<label>Telefon<input name="telefon" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="05xx xxx xx xx" required></label>' +
            '<label>Ne yaptırmak istiyorsunuz?<select name="ilgi">' + ILGILER.map(function (x) { return '<option' + (x === ilgi ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
            '<label>Semt / ilçe<input name="semt" maxlength="80" placeholder="Örn: Nilüfer, Görükle"></label>' +
            '<label class="tam">Kısaca anlatın (isteğe bağlı)<textarea name="mesaj" rows="3" maxlength="1500" placeholder="Ölçüler, istediğiniz renk, ne zaman lazım…"></textarea></label>' +
            '<label class="tf-tuzak" aria-hidden="true">Web sitesi<input name="site" tabindex="-1" autocomplete="off"></label>' +
            '<label class="tam tf-izin"><input type="checkbox" name="izin"> Bilgilerimin teklif hazırlamak amacıyla Doğançay Mobilya tarafından işlenmesini ve benimle iletişime geçilmesini kabul ediyorum.</label>' +
            '</div>' +
            '<button class="btn btn-dark" type="submit">Ücretsiz teklif iste</button>' +
            '<p class="tf-mesaj" role="status"></p>' +
            '</form>';
        var f = kutu.querySelector('form');
        f.addEventListener('submit', function (e) {
            e.preventDefault();
            var m = f.querySelector('.tf-mesaj'), btn = f.querySelector('button[type=submit]');
            var v = function (n) { return String(f.elements[n].value || '').trim(); };
            var tel = v('telefon').replace(/[^0-9+ ]/g, '');
            m.className = 'tf-mesaj hata';
            if (v('ad').length < 2) { m.textContent = 'Lütfen adınızı yazın.'; f.elements.ad.focus(); return; }
            if (tel.replace(/\D/g, '').length < 10) { m.textContent = 'Lütfen telefon numaranızı eksiksiz yazın.'; f.elements.telefon.focus(); return; }
            if (!f.elements.izin.checked) { m.textContent = 'Devam etmek için onay kutusunu işaretleyin.'; return; }
            if (v('site')) { tamam(); return; }   // bot tuzağı
            btn.disabled = true; m.className = 'tf-mesaj'; m.textContent = 'Gönderiliyor…';
            firestore().then(function (db) {
                return db.collection('talepler').add({
                    ad: v('ad').slice(0, 80), telefon: tel.slice(0, 20), ilgi: v('ilgi').slice(0, 40), semt: v('semt').slice(0, 80),
                    mesaj: v('mesaj').slice(0, 1500), kaynak: KAYNAK, sayfa: location.pathname.slice(-200), izin: true,
                    zaman: firebase.firestore.FieldValue.serverTimestamp()
                });
            }).then(function () {
                olay('generate_lead', { ilgi: v('ilgi'), kaynak: KAYNAK });
                tamam();
            }).catch(function (err) {
                console.warn(err);
                btn.disabled = false; m.className = 'tf-mesaj hata';
                m.innerHTML = 'Şu an gönderilemedi. Lütfen <a class="js-wa" href="' + waLink('Merhaba, ' + v('ilgi') + ' için teklif almak istiyorum. Adım: ' + v('ad')) + '" target="_blank" rel="noopener">WhatsApp\'tan yazın</a>.';
            });
            function tamam() {
                kutu.innerHTML = '<div class="tf-tamam"><b>Talebiniz bize ulaştı.</b><p>En kısa sürede sizi arayacağız. Beklemek istemezseniz WhatsApp\'tan da yazabilirsiniz.</p>' +
                    '<a class="btn btn-wa" href="' + waLink('Merhaba, siteden teklif talebi bıraktım. Adım: ' + v('ad')) + '" target="_blank" rel="noopener">WhatsApp\'tan yaz</a></div>';
            }
        });
    }
    function waLink(metin) {
        var no = String(A.whatsapp || '').replace(/[^0-9]/g, '');
        return (no ? 'https://wa.me/' + no : 'https://api.whatsapp.com/send') + '?text=' + encodeURIComponent(metin);
    }
    window.DMS.waLink = waLink;

    // ---------------- Mobil alt iletişim çubuğu ----------------
    function mobilCubuk() {
        if (document.querySelector('.dm-mobil-bar')) return;
        var tel = String(A.telefon || '').replace(/[^0-9+]/g, '');
        var hedef = document.querySelector('.dm-talep-formu') ? '#teklif' : 'index.html#teklif';
        var b = document.createElement('nav');
        b.className = 'dm-mobil-bar'; b.setAttribute('aria-label', 'Hızlı iletişim');
        b.innerHTML = (tel ? '<a href="tel:' + esc(tel) + '"><svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>Ara</a>' : '') +
            '<a class="wa" href="' + waLink('Merhaba Doğançay Mobilya, bilgi almak istiyorum.') + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M12.05 21.5a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.93.95-3.48-.22-.36a9.43 9.43 0 0 1-1.44-5.02c0-5.21 4.24-9.45 9.46-9.45a9.4 9.4 0 0 1 9.46 9.47c0 5.21-4.24 9.45-9.45 9.45M20.09 4A11.3 11.3 0 0 0 12.05.67C5.78.67.68 5.77.67 12.04c0 2 .52 3.96 1.52 5.68L.57 23.33l5.75-1.51a11.3 11.3 0 0 0 5.72 1.46c6.27 0 11.37-5.1 11.38-11.37A11.3 11.3 0 0 0 20.09 4"/></svg>WhatsApp</a>' +
            '<a class="ana" href="' + hedef + '">Teklif iste</a>';
        document.body.appendChild(b);
        document.body.classList.add('mobil-barli');
    }

    document.addEventListener('DOMContentLoaded', function () {
        document.querySelectorAll('.dm-talep-formu').forEach(formCiz);
        mobilCubuk();
    });
})();
