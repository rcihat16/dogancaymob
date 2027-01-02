// Plaka kesim planı (giyotin). panel.html ve dolap.html birlikte kullanır; DOM kullanmaz.
// ✂️ Gelişmiş giyotin yerleşimi: boş dikdörtgen listesi, en iyi uyum seçimi ve farklı bölme kuralları.
// Her yerleşim, panel ebatlama makinesinde uygulanabilir giyotin kesimlerdir (kerf = testere payı).
function giyotinYerlestir(parcalar, W, H, kerf, secim, bolme) {
    let plakalar = [];
    function yeniPlaka() { let p = { serbest: [{ x: 0, y: 0, w: W, h: H }], placed: [] }; plakalar.push(p); return p; }
    function skor(r, w, h) {
        let kalanW = r.w - w, kalanH = r.h - h;
        if (secim === 'alan') return r.w * r.h - w * h;
        if (secim === 'kisa') return Math.min(kalanW, kalanH);
        return Math.max(kalanW, kalanH); // 'uzun'
    }
    function enIyi(plaka, p) {
        let iyi = null;
        plaka.serbest.forEach((r, i) => {
            [[p.w, p.h, false], [p.h, p.w, true]].forEach(([w, h, dondu]) => {
                if (dondu && (!p.rotate || p.w === p.h)) return;
                if (w <= r.w && h <= r.h) {
                    let s = skor(r, w, h);
                    if (!iyi || s < iyi.s) iyi = { i, w, h, dondu, s };
                }
            });
        });
        return iyi;
    }
    for (let p of parcalar) {
        let hedef = null, yer = null;
        for (let pl of plakalar) { let y = enIyi(pl, p); if (y && (!yer || y.s < yer.s)) { yer = y; hedef = pl; } }
        if (!yer) { hedef = yeniPlaka(); yer = enIyi(hedef, p); if (!yer) return null; }
        let r = hedef.serbest.splice(yer.i, 1)[0];
        hedef.placed.push({ name: p.name, w: yer.w, h: yer.h, x: r.x, y: r.y, rotated: yer.dondu });
        let kw = Math.min(r.w, yer.w + kerf), kh = Math.min(r.h, yer.h + kerf);
        let sagW = r.w - kw, altH = r.h - kh;
        let yatay; // true: önce boydan boya yatay kesim (alt parça tam genişlik)
        if (bolme === 'yatay') yatay = true;
        else if (bolme === 'dikey') yatay = false;
        else if (bolme === 'kisaKalan') yatay = sagW < altH;
        else yatay = sagW >= altH; // 'uzunKalan'
        let sag, alt;
        // Testere payı (kerf) iki parça arasında kalır; şeritler tam parça ölçüsündedir.
        if (yatay) { sag = { x: r.x + kw, y: r.y, w: sagW, h: yer.h }; alt = { x: r.x, y: r.y + kh, w: r.w, h: altH }; }
        else { sag = { x: r.x + kw, y: r.y, w: sagW, h: r.h }; alt = { x: r.x, y: r.y + kh, w: yer.w, h: altH }; }
        [sag, alt].forEach(f => { if (f.w > 0 && f.h > 0) hedef.serbest.push(f); });
    }
    return plakalar;
}
function enIyiKesimPlani(parcalar, W, H, kerf) {
    let siralar = [
        (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h,
        (a, b) => b.w * b.h - a.w * a.h,
        (a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h) || b.w * b.h - a.w * a.h,
        (a, b) => b.w - a.w || b.h - a.h,
        (a, b) => b.h - a.h || b.w - a.w,
        (a, b) => (b.w + b.h) - (a.w + a.h)
    ];
    let en = null, enSkor = Infinity;
    for (let sira of siralar) for (let secim of ['alan', 'kisa', 'uzun']) for (let bolme of ['kisaKalan', 'uzunKalan', 'yatay', 'dikey']) {
        let liste = parcalar.map(p => ({ ...p })).sort(sira);
        let sonuc = giyotinYerlestir(liste, W, H, kerf, secim, bolme);
        if (!sonuc) continue;
        let enBuyukArtik = Math.max(0, ...sonuc.flatMap(pl => pl.serbest.map(f => f.w * f.h)));
        let sonDoluluk = sonuc[sonuc.length - 1].placed.reduce((t, p) => t + p.w * p.h, 0);
        let skor = sonuc.length * 1e13 + sonDoluluk * 10 - enBuyukArtik / 1e6;
        if (skor < enSkor) { enSkor = skor; en = sonuc; }
    }
    return en;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { giyotinYerlestir, enIyiKesimPlani };
