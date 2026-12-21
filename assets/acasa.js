/* APC Deleanu 3 — the home page: assembly notice, Viber, works, the saved apartment on the „Cât plătesc eu” card.
   The monthly bill of one apartment is on bani.html, in „Cât plătesc eu” (apartament.js).
   Loaded after site.js (window.APC). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var t = APC.t, fmt = APC.fmt;

  // vechea adresă /#avarii (secțiunea de pe prima pagină, până la 21.12.2026) duce la pagina Avarii
  if (location.hash === '#avarii') { location.replace('avarii.html'); return; }
  // vechile ancore ale banilor de pe prima pagină (#cotizatie, #plati, #money: calculatorul, plata, „Unde merg banii”) duc la Bani
  if (/^#(cotizatie|plati)$/.test(location.hash)) { location.replace('bani.html' + location.hash); return; }
  if (location.hash === '#money') { location.replace('bani.html'); return; }

  // --- general assembly notice: countdown, auto-switch when the assembly starts, calendar
  // (the home page built from _data/adunari.json has no countdown box: these do nothing then)
  var notice = $('vot'), deadline = notice ? new Date(notice.getAttribute('data-deadline')) : null;
  function dayKey(d) {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Chisinau', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
    catch (e) { var p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  }
  function ruDays(n) { var a = n % 10, b = n % 100; return (a === 1 && b !== 11) ? 'день' : (a >= 2 && a <= 4 && (b < 12 || b > 14)) ? 'дня' : 'дней'; }
  function roDays(n) { return n === 1 ? 'o zi' : n + ((n % 100 >= 20 || n % 100 === 0) ? ' de zile' : ' zile'); }
  function countdown() {
    if (!notice) return;
    var now = new Date(), chip = $('countdown'), label = chip.querySelector('span');
    if (now >= deadline) {
      notice.classList.add('is-over'); chip.hidden = true; notice.setAttribute('aria-labelledby', 'vot-h2');
      return;
    }
    var days = Math.round((Date.parse(dayKey(deadline)) - Date.parse(dayKey(now))) / 86400000);
    var txt;
    if (days <= 0) txt = t('Astăzi, la ora 18:00', 'Сегодня в 18:00');
    else if (days === 1) txt = t('Mâine, la ora 18:00', 'Завтра в 18:00');
    else txt = t('Mai sunt ' + roDays(days), 'Осталось ' + days + ' ' + ruDays(days));
    label.textContent = txt; chip.hidden = false;
  }
  countdown(); setInterval(countdown, 60000);

  // calendar: iPhones and computers open the .ics file (assets/ag-2026-10-29-ro.ics / -ru.ics);
  // Android phones go straight to Google Calendar, which cannot import .ics files by itself
  var DOC_URL = 'https://apc-deleanu3.github.io/#vot';
  var android = /Android/i.test(navigator.userAgent || '');
  function gcalUrl() {
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(t('Adunarea Generală a proprietarilor (APC Deleanu 3)', 'Общее собрание собственников (APC Deleanu 3)')) +
      '&dates=20261029T160000Z/20261029T180000Z&location=' + encodeURIComponent(t('În fața scării 5, str. Liviu Deleanu 3, Chișinău', 'Перед подъездом 5, ул. Ливиу Деляну 3, Кишинёв')) +
      '&details=' + encodeURIComponent(t('Ordinea de zi: ', 'Повестка дня: ') + DOC_URL);
  }
  function calendar() {
    var ics = 'assets/ag-2026-10-29-' + APC.lang() + '.ics', cal = $('cal'), alt = $('cal-alt');
    if (!cal || !alt) return;
    if (android) {
      cal.href = gcalUrl(); cal.target = '_blank'; cal.rel = 'noopener';
      alt.href = ics; alt.removeAttribute('target');
      alt.querySelector('[lang="ro"]').textContent = 'sau descărcați fișierul .ics';
      alt.querySelector('[lang="ru"]').textContent = 'или скачать файл .ics';
    } else { cal.href = ics; alt.href = gcalUrl(); }
  }
  calendar();


  // --- link card to „Cât plătesc eu” (bani.html#cotizatie): the apartment the reader saved there, if any (it never leaves the device)
  (function () {
    var saved = APC.store.get('apc-ap'), el = $('ap-saved');
    if (saved && el) { el.textContent = ' · ' + t('ap. ', 'кв. ') + saved; el.hidden = false; }
  })();

  // --- Viber: QR codes are images (assets/qr-*.svg), always shown on computers and on demand on phones
  function qrLabels() {
    each(document.querySelectorAll('.qr-toggle'), function (b) {
      var open = $(b.getAttribute('data-card')).classList.contains('show-qr');
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      b.querySelector('[lang="ro"]').textContent = open ? 'Ascundeți codul QR' : 'Arătați codul QR';
      b.querySelector('[lang="ru"]').textContent = open ? 'Скрыть QR-код' : 'Показать QR-код';
    });
  }
  each(document.querySelectorAll('.qr-toggle'), function (b) {
    b.addEventListener('click', function () { $(b.getAttribute('data-card')).classList.toggle('show-qr'); qrLabels(); });
  });
  var SHARE_URL = 'https://apc-deleanu3.github.io/#viber';   // + ?lang=ru when the page is in Russian (APC.shareUrl)
  $('share').addEventListener('click', function () {
    var status = $('share-status'), text = t('Canalele Viber oficiale ale blocului de pe str. Liviu Deleanu 3:', 'Официальные каналы Viber дома по ул. Ливиу Деляну 3:');
    if (navigator.share) { navigator.share({ title: 'APC Deleanu 3', text: text, url: APC.shareUrl(SHARE_URL) }).catch(function () {}); return; }
    var done = function () { status.textContent = t('Linkul a fost copiat. Lipiți-l într-un mesaj către vecin.', 'Ссылка скопирована. Вставьте её в сообщение соседу.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text + ' ' + APC.shareUrl(SHARE_URL)).then(done, function () { status.textContent = APC.shareUrl(SHARE_URL); }); }
    else { status.textContent = APC.shareUrl(SHARE_URL); }
  });

  // --- approved works come from data/reparatii.json
  var STAGE = { aprobata: ['aprobată', 'утверждена'], executie: ['în execuție', 'выполняется'], finalizata: ['finalizată', 'завершена'] };
  var works = [];
  function drawWorks() {
    var ul = $('rep-list'); ul.innerHTML = '';
    works.forEach(function (w) {
      var li = document.createElement('li'), left = document.createElement('span'), info = document.createElement('span'), sum = document.createElement('span');
      left.textContent = t(w.denumire, w.denumire_ru || w.denumire);
      var bits = [], st = STAGE[w.stare];
      if (st) bits.push(t(st[0], st[1]));
      bits.push(w.scara ? t('scara ' + w.scara, 'подъезд ' + w.scara) : t('tot blocul', 'весь дом'));
      if (w.sursa) bits.push(t(w.sursa, w.sursa_ru || w.sursa));
      if (w.hotarare) bits.push(t(w.hotarare, w.hotarare_ru || w.hotarare));
      info.className = 'scope'; info.textContent = bits.join(' · '); left.appendChild(info);
      sum.className = 'sum'; sum.textContent = w.cost_lei ? fmt(w.cost_lei) + t(' lei', ' лей') : '';
      li.appendChild(left); li.appendChild(sum); ul.appendChild(li);
    });
  }
  fetch('data/reparatii.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
    works = d.lucrari || []; if (!works.length) return;
    each(document.querySelectorAll('.rep-n'), function (el) { el.textContent = works.length; });
    drawWorks(); APC.onLang(drawWorks);
    $('rep-none').hidden = true; $('rep-some').hidden = false; $('reparatii').hidden = false;
  }).catch(function () {});

  // texts built in JS follow the language switch
  APC.onLang(function () { countdown(); calendar(); qrLabels(); $('share-status').textContent = ''; });
})();
