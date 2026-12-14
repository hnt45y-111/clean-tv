/* «شاشة توقف القرآن»: every reciter has a screen of his own (quran/ss/<id>.jpg, drawn 1344×756).
   On top of it: the reciter's name, the surah now playing (changes as soon as the surah does) and a golden
   waveform that moves at random where the picture had a still one. app.js decides when it shows.
   ES5 on purpose (old TV WebViews). */
(function () {
  'use strict';
  var W = 1344, H = 756;
  /* tx: centre of the text panel · ry / sy: centre of the reciter line / the surah line · mw: widest text
     wv: [kind, x0, x1, y, height, peaks] · kind c = bars around a line, b = bars standing on the bottom, l = a wavy line */
  var L = {
    shahriyar: { tx: 880, ry: 372, sy: 500, mw: 440, wv: ['c', 290, 1090, 698, 80, [690]] },
    karim: { tx: 885, ry: 392, sy: 520, mw: 440, wv: ['b', 0, 1344, 756, 60, [560, 780]] },
    mustafa: { tx: 900, ry: 388, sy: 512, mw: 440, wv: ['b', 0, 1344, 756, 60, [370, 880]] },
    haidar: { tx: 905, ry: 370, sy: 505, mw: 440, wv: ['b', 0, 1344, 756, 55, [600, 730]] },
    minshawi: { tx: 830, ry: 412, sy: 510, mw: 400, wv: ['l', 290, 1010, 708, 14, []] },
    masad: { tx: 888, ry: 392, sy: 510, mw: 440, wv: ['b', 0, 1344, 756, 80, [620, 720]] },
    islam: { tx: 880, ry: 368, sy: 476, mw: 440, wv: ['c', 380, 1000, 691, 60, [690]] },
    amer: { tx: 870, ry: 392, sy: 508, mw: 420, wv: ['c', 420, 920, 710, 55, [670]] },
    tammar: { tx: 962, ry: 303, sy: 467, mw: 440, wv: ['c', 667, 1278, 633, 56, [890, 1037, 1150]] }
  };
  var root = null, box, bg, rEl, sEl, cv, cx, cur = '', on = false, timer = null, t0 = 0, wv = null, cvY = 0, lvlFn = null, lvl = 0;

  function css() {
    var s = document.createElement('style');
    s.textContent =
      "@font-face{font-family:'QsRuqaa';font-weight:700;src:url('fonts/ArefRuqaa-Bold.ttf')}" +
      "@font-face{font-family:'QsCairo';font-weight:200 1000;src:url('fonts/Cairo.ttf')}" +
      '#qsaver{position:fixed;top:0;right:0;bottom:0;left:0;z-index:85;background:#000;display:none;overflow:hidden;cursor:none}' +
      '#qsaver.on{display:block}' +
      '#qsBox{position:absolute;top:0;left:0;width:' + W + 'px;height:' + H + 'px;-webkit-transform-origin:0 0;transform-origin:0 0}' +
      '#qsBg{position:absolute;top:0;left:0;width:' + W + 'px;height:' + H + 'px}' +
      '#qsaver .qt{position:absolute;width:700px;text-align:center;white-space:nowrap;direction:rtl;color:#f3d27c;' +
      'background:-webkit-linear-gradient(top,#fff2c0,#e2b655 55%,#9a6a1e);background:linear-gradient(#fff2c0,#e2b655 55%,#9a6a1e);' +
      '-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;' +
      '-webkit-filter:drop-shadow(0 2px 3px rgba(0,0,0,.7)) drop-shadow(0 0 10px rgba(0,0,0,.45));filter:drop-shadow(0 2px 3px rgba(0,0,0,.7)) drop-shadow(0 0 10px rgba(0,0,0,.45))}' +
      "#qsR{font:700 32px/64px 'QsCairo','Cairo','Tajawal',sans-serif}" +
      "#qsS{font:700 96px/130px 'QsRuqaa','Aref Ruqaa','Amiri',serif}" +
      '#qsCv{position:absolute;left:0}';
    document.head.appendChild(s);
  }
  function build() {
    if (root) return;
    css();
    root = document.createElement('div'); root.id = 'qsaver';
    root.innerHTML = '<div id="qsBox"><img id="qsBg" alt=""><canvas id="qsCv"></canvas><div class="qt" id="qsR"></div><div class="qt" id="qsS"></div></div>';
    document.body.appendChild(root);
    box = document.getElementById('qsBox'); bg = document.getElementById('qsBg');
    rEl = document.getElementById('qsR'); sEl = document.getElementById('qsS');
    cv = document.getElementById('qsCv'); cx = cv.getContext('2d');
    window.addEventListener('resize', function () { if (on) fit(); });
  }
  /* the picture fills the whole screen whatever its size (cover, centred) */
  function fit() {
    var vw = window.innerWidth || W, vh = window.innerHeight || H, s = Math.max(vw / W, vh / H);
    var tr = 'translate(' + Math.round((vw - W * s) / 2) + 'px,' + Math.round((vh - H * s) / 2) + 'px) scale(' + s + ')';
    box.style.webkitTransform = tr; box.style.transform = tr;
  }
  /* a long name gets smaller instead of leaving its panel */
  function shrink(el, base, mw) {
    el.style.fontSize = base + 'px';
    var sp = document.createElement('span'), f = base;
    sp.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + window.getComputedStyle(el).font;
    sp.textContent = el.textContent; box.appendChild(sp);
    while (sp.offsetWidth > mw && f > 16) { f -= 2; sp.style.fontSize = f + 'px'; }
    box.removeChild(sp); el.style.fontSize = f + 'px';
  }
  function texts(reciter, surah) {
    var l = L[cur]; if (!l) return;
    var r = 'القارئ: ' + (reciter || ''), s = surah || '';
    if (rEl.textContent !== r) rEl.textContent = r;
    if (sEl.textContent !== s) sEl.textContent = s;
    shrink(rEl, 32, l.mw); shrink(sEl, 96, l.mw);
  }
  function place() {
    var l = L[cur];
    rEl.style.left = sEl.style.left = (l.tx - 350) + 'px';
    rEl.style.top = (l.ry - 32) + 'px'; sEl.style.top = (l.sy - 70) + 'px';
    wv = l.wv;
    /* the canvas covers only the waveform's strip: less to draw on a TV box */
    var top = Math.max(0, wv[3] - wv[4] - 4), bot = Math.min(H, wv[3] + (wv[0] === 'b' ? 0 : wv[4]) + 4);
    cvY = top; cv.width = W; cv.height = bot - top; cv.style.top = top + 'px';
  }
  function env(x) {
    var pk = wv[5]; if (!pk.length) return 1;
    var v = 0.12; for (var i = 0; i < pk.length; i++) v += Math.exp(-Math.pow((x - pk[i]) / 150, 2));
    return Math.min(v, 1);
  }
  function draw() {
    if (!on || !wv) return;
    var T = (Date.now() - t0) / 1000, m = wv[0], x0 = wv[1], x1 = wv[2], yc = wv[3] - cvY, Hh = wv[4], amp = 1;
    /* follows the sound when the device tells its level (A.quranLevel), otherwise moves at random */
    if (lvlFn) { var lv = lvlFn(); if (typeof lv === 'number' && lv >= 0) { lvl += (lv - lvl) * 0.5; amp = 0.15 + 0.85 * Math.min(1, lvl) * 1.3; if (amp > 1) amp = 1; } }
    cx.clearRect(0, 0, cv.width, cv.height);
    var g = cx.createLinearGradient(0, yc - Hh, 0, yc + Hh);
    g.addColorStop(0, '#fff0b8'); g.addColorStop(0.5, '#e2b655'); g.addColorStop(1, '#9a6a1e');
    cx.fillStyle = g; cx.strokeStyle = g;
    if (m === 'l') {
      cx.lineWidth = 2; cx.beginPath();
      for (var x = x0; x <= x1; x += 3) {
        var e = Math.sin((x - x0) / (x1 - x0) * Math.PI);
        var y = yc + Math.sin(x * 0.03 + T * 3) * Hh * e * 0.6 + Math.sin(x * 0.07 - T * 2) * Hh * e * 0.4;
        if (x === x0) cx.moveTo(x, y); else cx.lineTo(x, y);
      }
      cx.stroke(); return;
    }
    for (var xb = x0 + 2; xb < x1; xb += 6) {
      var h = Math.max(2, Hh * amp * env(xb) * (0.35 + 0.65 * Math.abs(Math.sin(xb * 0.19 + T * 5) * Math.sin(xb * 0.057 - T * 3.1))));
      if (m === 'b') cx.fillRect(xb, yc - h, 2.5, h); else cx.fillRect(xb, yc - h, 2.5, 2 * h);
    }
  }

  window.QSaver = {
    has: function (id) { return !!(id && L[id]); },
    isOn: function () { return on; },
    setLevelFn: function (f) { lvlFn = f; },
    show: function (id, reciter, surah) {
      if (!L[id]) return false;
      build();
      if (id !== cur) { cur = id; bg.src = 'quran/ss/' + id + '.jpg'; place(); }
      on = true; root.className = 'on'; fit(); t0 = Date.now();
      texts(reciter, surah);
      /* the fonts may still be loading the first time: measure again once they are there */
      setTimeout(function () { if (on) texts(reciter, surah); }, 700);
      clearInterval(timer); timer = setInterval(draw, 50); draw();
      return true;
    },
    update: function (id, reciter, surah) {
      if (!on) return;
      if (id !== cur) { if (!L[id]) { this.hide(); return; } cur = id; bg.src = 'quran/ss/' + id + '.jpg'; place(); }
      texts(reciter, surah);
    },
    hide: function () {
      if (!root) return;
      on = false; root.className = ''; clearInterval(timer); timer = null;
    }
  };
})();
