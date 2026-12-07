#!/usr/bin/env python3
"""Doğançay Mobilya – "Gönye D" kurumsal logo üretici.

Bütün logo dosyalarını tek kaynaktan üretir (yazılar vektör yola çevrilir, yazı tipi gerekmez):
  assets/marka/*.svg  → vektör logolar
  PNG'ler ayrıca scripts/marka/png-uret.js ile (Chromium) üretilir.

Kullanım:  pip install fonttools  &&  python3 scripts/marka/logo-uret.py
Yazı tipi: Outfit (SIL Open Font License) – scripts/marka/fonts/Outfit.ttf
"""
import os, json
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

KOK = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FONT = os.path.join(KOK, 'scripts', 'marka', 'fonts', 'Outfit.ttf')
CIKTI = os.path.join(KOK, 'assets', 'marka')

KOYU, KIRIK_BEYAZ, ALTIN, GRI = '#202326', '#F5F4F0', '#B49A70', '#5C6066'
_f = {}

def font(w):
    if w not in _f:
        _f[w] = instancer.instantiateVariableFont(TTFont(FONT), {'wght': w})
    return _f[w]

def yazi_olc(w, metin, cap, iz):
    """Mürekkep sınırları (x0, genişlik) – iz: harf aralığı (em)."""
    f = font(w); gs = f.getGlyphSet(); cm = f.getBestCmap(); upm = f['head'].unitsPerEm
    s = cap / f['OS/2'].sCapHeight
    bp = BoundsPen(gs); x = 0.0
    for i, ch in enumerate(metin):
        g = cm[ord(ch)]
        gs[g].draw(TransformPen(bp, (s, 0, 0, -s, x, 0)))
        x += gs[g].width * s + (iz * upm * s if i < len(metin) - 1 else 0)
    b = bp.bounds
    return b[0], b[2] - b[0]

def yazi_yol(w, metin, cap, iz, x, y):
    """Yazıyı SVG yoluna çevirir; x: mürekkebin sol kenarı, y: taban çizgisi."""
    f = font(w); gs = f.getGlyphSet(); cm = f.getBestCmap(); upm = f['head'].unitsPerEm
    s = cap / f['OS/2'].sCapHeight
    x0, _ = yazi_olc(w, metin, cap, iz)
    pen = SVGPathPen(gs, ntos=lambda v: ('%.2f' % v).rstrip('0').rstrip('.'))
    cx = x - x0
    for i, ch in enumerate(metin):
        g = cm[ord(ch)]
        gs[g].draw(TransformPen(pen, (s, 0, 0, -s, cx, y)))
        cx += gs[g].width * s + (iz * upm * s if i < len(metin) - 1 else 0)
    return pen.getCommands()

def iz_bul(w, metin, cap, hedef):
    """Yazının mürekkep genişliği hedefe eşit olacak harf aralığını bulur (iki yana yaslı kilit)."""
    a, b = -0.1, 2.0
    for _ in range(40):
        m = (a + b) / 2
        if yazi_olc(w, metin, cap, m)[1] < hedef: a = m
        else: b = m
    return (a + b) / 2

# ---------------------------------------------------------------- sembol (100 × 100 ızgara)
DIS = 'M10 10H62L90 38V62L62 90H10Z'
IC = 'M29 29H54L71 46V54L54 71H29Z'
DERZ = 2.6

def sembol(renk, altin=None, derz=True, kimlik='g'):
    """Gönye D: 45° pahlı panel profili (her yerde 19 birim et kalınlığı).
    derz: sol köşelerde gönye birleşim boşlukları (küçük boyda kapatılır). altin: üst derzde ince vurgu."""
    if not derz:
        return f'<path fill="{renk}" fill-rule="evenodd" d="{DIS}{IC}"/>'
    # derzler şeffaf kalsın diye D iki parçaya bölünür: gövde ve sol dikme (maske/filtre yok)
    h = DERZ / 2 * 1.41421356
    govde = f'M{10 + h:.2f} 10H62L90 38V62L62 90H{10 + h:.2f}L{29 + h:.2f} 71H54L71 54V46L54 29H{29 + h:.2f}Z'
    dikme = f'M10 {10 + h:.2f}L29 {29 + h:.2f}V{71 - h:.2f}L10 {90 - h:.2f}Z'
    s = f'<path fill="{renk}" d="{govde}"/><path fill="{renk}" d="{dikme}"/>'
    if altin:
        s += f'<path stroke="{altin}" stroke-width="1.2" d="M10.6 10.6L28.4 28.4"/>'
    return s

def svg(vb, govde, baslik='Doğançay Mobilya'):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="{baslik}">'
            f'<title>{baslik}</title>{govde}</svg>\n')

# ---------------------------------------------------------------- kilitler
ANA_W, ALT_W = 470, 500
ALT_IZ = 0.5
ANA_IZ = 0.14

def yatay(renk, alt_renk, altin):
    """Sembol + DOĞANÇAY / MOBİLYA (iki yana yaslı). Yükseklik 100 birim = sembol."""
    cap1 = 34
    x = 128
    _, gen1 = yazi_olc(ANA_W, 'DOĞANÇAY', cap1, ANA_IZ)
    cap2 = 15
    d1 = yazi_yol(ANA_W, 'DOĞANÇAY', cap1, ANA_IZ, x, 52)
    ax = x + 30 if altin else x
    d2 = yazi_yol(ALT_W, 'MOBİLYA', cap2, 0.42, ax, 82)
    g = sembol(renk, altin) + f'<path fill="{renk}" d="{d1}"/><path fill="{alt_renk}" d="{d2}"/>'
    if altin:
        g += f'<path fill="{altin}" d="M{x} {82 - cap2 / 2 - 0.8:.2f}h22v1.6h-22z"/>'
    W = x + gen1
    return svg(f'8 8 {W - 6:.1f} 84', g), (W - 6) / 84

def dikey(renk, alt_renk, altin):
    cap1, cap2 = 30, 11
    _, gen1 = yazi_olc(ANA_W, 'DOĞANÇAY', cap1, ANA_IZ)
    _, gen2 = yazi_olc(ALT_W, 'MOBİLYA', cap2, ALT_IZ)
    W = gen1
    sx = (W - 80) / 2 - 10
    d1 = yazi_yol(ANA_W, 'DOĞANÇAY', cap1, ANA_IZ, 0, 140)
    d2 = yazi_yol(ALT_W, 'MOBİLYA', cap2, ALT_IZ, (W - gen2) / 2, 170)
    g = f'<g transform="translate({sx:.2f} 0)">{sembol(renk, altin)}</g><path fill="{renk}" d="{d1}"/><path fill="{alt_renk}" d="{d2}"/>'
    if altin:
        g += f'<path fill="{altin}" d="M{(W - 24) / 2:.2f} 151h24v1.4h-24z"/>'
    return svg(f'0 10 {W:.1f} 162', g)

def ikon(renk, zemin, altin, pay=22, kose=0, derz=True):
    """Kare uygulama ikonu. kose: köşe yuvarlatma (birim), 0 = kare (işletim sistemi kendisi keser)."""
    n = 100 + 2 * pay
    zem = f'<rect x="{-pay}" y="{-pay}" width="{n}" height="{n}" rx="{kose}" fill="{zemin}"/>' if zemin else ''
    return svg(f'{-pay} {-pay} {n} {n}', zem + sembol(renk, altin, derz))

def sosyal():
    """1200 × 630 paylaşım görseli (Open Graph)."""
    cap1, cap2 = 64, 22
    _, gen1 = yazi_olc(ANA_W, 'DOĞANÇAY', cap1, ANA_IZ)
    sk = 1.9; sw = 80 * sk
    toplam = sw + 60 + gen1
    x0 = (1200 - toplam) / 2
    sy = 315 - 50 * sk
    tx = x0 + sw + 60
    d1 = yazi_yol(ANA_W, 'DOĞANÇAY', cap1, ANA_IZ, tx, 315)
    d2 = yazi_yol(ALT_W, 'MOBİLYA', cap2, ALT_IZ, tx + 54, 372)
    d3 = yazi_yol(400, 'ÖZEL ÖLÇÜ MOBİLYA  ·  İÇ MEKÂN TASARIMI  ·  BURSA', 13, 0.22, 0, 0)
    _, g3 = yazi_olc(400, 'ÖZEL ÖLÇÜ MOBİLYA  ·  İÇ MEKÂN TASARIMI  ·  BURSA', 13, 0.22)
    d3 = yazi_yol(400, 'ÖZEL ÖLÇÜ MOBİLYA  ·  İÇ MEKÂN TASARIMI  ·  BURSA', 13, 0.22, (1200 - g3) / 2, 560)
    g = (f'<rect width="1200" height="630" fill="{KOYU}"/>'
         f'<g transform="translate({x0 - 10 * sk:.1f} {sy:.1f}) scale({sk})">{sembol(KIRIK_BEYAZ, ALTIN)}</g>'
         f'<path fill="{KIRIK_BEYAZ}" d="{d1}"/><path fill="{ALTIN}" d="M{tx:.1f} 360h40v2.4h-40z"/><path fill="#C9C6BF" d="{d2}"/>'
         f'<path fill="#8E8B85" d="{d3}"/>')
    return svg('0 0 1200 630', g)

if __name__ == '__main__':
    os.makedirs(CIKTI, exist_ok=True)
    yaz = lambda ad, s: open(os.path.join(CIKTI, ad), 'w').write(s)
    ana, oran = yatay(KOYU, GRI, ALTIN)
    yaz('logo-yatay.svg', ana)                                         # ana logo / web üst menü
    yaz('logo-yatay-beyaz.svg', yatay(KIRIK_BEYAZ, '#C9C6BF', ALTIN)[0])   # koyu zemin
    yaz('logo-yatay-siyah.svg', yatay('#000000', '#000000', None)[0])       # tek renk siyah
    yaz('logo-yatay-tek-beyaz.svg', yatay('#FFFFFF', '#FFFFFF', None)[0])   # tek renk beyaz
    yaz('logo-dikey.svg', dikey(KOYU, GRI, ALTIN))
    yaz('logo-dikey-beyaz.svg', dikey(KIRIK_BEYAZ, '#C9C6BF', ALTIN))
    yaz('logo-dikey-siyah.svg', dikey('#000000', '#000000', None))
    yaz('sembol.svg', svg('8 8 84 84', sembol(KOYU, ALTIN)))
    yaz('sembol-siyah.svg', svg('8 8 84 84', sembol('#000000')))
    yaz('sembol-beyaz.svg', svg('8 8 84 84', sembol('#FFFFFF')))
    yaz('favicon.svg', ikon(KIRIK_BEYAZ, KOYU, None, pay=14, kose=22, derz=False))
    yaz('ikon.svg', ikon(KIRIK_BEYAZ, KOYU, ALTIN, pay=22))
    yaz('ikon-maskable.svg', ikon(KIRIK_BEYAZ, KOYU, ALTIN, pay=48))
    yaz('sosyal-paylasim.svg', sosyal())
    json.dump({'yatayOran': round(oran, 4)}, open(os.path.join(CIKTI, 'olculer.json'), 'w'))
    print('üretildi:', sorted(os.listdir(CIKTI)), 'yatay en/boy', round(oran, 3))
