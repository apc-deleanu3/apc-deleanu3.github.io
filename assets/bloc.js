/* APC Deleanu 3 — the drawing of the block on the home page (index.html, <svg id="bloc">):
   6 entrances, 9 floors, windows that light up and go dark by themselves; a tap on a window switches it.
   Between the dates in data-festiv="LL-ZZ/LL-ZZ" (front matter `festiv` of index.html) it also has snow,
   a garland on the roof, the decorated tree and a greeting; outside them, or with festiv empty, the
   plain block and the tree. With "reduce motion" on the phone nothing moves by itself.
   Loaded after site.js (window.APC). */
(function () {
  var svg = document.getElementById('bloc');
  if (!svg) return;
  var NS = 'http://www.w3.org/2000/svg';
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var rnd = Math.random;

  // --- the festive season: "12-01/01-14" spans the new year; checked on the reader's device, so it
  // switches on and off by itself without anyone touching the site
  function inSeason(spec) {
    var m = /^(\d\d)-(\d\d)\/(\d\d)-(\d\d)$/.exec(spec || '');
    if (!m) return false;
    var d = new Date(), today = (d.getMonth() + 1) * 100 + d.getDate();
    var from = +m[1] * 100 + +m[2], to = +m[3] * 100 + +m[4];
    return from <= to ? (today >= from && today <= to) : (today >= from || today <= to);
  }
  var festive = inSeason(svg.getAttribute('data-festiv')) || /[?&]festiv=1/.test(location.search);
  if (/[?&]festiv=0/.test(location.search)) festive = false;
  if (festive) svg.classList.add('festiv');

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    (parent || svg).appendChild(e);
    return e;
  }
  function f1(n) { return (Math.round(n * 10) / 10).toString(); }

  // geometry (viewBox 960 × 270): the block from x 24 to 744, the tree on the right
  var W = 960, H = 270, BX = 24, BW = 720, SEC = BW / 6, FLOORS = 9, FH = 19, TOP = 74, GROUND = TOP + 14 + FLOORS * FH + 10;

  // sky, moon, stars
  var defs = el('defs', {});
  var g = el('linearGradient', { id: 'bloc-cer', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: '0', 'class': 'cer-sus' }, g);
  el('stop', { offset: '1', 'class': 'cer-jos' }, g);
  var glow = el('radialGradient', { id: 'bloc-luna' }, defs);
  el('stop', { offset: '0', 'stop-color': '#fff6d8', 'stop-opacity': '.55' }, glow);
  el('stop', { offset: '1', 'stop-color': '#fff6d8', 'stop-opacity': '0' }, glow);
  el('rect', { 'class': 'cer', x: 0, y: 0, width: W, height: H, fill: 'url(#bloc-cer)' });
  el('circle', { cx: 880, cy: 44, r: 46, fill: 'url(#bloc-luna)' });
  el('circle', { 'class': 'luna', cx: 880, cy: 44, r: 15 });
  el('circle', { 'class': 'cer-sus-fill', cx: 887, cy: 39, r: 13 });
  var stars = el('g', { 'class': 'stele' });
  for (var i = 0; i < 26; i++) {
    var s = el('circle', { cx: f1(rnd() * W), cy: f1(rnd() * (TOP - 12)), r: f1(.6 + rnd() * .9) }, stars);
    s.style.animationDelay = f1(rnd() * 4) + 's';
  }

  // greeting in the sky (festive only)
  var greet = el('g', { 'class': 'urare' });
  el('text', { x: BX + BW / 2, y: 38, 'text-anchor': 'middle', lang: 'ro' }, greet).textContent = 'Sărbători fericite!';
  el('text', { x: BX + BW / 2, y: 38, 'text-anchor': 'middle', lang: 'ru' }, greet).textContent = 'С праздниками!';

  // the block: parapet, wall, a joint between entrances, snow on the roof
  el('rect', { 'class': 'parapet', x: BX - 4, y: TOP, width: BW + 8, height: 8, rx: 1 });
  el('rect', { 'class': 'zid', x: BX, y: TOP + 8, width: BW, height: GROUND - TOP - 8 });
  for (var j = 1; j < 6; j++) el('line', { 'class': 'rost', x1: BX + j * SEC, y1: TOP + 8, x2: BX + j * SEC, y2: GROUND });
  el('path', { 'class': 'nea', d: 'M' + (BX - 6) + ' ' + (TOP + 1) + ' q 6 -7 18 -5 q 40 -4 90 -2 q 120 -5 220 -1 q 150 -5 260 -2 q 80 -3 136 1 q 6 0 8 7 z' });

  // windows: two on each side of the stairwell, the stairwell windows above the door
  var wins = [], ww = 19, wh = 10;
  for (var sc = 0; sc < 6; sc++) {
    var x0 = BX + sc * SEC, mid = x0 + SEC / 2;
    for (var fl = 0; fl < FLOORS; fl++) {
      var y = TOP + 14 + fl * FH;
      var xs = [x0 + 9, x0 + 34, mid + 15, mid + 40];
      for (var k = 0; k < 4; k++) {
        var w = el('rect', { 'class': 'win', x: f1(xs[k]), y: y, width: ww, height: wh, rx: 1 });
        wins.push(w);
      }
      if (fl < FLOORS - 1) el('rect', { 'class': 'win scara', x: f1(mid - 4), y: y + 9, width: 8, height: 13, rx: 1 });
    }
    el('rect', { 'class': 'usa', x: f1(mid - 11), y: GROUND - 22, width: 22, height: 22, rx: 2 });
    el('rect', { 'class': 'cozoroc', x: f1(mid - 16), y: GROUND - 25, width: 32, height: 4, rx: 1 });
    el('text', { 'class': 'nr', x: f1(mid), y: GROUND - 28, 'text-anchor': 'middle' }).textContent = sc + 1;
  }

  // garland under the parapet (festive only)
  var gar = el('g', { 'class': 'ghirlanda' });
  el('path', { 'class': 'fir', d: (function () { var d = 'M' + BX + ' ' + (TOP + 9); for (var x = BX; x < BX + BW; x += 40) d += ' q 20 9 40 0'; return d; })() }, gar);
  for (var x = BX + 10, n = 0; x < BX + BW; x += 20, n++) {
    var bulb = el('circle', { 'class': 'bec b' + (n % 4), cx: x, cy: TOP + 9 + (n % 2 ? 0 : 5.5), r: 2.4 }, gar);
    bulb.style.animationDelay = f1((n % 4) * .45) + 's';
  }

  // ground
  el('rect', { 'class': 'sol', x: 0, y: GROUND, width: W, height: H - GROUND });
  el('path', { 'class': 'nea sol-nea', d: 'M0 ' + (GROUND + 2) + ' q 120 -6 260 -1 q 200 -6 420 0 q 160 -5 280 -2 v ' + (H - GROUND) + ' h -960 z' });

  // the tree: a fir all year; star, baubles and lights only in the season
  var TX = 852, tree = el('g', { 'class': 'brad' });
  el('rect', { 'class': 'trunchi', x: TX - 5, y: GROUND - 16, width: 10, height: 18 }, tree);
  el('path', { 'class': 'ace', d: 'M' + TX + ' ' + (GROUND - 150) + ' L' + (TX - 34) + ' ' + (GROUND - 92) + ' L' + (TX + 34) + ' ' + (GROUND - 92) + ' Z' }, tree);
  el('path', { 'class': 'ace', d: 'M' + TX + ' ' + (GROUND - 122) + ' L' + (TX - 46) + ' ' + (GROUND - 56) + ' L' + (TX + 46) + ' ' + (GROUND - 56) + ' Z' }, tree);
  el('path', { 'class': 'ace', d: 'M' + TX + ' ' + (GROUND - 92) + ' L' + (TX - 58) + ' ' + (GROUND - 14) + ' L' + (TX + 58) + ' ' + (GROUND - 14) + ' Z' }, tree);
  el('path', { 'class': 'nea brad-nea', d: 'M' + (TX - 34) + ' ' + (GROUND - 92) + ' q 34 -10 68 0 q -34 -4 -68 0 z M' + (TX - 46) + ' ' + (GROUND - 56) + ' q 46 -12 92 0 q -46 -5 -92 0 z M' + (TX - 58) + ' ' + (GROUND - 14) + ' q 58 -12 116 0 q -58 -5 -116 0 z' }, tree);
  var dec = el('g', { 'class': 'decor' }, tree);
  el('path', { 'class': 'stea', d: (function () {
    var d = '', cx = TX, cy = GROUND - 155;
    for (var p = 0; p < 10; p++) { var a = -Math.PI / 2 + p * Math.PI / 5, r = p % 2 ? 4.5 : 11; d += (p ? 'L' : 'M') + f1(cx + r * Math.cos(a)) + ' ' + f1(cy + r * Math.sin(a)); }
    return d + 'Z';
  })() }, dec);
  var balls = [[-14, -104], [12, -112], [-24, -70], [20, -64], [0, -84], [-38, -28], [36, -30], [-12, -40], [14, -22], [0, -50]];
  balls.forEach(function (b, n) {
    var c = el('circle', { 'class': 'bec b' + (n % 4), cx: TX + b[0], cy: GROUND + b[1], r: n % 3 ? 3 : 4 }, dec);
    c.style.animationDelay = f1(n * .3) + 's';
  });

  // snow (festive only): drawn once; it falls with CSS, which stops by itself with "reduce motion"
  var snow = el('g', { 'class': 'ninsoare' });
  for (var q = 0; q < 46; q++) {
    var fl2 = el('circle', { cx: f1(rnd() * W), cy: f1(-6 - rnd() * 20), r: f1(.9 + rnd() * 1.6) }, snow);
    fl2.style.animationDuration = f1(7 + rnd() * 7) + 's';
    fl2.style.animationDelay = '-' + f1(rnd() * 14) + 's';
    if (calm) fl2.setAttribute('cy', f1(rnd() * (H - 8)));
  }

  // --- lights: about a third on at first; then now and then one goes on or off somewhere
  var COLORS = ['', '', '', 'c2', 'c3'];
  function setOn(w, on) {
    w.classList.toggle('on', on);
    w.classList.remove('c2', 'c3');
    if (on) { var c = COLORS[Math.floor(rnd() * COLORS.length)]; if (c) w.classList.add(c); }
  }
  wins.forEach(function (w) { setOn(w, rnd() < .36); });
  svg.addEventListener('click', function (e) {
    var w = e.target;
    if (w.classList && w.classList.contains('win') && !w.classList.contains('scara')) setOn(w, !w.classList.contains('on'));
    else if (w.closest && w.closest('.brad') && festive) svg.classList.toggle('brad-stins');
  });
  if (calm) return;

  var visible = true, timer = null;
  function tick() {
    var n = 1 + Math.floor(rnd() * 2);
    for (var i = 0; i < n; i++) { var w = wins[Math.floor(rnd() * wins.length)]; setOn(w, !w.classList.contains('on')); }
  }
  function run() {
    var go = visible && !document.hidden;
    if (go && !timer) timer = setInterval(tick, 900);
    if (!go && timer) { clearInterval(timer); timer = null; }
    svg.classList.toggle('pauza', !go);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; run(); }).observe(svg);
  }
  document.addEventListener('visibilitychange', run);
  run();
})();
