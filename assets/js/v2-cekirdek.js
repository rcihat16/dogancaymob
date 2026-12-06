// ============================================================================
// Doğançay Mobilya – v2 modül çekirdeği
// Yeni modüller panel.html'i büyütmeden ayrı dosyalarda yazılır ve buradan kaydolur:
//   DM.modul({ id, baslik, kisa, ikon, roller, sonra, html, baslat(rol), ac() })
// Menü düğmeleri, ekran bölümü ve rol yetkileri otomatik eklenir.
// ============================================================================
(function () {
  'use strict';
  const moduller = {};
  const dinleyiciler = [];   // sipariş verisi değişince çağrılacak çizim işlevleri

  function dugme(sinif, m, kisaMi) {
    let b = document.createElement('button');
    b.className = sinif; b.style.display = 'none';
    b.setAttribute('onclick', `switchTab('${m.id}', this)`);
    let svg = `<svg ${kisaMi ? '' : 'class="nav-icon" '}viewBox="0 0 24 24"><path d="${m.ikon}"/></svg>`;
    b.innerHTML = kisaMi ? `${svg}<span>${m.kisa}</span>` : `${svg}\n${m.baslik}`;
    return b;
  }
  function sonrasinaEkle(kap, secici, yeni) {
    let ref = secici ? kap.querySelector(secici) : null;
    if (ref && ref.nextSibling) kap.insertBefore(yeni, ref.nextSibling); else kap.appendChild(yeni);
  }

  const DM = {
    moduller,
    modul(m) {
      moduller[m.id] = m;
      let sec = m.sonra ? `[onclick*="'${m.sonra}'"]` : null;
      [['.sidebar .nav-menu', 'nav-item', false], ['.bottom-nav', 'bottom-nav-item', true]].forEach(([kap, sinif, kisa]) => {
        let k = document.querySelector(kap), b = dugme(sinif, m, kisa);
        if (m.basa) k.insertBefore(b, k.firstChild); else sonrasinaEkle(k, sec, b);
      });
      let bolum = document.createElement('section');
      bolum.id = m.id; bolum.className = 'view-section';
      bolum.innerHTML = m.html;
      document.querySelector('.main-content').appendChild(bolum);
      (m.roller || []).forEach(r => {
        let liste = ROLLER[r] && ROLLER[r].menuler;
        if (!liste || liste.includes(m.id)) return;
        let i = m.sonra ? liste.indexOf(m.sonra) : -1;
        if (m.basa) liste.unshift(m.id); else if (i >= 0) liste.splice(i + 1, 0, m.id); else liste.push(m.id);
      });
    },
    siparisDinle(fn) { dinleyiciler.push(fn); },
    siparislerGuncellendi() { dinleyiciler.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); },
    yetkili(...roller) { return roller.includes(aktifRol); },
    kullanici() { return (auth.currentUser && auth.currentUser.email || '').toLowerCase(); },
    zaman() { return firebase.firestore.FieldValue.serverTimestamp(); },
    bugunIso() { let d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
    isoEkle(iso, gun) { let d = isoTarih(iso) || new Date(); d.setDate(d.getDate() + gun); return isoGun(d); },
    tarihYaz(t) { if (!t) return '-'; if (typeof t === 'string') { let d = isoTarih(t); return d ? d.toLocaleDateString('tr-TR') : t; } if (t.toDate) t = t.toDate(); return t.toLocaleDateString('tr-TR'); },
    siparis(id) { let s = null; if (siparisSnapshot) siparisSnapshot.forEach(d => { if (d.id === id) s = { id: d.id, ...d.data() }; }); return s; },
    siparisSecenekleri(filtre) {
      return siparisleriListele().filter(filtre || (() => true))
        .map(s => `<option value="${esc(s.id)}">${esc(s.musteri)} · ${esc(TUR_ADLARI[s.mobilyaTuru] || 'Sipariş')} · ${esc(durumBilgi(s.durum).ad)}</option>`).join('');
    },
    hata(err) { console.error(err); alert('İşlem yapılamadı: ' + (err && err.message || err)); },
    pencere(baslik, govde, eylemler) {
      let k = document.getElementById('dmPencere');
      if (!k) {
        k = document.createElement('div'); k.id = 'dmPencere'; k.className = 'modal-overlay';
        k.addEventListener('click', e => { if (e.target === k) DM.pencereKapat(); });
        document.body.appendChild(k);
      }
      k.innerHTML = `<div class="modal-content dm-pencere"><div class="dm-pencere-ust"><h3>${baslik}</h3><button onclick="DM.pencereKapat()" aria-label="Kapat">✕</button></div><div class="dm-pencere-govde">${govde}</div>${eylemler ? `<div class="dm-pencere-alt">${eylemler}</div>` : ''}</div>`;
      k.style.display = 'flex';
      return k;
    },
    pencereKapat() { let k = document.getElementById('dmPencere'); if (k) k.style.display = 'none'; },
    deger(id) { let e = document.getElementById(id); return e ? e.value.trim() : ''; },
    sayi(id) { let v = parseFloat(String(DM.deger(id)).replace(',', '.')); return isNaN(v) ? 0 : v; }
  };
  window.DM = DM;

  // switchTab ve oturumAc'a modül kancaları
  const eskiSwitch = window.switchTab;
  window.switchTab = function (v, b) {
    eskiSwitch(v, b);
    let m = moduller[v];
    if (m && m.ac) { try { m.ac(); } catch (e) { console.error(e); } }
  };
  const eskiOturum = window.oturumAc;
  window.oturumAc = function (rol, ad, eposta) {
    let ilk = !oturumAcildi;
    eskiOturum(rol, ad, eposta);
    if (!ilk) return;
    Object.values(moduller).forEach(m => {
      if (m.baslat && (m.roller || []).includes(rol)) { try { m.baslat(rol); } catch (e) { console.error(e); } }
    });
    let aktif = document.querySelector('.view-section.active');
    if (aktif && moduller[aktif.id] && moduller[aktif.id].ac) moduller[aktif.id].ac();
  };
})();
