#!/usr/bin/env python3
"""sitemap.xml'i depodaki herkese açık sayfalardan yeniden üretir.
Kullanım: python3 scripts/sitemap.py"""
import glob, os
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://rcihat16.github.io/dogancaymob/'

def uret():
    satir = [('', '1.0')]
    satir += [(os.path.basename(f), '0.8') for f in sorted(glob.glob(os.path.join(KOK, '*-bursa.html')))]
    satir += [(x, '0.7') for x in ('projeler.html', 'randevu.html', 'servis.html') if os.path.exists(os.path.join(KOK, x))]
    satir += [(os.path.basename(f), '0.6') for f in sorted(glob.glob(os.path.join(KOK, 'proje-*.html')))]
    xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    xml += [f'  <url><loc>{SITE}{d}</loc><priority>{p}</priority></url>' for d, p in satir]
    xml.append('</urlset>')
    open(os.path.join(KOK, 'sitemap.xml'), 'w').write('\n'.join(xml) + '\n')
    return len(satir)

if __name__ == '__main__':
    print('sitemap:', uret(), 'adres')
