# Doğançay Mobilya – üç logo konsepti (SVG, yazılar vektör yola çevrilmiş)
import os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

KOYU, BEYAZ, ALTIN = '#202326', '#F5F4F0', '#B49A70'
OUT = '/tmp/logo/out'
os.makedirs(OUT, exist_ok=True)
_cache = {}

def font(ad, w):
    k = (ad, w)
    if k not in _cache:
        _cache[k] = instancer.instantiateVariableFont(TTFont(f'/tmp/logo/fonts/{ad}.ttf'), {'wght': w})
    return _cache[k]

def metin(ad, w, yazi, boy, x, y, iz=0.0, kern=True):
    """Yazıyı SVG yoluna çevirir. boy: büyük harf yüksekliği (px). iz: harf aralığı (em). Döner: (path d, genişlik)."""
    f = font(ad, w); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    cap = getattr(f['OS/2'], 'sCapHeight', 0) or upm * 0.7
    s = boy / cap
    kp = {}
    if kern and 'GPOS' in f:
        pass  # büyük harflerde ölçülü iz yeterli; GPOS çiftleri basit tutmak için kullanılmıyor
    pen = SVGPathPen(gs)
    cx = 0.0
    adlar = [cmap[ord(ch)] for ch in yazi]
    for i, g in enumerate(adlar):
        tp = TransformPen(pen, (s, 0, 0, -s, x + cx, y))
        gs[g].draw(tp)
        cx += gs[g].width * s
        if i < len(adlar) - 1:
            cx += iz * upm * s
    # gerçek mürekkep genişliği (son harfin sağ boşluğu hariç)
    bp = BoundsPen(gs); bx = 0.0
    for i, g in enumerate(adlar):
        gs[g].draw(TransformPen(bp, (s, 0, 0, -s, bx, 0)))
        bx += gs[g].width * s + (iz * upm * s if i < len(adlar) - 1 else 0)
    b = bp.bounds
    return pen.getCommands(), b[2], b[0]

def svg(w, h, govde, baslik):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" width="{w:.0f}" height="{h:.0f}" role="img" aria-labelledby="t">'
            f'<title id="t">{baslik}</title>{govde}</svg>\n')

# ---------------------------------------------------------------- semboller (100×100 ızgara)
def sembol_A(r, vurgu):
    """Modül D: bir dikme ve üç yatay modülden kurulan D. Modüller arası derzler ölçülü, modüler üretimi anlatır."""
    g = 5.5
    dis = 'M{x0},10 H52 A40,40 0 0 1 52,90 H{x0} V68 H52 A18,18 0 0 0 52,32 H{x0} Z'.format(x0=28 + g)
    y1, y2 = 36.67, 63.33
    return (f'<clipPath id="ka"><rect x="0" y="0" width="100" height="{y1 - g/2:.2f}"/>'
            f'<rect x="0" y="{y1 + g/2:.2f}" width="100" height="{y2 - y1 - g:.2f}"/><rect x="0" y="{y2 + g/2:.2f}" width="100" height="40"/></clipPath>'
            f'<rect x="10" y="10" width="18" height="80" fill="{r}"/><path clip-path="url(#ka)" d="{dis}" fill="{r}"/>')

def sembol_B(r, vurgu):
    """DÇ monogramı: bir panel dikmesi ve sağı açık bir kase. Birlikte D, kase ve altın çengel birlikte Ç okunur."""
    import math
    cx, cy, R, k = 54, 50, 33, 10
    a = math.radians(42)
    x1, y1 = cx + R * math.cos(a), cy - R * math.sin(a)
    x2, y2 = cx + R * math.cos(a), cy + R * math.sin(a)
    c = vurgu or r
    return (f'<rect x="10" y="12" width="15" height="76" fill="{r}"/>'
            f'<path d="M{x1:.2f},{y1:.2f} A{R},{R} 0 1 0 {x2:.2f},{y2:.2f}" fill="none" stroke="{r}" stroke-width="{k}"/>'
            f'<path d="M{cx},{cy+R:.1f} V{cy+R+9:.1f} Q{cx},{cy+R+15:.1f} {cx-6},{cy+R+15:.1f} H{cx-11}" fill="none" stroke="{c}" stroke-width="4.5"/>')

def sembol_C(r, vurgu):
    """Gönye D: köşeleri 45° pahlı panel profili; sol köşelerde gönye birleşim derzleri."""
    dis = 'M10,10 H62 L90,38 V62 L62,90 H10 Z'
    ic = 'M29,29 H54 L71,46 V54 L54,71 H29 Z'
    d = [f'<path fill-rule="evenodd" d="{dis} {ic}" fill="{r}"/>']
    # gönye derzleri (sol üst ve sol alt köşede 45° ince boşluk) – arka plana boyanmaz, şeffaf kalsın diye yol ile kesilir
    d = [f'<mask id="mc"><rect width="100" height="100" fill="#fff"/>'
         f'<path d="M8,8 L31,31" stroke="#000" stroke-width="2.6"/><path d="M8,92 L31,69" stroke="#000" stroke-width="2.6"/></mask>',
         f'<path mask="url(#mc)" fill-rule="evenodd" d="{dis} {ic}" fill="{r}"/>']
    if vurgu:
        d.append(f'<path d="M10.2,10.2 L28.8,28.8" stroke="{vurgu}" stroke-width="1.1"/>')
    return ''.join(d)

SEMBOL = {'A': sembol_A, 'B': sembol_B, 'C': sembol_C}
YAZI = {  # (font, ana kalınlık, ana iz, alt font kalınlık, alt iz)
    'A': ('Outfit', 600, 0.06, 400, 0.42),
    'B': ('Jost', 500, 0.08, 400, 0.48),
    'C': ('Outfit', 400, 0.15, 400, 0.52),
}

def yatay(k, renk, alt_renk, vurgu, zemin=None):
    fnt, w1, i1, w2, i2 = YAZI[k]
    S = 100  # sembol boyu
    tx = S + 34
    d1, gen1, _ = metin(fnt, w1, 'DOĞANÇAY', 40, tx, 54, i1)
    d2, gen2, _ = metin(fnt, w2, 'MOBİLYA', 13, tx + 1, 88 if k == 'A' else 86, i2)
    # MOBİLYA, DOĞANÇAY genişliğine yaslanır: iz yeniden hesaplanır
    W = tx + max(gen1, gen2) + 6
    g = []
    if zemin: g.append(f'<rect x="-30" y="-30" width="{W+60}" height="160" fill="{zemin}"/>')
    g.append(f'<g>{SEMBOL[k](renk, vurgu)}</g>')
    g.append(f'<path d="{d1}" fill="{renk}"/>')
    g.append(f'<path d="{d2}" fill="{alt_renk}"/>')
    if vurgu and k == 'A':
        g.append(f'<rect x="{tx+1}" y="64" width="26" height="2" fill="{vurgu}"/>')
    vb = (-6, -6, W + 12, 112)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb[0]} {vb[1]} {vb[2]:.0f} {vb[3]}" role="img" aria-labelledby="t">'
            f'<title id="t">Doğançay Mobilya</title>{"".join(g)}</svg>\n'), W

def dikey(k, renk, alt_renk, vurgu):
    fnt, w1, i1, w2, i2 = YAZI[k]
    d1, gen1, s1 = metin(fnt, w1, 'DOĞANÇAY', 30, 0, 0, i1)
    d2, gen2, s2 = metin(fnt, w2, 'MOBİLYA', 10, 0, 0, i2)
    W = max(gen1, gen2, 120) + 20
    x1 = (W - gen1) / 2; x2 = (W - gen2) / 2
    d1, _, _ = metin(fnt, w1, 'DOĞANÇAY', 30, x1, 170, i1)
    d2, _, _ = metin(fnt, w2, 'MOBİLYA', 10, x2, 196, i2)
    sx = (W - 100) / 2
    g = [f'<g transform="translate({sx:.1f},0)">{SEMBOL[k](renk, vurgu)}</g>', f'<path d="{d1}" fill="{renk}"/>', f'<path d="{d2}" fill="{alt_renk}"/>']
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 0 {W+20:.0f} 210" role="img" aria-labelledby="t"><title id="t">Doğançay Mobilya</title>{"".join(g)}</svg>\n')

def ikon(k, renk, zemin, vurgu, pay=18):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-pay} {-pay} {100+2*pay} {100+2*pay}" role="img" aria-labelledby="t"><title id="t">Doğançay Mobilya</title>'
            f'<rect x="{-pay}" y="{-pay}" width="{100+2*pay}" height="{100+2*pay}" fill="{zemin}"/>{SEMBOL[k](renk, vurgu)}</svg>\n')

if __name__ == '__main__':
    for k in 'ABC':
        open(f'{OUT}/{k}-yatay.svg', 'w').write(yatay(k, KOYU, '#5a5d61', ALTIN)[0])
        open(f'{OUT}/{k}-yatay-beyaz.svg', 'w').write(yatay(k, BEYAZ, '#c9c6bf', ALTIN)[0])
        open(f'{OUT}/{k}-yatay-siyah.svg', 'w').write(yatay(k, '#000', '#000', None)[0])
        open(f'{OUT}/{k}-dikey.svg', 'w').write(dikey(k, KOYU, '#5a5d61', ALTIN))
        open(f'{OUT}/{k}-ikon.svg', 'w').write(ikon(k, BEYAZ, KOYU, ALTIN))
        open(f'{OUT}/{k}-ikon-acik.svg', 'w').write(ikon(k, KOYU, BEYAZ, ALTIN))
    print('tamam', sorted(os.listdir(OUT)))
