// ============================================================================
// Doğançay Mobilya – keşif randevusu talep formu (randevu.html)
// Firestore "randevular" koleksiyonuna durum: 'talep' olarak yazılır. Kesin randevu,
// yönetici panelden onaylayınca oluşur; müşteri bu ekranda onaylanmış randevu göremez.
// ============================================================================
(function () {
    'use strict';
    var kutu = document.getElementById('dmRandevu'); if (!kutu) return;
    var esc = DMS.esc;
    var TURLER = ['Mutfak', 'Gardırop', 'Banyo', 'TV ünitesi', 'Kahve köşesi / vitrin', 'Genç / çocuk odası', 'Yatak odası', 'Vestiyer / antre', 'Komple ev', 'Diğer'];
    var ILCELER = ['Nilüfer', 'Osmangazi', 'Yıldırım', 'Mudanya', 'Gemlik', 'Gürsu', 'Kestel', 'İnegöl', 'Mustafakemalpaşa', 'Karacabey', 'Orhangazi', 'İznik', 'Yenişehir', 'Diğer'];
    var ARALIKLAR = ['09:00-11:00', '11:00-13:00', '13:00-15:00', '15:00-17:00', '17:00-19:00'];
    function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    var yarin = new Date(); yarin.setDate(yarin.getDate() + 1);
    var son = new Date(); son.setDate(son.getDate() + 60);
    function tarihGecerli(s) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
        var p = s.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), b = new Date(); b.setHours(0, 0, 0, 0);
        var fark = Math.round((d - b) / 86400000);
        return fark >= 1 && fark <= 60 && d.getDay() !== 0;
    }
    var sec = function (ad, l) { return '<select name="' + ad + '">' + l.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select>'; };
    kutu.innerHTML =
        '<form class="tf" novalidate><div class="tf-izgara">' +
        '<label>Adınız soyadınız<input name="ad" autocomplete="name" maxlength="80" required></label>' +
        '<label>Telefon<input name="telefon" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="05xx xxx xx xx" required></label>' +
        '<label>Proje türü' + sec('tur', TURLER) + '</label>' +
        '<label>İlçe' + sec('ilce', ILCELER) + '</label>' +
        '<label class="tam">Adres (mahalle, sokak, site adı)<textarea name="adres" rows="2" maxlength="300" autocomplete="street-address"></textarea></label>' +
        '<label>Tercih ettiğiniz gün<input name="tarih" type="date" min="' + iso(yarin) + '" max="' + iso(son) + '" required></label>' +
        '<label>Saat aralığı' + sec('aralik', ARALIKLAR) + '</label>' +
        '<label class="tam">Not (isteğe bağlı)<textarea name="not" rows="2" maxlength="600" placeholder="Ölçü alınacak yer, kat, ulaşım notu…"></textarea></label>' +
        '<label class="tf-tuzak" aria-hidden="true">Web sitesi<input name="site" tabindex="-1" autocomplete="off"></label>' +
        '<label class="tam tf-izin"><input type="checkbox" name="izin"> Bilgilerimin keşif randevusu ve teklif amacıyla Doğançay Mobilya tarafından işlenmesini ve benimle iletişime geçilmesini kabul ediyorum.</label>' +
        '</div><p style="font-size:13px;color:var(--muted);margin:0 0 12px">Pazar günleri keşif yapılmaz. Randevunuz biz arayıp onayladığımızda kesinleşir.</p>' +
        '<button class="btn btn-dark" type="submit">Randevu talep et</button><p class="tf-mesaj" role="status"></p></form>';
    var f = kutu.querySelector('form');
    f.addEventListener('submit', function (e) {
        e.preventDefault();
        var m = f.querySelector('.tf-mesaj'), btn = f.querySelector('button[type=submit]');
        var v = function (n) { return String(f.elements[n].value || '').trim(); };
        var tel = v('telefon').replace(/[^0-9+ ]/g, ''), rakam = tel.replace(/\D/g, '');
        m.className = 'tf-mesaj hata';
        if (v('ad').length < 2) { m.textContent = 'Lütfen adınızı yazın.'; f.elements.ad.focus(); return; }
        if (!(rakam.length === 10 && rakam[0] === '5' || rakam.length === 11 && rakam.indexOf('05') === 0 || rakam.length === 12 && rakam.indexOf('905') === 0)) { m.textContent = 'Lütfen cep telefonu numaranızı eksiksiz yazın.'; f.elements.telefon.focus(); return; }
        if (v('adres').length < 5) { m.textContent = 'Lütfen adresinizi yazın (mahalle ve sokak yeterli).'; f.elements.adres.focus(); return; }
        if (!tarihGecerli(v('tarih'))) { m.textContent = 'Lütfen yarından itibaren 60 gün içinde, pazar dışında bir gün seçin.'; f.elements.tarih.focus(); return; }
        if (!f.elements.izin.checked) { m.textContent = 'Devam etmek için onay kutusunu işaretleyin.'; return; }
        if (v('site')) { tamam(); return; }
        btn.disabled = true; m.className = 'tf-mesaj'; m.textContent = 'Gönderiliyor…';
        DMS.firestore().then(function (db) {
            return db.collection('randevular').add({
                ad: v('ad').slice(0, 80), telefon: tel.slice(0, 20), tur: v('tur'), ilce: v('ilce'), adres: v('adres').slice(0, 300),
                tarih: v('tarih'), aralik: v('aralik'), not: v('not').slice(0, 600), kaynak: DMS.kaynak, izin: true, durum: 'talep',
                zaman: firebase.firestore.FieldValue.serverTimestamp()
            });
        }).then(function () { DMS.olay('generate_lead', { tur: 'kesif_randevusu' }); tamam(); })
          .catch(function (err) {
              console.warn(err); btn.disabled = false; m.className = 'tf-mesaj hata';
              m.innerHTML = 'Şu an gönderilemedi. Lütfen <a class="js-wa" href="' + DMS.waLink('Merhaba, ' + v('tarih') + ' ' + v('aralik') + ' için keşif randevusu istiyorum. Adım: ' + v('ad')) + '" target="_blank" rel="noopener">WhatsApp\'tan yazın</a>.';
          });
        function tamam() {
            kutu.innerHTML = '<div class="tf-tamam"><b>Randevu talebiniz alındı.</b><p>' + esc(v('tarih').split('-').reverse().join('.')) + ' · ' + esc(v('aralik')) +
                ' için talebinizi aldık. Uygunluğu kontrol edip sizi arayarak randevuyu kesinleştireceğiz. Randevu, onayımızdan sonra kesinleşir.</p></div>';
        }
    });
})();
