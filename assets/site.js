/* APC Deleanu 3 — shared behaviour: language (RO/RU), larger text (A+), light/dark, the folding header,
   back-to-top button, print helpers, document tables, the apartment picker and
   the "forget my apartment" buttons.
   Loaded at the end of every page. */
(function () {
  var d = document.documentElement;
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var fire = function (name, detail) {
    var ev; try { ev = new CustomEvent(name, { detail: detail }); } catch (e) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent(name, false, false, detail); }
    document.dispatchEvent(ev);
  };

  // ?lang=ru / ?lang=ro in the address wins over the stored choice, so a Russian Viber post or the
  // QR code of the Russian poster opens the Russian text (P17). Switching language updates the address.
  var q = /[?&]lang=(ro|ru)(&|$)/.exec(location.search);
  function setLang(l, fromButton) {
    d.lang = l;
    each(document.querySelectorAll('.lang button'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === l ? 'true' : 'false');
    });
    store.set('apc-lang', l);
    if (fromButton && q && window.history && history.replaceState) {
      history.replaceState(null, '', location.pathname + location.search.replace(/([?&])lang=(ro|ru)/, '$1lang=' + l) + location.hash);
    }
    fire('apc:lang', l);
  }
  var l = q ? q[1] : store.get('apc-lang');
  if (!l && /^ru/i.test(navigator.language || '')) l = 'ru';
  setLang(l === 'ru' ? 'ru' : 'ro');
  each(document.querySelectorAll('.lang button'), function (b) {
    b.addEventListener('click', function () { setLang(b.getAttribute('data-lang'), true); });
  });

  var tb = document.querySelector('.tbtn[data-text]');
  function setText(on) {
    if (on) d.setAttribute('data-text', 'mare'); else d.removeAttribute('data-text');
    if (tb) tb.setAttribute('aria-pressed', on ? 'true' : 'false');
    fire('apc:text', on);
  }
  setText(store.get('apc-text') === 'mare');
  if (tb) tb.addEventListener('click', function () {
    var on = d.getAttribute('data-text') !== 'mare';
    setText(on); store.set('apc-text', on ? 'mare' : 'normal');
  });

  // light / dark background (C2): the reader's choice wins over the phone's setting and is kept on this device.
  // _includes/cap.html applies the stored choice before the page is drawn.
  var dark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function theme() { return d.getAttribute('data-theme') || (dark && dark.matches ? 'dark' : 'light'); }
  function showTheme() {
    var now = theme();
    each(document.querySelectorAll('[data-tema]'), function (b) { b.setAttribute('data-now', now); });
    fire('apc:tema', now);
  }
  each(document.querySelectorAll('[data-tema]'), function (b) {
    b.addEventListener('click', function () {
      var next = theme() === 'dark' ? 'light' : 'dark';
      d.setAttribute('data-theme', next); store.set('apc-tema', next); showTheme();
    });
  });
  if (dark && dark.addEventListener) dark.addEventListener('change', showTheme);
  showTheme();

  // the header stays at the top. Wide screen: brand, menu and buttons on one row, which simply stays.
  // Narrower screen: scrolling down folds away the row above the menu. On a phone the header stays whole
  // (nothing to fold: the menu is in the bar at the bottom). Scrolling up unfolds it. Done with "top", so nothing on the page moves.
  var head = document.querySelector('.site-head'), hmenu = document.querySelector('.head-menu');
  if (head) {
    var measure = function () {
      // phone (the menu row is hidden, the bar at the bottom is used): the header never moves (Art, 20.12.2026)
      var fold = 0;
      if (hmenu && hmenu.offsetParent) {
        var off = hmenu.getBoundingClientRect().top - head.getBoundingClientRect().top;
        fold = off > 8 ? off : 0;
      }
      d.style.setProperty('--head-fold', fold + 'px');
    };
    var lastH = window.pageYOffset, busyH = false;
    var fold = function () {
      var y = window.pageYOffset;
      if (y < head.offsetHeight + 40 || head.contains(document.activeElement)) d.classList.remove('head-mic');
      else if (y > lastH + 8) d.classList.add('head-mic');
      else if (y < lastH - 8) d.classList.remove('head-mic');
      if (Math.abs(y - lastH) > 8) lastH = y;
      busyH = false;
    };
    measure();
    window.addEventListener('resize', measure);
    document.addEventListener('apc:text', measure);
    document.addEventListener('apc:lang', measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    window.addEventListener('scroll', function () { if (!busyH) { busyH = true; window.requestAnimationFrame(fold); } }, { passive: true });
    head.addEventListener('focusin', function () { d.classList.remove('head-mic'); });
  }

  // "Sus" appears when the reader scrolls back up far down the page, so it never sits on text being read
  var up = document.querySelector('.to-top');
  if (up) {
    var ticking = false, lastY = window.pageYOffset;
    var check = function () {
      var y = window.pageYOffset;
      if (y < window.innerHeight * 1.5) up.classList.remove('show');
      else if (y < lastY - 6) up.classList.add('show');
      else if (y > lastY + 6) up.classList.remove('show');
      if (Math.abs(y - lastY) > 6) lastY = y;
      ticking = false;
    };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; window.requestAnimationFrame(check); } }, { passive: true });
  }

  // texts that expire by themselves: data-until hides an element from that moment on, data-from
  // shows it only from that moment on. Dates are written with their offset, e.g. 2026-10-05T20:00:00+03:00.
  var dated = document.querySelectorAll('[data-until],[data-from]');
  function expire() {
    var now = Date.now();
    each(dated, function (el) {
      var u = Date.parse(el.getAttribute('data-until') || ''), f = Date.parse(el.getAttribute('data-from') || '');
      el.classList.toggle('expired', (u === u && now >= u) || (f === f && now < f));
    });
  }
  if (dated.length) { expire(); setInterval(expire, 60000); }

  // "Uitați apartamentul": clears the apartment kept on this device and tells the page (apc:forget)
  each(document.querySelectorAll('[data-forget]'), function (b) {
    b.addEventListener('click', function () {
      APC.forget();
      if (b.getAttribute('data-forget') === 'all') {
        try { localStorage.removeItem('apc-lang'); localStorage.removeItem('apc-text'); localStorage.removeItem('apc-tema'); } catch (e) {}
        location.reload(); return;
      }
      var box = document.getElementById(b.getAttribute('data-forget'));
      if (box) { box.value = ''; var ev; try { ev = new Event('input', { bubbles: true }); } catch (e) { ev = document.createEvent('Event'); ev.initEvent('input', true, false); } box.dispatchEvent(ev); box.focus(); }
      fire('apc:forget');
    });
  });

  // print everything, including closed answers
  var opened = [];
  window.addEventListener('beforeprint', function () {
    each(document.querySelectorAll('details:not([open])'), function (x) { x.open = true; opened.push(x); });
  });
  window.addEventListener('afterprint', function () { opened.forEach(function (x) { x.open = false; }); opened = []; });
  each(document.querySelectorAll('[data-print]'), function (b) { b.addEventListener('click', function () { window.print(); }); });

  // wide document tables (the budget) become labelled rows when they don't fit the screen
  each(document.querySelectorAll('.doc table'), function (table) {
    var heads = Array.prototype.map.call(table.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
    if (heads.length < 3) return;
    each(table.querySelectorAll('tbody tr'), function (tr) {
      each(tr.children, function (td, i) { if (i && heads[i]) td.setAttribute('data-label', heads[i]); });
    });
    var fit = function () {
      table.classList.remove('stack');
      if (table.scrollWidth > table.clientWidth + 1) table.classList.add('stack');
    };
    fit();
    window.addEventListener('resize', fit);
    document.addEventListener('apc:text', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  });

  var APC = window.APC = {
    store: store,
    lang: function () { return d.lang === 'ru' ? 'ru' : 'ro'; },
    t: function (ro, ru) { return d.lang === 'ru' ? ru : ro; },
    // the same page in the reader's language, for links that are shared (P17)
    shareUrl: function (url) {
      var m = /^([^#?]*)(\?[^#]*)?(#.*)?$/.exec(url), qs = (m[2] || '').replace(/[?&]lang=(ro|ru)/, '').replace(/^&/, '?');
      if (d.lang === 'ru') qs += (qs ? '&' : '?') + 'lang=ru';
      return m[1] + qs + (m[3] || '');
    },
    // what this device remembers about the reader's apartment (P06): only here, never sent
    forget: function () {
      try { localStorage.removeItem('apc-ap'); localStorage.removeItem('apc-repairs'); } catch (e) {}
    },
    // the same rule as data-until / data-from, for texts built in scripts
    past: function (iso) { return Date.now() >= Date.parse(iso); },
    // 1 087,08: thousands with a space, as in the association's documents (ro-MD would write 1.087,08)
    fmt: function (n) { return Number(n).toLocaleString('ro-MD', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\./g, '\u00a0'); },
    onLang: function (fn) { document.addEventListener('apc:lang', function (e) { fn(e.detail); }); },
    // "Ap. 24A", "24 a" and "24а" (Cyrillic a) all mean apartment 24a
    apKey: function (v) { return String(v || '').toLowerCase().replace(/а/g, 'a').replace(/^ap(\.|artament(ul)?)?\s*/, '').replace(/[\s.]/g, ''); },
    // A phone number pad has no letters, so when both 24 and 24a exist, offer them as two buttons.
    apPicker: function (input, box, exists) {
      function draw() {
        var k = APC.apKey(input.value), base = k.replace(/a$/, '');
        box.innerHTML = '';
        if (!/^\d+$/.test(base) || !exists(base) || !exists(base + 'a')) { box.hidden = true; return; }
        var q = document.createElement('span'); q.className = 'q';
        q.textContent = APC.t('Apartamentul dvs.:', 'Ваша квартира:');
        box.appendChild(q);
        [base, base + 'a'].forEach(function (v) {
          var b = document.createElement('button'); b.type = 'button'; b.textContent = v;
          b.setAttribute('aria-pressed', k === v ? 'true' : 'false');
          b.addEventListener('click', function () {
            input.value = v;
            var ev; try { ev = new Event('input', { bubbles: true }); } catch (e) { ev = document.createEvent('Event'); ev.initEvent('input', true, false); }
            input.dispatchEvent(ev);
            var now = box.querySelector('button[aria-pressed="true"]'); if (now) now.focus();
          });
          box.appendChild(b);
        });
        box.hidden = false;
      }
      input.addEventListener('input', draw);
      APC.onLang(draw);
      return draw;
    }
  };
})();
