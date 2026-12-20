/* APC Deleanu 3 — repairs calculator: the apartment's share of approved works and a simulation.
   Loaded after site.js (window.APC). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var t = APC.t, fmt = APC.fmt, lei = function (n) { return fmt(n) + t(' lei', ' лей'); };
  var num = function (v) { return parseFloat(String(v).replace(/\s/g, '').replace(',', '.')) || 0; };
  var norm = APC.apKey;
  var APTS = [], BYKEY = {}, OFFICIAL = [], SIM = [];

  function scopeName(sc) { return sc ? t('Scara ', 'Подъезд ') + sc : t('Tot blocul', 'Весь дом'); }

  // split each active work's cost by surface among the apartments it concerns
  function split(works, fund, months) {
    var active = works.filter(function (w) { return w.on !== false && w.cost > 0; });
    var total = active.reduce(function (s, w) { return s + w.cost; }, 0);
    fund = Math.min(Math.max(fund || 0, 0), total);
    var ratio = total > 0 ? (total - fund) / total : 0;
    var shares = {};
    APTS.forEach(function (a) { shares[a.key] = { a: a, total: 0, parts: [] }; });
    active.forEach(function (w) {
      var scope = APTS.filter(function (a) { return !w.scara || a.sc === w.scara; });
      var m2 = scope.reduce(function (s, a) { return s + a.m2; }, 0);
      scope.forEach(function (a) {
        var v = m2 > 0 ? Math.round(w.cost * ratio * a.m2 / m2 * 100) / 100 : 0;
        shares[a.key].total += v; shares[a.key].parts.push({ name: w.name || '—', name_ru: w.name_ru, scara: w.scara, v: v });
      });
    });
    var payingM2 = APTS.reduce(function (s, a) { return s + (shares[a.key].parts.length ? a.m2 : 0); }, 0);
    return { total: total, split: total - fund, perM2: payingM2 ? (total - fund) / payingM2 : 0, shares: shares, months: Math.max(1, months || 1) };
  }

  function receipt(el, res, emptyText) {
    el.innerHTML = '';
    var a = BYKEY[norm($('ap').value)];
    if (!a) { var p = document.createElement('p'); p.className = 'hint'; p.textContent = t('Introduceți numărul apartamentului mai sus ca să vedeți partea dvs.', 'Введите номер квартиры выше, чтобы увидеть вашу долю.'); el.appendChild(p); return; }
    var s = res.shares[a.key];
    if (!s.parts.length) { var q = document.createElement('p'); q.className = 'hint'; q.textContent = emptyText; el.appendChild(q); return; }
    var ul = document.createElement('ul'); ul.className = 'works';
    s.parts.forEach(function (part) {
      var li = document.createElement('li'), left = document.createElement('span'), sc = document.createElement('span'), sum = document.createElement('span');
      left.textContent = t(part.name, part.name_ru || part.name); sc.className = 'scope'; sc.textContent = scopeName(part.scara); left.appendChild(sc);
      sum.className = 'sum'; sum.textContent = lei(part.v);
      li.appendChild(left); li.appendChild(sum); ul.appendChild(li);
    });
    var tot = document.createElement('li'); tot.className = 'total';
    var l1 = document.createElement('span'); l1.textContent = t('Total pentru apartamentul ', 'Итого для квартиры ') + a.ap;
    var l2 = document.createElement('span'); l2.className = 'sum'; l2.textContent = lei(s.total);
    tot.appendChild(l1); tot.appendChild(l2); ul.appendChild(tot);
    el.appendChild(ul);
    if (res.months > 1) { var m = document.createElement('p'); m.className = 'hint'; m.textContent = t('În ' + res.months + ' rate: ' + fmt(s.total / res.months) + ' lei pe lună.', 'В рассрочку на ' + res.months + ' мес.: ' + fmt(s.total / res.months) + ' лей в месяц.'); el.appendChild(m); }
  }

  function apInfo() {
    var raw = $('ap').value.trim(), a = BYKEY[norm(raw)], el = $('ap-info');
    el.style.color = '';
    if (!raw) { el.textContent = t('Suma se calculează după suprafața din registrul cadastral.', 'Сумма рассчитывается по площади из кадастрового реестра.'); return; }
    if (!a) { if (APTS.length) { el.textContent = t('Nu am găsit apartamentul „' + raw + '”. Verificați numărul (de exemplu 45 sau 24a).', 'Квартира «' + raw + '» не найдена. Проверьте номер (например, 45 или 24a).'); el.style.color = 'var(--danger)'; } return; }
    el.textContent = t('Apartamentul ' + a.ap + ' · scara ' + a.sc + ' · ' + fmt(a.m2) + ' m²', 'Квартира ' + a.ap + ' · подъезд ' + a.sc + ' · ' + fmt(a.m2) + ' м²');
    APC.store.set('apc-ap', a.ap);
  }

  function renderOfficial() {
    if (!OFFICIAL.length) { $('off-none').hidden = false; $('off-some').hidden = true; return; }
    $('off-none').hidden = true; $('off-some').hidden = false;
    var ul = $('off-list'); ul.innerHTML = '';
    var total = 0;
    OFFICIAL.forEach(function (w) {
      var li = document.createElement('li'), left = document.createElement('span'), sc = document.createElement('span'), sum = document.createElement('span');
      left.textContent = t(w.name, w.name_ru || w.name); sc.className = 'scope'; sc.textContent = scopeName(w.scara); left.appendChild(sc);
      sum.className = 'sum'; sum.textContent = lei(w.cost); total += w.cost;
      li.appendChild(left); li.appendChild(sum); ul.appendChild(li);
    });
    var tl = document.createElement('li'); tl.className = 'total';
    var a1 = document.createElement('span'); a1.textContent = t('Total', 'Итого');
    var a2 = document.createElement('span'); a2.className = 'sum'; a2.textContent = lei(total);
    tl.appendChild(a1); tl.appendChild(a2); ul.appendChild(tl);
    receipt($('off-mine'), split(OFFICIAL, 0, 1), t('Lucrările aprobate nu privesc scara dvs.', 'Утверждённые работы не касаются вашего подъезда.'));
  }

  // simulation editor: every field has a visible label, on phones too
  function renderWorks() {
    var box = $('work-list'); box.innerHTML = '';
    SIM.forEach(function (w, i) {
      var id = 'w' + i, card = document.createElement('div'); card.className = 'work';
      var opts = '<option value="0">' + t('Tot blocul', 'Весь дом') + '</option>';
      for (var s = 1; s <= 6; s++) opts += '<option value="' + s + '"' + (w.scara === s ? ' selected' : '') + '>' + t('Scara ', 'Подъезд ') + s + '</option>';
      card.innerHTML =
        '<div class="name"><label for="' + id + 'n"></label><input type="text" id="' + id + 'n"></div>' +
        '<div><label for="' + id + 's"></label><select id="' + id + 's">' + opts + '</select></div>' +
        '<div><label for="' + id + 'c"></label><input type="number" id="' + id + 'c" min="0" step="100" inputmode="decimal"></div>' +
        '<div class="opts"><label class="check"><input type="checkbox" id="' + id + 'o"><span></span></label>' +
        '<button class="del" type="button"><svg class="ic" aria-hidden="true"><use xlink:href="assets/icons.svg?v=20260930#i-trash"/></svg><span></span></button></div>';
      var q = function (sel) { return card.querySelector(sel); };
      q('label[for="' + id + 'n"]').textContent = t('Lucrarea', 'Работа');
      q('label[for="' + id + 's"]').textContent = t('Pentru', 'Для');
      q('label[for="' + id + 'c"]').textContent = t('Cost (lei)', 'Стоимость (лей)');
      q('.check span').textContent = t('Inclusă în calcul', 'Учитывать в расчёте');
      q('.del span').textContent = t('Ștergeți', 'Удалить');
      var nameIn = q('#' + id + 'n'), costIn = q('#' + id + 'c'), onIn = q('#' + id + 'o'), scIn = q('#' + id + 's');
      nameIn.value = w.name || ''; nameIn.placeholder = t('ex. Hidroizolarea acoperișului', 'напр. Гидроизоляция крыши');
      costIn.value = w.cost || ''; onIn.checked = w.on !== false;
      nameIn.addEventListener('input', function () { w.name = nameIn.value; calc(); });
      costIn.addEventListener('input', function () { w.cost = num(costIn.value); calc(); });
      onIn.addEventListener('change', function () { w.on = onIn.checked; calc(); });
      scIn.addEventListener('change', function () { w.scara = parseInt(scIn.value, 10); calc(); });
      q('.del').addEventListener('click', function () { SIM.splice(i, 1); renderWorks(); calc(); $('add').focus(); });
      box.appendChild(card);
    });
  }

  var last = null;
  function calc() {
    var res = split(SIM, num($('fund').value), Math.round(num($('months').value)) || 1);
    last = res;
    $('t-total').textContent = lei(res.total);
    $('t-split').textContent = lei(res.split);
    $('t-m2').textContent = lei(res.perM2);
    receipt($('sim-mine'), res, t('Lucrările din simulare nu privesc scara dvs.', 'Работы в расчёте не касаются вашего подъезда.'));
    var mine = norm($('ap').value), rows = '';
    APTS.forEach(function (a) {
      var tot = res.shares[a.key].total;
      rows += '<tr' + (a.key === mine ? ' class="mine"' : '') + '><td>' + a.ap + '</td><td>' + a.sc + '</td><td class="num">' + fmt(a.m2) + '</td><td class="num">' + fmt(tot) + '</td><td class="num">' + fmt(tot / res.months) + '</td></tr>';
    });
    document.querySelector('#all tbody').innerHTML = rows;
    APC.store.set('apc-repairs', JSON.stringify({ r: SIM, f: $('fund').value, m: $('months').value }));
  }

  function csv() {
    if (!last) return;
    var rows = [['apartament', 'scara', 'suprafata_m2', 'total_lei', 'pe_luna_lei']];
    var dec = function (n) { return n.toFixed(2).replace('.', ','); };
    APTS.forEach(function (a) { var tot = last.shares[a.key].total; rows.push([a.ap, a.sc, dec(a.m2), dec(tot), dec(tot / last.months)]); });
    var link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['﻿' + rows.map(function (r) { return r.join(';'); }).join('\n')], { type: 'text/csv;charset=utf-8' }));
    link.download = 'reparatii-pe-apartamente.csv'; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 2000);
  }

  $('add').addEventListener('click', function () {
    SIM.push({ on: true, name: '', scara: 0, cost: 0 }); renderWorks(); calc();
    var inputs = document.querySelectorAll('#work-list input[type=text]'); if (inputs.length) inputs[inputs.length - 1].focus();
  });
  $('open-sim').addEventListener('click', function () { $('sim').open = true; $('sim').scrollIntoView(); if (!SIM.length) $('add').click(); });
  $('fund').addEventListener('input', calc);
  $('months').addEventListener('input', calc);
  $('ap').addEventListener('input', function () { apInfo(); renderOfficial(); calc(); });
  $('csv').addEventListener('click', csv);
  function title() { document.title = t('Cât mă costă reparațiile?', 'Во сколько мне обойдётся ремонт?') + ' | APC Deleanu 3'; }
  APC.onLang(function () { apInfo(); renderOfficial(); renderWorks(); calc(); title(); $('ap').placeholder = t('ex. 45', 'напр. 45'); });
  title();
  $('ap').placeholder = t('ex. 45', 'напр. 45');

  Promise.all([
    fetch('data/apartamente.csv', { cache: 'no-cache' }).then(function (r) { return r.text(); }),
    fetch('data/reparatii.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).catch(function () { return { lucrari: [] }; })
  ]).then(function (res) {
    var lines = res[0].trim().split(/\r?\n/), head = lines.shift().split(',');
    lines.forEach(function (l) {
      var c = l.split(','), o = {};
      head.forEach(function (h, i) { o[h.trim()] = (c[i] || '').trim(); });
      if (!o.apartament) return;
      var a = { ap: o.apartament, key: norm(o.apartament), sc: parseInt(o.scara, 10), m2: num(o.suprafata_m2) };
      APTS.push(a); BYKEY[a.key] = a;
    });
    OFFICIAL = (res[1].lucrari || []).map(function (l) { return { on: true, name: l.denumire, name_ru: l.denumire_ru, scara: l.scara || 0, cost: l.cost_lei || 0 }; });
    var saved = null; try { saved = JSON.parse(APC.store.get('apc-repairs') || 'null'); } catch (e) {}
    if (saved && saved.r && saved.r.length) { SIM = saved.r; $('fund').value = saved.f || 0; $('months').value = saved.m || 1; }
    else SIM = OFFICIAL.map(function (w) { return { on: true, name: w.name, scara: w.scara, cost: w.cost }; });
    var ap = APC.store.get('apc-ap'); if (ap && !$('ap').value) $('ap').value = ap;
    APC.apPicker($('ap'), $('ap-pick'), function (k) { return !!BYKEY[k]; })();
    apInfo(); renderOfficial(); renderWorks(); calc();
  });
  // „Uitați apartamentul și simularea”: site.js has cleared what this page saved; start again from empty
  document.addEventListener('apc:forget', function () { location.reload(); });
})();
