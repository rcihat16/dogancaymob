# Kategori bazlı SEO sayfalarını üretir: python3 scripts/seo-sayfalari.py
# Metinleri değiştirmek için aşağıdaki SAYFALAR listesini düzenleyip betiği yeniden çalıştırın.
import json, html, os
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://rcihat16.github.io/dogancaymob/'
ADRES = {"@type": "PostalAddress", "streetAddress": "Akçalar, Belediye Sk. No:20", "postalCode": "16250", "addressLocality": "Nilüfer", "addressRegion": "Bursa", "addressCountry": "TR"}
SAYFALAR = [
 dict(dosya='mutfak-dolabi-bursa.html', ilgi='Mutfak', baslik='Bursa Mutfak Dolabı | Ölçüye Özel Lake ve MDF Mutfak – Doğançay Mobilya',
  aciklama='Bursa Nilüfer Akçalar atölyemizde ölçüye özel mutfak dolabı: lake, membran ve MDF kapak, vitrinli üst dolap, LED aydınlatma. Ücretsiz keşif ve ölçü.',
  h1='Bursa’da ölçüye özel <em>mutfak dolabı</em>', lead='Mutfağınızı milimetrik ölçüyle çiziyor, kendi atölyemizde üretiyor ve kendi ekibimizle kuruyoruz. Lake, MDF ya da membran kapak; vitrinli üst dolap, gizli kulp ve LED aydınlatma seçenekleriyle.',
  sol=('Neler yapıyoruz?', ['Alt, üst ve boy dolapları, ankastre fırın ve buzdolabı kabini', 'L, U ve paralel mutfak yerleşimi', 'Vitrinli ve aydınlatmalı üst dolaplar', 'Çekmeceli alt modüller, frenli ray ve menteşe', 'Tezgah ve tezgah arası uygulama yönlendirmesi']),
  sag=('Malzeme seçenekleri', ['Lake kapak (mat / parlak)', 'Düz ve profilli MDF kapak', 'Membran ve lam kapak', 'Alüminyum çerçeveli cam kapak', 'Gizli (profil) kulp veya klasik kulp']),
  foto=['mutfak-vitrin-dolabi', 'mutfak-klasik', 'mutfak-modern-tasarim', 'kahve-kosesi-vitrin'],
  sss=[('Mutfak dolabı ne kadar sürede teslim edilir?', 'Ölçü ve tasarım onayından sonra çoğu mutfak 3–5 hafta içinde üretilip monte edilir. Kesin süreyi teklifte yazılı veriyoruz.'),
       ('Keşif ve ölçü ücretli mi?', 'Bursa içinde keşif ve ölçü ücretsizdir. Yerinde ölçü alıp tesisat noktalarını not ediyoruz.'),
       ('Lake mi MDF mi seçmeliyim?', 'Lake daha pürüzsüz ve canlı görünür; MDF kapak daha ekonomiktir. Kullanım ve bütçenize göre birlikte karar veriyoruz.')]),
 dict(dosya='gardirop-bursa.html', ilgi='Gardırop', baslik='Bursa Gardırop Yaptırma | Ölçüye Özel Gardırop ve Giyinme Odası – Doğançay Mobilya',
  aciklama='Duvardan duvara, menteşeli veya sürgülü kapaklı, iç düzeni size göre gardırop. Bursa Nilüfer atölyemizde üretim, ücretsiz keşif.',
  h1='Ölçüye özel <em>gardırop</em> ve giyinme odası', lead='Tavana kadar boşluk bırakmadan, iç düzenini sizin kullanımınıza göre planladığımız gardıroplar. Askı, raf, çekmece ve aydınlatmalı nişler bir arada.',
  sol=('Neler yapıyoruz?', ['Duvardan duvara ve tavana kadar gardırop', 'Menteşeli ve sürgülü kapak', 'Giyinme odası ve U dolap', 'Çalışma masası ve rafla birleşik genç odası gardırobu', 'İç LED ve cam kapaklı nişler']),
  sag=('İç düzen', ['Uzun ve kısa askı bölümleri', 'Çekmece, takılık ve ayakkabılık', 'Pantolonluk ve aksesuar düzenleyiciler', 'Valiz ve nevresim için üst bölmeler', 'Frenli menteşe ve tam açılır ray']),
  foto=['gardirop-calisma-masasi', 'genc-odasi-gardirop', 'calisma-kosesi', 'yatak-odasi-sifonyer'],
  sss=[('Gardırop fiyatı neye göre belirlenir?', 'Ön yüz metrekaresi, kapak malzemesi, iç düzen ve aksesuarlara göre. Ölçü sonrası kalem kalem yazılı teklif veriyoruz.'),
       ('Eğimli tavan veya niş için yapılır mı?', 'Evet. Çatı katı, kolon ve nişlere göre tamamen özel ölçüde üretiyoruz.'),
       ('Montajı siz mi yapıyorsunuz?', 'Evet, montajı kendi ekibimiz yapar; kapak ayarları ve son kontrol dahildir.')]),
 dict(dosya='banyo-dolabi-bursa.html', ilgi='Banyo', baslik='Bursa Banyo Dolabı | Neme Dayanıklı Ölçüye Özel Banyo Dolabı – Doğançay Mobilya',
  aciklama='Lavabo altı, boy dolabı ve çamaşır makinesi kabini. Neme dayanıklı gövde, ölçüye özel üretim, Bursa’da ücretsiz keşif.',
  h1='Neme dayanıklı <em>banyo dolabı</em>', lead='Lavabo altı dolap, boy dolabı, aynalı dolap ve üst üste çamaşır makinesi–kurutma kabini. Banyonuzun her santimini değerlendiren, neme dayanıklı çözümler.',
  sol=('Neler yapıyoruz?', ['Asma ve ayaklı lavabo altı dolap', 'Boy dolabı ve havluluk', 'Çamaşır makinesi ve kurutma makinesi kabini', 'Aydınlatmalı ayna ve aynalı dolap', 'Tezgah üstü lavabo uyumlu gövde']),
  sag=('Dayanıklılık', ['Neme dayanıklı (MR) gövde seçeneği', 'Kenar bantları sıcak tutkalla', 'Paslanmaz menteşe ve ray', 'Silikon ve derz işleri temiz', 'Makine titreşimine uygun sağlam gövde']),
  foto=['banyo-makine-kabini', 'camasir-dolabi', 'banyo-dolabi'],
  sss=[('Banyo dolabı nemden şişer mi?', 'Neme dayanıklı gövde ve doğru kenar bandı ile şişme riski en aza iner. Malzemeyi banyonun durumuna göre öneriyoruz.'),
       ('Makine kabininde ölçü nasıl alınır?', 'Makinelerinizin model ölçülerini ve havalandırma payını yerinde ölçüp kabini ona göre çiziyoruz.')]),
 dict(dosya='tv-unitesi-bursa.html', ilgi='TV ünitesi', baslik='Bursa TV Ünitesi | Ölçüye Özel Duvar Paneli ve Şömineli TV Ünitesi – Doğançay Mobilya',
  aciklama='Duvar paneli, kablo gizleme, LED aydınlatma ve elektrikli şömine yuvalı ölçüye özel TV ünitesi. Bursa Nilüfer atölyesi.',
  h1='Ölçüye özel <em>TV ünitesi</em> ve duvar paneli', lead='Salonunuzun duvarına göre çizilen TV ünitesi: çıtalı panel, mermer görünümlü yüzey, kablo gizleme, LED çerçeve ve elektrikli şömine yuvası.',
  sol=('Neler yapıyoruz?', ['Asma ve yerden TV ünitesi', 'Çıtalı (lambri) duvar paneli', 'Elektrikli şömine yuvası', 'Kablo kanalı ve priz yerleşimi', 'Gizli LED aydınlatma']),
  sag=('Tasarım seçenekleri', ['Mat lake, ahşap desen veya mermer görünüm', 'Kapaklı, çekmeceli veya açık raflı alt modül', 'Kitaplık ve vitrinle birleşik duvar', 'Altın, siyah veya gizli kulp', 'Tavan ve süpürgelik uyumlu bitiş']),
  foto=['tv-unitesi-somine', 'antre-aynali-konsol'],
  sss=[('Duvara asma TV ünitesi güvenli mi?', 'Duvarın yapısına uygun dübel ve askı sistemiyle monte ediyoruz; taşıma kapasitesini keşifte kontrol ediyoruz.'),
       ('Kablolar görünür mü?', 'Panelin arkasına kablo kanalı ve priz yerleri planlıyoruz; kablolar görünmez.')]),
 dict(dosya='genc-odasi-bursa.html', ilgi='Genç / çocuk odası', baslik='Bursa Genç Odası ve Çocuk Odası | Gardırop, Çalışma Masası, Raf – Doğançay Mobilya',
  aciklama='Küçük odalar için ölçüye özel genç ve çocuk odası: gardırop, çalışma masası, raflar ve aydınlatmalı nişler. Bursa’da üretim ve montaj.',
  h1='Küçük odaya sığan <em>genç odası</em>', lead='Gardırop, çalışma masası, kitaplık ve aydınlatmalı rafları tek bir duvarda birleştirerek küçük odalarda bile ferah bir düzen kuruyoruz.',
  sol=('Neler yapıyoruz?', ['Gardırop + çalışma masası birleşik sistem', 'Duvar rafları ve kitaplık', 'Aydınlatmalı açık nişler', 'Yatak başlığı ve depolamalı karyola uyumu', 'Büyüdükçe dönüşebilen modüller']),
  sag=('Çocuklar için', ['Yuvarlatılmış köşeler', 'Frenli menteşe, sıkışmaya karşı', 'Duvara sabitlenen dolaplar', 'Kolay temizlenen yüzeyler', 'İki renkli, çıtalı kapak seçenekleri']),
  foto=['genc-odasi-gardirop', 'gardirop-calisma-masasi', 'calisma-kosesi'],
  sss=[('Küçük oda için hangi çözüm uygun?', 'Gardırobu masa ve raflarla tek duvarda birleştirmek zemin alanı kazandırır. Keşifte odanıza göre öneri sunuyoruz.')]),
 dict(dosya='kahve-kosesi-bursa.html', ilgi='Kahve köşesi / vitrin', baslik='Bursa Kahve Köşesi ve Vitrin Dolabı | Ölçüye Özel – Doğançay Mobilya',
  aciklama='Kemerli kahve köşesi, alüminyum çerçeveli cam vitrin, açılır masa ve LED aydınlatma. Bursa’da ölçüye özel kahve köşesi.',
  h1='Ölçüye özel <em>kahve köşesi</em> ve vitrin', lead='Kahve makinesi, fincan ve bardaklar için aydınlatmalı vitrinler, kemerli açık raflar ve gerektiğinde açılan masa. Mutfağın ya da salonun en sevilen köşesi.',
  sol=('Neler yapıyoruz?', ['Kemerli açık raf ve nişler', 'Alüminyum çerçeveli cam vitrin', 'Açılır / çekmeceli masa', 'Alt dolap ve çekmeceler', 'Priz ve makine yerleşimi']),
  sag=('Detaylar', ['Raf altı ve dikey LED', 'Ahşap desen veya lake tezgah', 'Füme veya şeffaf cam', 'Siyah, altın veya gizli kulp', 'Tavan ve kornişle uyumlu bitiş']),
  foto=['kahve-kosesi-kemerli', 'kahve-kosesi-vitrin', 'kahve-kosesi-acilir-masa', 'kahve-kosesi-kemerli-tasarim'],
  sss=[('Kahve köşesi ne kadar yer kaplar?', 'Genellikle 120–220 cm genişlik yeterlidir. Duvarınıza göre ölçüye özel çiziyoruz.')]),
]
BASLIKLAR = {'mutfak-modern-tasarim': ('Modern beyaz mutfak', True)}
def foto_baslik(ad):
    return {'mutfak-vitrin-dolabi': 'Aydınlatmalı vitrin dolabı', 'mutfak-klasik': 'Klasik kapaklı mutfak', 'mutfak-modern-tasarim': 'Modern beyaz mutfak (3D tasarım)',
            'kahve-kosesi-vitrin': 'Cam vitrinli kahve köşesi', 'gardirop-calisma-masasi': 'Gardırop ve çalışma masası', 'genc-odasi-gardirop': 'Genç odası gardırobu',
            'calisma-kosesi': 'Çalışma köşesi ve raflar', 'yatak-odasi-sifonyer': 'Şifonyer ve makyaj masası', 'banyo-makine-kabini': 'Banyo dolabı ve makine kabini',
            'camasir-dolabi': 'Çamaşır makinesi dolabı', 'banyo-dolabi': 'Asma banyo dolabı', 'tv-unitesi-somine': 'Şömineli TV ünitesi', 'antre-aynali-konsol': 'Aynalı antre konsolu',
            'kahve-kosesi-kemerli': 'Kemerli kahve köşesi', 'kahve-kosesi-acilir-masa': 'Açılır masalı kahve köşesi', 'kahve-kosesi-kemerli-tasarim': 'Kemerli kahve köşesi (3D tasarım)'}.get(ad, ad)
e = html.escape
def sayfa(p):
    url = SITE + p['dosya']
    ld = [{"@context": "https://schema.org", "@type": "Service", "name": html.unescape(p['h1'].replace('<em>', '').replace('</em>', '')), "serviceType": p['ilgi'], "areaServed": "Bursa", "url": url,
           "provider": {"@type": "FurnitureStore", "name": "Doğançay Mobilya", "url": SITE, "telephone": "+90 542 118 16 66", "address": ADRES}},
          {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in p['sss']]},
          {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Ana sayfa", "item": SITE}, {"@type": "ListItem", "position": 2, "name": p['ilgi'], "item": url}]}]
    foto = ''.join(f'<article class="project"><div class="media"><img src="assets/projeler/{f}.jpg" alt="{e(foto_baslik(f))} – Doğançay Mobilya Bursa" loading="lazy"></div><div class="body"><span>{e(p["ilgi"])}</span><h3>{e(foto_baslik(f))}</h3></div></article>' for f in p['foto'])
    diger = ''.join(f'<a href="{x["dosya"]}">{e(x["ilgi"])}</a>' for x in SAYFALAR if x is not p)
    li = lambda l: ''.join(f'<li>{e(x)}</li>' for x in l)
    return f'''<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{e(p['baslik'])}</title>
    <meta name="description" content="{e(p['aciklama'])}">
    <meta name="theme-color" content="#1c1b19">
    <link rel="canonical" href="{url}">
    <link rel="icon" href="assets/logo.jpg">
    <meta property="og:type" content="website">
    <meta property="og:title" content="{e(p['baslik'])}">
    <meta property="og:description" content="{e(p['aciklama'])}">
    <meta property="og:image" content="{SITE}assets/projeler/{p['foto'][0]}.jpg">
    <meta property="og:url" content="{url}">
    <meta property="og:locale" content="tr_TR">
    <script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <script src="site-ayarlar.js"></script>
    <link rel="stylesheet" href="assets/css/site.css">
</head>
<body>
<header id="top">
    <div class="wrap nav">
        <a href="./" class="logo" aria-label="Doğançay Mobilya ana sayfa">
            <img src="assets/logo-ikon.jpg" alt="" width="34" height="42">
            <span>DOĞANÇAY<small>MOBİLYA · BURSA</small></span>
        </a>
        <ul class="menu">
            <li><a href="./#hizmetler">Hizmetler</a></li>
            <li><a href="./#projeler">Projeler</a></li>
            <li><a href="#teklif">Teklif İste</a></li>
            <li><a href="./#iletisim">İletişim</a></li>
        </ul>
        <div class="nav-actions"><a class="btn btn-dark" href="#teklif">Ücretsiz Teklif</a></div>
    </div>
</header>
<main>
    <section class="kat-hero">
        <div class="wrap">
            <nav style="font-size:13px;color:var(--muted)"><a href="./" style="color:inherit">Ana sayfa</a> › {e(p['ilgi'])}</nav>
            <span class="eyebrow" style="display:block;margin-top:14px">Bursa · Nilüfer · Akçalar atölyesi</span>
            <h1>{p['h1']}</h1>
            <p class="lead">{e(p['lead'])}</p>
            <div class="hero-cta"><a class="btn btn-dark" href="#teklif">Ücretsiz teklif iste</a><a class="btn btn-line js-wa-ilgi" href="#" target="_blank" rel="noopener">WhatsApp'tan yaz</a></div>
        </div>
    </section>
    <section class="alt" style="padding-top:40px">
        <div class="wrap">
            <div class="section-head"><span class="eyebrow">Örnek işlerimiz</span><h2>Atölyemizden çıkan {e(p['ilgi'].lower())} işleri</h2></div>
            <div class="projects">{foto}</div>
        </div>
    </section>
    <section>
        <div class="wrap kat-ikili">
            <div><h2 style="font-size:26px">{e(p['sol'][0])}</h2><ul>{li(p['sol'][1])}</ul></div>
            <div><h2 style="font-size:26px">{e(p['sag'][0])}</h2><ul>{li(p['sag'][1])}</ul></div>
        </div>
    </section>
    <section id="teklif" class="alt">
        <div class="wrap">
            <div class="teklif-kutu">
                <div>
                    <span class="eyebrow">Ücretsiz teklif</span>
                    <h2>{e(p['ilgi'])} için sizi arayalım.</h2>
                    <p style="color:var(--ink-soft)">Keşif ve ölçü ücretsiz. Ölçü sonrası tasarım çizimi ve yazılı teklif hazırlıyoruz.</p>
                    <ul><li>Kendi atölyemizde üretim</li><li>Kendi ekibimizle montaj</li><li>Sipariş durumunu online takip</li></ul>
                </div>
                <div class="dm-talep-formu" data-ilgi="{e(p['ilgi'])}"></div>
            </div>
        </div>
    </section>
    <section class="kat-sss">
        <div class="wrap" style="max-width:860px">
            <h2 style="font-size:28px;margin-bottom:16px">Sık sorulan sorular</h2>
            {''.join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in p['sss'])}
            <h3 style="margin-top:30px;font-size:18px">Diğer hizmetlerimiz</h3>
            <div class="kat-linkler">{diger}</div>
        </div>
    </section>
</main>
<footer>
    <div class="wrap">
        <span>© Doğançay Mobilya · Akçalar, Belediye Sk. No:20, Nilüfer/Bursa</span>
        <span><a href="./">Ana sayfa</a> · <a href="./#takip">Sipariş Takip</a> · <a href="panel.html?mod=tasarim">Kendin Tasarla</a></span>
    </div>
</footer>
<script src="assets/js/site-ortak.js"></script>
<script>
    document.querySelectorAll('.js-wa-ilgi').forEach(function (a) {{ a.href = DMS.waLink('Merhaba Doğançay Mobilya, {p['ilgi'].lower()} için teklif almak istiyorum.'); }});
</script>
</body>
</html>
'''
for p in SAYFALAR:
    open(os.path.join(KOK, p['dosya']), 'w').write(sayfa(p))
harita = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', f'  <url><loc>{SITE}</loc><priority>1.0</priority></url>']
harita += [f'  <url><loc>{SITE}{p["dosya"]}</loc><priority>0.8</priority></url>' for p in SAYFALAR]
harita.append('</urlset>')
open(os.path.join(KOK, 'sitemap.xml'), 'w').write('\n'.join(harita) + '\n')
print('ok', len(SAYFALAR))
