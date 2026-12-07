# Konsept karşılaştırma panosu (HTML) – SVG'ler <img> ile, her biri kendi dosyasından
import sys
OUT = '/tmp/logo/out'
AD = {'A': 'A · Modül D', 'B': 'B · DÇ Çizgi', 'C': 'C · Gönye D'}
ACIK = {
    'A': 'D harfi bir dikme ve üç yatay modülden kurulur. Modüller arasındaki derzler ölçülü üretimi ve modüler dolap/panel sistemini anlatır. Güçlü, dolu bir form; altın yalnız yazının altındaki ince çizgide.',
    'B': 'DÇ monogramı: bir panel dikmesi ile sağı açık bir kase. Dikme ve kase birlikte D, kase ve altın çengel birlikte Ç okunur. En hafif ve zarif seçenek.',
    'C': 'Köşeleri 45° pahlı panel profili. Sol köşelerdeki ince gönye derzleri marangozluktaki gönye birleşimini soyutlar. Altın: tek gönye çizgisi. Küçük boyda en net okunan seçenek.',
}
sec = sys.argv[1] if len(sys.argv) > 1 else 'ABC'
kart = []
for k in sec:
    kart.append(f'''<section><h2>{AD[k]}</h2><p>{ACIK[k]}</p>
<div class="satir acik"><img class="yatay" src="{OUT}/{k}-yatay.svg"></div>
<div class="satir koyu"><img class="yatay" src="{OUT}/{k}-yatay-beyaz.svg"></div>
<div class="izgara">
  <div class="acik kutu"><img class="dikey" src="{OUT}/{k}-dikey.svg"></div>
  <div class="acik kutu"><img class="yatay2" src="{OUT}/{k}-yatay-siyah.svg"><small>tek renk siyah</small></div>
  <div class="acik kutu ikonlar"><img src="{OUT}/{k}-ikon.svg" width="96"><img src="{OUT}/{k}-ikon.svg" width="48"><img src="{OUT}/{k}-ikon.svg" width="32"><img src="{OUT}/{k}-ikon.svg" width="16"><small>uygulama ikonu · favicon 16 px</small></div>
</div>
<div class="satir acik tel"><div class="telefon"><img src="{OUT}/{k}-yatay.svg" height="34"><span>Teklif al</span></div><small>telefon üst menüsü (gerçek boy)</small></div>
</section>''')
html = f'''<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><style>
body{{margin:0;background:#e9e7e1;font-family:Inter,sans-serif;color:#202326}}
section{{background:#fff;margin:0 0 24px;padding:28px 32px}}
h2{{margin:0 0 6px;font-size:22px}} p{{margin:0 0 16px;font-size:14px;color:#555;max-width:900px}}
.satir{{padding:34px;display:flex;justify-content:center;align-items:center;margin-bottom:12px}}
.acik{{background:#F5F4F0}} .koyu{{background:#202326}}
img.yatay{{height:110px}} img.dikey{{height:200px}} img.yatay2{{height:60px}}
.izgara{{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:12px}}
.kutu{{padding:22px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:220px}}
.ikonlar{{flex-direction:row;flex-wrap:wrap;gap:14px;align-items:flex-end}}
.ikonlar img{{border-radius:18%}}
small{{display:block;width:100%;text-align:center;font-size:12px;color:#888}}
.tel{{flex-direction:column;gap:8px}}
.telefon{{width:390px;height:64px;background:#F5F4F0;border:1px solid #ddd;display:flex;align-items:center;justify-content:space-between;padding:0 16px;box-sizing:border-box;background:#fff}}
.telefon span{{background:#202326;color:#fff;font-size:13px;padding:9px 14px;border-radius:999px}}
</style></head><body>{"".join(kart)}</body></html>'''
open('/tmp/logo/pano.html', 'w').write(html)
