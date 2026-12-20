/* APC Deleanu 3 — the assemblies page: participation meter (P08) and the A4 print of „Cum se votează” (P26).
   Loaded after site.js (window.APC). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var t = APC.t;

  // P08: totals only, rounded down to a multiple of 5, shown only while the figure is at most 5 days old
  var box = $('vot-meter'), vot = null;
  function meter() {
    if (!box || !vot || typeof vot.buletine !== 'number' || !vot.actualizat) { if (box) box.hidden = true; return; }
    var when = Date.parse(vot.actualizat);
    if (!(when === when) || Date.now() - when > 5 * 86400000) { box.hidden = true; return; }
    var din = vot.din || 222, prag = vot.prag || 112, n = Math.floor(vot.buletine / 5) * 5;
    var day = new Date(when), dd = ('0' + day.getDate()).slice(-2) + '.' + ('0' + (day.getMonth() + 1)).slice(-2) + '.' + day.getFullYear();
    box.querySelector('.meter-k').textContent = t('Au predat buletinul proprietarii a cel puțin ' + n + ' din ' + din + ' de apartamente.',
      'Бюллетени сдали собственники не менее ' + n + ' из ' + din + ' квартир.');
    box.querySelector('.fill').style.width = Math.min(100, n / din * 100) + '%';
    box.querySelector('.mark').style.left = (prag / din * 100) + '%';
    box.querySelector('.hint').textContent = t('Cifră orientativă; rezultatul oficial este în procesul-verbal. O hotărâre trece numai cu cel puțin ' + prag + ' de voturi „pentru”, de aceea contează fiecare buletin. Actualizat: ' + dd + '.',
      'Ориентировочно; официальный результат — в протоколе. Решение принимается только при не менее ' + prag + ' голосах «за», поэтому важен каждый бюллетень. Обновлено: ' + dd + '.');
    box.hidden = false;
  }
  if (box) {
    fetch('data/vot.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) { vot = d; meter(); }).catch(function () {});
    APC.onLang(meter);
  }

  // P26: print only the „Cum hotărăște adunarea” section, as an A4 for the staircase panels
  var pc = $('print-cum');
  if (pc) pc.addEventListener('click', function () {
    document.body.classList.add('print-cum');
    window.print();
  });
  window.addEventListener('afterprint', function () { document.body.classList.remove('print-cum'); });
})();
