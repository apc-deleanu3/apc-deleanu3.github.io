/* APC Deleanu 3 — "Apartamentul meu" (apartament.html): monthly dues, the repair-fund share, the staircase.
   The apartment number stays on this device (apc-ap); the number of people is never saved.
   Loaded after site.js (window.APC). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var t = APC.t, fmt = APC.fmt;

  // --- facade: 6 entrances, 9 floors; the reader's entrance is tinted
  var facadeSc = 0;
  function drawFacade() {
    if (!$('facade')) return;
    var W = 880, top = 10, floors = 9, fh = 24, secW = W / 6, s = '';
    s += '<rect class="wall" x="0" y="' + top + '" width="' + W + '" height="' + (floors * fh + 12) + '"/>';
    if (facadeSc) s += '<rect class="mine" x="' + ((facadeSc - 1) * secW) + '" y="' + top + '" width="' + secW + '" height="' + (floors * fh + 12) + '"/>';
    for (var sc = 0; sc < 6; sc++) {
      var x0 = sc * secW;
      for (var f = 0; f < floors; f++) {
        var y = top + 6 + f * fh;
        for (var w = 0; w < 4; w++) {
          if (f === floors - 1 && (w === 1 || w === 2)) continue;
          var wx = x0 + 12 + w * ((secW - 24) / 4) + 4;
          s += '<rect class="win" x="' + wx.toFixed(1) + '" y="' + (y + 4) + '" width="' + ((secW - 24) / 4 - 8).toFixed(1) + '" height="12" rx="1"/>';
        }
      }
      s += '<rect class="door" x="' + (x0 + secW / 2 - 18) + '" y="' + (top + floors * fh - 20) + '" width="36" height="32" rx="2"/>';
    }
    s += '<line class="ground" x1="0" y1="' + (top + floors * fh + 12) + '" x2="' + W + '" y2="' + (top + floors * fh + 12) + '"/>';
    $('facade').innerHTML = s;
    each(document.querySelectorAll('.scari li'), function (li, i) { li.className = (i + 1 === facadeSc) ? 'mine' : ''; });
  }
  function facadeLabel() {
    var svg = document.querySelector('.facade');
    if (!svg) return;
    var base = t('Fațada blocului cu cele 6 scări', 'Фасад дома с 6 подъездами');
    if (facadeSc) base += t('; scara dvs. este ' + facadeSc, '; ваш подъезд — ' + facadeSc);
    svg.setAttribute('aria-label', base);
  }
  drawFacade(); facadeLabel();

  // --- my apartment: exact monthly dues + where the money goes
  // rates come from data/bani.json (one source: _data/bani.json); these are only the fallback while it loads
  var APTS = {}, RATE = 2.70, IMGFL = 1.00;
  // per person, from the IMGFL invoice of August 2026 (HG nr. 281/2024 pct. 87, 94); radio is per unit and optional
  var LIFT = 24.15, DESEURI = 17.50, RADIO = 8.46;
  // fondul de reparație, curățenie și întreținere, contabilitate, fondul de rezervă, neprevăzute
  var PARTS = [1.35, 0.96, 0.24, 0.10, 0.05], PER100 = [50, 35, 9, 4, 2];
  function rates(b) {
    if (!b || !b.tarif_asociatie) return;
    RATE = b.tarif_asociatie; IMGFL = b.tarif_imgfl; RADIO = b.radio;
    (b.pe_persoana || []).forEach(function (p) { if (p.id === 'lift') LIFT = p.lei; if (p.id === 'deseuri') DESEURI = p.lei; });
    PARTS = b.componente.map(function (c) { return c.lei_m2; });
    PER100 = b.componente.map(function (c) { return c.din_100; });
  }
  var apIn = $('ap'), m2In = $('m2'), persIn = $('pers'), out = $('dues-out'), norm = APC.apKey, pick = function () {};
  function line(cls, text) { var p = document.createElement('p'); p.className = cls; p.textContent = text; return p; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function count(el) { var n = parseInt(el.value, 10); return n >= 0 && n <= 30 ? n : null; }
  function bill(rows) {
    var ul = document.createElement('ul'); ul.className = 'bill';
    rows.forEach(function (r) {
      var li = document.createElement('li'), l = document.createElement('span'), v = document.createElement('span');
      l.textContent = r[0];
      if (r[1]) { var g = document.createElement('span'); g.className = 'grp'; g.textContent = r[1]; l.appendChild(g); }
      v.className = 'val'; v.textContent = fmt(r[2]) + t(' lei', ' лей');
      li.appendChild(l); li.appendChild(v); ul.appendChild(li);
    });
    return ul;
  }
  // split an amount into the budget parts, in whole bani, so the parts always add up to the amount
  function bani(total) {
    var c = Math.round(total * 100), raw = PARTS.map(function (p) { return c * p / RATE; });
    var fl = raw.map(Math.floor), left = c - fl.reduce(function (s, x) { return s + x; }, 0);
    raw.map(function (x, i) { return [x - fl[i], i]; }).sort(function (a, b) { return b[0] - a[0]; })
      .slice(0, left).forEach(function (x) { fl[x[1]]++; });
    return fl.map(function (x) { return x / 100; });
  }
  // on a wide screen the breakdown starts open; on a phone it is one tap away
  if ($('money') && window.matchMedia && matchMedia('(min-width: 701px)').matches) $('money').open = true;
  function money(total) {
    var sub = $('money-sub'), items = document.querySelectorAll('#money-list .val');
    if (total) {
      sub.textContent = t('Din cei ' + fmt(total) + ' lei pe lună plătiți asociației:', 'Из ' + fmt(total) + ' лей в месяц, уплачиваемых ассоциации:');
      var parts = bani(total);
      each(items, function (el, i) { el.textContent = fmt(parts[i]) + t(' lei', ' лей'); });
    } else {
      sub.textContent = t('Din fiecare 100 lei plătiți asociației:', 'Из каждых 100 лей, уплаченных ассоциации:');
      each(items, function (el, i) { el.textContent = PER100[i] + t(' lei', ' лей'); });
    }
  }
  // the repair-fund share and the staircase line, under the calculator
  function fond(area, sc) {
    var o = $('fond-out'), so = $('sc-out'), F = PARTS[0];
    if (o) {
      o.innerHTML = '';
      if (area) {
        var m = r2(area * F), big = line('big', fmt(m) + t(' lei ', ' лей ')), small = document.createElement('small');
        small.textContent = t('pe lună', 'в месяц'); big.appendChild(small); o.appendChild(big);
        o.appendChild(line('split', t(fmt(F) + ' lei/m² × ' + fmt(area) + ' m² · ' + fmt(r2(m * 12)) + ' lei pe an', fmt(F) + ' лей/м² × ' + fmt(area) + ' м² · ' + fmt(r2(m * 12)) + ' лей в год')));
        o.appendChild(line('hint', t('Banii stau pe un cont separat și se cheltuiesc doar pe lucrări aprobate de Adunarea Generală. Suma face parte din cotizația de mai sus, nu se plătește în plus.', 'Деньги хранятся на отдельном счёте и тратятся только на работы, утверждённые Общим собранием. Сумма входит во взнос выше, отдельно не оплачивается.')));
      } else {
        o.appendChild(line('', t('Din cotizația asociației, ' + fmt(F) + ' lei pe m² pe lună merg în fondul de reparație și dezvoltare, pe un cont separat. Scrieți numărul apartamentului ca să vedeți suma dvs.', 'Из взноса ассоциации ' + fmt(F) + ' лей за м² в месяц идут в фонд ремонта и развития, на отдельный счёт. Введите номер квартиры, чтобы увидеть вашу сумму.')));
      }
    }
    if (so) so.textContent = sc ? t('Apartamentul dvs. este la scara ' + sc + ' din 6.', 'Ваша квартира в подъезде ' + sc + ' из 6.') : t('Scara se colorează după ce scrieți numărul apartamentului.', 'Подъезд подсветится, когда вы введёте номер квартиры.');
  }
  function render() {
    var raw = apIn.value.trim(), key = norm(raw), a = APTS[key], m2 = parseFloat(String(m2In.value).replace(',', '.'));
    out.innerHTML = ''; pick();
    var area = null, who = null;
    if (raw) {
      if (!a) {
        if (!Object.keys(APTS).length) return;
        out.appendChild(line('err', t('Nu am găsit apartamentul „' + raw + '”. Verificați numărul: de la 1 la 216; unele au literă, de exemplu 24a.', 'Квартира «' + raw + '» не найдена. Проверьте номер: от 1 до 216; у некоторых есть буква, например 24a.')));
        facadeSc = 0; drawFacade(); facadeLabel(); money(0); fond(null, 0); return;
      }
      area = a.m2; facadeSc = a.sc;
      who = t('Apartamentul ' + a.ap + ' · scara ' + a.sc + ' · ' + fmt(a.m2) + ' m²', 'Квартира ' + a.ap + ' · подъезд ' + a.sc + ' · ' + fmt(a.m2) + ' м²');
      APC.store.set('apc-ap', a.ap);
    } else if (m2 > 0) {
      area = m2; facadeSc = 0;
      who = t('Pentru ' + fmt(m2) + ' m²', 'Для ' + fmt(m2) + ' м²');
    } else {
      facadeSc = 0;
    }
    drawFacade(); facadeLabel();
    if (area === null) {
      out.appendChild(line('', t('Cotizația din bugetul aprobat pentru 2026 și 2027 este de 3,70 lei pe m² pe lună: 2,70 lei asociației și 1,00 lei către IMGFL. La ea se adaugă ascensorul și deșeurile, care se plătesc pe persoană. Introduceți numărul apartamentului ca să vedeți suma exactă.', 'Взнос по бюджету, утверждённому на 2026 и 2027 годы, — 3,70 лей за м² в месяц: 2,70 лей ассоциации и 1,00 лей IMGFL. К нему добавляются лифт и вывоз отходов, которые оплачиваются за каждого человека. Введите номер квартиры, чтобы увидеть точную сумму.')));
      money(0); fond(null, 0); return;
    }
    var apc = r2(area * RATE), im = r2(area * IMGFL), byArea = r2(apc + im);
    var n = count(persIn);
    out.appendChild(line('who', who));
    var big = line('big', '');
    var small = document.createElement('small');
    if (n === null) {
      big.textContent = fmt(byArea) + t(' lei ', ' лей ');
      small.textContent = t('pe lună, după suprafață', 'в месяц, по площади');
      big.appendChild(small); out.appendChild(big);
      out.appendChild(line('split', t(fmt(apc) + ' lei asociației + ' + fmt(im) + ' lei IMGFL', fmt(apc) + ' лей ассоциации + ' + fmt(im) + ' лей IMGFL')));
      out.appendChild(line('plus', t('+ ' + fmt(LIFT + DESEURI) + ' lei pentru fiecare persoană (ascensor ' + fmt(LIFT) + ' + deșeuri ' + fmt(DESEURI) + ')',
        '+ ' + fmt(LIFT + DESEURI) + ' лей за каждого человека (лифт ' + fmt(LIFT) + ' + отходы ' + fmt(DESEURI) + ')')));
      out.appendChild(line('hint', t('Introduceți numărul de persoane ca să vedeți totalul.', 'Введите число жильцов, чтобы увидеть итог.')));
    } else {
      var lift = r2(n * LIFT), des = r2(n * DESEURI);
      big.textContent = fmt(r2(byArea + lift + des)) + t(' lei ', ' лей ');
      small.textContent = t('pe lună', 'в месяц');
      big.appendChild(small); out.appendChild(big);
      out.appendChild(bill([
        [t('Asociația', 'Ассоциация'), t('după suprafață, ' + fmt(RATE) + ' lei/m²', 'по площади, ' + fmt(RATE) + ' лей/м²'), apc],
        ['IMGFL', t('după suprafață, ' + fmt(IMGFL) + ' lei/m²', 'по площади, ' + fmt(IMGFL) + ' лей/м²'), im],
        [t('Ascensor', 'Лифт'), t('după persoane, ' + n + ' × ' + fmt(LIFT) + ' lei', 'по числу жильцов, ' + n + ' × ' + fmt(LIFT) + ' лей'), lift],
        [t('Deșeuri', 'Отходы'), t('după persoane, ' + n + ' × ' + fmt(DESEURI) + ' lei', 'по числу жильцов, ' + n + ' × ' + fmt(DESEURI) + ' лей'), des]
      ]));
      out.appendChild(line('hint', t('Radio: + ' + fmt(RADIO) + ' lei, dacă aveți punct de radio.', 'Радио: + ' + fmt(RADIO) + ' лей, если у вас есть радиоточка.')));
      out.appendChild(line('hint', t('Ascensorul, deșeurile și cei ' + fmt(IMGFL) + ' lei/m² IMGFL sunt pe factura IMGFL și acum; nou este partea asociației.',
        'Лифт, отходы и ' + fmt(IMGFL) + ' лей/м² IMGFL есть в счёте IMGFL и сейчас; новое — только часть ассоциации.')));
    }
    money(apc); fond(area, a ? a.sc : 0);
  }
  apIn.addEventListener('input', function () { if (apIn.value) m2In.value = ''; render(); });
  m2In.addEventListener('input', function () { if (m2In.value) apIn.value = ''; render(); });
  persIn.addEventListener('input', render);
  function placeholders() { apIn.placeholder = t('ex. 45', 'напр. 45'); persIn.placeholder = t('ex. 2', 'напр. 2'); }
  placeholders(); APC.onLang(function () { render(); placeholders(); });
  fetch('data/bani.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (b) { rates(b); render(); }).catch(function () {});
  fetch('data/apartamente.csv', { cache: 'no-cache' }).then(function (r) { return r.text(); }).then(function (txt) {
    var rows = txt.trim().split(/\r?\n/), head = rows.shift().split(',');
    rows.forEach(function (l) {
      var c = l.split(','), o = {};
      head.forEach(function (h, i) { o[h.trim()] = (c[i] || '').trim(); });
      if (o.apartament) APTS[norm(o.apartament)] = { ap: o.apartament, sc: parseInt(o.scara, 10), m2: parseFloat(o.suprafata_m2) };
    });
    pick = APC.apPicker(apIn, $('ap-pick'), function (k) { return !!APTS[k]; });
    var saved = APC.store.get('apc-ap');
    if (saved && !apIn.value) apIn.value = saved;
    render();
  }).catch(function () {});

})();
