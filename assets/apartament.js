/* APC Deleanu 3 — „Cât plătesc eu” on bani.html (details#cotizatie): the monthly bill of one apartment.
   The rows, their explanations and the rates are written in the page from _data/bani.json; this script only
   puts the apartment's amounts in them, shows the saved apartment beside the title of the drop down and opens
   it when a link points into it (bani.html#cotizatie, #plati; the old apartament.html sends readers to #cotizatie).
   An empty or 0 „Persoane” counts as 1 person: a flat always has at least one (Art, 21.12.2026).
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
    var svg = document.querySelector('.facade');
    if (svg) svg.setAttribute('aria-label', t('Fațada blocului cu cele 6 scări', 'Фасад дома с 6 подъездами') + (facadeSc ? t('; scara dvs. este ' + facadeSc, '; ваш подъезд — ' + facadeSc) : ''));
  }
  drawFacade();

  // --- the drop down: opens by itself when the address points into it; its title shows the saved apartment
  var box = $('cotizatie');
  function openFromHash() {
    var id = decodeURIComponent(location.hash.slice(1)), el = id && document.getElementById(id);
    if (!box || !el || !box.contains(el)) return;
    box.open = true;
    if (el !== box) el.scrollIntoView();
  }
  openFromHash(); window.addEventListener('hashchange', openFromHash);
  function savedLabel() {
    var el = $('ap-saved'), s = APC.store.get('apc-ap'); if (!el) return;
    el.textContent = s ? ' · ' + t('ap. ', 'кв. ') + s : ''; el.hidden = !s;
  }
  savedLabel(); document.addEventListener('apc:forget', savedLabel);

  // rates: from data/bani.json (generated from _data/bani.json); until it loads, the page shows the rates it was built with
  var R = null, APTS = {};
  var apIn = $('ap'), m2In = $('m2'), persIn = $('pers'), pick = function () {};
  var rows = {};
  each(document.querySelectorAll('.factura li[data-k]'), function (li) {
    var v = li.querySelector('.val');
    rows[li.getAttribute('data-k')] = { li: li, val: v, calc: li.querySelector('.calc'), rate: v.innerHTML };
  });
  function r2(x) { return Math.round(x * 100) / 100; }
  function count(el) { var n = parseInt(el.value, 10); return n >= 1 && n <= 30 ? n : null; }
  function lei(x) { return fmt(x) + t(' lei', ' лей'); }
  function show(id, text) { var el = $(id); el.hidden = !text; el.textContent = text || ''; return el; }
  function row(k, amount, calc) {
    var r = rows[k]; if (!r) return;
    if (amount === null) { r.val.innerHTML = r.rate; r.calc.textContent = ''; r.li.classList.remove('has'); return; }
    r.val.textContent = lei(amount); r.calc.textContent = calc; r.li.classList.add('has');
  }
  function render() {
    pick(); show('ap-err');
    var raw = apIn.value.trim(), a = APTS[APC.apKey(raw)], m2 = parseFloat(String(m2In.value).replace(',', '.'));
    var area = null, who = '';
    facadeSc = 0;
    if (raw && !a) {
      if (Object.keys(APTS).length) show('ap-err', t('Nu am găsit apartamentul „' + raw + '”. Verificați numărul: de la 1 la 216; unele au literă, de exemplu 24a.', 'Квартира «' + raw + '» не найдена. Проверьте номер: от 1 до 216; у некоторых есть буква, например 24a.'));
    } else if (a) {
      area = a.m2; facadeSc = a.sc; APC.store.set('apc-ap', a.ap); savedLabel();
      who = t('Apartamentul ' + a.ap + ' · scara ' + a.sc + ' · ' + fmt(a.m2) + ' m²', 'Квартира ' + a.ap + ' · подъезд ' + a.sc + ' · ' + fmt(a.m2) + ' м²');
    } else if (m2 > 0) {
      area = m2; who = t('Pentru ' + fmt(m2) + ' m²', 'Для ' + fmt(m2) + ' м²');
    }
    drawFacade(); show('ap-who', who);
    var total = $('ap-total');
    if (area === null || !R) {
      Object.keys(rows).forEach(function (k) { row(k, null); });
      total.hidden = true; $('ap-ask').hidden = false; return;
    }
    $('ap-ask').hidden = true;
    var m = fmt(area) + t(' m² × ', ' м² × '), typed = count(persIn), n = typed || 1;
    var apc = r2(area * R.asoc), im = r2(area * R.imgfl), small = document.createElement('small');
    row('asociatie', apc, m + fmt(R.asoc));
    row('fond', r2(area * R.fond), m + fmt(R.fond));
    row('imgfl', im, m + fmt(R.imgfl));
    row('lift', r2(n * R.lift), n + ' × ' + fmt(R.lift));
    row('deseuri', r2(n * R.des), n + ' × ' + fmt(R.des));
    total.textContent = lei(r2(apc + im + n * R.lift + n * R.des)) + ' ';
    small.textContent = typed ? t('pe lună', 'в месяц') : t('pe lună, pentru 1 persoană', 'в месяц, на 1 человека');
    total.appendChild(small); total.hidden = false;
  }

  apIn.addEventListener('input', function () { if (apIn.value) m2In.value = ''; render(); });
  m2In.addEventListener('input', function () { if (m2In.value) apIn.value = ''; render(); });
  persIn.addEventListener('input', render);
  function placeholders() { apIn.placeholder = t('ex. 45', 'напр. 45'); persIn.placeholder = '1'; }
  placeholders(); APC.onLang(function () { render(); placeholders(); savedLabel(); });
  fetch('data/bani.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (b) {
    var p = {}; (b.pe_persoana || []).forEach(function (x) { p[x.id] = x.lei; });
    R = { asoc: b.tarif_asociatie, imgfl: b.tarif_imgfl, fond: b.componente[0].lei_m2, lift: p.lift, des: p.deseuri };
    render();
  }).catch(function () {});
  fetch('data/apartamente.csv', { cache: 'no-cache' }).then(function (r) { return r.text(); }).then(function (txt) {
    var lines = txt.trim().split(/\r?\n/), head = lines.shift().split(',');
    lines.forEach(function (l) {
      var c = l.split(','), o = {};
      head.forEach(function (h, i) { o[h.trim()] = (c[i] || '').trim(); });
      if (o.apartament) APTS[APC.apKey(o.apartament)] = { ap: o.apartament, sc: parseInt(o.scara, 10), m2: parseFloat(o.suprafata_m2) };
    });
    pick = APC.apPicker(apIn, $('ap-pick'), function (k) { return !!APTS[k]; });
    var saved = APC.store.get('apc-ap');
    if (saved && !apIn.value) apIn.value = saved;
    render();
  }).catch(function () {});
})();
