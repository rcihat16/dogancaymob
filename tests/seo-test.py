#!/usr/bin/env python3
"""V5-9 testi: proje sayfası üretimi + SEO kontrolü, deponun geçici kopyasında (depoya dosya yazmaz).
Kullanım: python3 tests/seo-test.py"""
import json, os, re, shutil, subprocess, sys, tempfile
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
gecen = kalan = 0
def t(ad, k, ek=''):
    global gecen, kalan
    if k: gecen += 1; print('  ✓', ad)
    else: kalan += 1; print('  ✗', ad, ek)
r = subprocess.run([sys.executable, 'scripts/seo-kontrol.py'], cwd=KOK, capture_output=True, text=True)
t('Mevcut site SEO kontrolünden geçiyor', r.returncode == 0, r.stdout[-400:])
gec = tempfile.mkdtemp()
try:
    dosyalar = subprocess.run(['git', 'ls-files'], cwd=KOK, capture_output=True, text=True).stdout.split()
    for f in dosyalar:
        if not os.path.exists(os.path.join(KOK, f)): continue
        os.makedirs(os.path.dirname(os.path.join(gec, f)) or gec, exist_ok=True); shutil.copy(os.path.join(KOK, f), os.path.join(gec, f))
    foto = 'assets/projeler/' + sorted(os.listdir(os.path.join(KOK, 'assets/projeler')))[0]
    veri = [
        {'slug': 'gorukle-beyaz-lake-l-mutfak', 'baslik': 'Beyaz lake L mutfak', 'ilce': 'Nilüfer', 'bolge': 'Görükle', 'kategori': 'Mutfak',
         'aciklama': 'Beyaz lake kapaklı, gizli kulplu L mutfak; suya dayanıklı gövde ve kuvars tezgâh ile uygulandı.', 'sonra': [foto, foto], 'fotoAltlar': ['Beyaz lake L mutfak genel görünüm'],
         'ogGorsel': foto, 'malzemeler': ['18 mm lake'], 'yayinda': True, 'izin': True, 'musteri': 'Gizli Müşteri', 'telefon': '05321112233'},
        {'slug': 'ayni-baslik', 'baslik': 'Beyaz lake L mutfak', 'ilce': 'Nilüfer', 'bolge': 'Görükle', 'aciklama': 'x' * 60, 'sonra': [foto], 'yayinda': True, 'izin': True},
        {'slug': 'telefonlu-proje', 'baslik': 'Telefonlu proje', 'aciklama': 'Bizi arayın 0532 111 22 33 lütfen', 'sonra': [foto], 'yayinda': True, 'izin': True},
        {'slug': 'izinsiz-proje', 'baslik': 'İzinsiz proje', 'aciklama': 'y' * 60, 'sonra': [foto], 'yayinda': True, 'izin': False}]
    json.dump(veri, open(os.path.join(gec, 'p.json'), 'w'), ensure_ascii=False)
    r = subprocess.run([sys.executable, 'scripts/proje-sayfalari.py', 'p.json'], cwd=gec, capture_output=True, text=True)
    t('Üretici çalıştı', r.returncode == 0, r.stderr[-300:])
    t('Kişisel bilgi içeren proje yayınlanmadı', not os.path.exists(os.path.join(gec, 'proje-telefonlu-proje.html')) and 'kişisel' in r.stdout)
    t('İzinsiz proje yayınlanmadı', not os.path.exists(os.path.join(gec, 'proje-izinsiz-proje.html')))
    t('Aynı başlıklı ikinci sayfa üretilmedi', not os.path.exists(os.path.join(gec, 'proje-ayni-baslik.html')) and 'aynı başlık' in r.stdout)
    h = open(os.path.join(gec, 'proje-gorukle-beyaz-lake-l-mutfak.html'), encoding='utf-8').read()
    t('Başlıkta bölge ve ilçe', '<title>Beyaz lake L mutfak – Görükle, Nilüfer | Doğançay Mobilya</title>' in h)
    t('Canonical kendi adresi', 'canonical" href="https://rcihat16.github.io/dogancaymob/proje-gorukle-beyaz-lake-l-mutfak.html"' in h)
    t('OG görseli ve JSON-LD', 'og:image" content="https://rcihat16.github.io/dogancaymob/' + foto in h and '"@type": "CreativeWork"' in h and 'Görükle, Nilüfer, Bursa' in h)
    t('Fotoğraf alt metinleri (özel + otomatik)', 'alt="Beyaz lake L mutfak genel görünüm"' in h and 'alt="Beyaz lake L mutfak – fotoğraf 2"' in h)
    t('Müşteri adı / telefonu sayfada yok', 'Gizli Müşteri' not in h and '0532' not in h)
    t('WhatsApp ve teklif formu var', 'js-wa-proje' in h and 'id="teklif"' in h)
    t('Sitemap yeni sayfayı içeriyor', 'proje-gorukle-beyaz-lake-l-mutfak.html' in open(os.path.join(gec, 'sitemap.xml')).read())
    r = subprocess.run([sys.executable, 'scripts/seo-kontrol.py'], cwd=gec, capture_output=True, text=True)
    t('Üretilen sitede SEO kontrolü temiz (kırık bağlantı, alt, başlık tekrarı yok)', r.returncode == 0, r.stdout[-500:])
    open(os.path.join(gec, 'proje-bozuk.html'), 'w').write(h.replace('<title>Beyaz', '<title>Beyaz').replace('src="' + foto + '"', 'src="assets/yok.jpg"', 1).replace('alt="Beyaz lake L mutfak genel görünüm"', ''))
    r = subprocess.run([sys.executable, 'scripts/seo-kontrol.py'], cwd=gec, capture_output=True, text=True)
    t('SEO kontrolü bozuk sayfayı yakalar (aynı başlık, kırık görsel, alt yok, canonical)', r.returncode == 1 and 'Aynı başlık' in r.stdout and 'kırık' in r.stdout and 'alt metni' in r.stdout and 'canonical başka' in r.stdout, r.stdout[-600:])
finally:
    shutil.rmtree(gec)
print(f'\nSEO: {gecen} test geçti, {kalan} test kaldı.'); sys.exit(1 if kalan else 0)
