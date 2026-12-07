#!/usr/bin/env python3
"""Paneldeki "Statik sayfa verisi (JSON)" ile indirilen projeler.json'dan arama motoru için
sunucuda hazır (statik) proje sayfaları üretir: proje-{adres}.html. Ardından sitemap.xml güncellenir.
Kullanım: python3 scripts/proje-sayfalari.py projeler.json
Yalnız yayında ve izinli projeler işlenir. Sayfadaki her bilgi paneldeki kayıttan gelir; uydurma içerik eklenmez.
V5: bölge (semt), paylaşım görseli (ogGorsel), fotoğraf alt metinleri (fotoAltlar); aynı başlık iki sayfada olmaz;
telefon / e-posta gibi kişisel bilgi içeren proje yayınlanmaz. Kontrol: python3 scripts/seo-kontrol.py"""
import html, json, os, re, sys
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://rcihat16.github.io/dogancaymob/'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sitemap

def e(x): return html.escape(str(x or ''), quote=True)
def mutlak(u): return u if re.match(r'^https?://', u) else SITE + u.lstrip('./')

def sayfa(sablon, p):
    slug = p['slug']
    if not re.fullmatch(r'[a-z0-9-]{3,80}', slug): raise ValueError('geçersiz adres: ' + slug)
    url = SITE + f'proje-{slug}.html'
    yer = ', '.join(x for x in (p.get('bolge'), p.get('ilce')) if x)
    baslik = p.get('metaBaslik') or f"{p['baslik']}{' – ' + yer if yer else ''} | Doğançay Mobilya"
    aciklama = p.get('metaAciklama') or (p.get('aciklama') or '')[:155]
    fotolar = p.get('sonra') or []
    ld = [{'@context': 'https://schema.org', '@type': 'CreativeWork', 'name': p['baslik'], 'description': aciklama, 'url': url,
           'image': [mutlak(u) for u in fotolar + (p.get('once') or [])], 'genre': p.get('kategori') or None,
           'creator': {'@type': 'FurnitureStore', 'name': 'Doğançay Mobilya', 'url': SITE}},
          {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
              {'@type': 'ListItem', 'position': 1, 'name': 'Ana sayfa', 'item': SITE},
              {'@type': 'ListItem', 'position': 2, 'name': 'Projeler', 'item': SITE + 'projeler.html'},
              {'@type': 'ListItem', 'position': 3, 'name': p['baslik'], 'item': url}]}]
    if yer: ld[0]['locationCreated'] = {'@type': 'Place', 'name': yer + ', Bursa'}
    ld[0] = {k: v for k, v in ld[0].items() if v is not None}
    liste = lambda l: ''.join(f'<li>{e(x)}</li>' for x in (l or []) if x)
    def img(l, ad, altlar=None):
        l = l or []; altlar = altlar or []
        return ''.join(f'<img src="{e(u)}" alt="{e(altlar[i] if i < len(altlar) and altlar[i] else p["baslik"] + " – " + ad + (" " + str(i + 1) if len(l) > 1 else ""))}" loading="lazy" style="width:100%;border-radius:14px;margin-bottom:10px">' for i, u in enumerate(l))
    foto = (f'<div><h2 style="font-size:22px">Öncesi</h2>{img(p.get("once"), "öncesi")}</div><div><h2 style="font-size:22px">Sonrası</h2>{img(fotolar, "sonrası", p.get("fotoAltlar"))}</div>'
            if p.get('once') else f'<div style="grid-column:1/-1">{img(fotolar, "fotoğraf", p.get("fotoAltlar"))}</div>')
    detay = ''
    if p.get('malzemeler'): detay += f'<div><h2 style="font-size:24px">Kullanılan malzemeler</h2><ul>{liste(p["malzemeler"])}</ul></div>'
    if p.get('ozellikler'): detay += f'<div><h2 style="font-size:24px">Tasarım özellikleri</h2><ul>{liste(p["ozellikler"])}</ul></div>'
    if p.get('uygulama'): detay += f'<div style="grid-column:1/-1"><h2 style="font-size:24px">Uygulama detayları</h2><p style="white-space:pre-line">{e(p["uygulama"])}</p></div>'
    govde = f'''    <section class="kat-hero"><div class="wrap"><nav style="font-size:13px;color:var(--muted)"><a href="./" style="color:inherit">Ana sayfa</a> › <a href="projeler.html" style="color:inherit">Projeler</a> › {e(p['baslik'])}</nav>
        <span class="eyebrow" style="display:block;margin-top:14px">{e(p.get('kategori'))}{(' · ' + e(yer) + ', Bursa') if yer else ''}</span>
        <h1>{e(p['baslik'])}</h1>{('<p class="lead">' + e(p['aciklama']) + '</p>') if p.get('aciklama') else ''}
        <div class="hero-cta"><a class="btn btn-dark js-wa-proje" href="#" target="_blank" rel="noopener">WhatsApp'tan benzerini iste</a><a class="btn btn-line" href="#teklif">Teklif formu</a></div></div></section>
    <section class="alt" style="padding-top:30px"><div class="wrap kat-ikili">{foto}</div></section>
    <section><div class="wrap kat-ikili">{detay}</div></section>
'''
    s = sablon
    s = re.sub(r'<title>.*?</title>', f'<title>{e(baslik)}</title>', s, count=1)
    s = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{e(aciklama)}">', s, count=1)
    s = re.sub(r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{e(baslik)}">', s, count=1)
    s = re.sub(r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{e(aciklama)}">', s, count=1)
    s = re.sub(r'<meta property="og:image" content="[^"]*">', f'<meta property="og:image" content="{e(mutlak(p.get("ogGorsel") or fotolar[0]))}">', s, count=1)
    s = s.replace(f'{SITE}projeler.html"', f'{url}"')
    s = s.replace('</head>', '    <script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace('</', '<\\/') + '</script>\n</head>', 1)
    a, b = s.index('<main>') + len('<main>'), s.index('    <section id="teklif"')
    s = s[:a] + '\n' + govde + s[b:]
    s = s.replace('<script src="assets/js/site-projeler.js"></script>',
                  '<script>document.querySelectorAll(".js-wa-proje").forEach(function (a) { a.href = DMS.waLink(' + json.dumps('Merhaba Doğançay Mobilya, sitenizdeki "' + p['baslik'] + '" projesine benzer bir iş için teklif almak istiyorum.', ensure_ascii=False) + '); });</script>')
    return f'proje-{slug}.html', s

if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit('Kullanım: python3 scripts/proje-sayfalari.py projeler.json')
    veri = json.load(open(sys.argv[1], encoding='utf-8'))
    sablon = open(os.path.join(KOK, 'projeler.html'), encoding='utf-8').read()
    n, basliklar = 0, set()
    KISISEL = re.compile(r'(\b0?5\d{2}\s?\d{3}\s?\d{2}\s?\d{2}\b|[\w.+-]+@[\w-]+\.[\w.]+)')
    for p in veri:
        if not (p.get('yayinda') and p.get('izin') and p.get('sonra')): continue
        for gizli in ('musteri', 'telefon', 'adres', 'siparisId', 'izinNotu'): p.pop(gizli, None)
        metin = ' '.join(str(p.get(k) or '') for k in ('baslik', 'aciklama', 'uygulama', 'bolge', 'metaBaslik', 'metaAciklama')) + ' ' + ' '.join(p.get('fotoAltlar') or [])
        if KISISEL.search(metin): print('ATLANDI (kişisel bilgi içeriyor):', p.get('slug')); continue
        ad, icerik = sayfa(sablon, p)
        b = re.search(r'<title>(.*?)</title>', icerik).group(1)
        if b in basliklar: print('ATLANDI (aynı başlık başka sayfada var):', p.get('slug')); continue
        basliklar.add(b)
        open(os.path.join(KOK, ad), 'w', encoding='utf-8').write(icerik); n += 1
    print('proje sayfası:', n, '· sitemap:', sitemap.uret())
