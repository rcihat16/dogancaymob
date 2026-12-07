// ============================================================================
// Doğançay Mobilya – herkese açık proje sayfaları
//  projeler.html            → proje kataloğu (iş ortağı bağlantısı: projeler.html?ref=KOD)
//  proje.html?p=slug        → proje detay sayfası (başlık, meta ve yapılandırılmış veri sayfada oluşturulur)
// Veri: Firestore "projeler" (yalnız yayinda == true olanlar okunabilir; müşteri izni olmadan yayına alınamaz)
//       + site-ayarlar.js içindeki galeri fotoğrafları (ek bilgi uydurulmaz, yalnız başlık ve kategori)
// ============================================================================
(function () {
    'use strict';
    var A = window.SITE_AYARLARI || {};
    var esc = DMS.esc;
    var KOK = location.origin + location.pathname.replace(/[^/]*$/, '');
    function mutlak(u) { return /^https?:\/\//.test(u) ? u : KOK + String(u || '').replace(/^\.?\//, ''); }
    function yayindakiler() {
        return DMS.firestore().then(function (db) {
            return db.collection('projeler').where('yayinda', '==', true).limit(60).get();
        }).then(function (sn) {
            var l = []; sn.forEach(function (d) { var x = d.data(); x.slug = d.id; l.push(x); });
            l.sort(function (a, b) { return String(b.tamamlanma || '').localeCompare(String(a.tamamlanma || '')); });
            return l;
        }).catch(function (e) { console.warn('Projeler okunamadı', e && e.message); return []; });
    }
    function kart(p) {
        var foto = (p.sonra && p.sonra[0]) || (p.once && p.once[0]) || 'assets/marka/sosyal-paylasim.png';
        return '<article class="project"><a href="proje.html?p=' + encodeURIComponent(p.slug) + '" style="color:inherit;text-decoration:none"><div class="media"><img src="' + esc(foto) + '" alt="' + esc(p.baslik) + ' – Doğançay Mobilya" loading="lazy"></div>' +
            '<div class="body"><span>' + esc(p.kategori || '') + (p.ilce ? ' · ' + esc(p.ilce) : '') + '</span><h3>' + esc(p.baslik) + '</h3></div></a></article>';
    }
    function galeriKart(g) {
        return '<article class="project"><div class="media">' + (g.tasarim ? '<span class="tasarim-etiket">3D tasarım</span>' : '') + '<img src="' + esc(g.sonra) + '" alt="' + esc(g.baslik) + ' – Doğançay Mobilya Bursa" loading="lazy"></div>' +
            '<div class="body"><span>' + esc(g.kategori || '') + '</span><h3>' + esc(g.baslik) + '</h3></div></article>';
    }

    // ---------------- Katalog ----------------
    var katalog = document.getElementById('dmKatalog');
    if (katalog) {
        if (DMS.ref) {
            var b = document.getElementById('dmOrtakBant');
            if (b) { b.style.display = ''; b.innerHTML = 'Bu katalog size iş ortağımız aracılığıyla iletildi. Teklif talebiniz referans koduyla (<b>' + esc(DMS.ref) + '</b>) kaydedilir.'; }
        }
        var galeri = (A.projeler || []).filter(function (g) { return g.sonra; });
        katalog.innerHTML = galeri.map(galeriKart).join('');
        yayindakiler().then(function (l) {
            if (!l.length) return;
            var k = document.getElementById('dmDetayliProjeler');
            if (k) { k.parentNode.style.display = ''; k.innerHTML = l.map(kart).join(''); }
        });
    }

    // ---------------- Proje detay ----------------
    var detay = document.getElementById('dmProjeDetay');
    if (detay) {
        var slug = new URLSearchParams(location.search).get('p') || '';
        if (!/^[a-z0-9-]{3,80}$/.test(slug)) { yok(); return; }
        DMS.firestore().then(function (db) { return db.collection('projeler').doc(slug).get(); })
            .then(function (d) { if (!d.exists || d.data().yayinda !== true) return yok(); ciz(Object.assign({ slug: slug }, d.data())); })
            .catch(function () { yok(); });
    }
    function yok() {
        document.title = 'Proje bulunamadı – Doğançay Mobilya';
        var m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m);
        detay.innerHTML = '<div class="wrap" style="padding:60px 0"><h1>Proje bulunamadı</h1><p>Bu proje yayından kaldırılmış olabilir. <a href="projeler.html">Tüm projelerimize göz atın</a>.</p></div>';
    }
    function meta(ad, deger, ozellik) {
        var s = ozellik ? 'meta[property="' + ad + '"]' : 'meta[name="' + ad + '"]';
        var m = document.querySelector(s);
        if (!m) { m = document.createElement('meta'); m.setAttribute(ozellik ? 'property' : 'name', ad); document.head.appendChild(m); }
        m.setAttribute('content', deger);
    }
    function ciz(p) {
        var url = KOK + 'proje.html?p=' + encodeURIComponent(p.slug);
        var baslik = p.metaBaslik || (p.baslik + (p.ilce ? ' – ' + p.ilce : '') + ' | Doğançay Mobilya');
        var aciklama = p.metaAciklama || String(p.aciklama || '').slice(0, 155);
        var foto = mutlak((p.sonra && p.sonra[0]) || 'assets/marka/sosyal-paylasim.png');
        document.title = baslik;
        meta('description', aciklama); meta('og:title', baslik, 1); meta('og:description', aciklama, 1); meta('og:image', foto, 1); meta('og:url', url, 1);
        var c = document.querySelector('link[rel=canonical]'); if (c) c.href = url;
        var ld = document.createElement('script'); ld.type = 'application/ld+json';
        ld.textContent = JSON.stringify([{ '@context': 'https://schema.org', '@type': 'CreativeWork', name: p.baslik, description: aciklama, url: url,
            image: (p.sonra || []).concat(p.once || []).map(mutlak), locationCreated: p.ilce ? { '@type': 'Place', name: p.ilce + ', Bursa' } : undefined,
            genre: p.kategori || undefined, creator: { '@type': 'FurnitureStore', name: 'Doğançay Mobilya', url: KOK } },
            { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Ana sayfa', item: KOK },
                { '@type': 'ListItem', position: 2, name: 'Projeler', item: KOK + 'projeler.html' }, { '@type': 'ListItem', position: 3, name: p.baslik, item: url }] }]);
        document.head.appendChild(ld);
        var liste = function (l) { return (l || []).filter(Boolean).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join(''); };
        var foto2 = function (l, ad, altlar) { return (l || []).map(function (u, i) { var alt = (altlar && altlar[i]) || (p.baslik + ' – ' + ad + ((l || []).length > 1 ? ' ' + (i + 1) : '')); return '<img src="' + esc(u) + '" alt="' + esc(alt) + '" loading="lazy" style="width:100%;border-radius:14px;margin-bottom:10px">'; }).join(''); };
        var wa = DMS.waLink('Merhaba Doğançay Mobilya, sitenizdeki "' + p.baslik + '" projesine benzer bir iş için teklif almak istiyorum.');
        detay.innerHTML =
            '<section class="kat-hero"><div class="wrap"><nav style="font-size:13px;color:var(--muted)"><a href="./" style="color:inherit">Ana sayfa</a> › <a href="projeler.html" style="color:inherit">Projeler</a> › ' + esc(p.baslik) + '</nav>' +
            '<span class="eyebrow" style="display:block;margin-top:14px">' + esc(p.kategori || '') + (p.ilce ? ' · ' + (p.bolge ? esc(p.bolge) + ', ' : '') + esc(p.ilce) + ', Bursa' : '') + '</span>' +
            '<h1>' + esc(p.baslik) + '</h1>' + (p.aciklama ? '<p class="lead">' + esc(p.aciklama) + '</p>' : '') +
            '<div class="hero-cta"><a class="btn btn-dark js-wa" href="' + esc(wa) + '" target="_blank" rel="noopener">WhatsApp\'tan benzerini iste</a><a class="btn btn-line" href="#teklif">Teklif formu</a></div></div></section>' +
            '<section class="alt" style="padding-top:30px"><div class="wrap kat-ikili">' +
            ((p.once || []).length ? '<div><h2 style="font-size:22px">Öncesi</h2>' + foto2(p.once, 'öncesi') + '</div><div><h2 style="font-size:22px">Sonrası</h2>' + foto2(p.sonra, 'sonrası', p.fotoAltlar) + '</div>'
                : '<div style="grid-column:1/-1">' + foto2(p.sonra, 'fotoğraf', p.fotoAltlar) + '</div>') +
            '</div></section>' +
            '<section><div class="wrap kat-ikili">' +
            ((p.malzemeler || []).length ? '<div><h2 style="font-size:24px">Kullanılan malzemeler</h2><ul>' + liste(p.malzemeler) + '</ul></div>' : '') +
            ((p.ozellikler || []).length ? '<div><h2 style="font-size:24px">Tasarım özellikleri</h2><ul>' + liste(p.ozellikler) + '</ul></div>' : '') +
            (p.uygulama ? '<div style="grid-column:1/-1"><h2 style="font-size:24px">Uygulama detayları</h2><p style="white-space:pre-line">' + esc(p.uygulama) + '</p></div>' : '') +
            '</div></section>';
        var sec = document.querySelector('.dm-talep-formu select[name=ilgi]'), kat = DMS.esc(p.kategori || '').toLocaleLowerCase('tr-TR');
        if (sec && kat) Array.prototype.forEach.call(sec.options, function (o) { var t = o.text.toLocaleLowerCase('tr-TR'); if (kat.indexOf(t.split(' ')[0]) >= 0 || t.indexOf(kat.split(' ')[0]) >= 0) sec.value = o.value; });
    }
})();
