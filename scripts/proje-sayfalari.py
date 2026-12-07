#!/usr/bin/env python3
"""Paneldeki "Statik sayfa verisi (JSON)" ile indirilen projeler.json'dan arama motoru için
sunucuda hazır (statik) proje sayfaları üretir: proje-{adres}.html. Ardından sitemap.xml güncellenir.
Kullanım: python3 scripts/proje-sayfalari.py projeler.json
Yalnız yayında ve izinli projeler işlenir. Sayfadaki her bilgi paneldeki kayıttan gelir; uydurma içerik eklenmez."""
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
    baslik = p.get('metaBaslik') or f"{p['baslik']}{' – ' + p['ilce'] if p.get('ilce') else ''} | Doğançay Mobilya"
    aciklama = p.get('metaAciklama') or (p.get('aciklama') or '')[:155]
    fotolar = p.get('sonra') or []
    ld = [{'@context': 'https://schema.org', '@type': 'CreativeWork', 'name': p['baslik'], 'description': aciklama, 'url': url,
           'image': [mutlak(u) for u in fotolar + (p.get('once') or [])], 'genre': p.get('kategori') or None,
           'creator': {'@type': 'FurnitureStore', 'name': 'Doğançay Mobilya', 'url': SITE}},
          {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
              {'@type': 'ListItem', 'position': 1, 'name': 'Ana sayfa', 'item': SITE},
              {'@type': 'ListItem', 'position': 2, 'name': 'Projeler', 'item': SITE + 'projeler.html'},
              {'@type': 'ListItem', 'position': 3, 'name': p['baslik'], 'item': url}]}]
    if p.get('ilce'): ld[0]['locationCreated'] = {'@type': 'Place', 'name': p['ilce'] + ', Bursa'}
    ld[0] = {k: v for k, v in ld[0].items() if v is not None}
    liste = lambda l: ''.join(f'<li>{e(x)}</li>' for x in (l or []) if x)
    img = lambda l, ad: ''.join(f'<img src="{e(u)}" alt="{e(p["baslik"] + " – " + ad)}" loading="lazy" style="width:100%;border-radius:14px;margin-bottom:10px">' for u in (l or []))
    foto = (f'<div><h2 style="font-size:22px">Öncesi</h2>{img(p.get("once"), "öncesi")}</div><div><h2 style="font-size:22px">Sonrası</h2>{img(fotolar, "sonrası")}</div>'
            if p.get('once') else f'<div style="grid-column:1/-1">{img(fotolar, "fotoğraf")}</div>')
    detay = ''
    if p.get('malzemeler'): detay += f'<div><h2 style="font-size:24px">Kullanılan malzemeler</h2><ul>{liste(p["malzemeler"])}</ul></div>'
    if p.get('ozellikler'): detay += f'<div><h2 style="font-size:24px">Tasarım özellikleri</h2><ul>{liste(p["ozellikler"])}</ul></div>'
    if p.get('uygulama'): detay += f'<div style="grid-column:1/-1"><h2 style="font-size:24px">Uygulama detayları</h2><p style="white-space:pre-line">{e(p["uygulama"])}</p></div>'
    govde = f'''    <section class="kat-hero"><div class="wrap"><nav style="font-size:13px;color:var(--muted)"><a href="./" style="color:inherit">Ana sayfa</a> › <a href="projeler.html" style="color:inherit">Projeler</a> › {e(p['baslik'])}</nav>
        <span class="eyebrow" style="display:block;margin-top:14px">{e(p.get('kategori'))}{(' · ' + e(p['ilce']) + ', Bursa') if p.get('ilce') else ''}</span>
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
    s = re.sub(r'<meta property="og:image" content="[^"]*">', f'<meta property="og:image" content="{e(mutlak(fotolar[0]))}">', s, count=1)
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
    n = 0
    for p in veri:
        if not (p.get('yayinda') and p.get('izin') and p.get('sonra')): continue
        ad, icerik = sayfa(sablon, p)
        open(os.path.join(KOK, ad), 'w', encoding='utf-8').write(icerik); n += 1
    print('proje sayfası:', n, '· sitemap:', sitemap.uret())
