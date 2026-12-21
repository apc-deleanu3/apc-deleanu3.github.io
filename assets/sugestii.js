/* APC Deleanu 3 — suggestions form: sends the text to the association's Google Apps Script only when
   the visitor presses „Trimiteți mesajul” (the page's csp_connect allows exactly that host). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var t = APC.t;
  var MAX = 2000, MIN_MS = 3000, opened = Date.now();
  var form = $('msg-form'), text = $('mesaj'), count = $('mesaj-count'), status = $('msg-status');
  var send = $('msg-send'), done = $('msg-done');
  var endpoint = form.getAttribute('data-endpoint');
  var test = endpoint === 'test';   // copia de test: formularul se vede și se poate încerca, dar nu trimite
  if (!test && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint)) return;   // fără adresă: rămâne trimiterea la e-mail
  form.hidden = false;
  $('msg-off').hidden = true;

  function counter() { count.textContent = text.value.length + ' / ' + MAX; }
  text.addEventListener('input', counter);
  counter();

  // „O problemă în părțile comune”: completează formularul cu rândurile de răspuns și duce cursorul la primul.
  // Din subsol se ajunge cu contact.html#problema, care face același lucru.
  var chip = $('problema');
  function problem() {
    var head = t('Problemă în părțile comune', 'Проблема в общих частях дома');
    var first = t('Ce nu funcționează (lift, lumină, țevi, ușa de la intrare etc.): ',
                  'Что не работает (лифт, свет, трубы, входная дверь и т. п.): ');
    var rest = t('Scara: \nUnde (etaj, subsol, intrare): \n', 'Подъезд: \nГде (этаж, подвал, вход): \n');
    var tpl = head + '\n' + first + '\n' + rest;
    var v = text.value;
    if (v.indexOf(head) !== 0) text.value = (tpl + (v.trim() ? '\n' + v : '')).slice(0, MAX);
    counter();
    var at = text.value.indexOf(first) + first.length;
    text.scrollIntoView({ block: 'center' });
    text.focus({ preventScroll: true });
    if (at >= first.length) text.setSelectionRange(at, at);
  }
  chip.addEventListener('click', problem);
  // după ce browserul a sărit la ancoră, altfel focusul rămâne pe buton
  if (location.hash === '#problema') window.addEventListener('load', function () { setTimeout(problem, 50); });

  function say(kind, ro, ru, withMail) {
    status.innerHTML = '';
    var p = document.createElement('p');
    p.className = kind;
    p.textContent = t(ro, ru);
    if (withMail) {
      p.appendChild(document.createTextNode(' '));
      var a = document.createElement('a');
      var note = document.createElement('span');
      note.className = 'note';
      note.textContent = t('Prin e-mail, mesajul nu mai este anonim.', 'По e-mail сообщение уже не анонимно.');
      a.href = 'mailto:apc.deleanu3@gmail.com?subject=Sugestie&body=' + encodeURIComponent(text.value.slice(0, MAX));
      a.textContent = t('trimiteți-l prin e-mail', 'отправьте его по e-mail');
      p.appendChild(a);
      p.appendChild(document.createTextNode('.'));
      p.appendChild(note);
    }
    status.appendChild(p);
  }
  var last = null;
  APC.onLang(function () { if (last) say.apply(null, last); });
  function show(kind, ro, ru, withMail) { last = [kind, ro, ru, withMail]; say(kind, ro, ru, withMail); }
  function fail() { show('err', 'Mesajul nu a putut fi trimis acum. Încercați mai târziu sau', 'Не удалось отправить сообщение. Попробуйте позже или', true); }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (send.disabled) return;
    var v = text.value.trim();
    if (v.length < 3) { show('err', 'Scrieți mai întâi mesajul.', 'Сначала напишите сообщение.'); text.focus(); return; }
    if (v.length > MAX) { show('err', 'Mesajul depășește 2000 de caractere.', 'Сообщение длиннее 2000 знаков.'); text.focus(); return; }
    if (test) { show('err', 'Copie de test: mesajul nu se trimite. Pe site-ul oficial ar pleca acum.', 'Тестовая копия: сообщение не отправляется. На официальном сайте оно ушло бы сейчас.'); return; }
    send.disabled = true;
    show('wait', 'Se trimite…', 'Отправляется…');
    var body = new URLSearchParams();
    body.set('mesaj', v);
    body.set('limba', APC.lang());
    body.set('website', $('website').value);
    // cine lipește un mesaj gata scris nu trebuie oprit de pragul pentru roboți: se așteaptă restul de timp
    var wait = Math.max(0, MIN_MS + 200 - (Date.now() - opened));
    setTimeout(function () {
      body.set('t', String(Date.now() - opened));
      fetch(endpoint, { method: 'POST', body: body, credentials: 'omit', referrerPolicy: 'no-referrer' })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          send.disabled = false;
          if (r && r.ok) {
            text.value = ''; counter(); last = null; status.innerHTML = '';
            form.hidden = true; done.hidden = false; done.focus();
          } else if (r && r.eroare === 'gol') { show('err', 'Scrieți mai întâi mesajul.', 'Сначала напишите сообщение.'); }
          else if (r && r.eroare === 'lung') { show('err', 'Mesajul depășește 2000 de caractere.', 'Сообщение длиннее 2000 знаков.'); }
          else fail();
        })
        .catch(function () { send.disabled = false; fail(); });
    }, wait);
  });

  $('msg-again').addEventListener('click', function () {
    done.hidden = true; form.hidden = false; opened = Date.now(); text.focus();
  });
})();
