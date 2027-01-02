// ============================================================================
// Dolap Sihirbazı – hafif 3B görünüm. Kütüphane yok, düz WebGL; yalnız bir şey değişince çizer (sürekli döngü yok).
// DS3.kutular(d, ayar, ic) saf işlevdir (Node'da test edilir): dolabın levhaları, [{x,y,z,w,h,d,renk}] mm; y yukarı, z öne.
// ============================================================================
(function (kok) {
  'use strict';
  const S = typeof module !== 'undefined' && module.exports ? require('./v9-dolap-hesap.js') : kok.DS, M = {};
  const GOVDE = [.93, .88, .79], KAPAK = [.84, .74, .58], CEK = [.78, .67, .47], ARK = [.8, .77, .71], KOYU = [.25, .26, .28], METAL = [.5, .52, .54];
  M.kutular = function (d, ayar, ic) {
    let a = Object.assign({}, S.AYAR, ayar), T = S.tip(d.tip), t = a.govdeKal, k = a.kapakKal, G = +d.G || 0, Y = +d.Y || 0, D = +d.D || 0, l = [];
    if (!(G > 2 * t && Y > 2 * t && D > 0)) return l;
    const n = x => T.alan.includes(x) ? Math.max(0, Math.round(+d[x] || 0)) : (T.std[x] || 0);
    const e = (x, y, z, w, h, dd, renk) => { if (w > 0 && h > 0 && dd > 0) l.push({ x, y, z, w, h, d: dd, renk }); };
    let baz = T.baza ? 100 : 0, b = a.kapakBosluk, ar = a.kapakAra, K = n('K'), C = n('C'), icY = Y - 2 * t - baz;
    e(0, 0, 0, t, Y, D, GOVDE); e(G - t, 0, 0, t, Y, D, GOVDE); e(t, baz, 0, G - 2 * t, t, D, GOVDE);
    if (T.ustu === 'kusak') { e(t, Y - t, 0, G - 2 * t, t, 100, GOVDE); e(t, Y - t, D - 100, G - 2 * t, t, 100, GOVDE); } else e(t, Y - t, 0, G - 2 * t, t, D, GOVDE);
    if (baz) e(t, 0, D - 40, G - 2 * t, baz, t, GOVDE);
    if (T.ark) e(5, baz + 5, -a.arkKal, G - 10, Y - 10 - baz, a.arkKal, ARK);
    const on = (x, y, w, h, kulpX, kulpY, yatay) => { e(x, y, D, w, h, k, KAPAK); if (yatay) e(kulpX - 70, kulpY, D + k, 140, 12, 22, METAL); else e(kulpX - 6, kulpY - 70, D + k, 12, 140, 22, METAL); };
    if (T.id === 'cekmeceli') { let h = (Y - 2 * b - (C - 1) * ar) / (C || 1); for (let i = 0; i < C; i++) on(b, b + i * (h + ar), G - 2 * b, h, G / 2, b + i * (h + ar) + h - 45, true); return l; }
    if (T.id === 'firin') { e(t, Y - 600, D - 40, G - 2 * t, 580, 40, KOYU); if (Y > 634) e(b, b, D, G - 2 * b, Y - 600 - 2 * b, k, KAPAK); return l; }
    let gz = S.gozler(d, G - 2 * t, t), x = t, y0 = baz + t;
    gz.forEach((g, i) => {
      if (i) e(x - t, y0, 0, t, icY, D, GOVDE);
      for (let j = 0; j < g.C; j++) e(x + 3, y0 + j * 183 + 3, 30, g.w - 6, 177, D - 50, CEK);
      let bos = icY - Math.min(icY, g.C * 183);
      for (let j = 1; j <= g.R; j++) e(x, y0 + icY - bos * j / (g.R + (g.C ? 0 : 1)), 0, g.w, t, D - (T.raf || 20), GOVDE);
      if (T.boru) e(x, y0 + icY - 80, D / 2 - 12, g.w, 24, 24, METAL);
      x += g.w + t;
    });
    if (T.id === 'boy') e(t, Y / 2 - t / 2, 0, G - 2 * t, t, D - 20, GOVDE);
    if (ic || !K) return l;
    if (T.id === 'kose') { e(b, b, D, D - 2 * b, Y - 2 * b, k, GOVDE); on(D + b, b, G - D - 2 * b, Y - 2 * b, D + 45, Y / 2); return l; }
    let w = (G - 2 * b - (K - 1) * ar) / K;
    for (let i = 0; i < K; i++) {
      let px = b + i * (w + ar), kx = i % 2 ? px + 40 : px + w - 40;
      if (T.id === 'boy') { let h = (Y - 2 * b - ar) / 2; on(px, b, w, h, kx, b + h / 2); on(px, b + h + ar, w, h, kx, b + h * 1.5); } else on(px, b + baz, w, Y - 2 * b - baz, kx, baz + (Y - baz) / 2);
    }
    return l;
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = M; return; }
  kok.DS3 = M;

  // ------------------------------------------------------------------ çizim
  const VS = 'attribute vec3 p;attribute vec3 c;uniform vec3 m,u,v,n;uniform vec4 s;varying vec3 r;void main(){vec3 q=p-m;float w=s.w-dot(q,n);float e=c.x<0.?.998:1.;w*=e;float a=s.w*.1,b=s.z;gl_Position=vec4(dot(q,u)*s.x*e,dot(q,v)*s.y*e,((b+a)*w-2.*a*b)/(b-a),w);r=c.x<0.?vec3(.3,.27,.23):c;}';
  const FS = 'precision mediump float;varying vec3 r;void main(){gl_FragColor=vec4(r,1.);}';
  const YUZ = [[[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1], .8], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0], .74], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0], 1.06], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1], .6], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1], .96], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0], .7]];
  const KEN = [[0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1], [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1]];
  // tuval: canvas; secildi(i): dolaba tıklanınca. Dönüş null ise WebGL yok.
  M.kur = function (tuval, secildi) {
    let gl = null; try { gl = tuval.getContext('webgl', { antialias: true, alpha: false }); } catch (x) { } if (!gl) return null;
    let pr = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(([t, k]) => { let s = gl.createShader(t); gl.shaderSource(s, k); gl.compileShader(s); gl.attachShader(pr, s); });
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr); gl.enable(gl.DEPTH_TEST);
    let b1 = gl.createBuffer(), b2 = gl.createBuffer(), n1 = 0, n2 = 0, ap = gl.getAttribLocation(pr, 'p'), ac = gl.getAttribLocation(pr, 'c'), U = k => gl.getUniformLocation(pr, k), um = U('m'), uu = U('u'), uv = U('v'), un = U('n'), us = U('s');
    gl.enableVertexAttribArray(ap); gl.enableVertexAttribArray(ac);
    let yaw = -.5, pit = .28, yak = 1, orta = [0, 0, 0], boyut = 3000, oda = { en: 3000, boy: 2400 }, dolaplar = [], istek = false;
    const nokta = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    function kamera() {
      let c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), W = tuval.width || 1, H = tuval.height || 1, f = 2.4, sx = f * Math.min(1, H / W), sy = f * Math.min(1, W / H), uz = (Math.max(oda.en * sx, oda.boy * sy) * .82 + 400) * yak;
      return { u: [c, 0, -s], v: [-s * sp, cp, -c * sp], n: [s * cp, sp, c * cp], uz, sx, sy };
    }
    function boya() {
      istek = false; let w = tuval.clientWidth, h = tuval.clientHeight; if (!w) return; if (tuval.width !== w || tuval.height !== h) { tuval.width = w; tuval.height = h; }
      let k = kamera(); gl.viewport(0, 0, w, h); gl.clearColor(.984, .98, .969, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(um, orta); gl.uniform3fv(uu, k.u); gl.uniform3fv(uv, k.v); gl.uniform3fv(un, k.n); gl.uniform4f(us, k.sx, k.sy, k.uz + boyut * 2 + 2000, k.uz);
      [[b1, n1, gl.TRIANGLES], [b2, n2, gl.LINES]].forEach(([b, n, t]) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(ap, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(ac, 3, gl.FLOAT, false, 24, 12); gl.drawArrays(t, 0, n); });
    }
    const ciz = () => { if (!istek) { istek = true; requestAnimationFrame(boya); } };
    // l: [{i, x, alt, sec, kutular, G, Y, D}], oda: {en, boy}
    function yukle(l, o) {
      let a = [], b = []; dolaplar = l; oda = o;
      const kutu = (q, ox, oy, renk, cizgi) => {
        YUZ.forEach(y => [0, 1, 2, 0, 2, 3].forEach(j => { let v = y[j]; a.push(ox + q.x + v[0] * q.w, oy + q.y + v[1] * q.h, q.z + v[2] * q.d, renk[0] * y[4], renk[1] * y[4], renk[2] * y[4]); }));
        if (cizgi) KEN.forEach(e => { for (let j = 0; j < 6; j += 3) b.push(ox + q.x + e[j] * q.w, oy + q.y + e[j + 1] * q.h, q.z + e[j + 2] * q.d, -1, 0, 0); });
      };
      kutu({ x: -300, y: -20, z: -30, w: oda.en + 600, h: 20, d: 1600 }, 0, 0, [.86, .84, .8]); kutu({ x: -300, y: 0, z: -50, w: oda.en + 600, h: oda.boy, d: 20 }, 0, 0, [.97, .96, .94]);
      l.forEach(c => c.kutular.forEach(q => kutu(q, c.x, c.alt, c.sec ? [Math.min(1, q.renk[0] * 1.08), q.renk[1] * .86, q.renk[2] * .68] : q.renk, true)));
      gl.bindBuffer(gl.ARRAY_BUFFER, b1); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.DYNAMIC_DRAW); n1 = a.length / 6;
      gl.bindBuffer(gl.ARRAY_BUFFER, b2); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b), gl.DYNAMIC_DRAW); n2 = b.length / 6;
      orta = [oda.en / 2, oda.boy * .45, 300]; boyut = Math.max(oda.en, oda.boy * 1.5); ciz();
    }
    function bul(px, py) {          // tıklanan dolap: ışın ile dolap kutularının kesişimi
      let k = kamera(), a = (px / tuval.clientWidth * 2 - 1) / k.sx, b = (1 - py / tuval.clientHeight * 2) / k.sy;
      let goz = [0, 1, 2].map(i => orta[i] + k.n[i] * k.uz), yon = [0, 1, 2].map(i => k.u[i] * a + k.v[i] * b - k.n[i]), en = Infinity, kim = -1;
      dolaplar.forEach(c => { let lo = [c.x, c.alt, 0], hi = [c.x + c.G, c.alt + c.Y, c.D + 20], t0 = 0, t1 = Infinity; for (let i = 0; i < 3; i++) { let p = (lo[i] - goz[i]) / yon[i], q = (hi[i] - goz[i]) / yon[i]; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } if (t0 <= t1 && t0 < en) { en = t0; kim = c.i; } });
      return kim;
    }
    let tut = null;
    tuval.addEventListener('pointerdown', e => { tut = { x: e.clientX, y: e.clientY, yaw, pit, oynadi: false }; try { tuval.setPointerCapture(e.pointerId); } catch (x) { } });
    tuval.addEventListener('pointermove', e => { if (!tut) return; let dx = e.clientX - tut.x, dy = e.clientY - tut.y; if (Math.abs(dx) + Math.abs(dy) > 5) tut.oynadi = true; if (!tut.oynadi) return; yaw = Math.max(-1.5, Math.min(1.5, tut.yaw - dx * .006)); pit = Math.max(-.1, Math.min(1.4, tut.pit + dy * .006)); ciz(); });
    tuval.addEventListener('pointerup', e => { if (tut && !tut.oynadi) { let r = tuval.getBoundingClientRect(); secildi(bul(e.clientX - r.left, e.clientY - r.top)); } tut = null; });
    tuval.addEventListener('pointercancel', () => { tut = null; });
    const yakin = k => { yak = Math.max(.25, Math.min(2.5, yak * k)); ciz(); };
    tuval.addEventListener('wheel', e => { e.preventDefault(); yakin(e.deltaY > 0 ? 1.12 : .89); }, { passive: false });
    return { yukle, ciz, yakin, don(d) { yaw = Math.max(-1.5, Math.min(1.5, yaw + d)); ciz(); } };
  };
})(typeof window !== 'undefined' ? window : this);
