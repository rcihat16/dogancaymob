#!/usr/bin/env python3
"""Herkese açık sayfaların SEO ve bağlantı kontrolü (V5-9).
Kullanım: python3 scripts/seo-kontrol.py      → sorun varsa listeler ve 1 ile çıkar.
Kontroller: başlık tekrarı, canonical, OG etiketleri, JSON-LD geçerliliği, alt metni olmayan görsel,
kırık iç bağlantı / görsel, sitemap ↔ dosya uyumu, robots.txt kapsamı, proje sayfalarında kişisel bilgi."""
import glob, html.parser, json, os, re, sys
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://rcihat16.github.io/dogancaymob/'
GIZLI = {'panel.html', 'teklif-sunum.html', 'secim.html', 'dolap.html'}          # arama motoruna kapalı sayfalar
KISISEL = re.compile(r'(\b0?5\d{2}\s?\d{3}\s?\d{2}\s?\d{2}\b|[\w.+-]+@[\w-]+\.(?:com|net|org|tr)\b)')

class Ayristir(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(); self.baslik = None; self._b = False; self.meta = {}; self.link = {}; self.img = []; self.href = []; self.src = []; self.ld = []; self._ld = False
    def handle_starttag(self, t, a):
        a = dict(a)
        if t == 'title': self._b = True; self.baslik = ''
        elif t == 'meta': self.meta[a.get('name') or a.get('property') or ''] = a.get('content', '')
        elif t == 'link' and a.get('rel'): self.link[a['rel']] = a.get('href', ''); self.href.append(a.get('href', ''))
        elif t == 'img': self.img.append(a); self.src.append(a.get('src', ''))
        elif t == 'a' and 'href' in a: self.href.append(a['href'])
        elif t == 'script':
            if a.get('type') == 'application/ld+json': self._ld = True; self.ld.append('')
            elif a.get('src'): self.src.append(a['src'])
    def handle_endtag(self, t):
        if t == 'title': self._b = False
        if t == 'script': self._ld = False
    def handle_data(self, d):
        if self._b: self.baslik += d
        if self._ld: self.ld[-1] += d

def yerel(u):
    if not u or u.startswith(('#', 'http://', 'https://', 'mailto:', 'tel:', 'data:', 'javascript:', '//')) or '${' in u or "' +" in u: return None
    return u.split('#')[0].split('?')[0] or None

def kontrol():
    sorun, uyari = [], []
    sayfalar = sorted(os.path.basename(f) for f in glob.glob(os.path.join(KOK, '*.html')))
    basliklar = {}
    for ad in sayfalar:
        metin = open(os.path.join(KOK, ad), encoding='utf-8').read()
        p = Ayristir(); p.feed(metin)
        noindex = 'noindex' in p.meta.get('robots', '')
        if ad in GIZLI and ad != 'panel.html' and not noindex: sorun.append(f'{ad}: arama motoruna kapalı olmalı (noindex yok)')
        if not noindex and ad not in GIZLI:
            if not p.baslik: sorun.append(f'{ad}: <title> yok')
            basliklar.setdefault((p.baslik or '').strip(), []).append(ad)
            if not p.meta.get('description'): sorun.append(f'{ad}: meta description yok')
            can = p.link.get('canonical')
            if not can: sorun.append(f'{ad}: canonical yok')
            elif ad != 'proje.html' and can not in (SITE + ad, SITE + ('' if ad == 'index.html' else ad)): sorun.append(f'{ad}: canonical başka sayfayı gösteriyor ({can})')
            for og in ('og:title', 'og:description', 'og:image'):
                if not p.meta.get(og): sorun.append(f'{ad}: {og} yok')
        elif p.link.get('canonical') and noindex: uyari.append(f'{ad}: noindex sayfada canonical var')
        for i, blok in enumerate(p.ld):
            try: json.loads(blok)
            except Exception as e: sorun.append(f'{ad}: JSON-LD {i + 1} geçersiz ({e})')
        for im in p.img:
            if im.get('alt') is None: sorun.append(f'{ad}: alt metni olmayan görsel {im.get("src")}')
        for u in p.href + p.src:
            y = yerel(u)
            if y and not os.path.exists(os.path.join(KOK, y)): sorun.append(f'{ad}: kırık bağlantı → {u}')
        if ad.startswith('proje-') and KISISEL.search(re.sub(r'<script.*?</script>', '', metin, flags=re.S)): sorun.append(f'{ad}: telefon / e-posta gibi kişisel bilgi içeriyor')
    for b, l in basliklar.items():
        if len(l) > 1: sorun.append(f'Aynı başlık birden çok sayfada: "{b}" → {", ".join(l)}')
    # sitemap
    sm = os.path.join(KOK, 'sitemap.xml')
    if os.path.exists(sm):
        for loc in re.findall(r'<loc>(.*?)</loc>', open(sm, encoding='utf-8').read()):
            d = loc.replace(SITE, '') or 'index.html'
            if not os.path.exists(os.path.join(KOK, d)): sorun.append(f'sitemap: dosyası olmayan adres {loc}')
            if d in GIZLI: sorun.append(f'sitemap: gizli sayfa listelenmiş {loc}')
    else: sorun.append('sitemap.xml yok')
    rb = open(os.path.join(KOK, 'robots.txt'), encoding='utf-8').read() if os.path.exists(os.path.join(KOK, 'robots.txt')) else ''
    for g in GIZLI:
        if f'Disallow: /{g}' not in rb: sorun.append(f'robots.txt: /{g} kapatılmamış')
    if 'Sitemap:' not in rb: sorun.append('robots.txt: Sitemap satırı yok')
    return sorun, uyari, len(sayfalar)

if __name__ == '__main__':
    s, u, n = kontrol()
    for x in u: print('uyarı:', x)
    for x in s: print('SORUN:', x)
    print(f'{n} sayfa kontrol edildi · {len(s)} sorun · {len(u)} uyarı')
    sys.exit(1 if s else 0)
