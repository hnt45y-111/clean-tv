/* «شاشة توقف الأدعية» (duas/saver.jpg, drawn 1344×756): Arabic-digit clock and date, the reciter, the dua, and a golden
   waveform that follows the sound when the device can tell its level (A.quranLevel), otherwise moves at random.
   app.js decides when it shows. ES5 on purpose (old TV WebViews). */
(function () {
  'use strict';
  var W = 1344, H = 756;
  /* centres (x, y) in picture units: time, date, reciter, dua · mw = widest text · wv = waveform strip */
  var P = { tm: [997, 146], dt: [990, 244], rd: [1021, 366], du: [1022, 490], mw: 440, wv: [726, 1210, 572, 28] };
  var root = null, box, bg, tEl, dEl, rEl, uEl, cv, cx, on = false, timer = null, t0 = 0, cvY = 0, lvlFn = null, lvl = 0, tick = 0;
  var AR = '٠١٢٣٤٥٦٧٨٩', DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  function ar(v) { return String(v).replace(/\d/g, function (d) { return AR.charAt(+d); }); }

  function css() {
    var s = document.createElement('style');
    s.textContent =
      "@font-face{font-family:'DsRuqaa';font-weight:700;src:url('fonts/ArefRuqaa-Bold.ttf')}" +
      "@font-face{font-family:'DsPlex';font-weight:700;src:url('fonts/PlexArabic-Bold.ttf')}" +
      '#dsaver{position:fixed;top:0;right:0;bottom:0;left:0;z-index:85;background:#000;display:none;overflow:hidden;cursor:none}' +
      '#dsaver.on{display:block}' +
      '#dsBox{position:absolute;top:0;left:0;width:' + W + 'px;height:' + H + 'px;-webkit-transform-origin:0 0;transform-origin:0 0}' +
      '#dsBg{position:absolute;top:0;left:0;width:' + W + 'px;height:' + H + 'px}' +
      '#dsaver .dt{position:absolute;width:640px;text-align:center;white-space:nowrap;direction:rtl}' +
      "#dsT{font:700 76px/100px 'DsPlex','Cairo',sans-serif;color:#fff;-webkit-text-fill-color:#fff;text-shadow:0 3px 10px rgba(0,0,0,.7)}" +
      "#dsD{font:700 30px/40px 'DsPlex','Cairo',sans-serif;color:#fff;-webkit-text-fill-color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.7)}" +
      '#dsR,#dsU{color:#f3d27c;background:-webkit-linear-gradient(top,#fff2c0,#e8c363 55%,#d9a743);background:linear-gradient(#fff2c0,#e8c363 55%,#d9a743);' +
      '-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;padding:4px 0 12px;' +
      '-webkit-filter:drop-shadow(0 2px 3px rgba(0,0,0,.75));filter:drop-shadow(0 2px 3px rgba(0,0,0,.75))}' +
      "#dsR{font:700 40px/56px 'DsPlex','Cairo',sans-serif}" +
      "#dsU{font:700 62px/84px 'DsRuqaa','Aref Ruqaa','Amiri',serif}" +
      '#dsCv{position:absolute;left:0}';
    document.head.appendChild(s);
  }
  function build() {
    if (root) return;
    css();
    root = document.createElement('div'); root.id = 'dsaver';
    root.innerHTML = '<div id="dsBox"><img id="dsBg" alt="" src="duas/saver.jpg"><canvas id="dsCv"></canvas>' +
      '<div class="dt" id="dsT"></div><div class="dt" id="dsD"></div><div class="dt" id="dsR"></div><div class="dt" id="dsU"></div></div>';
    document.body.appendChild(root);
    box = document.getElementById('dsBox'); bg = document.getElementById('dsBg');
    tEl = document.getElementById('dsT'); dEl = document.getElementById('dsD'); rEl = document.getElementById('dsR'); uEl = document.getElementById('dsU');
    cv = document.getElementById('dsCv'); cx = cv.getContext('2d');
    place();
    window.addEventListener('resize', function () { if (on) fit(); });
  }
  function fit() {
    var vw = window.innerWidth || W, vh = window.innerHeight || H, s = Math.max(vw / W, vh / H);
    var tr = 'translate(' + Math.round((vw - W * s) / 2) + 'px,' + Math.round((vh - H * s) / 2) + 'px) scale(' + s + ')';
    box.style.webkitTransform = tr; box.style.transform = tr;
  }
  function put(el, c, h) { el.style.left = (c[0] - 320) + 'px'; el.style.top = (c[1] - h / 2) + 'px'; }
  function place() {
    put(tEl, P.tm, 100); put(dEl, P.dt, 40); put(rEl, P.rd, 56); put(uEl, P.du, 84);
    var w = P.wv, top = Math.max(0, w[2] - w[3] - 4), bot = Math.min(H, w[2] + w[3] + 4);
    cvY = top; cv.width = W; cv.height = bot - top; cv.style.top = top + 'px';
  }
  function shrink(el, base, mw) {
    el.style.fontSize = base + 'px';
    var sp = document.createElement('span'), f = base;
    sp.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + window.getComputedStyle(el).font;
    sp.textContent = el.textContent; box.appendChild(sp);
    while (sp.offsetWidth > mw && f > 18) { f -= 2; sp.style.fontSize = f + 'px'; }
    box.removeChild(sp); el.style.fontSize = f + 'px';
  }
  function clock() {
    var d = new Date(), h = d.getHours(), m = d.getMinutes(), ap = h >= 12 ? 'م' : 'ص';
    h = h % 12 || 12;
    /* the digits keep their own left-to-right order inside the Arabic line */
    var t = '<span style="direction:ltr;unicode-bidi:bidi-override;display:inline-block">' + ar(h + ':' + ('0' + m).slice(-2)) + '</span> <span style="font-size:.5em">' + ap + '</span>';
    var y = d.getFullYear(), mo = ('0' + (d.getMonth() + 1)).slice(-2), da = ('0' + d.getDate()).slice(-2);
    var s = DAYS[d.getDay()] + ' <span style="direction:ltr;unicode-bidi:bidi-override;display:inline-block">' + ar(y + '-' + mo + '-' + da) + '</span>';
    if (tEl.__h !== t) { tEl.__h = t; tEl.innerHTML = t; }
    if (dEl.__h !== s) { dEl.__h = s; dEl.innerHTML = s; }
  }
  function texts(reader, name) {
    var r = reader || '', u = name || '';
    if (rEl.textContent !== r) rEl.textContent = r;
    if (uEl.textContent !== u) uEl.textContent = u;
    shrink(rEl, 40, P.mw); shrink(uEl, 62, P.mw);
  }
  function draw() {
    if (!on) return;
    var T = (Date.now() - t0) / 1000, w = P.wv, x0 = w[0], x1 = w[1], yc = w[2] - cvY, Hh = w[3];
    if ((tick++ % 20) === 0) clock();
    var amp = 0.55;
    if (lvlFn) { var v = lvlFn(); if (typeof v === 'number' && v >= 0) { lvl += (v - lvl) * 0.5; amp = 0.12 + 0.88 * Math.min(1, lvl); } }
    cx.clearRect(0, 0, cv.width, cv.height);
    var g = cx.createLinearGradient(0, yc - Hh, 0, yc + Hh);
    g.addColorStop(0, '#fff0b8'); g.addColorStop(0.5, '#e8c363'); g.addColorStop(1, '#b8862a');
    cx.fillStyle = g;
    var mid = (x0 + x1) / 2, half = (x1 - x0) / 2;
    for (var x = x0 + 2; x < x1; x += 6) {
      var e = 0.18 + 0.82 * Math.exp(-Math.pow((x - mid) / (half * 0.55), 2));
      var h = Math.max(2, Hh * amp * e * (0.35 + 0.65 * Math.abs(Math.sin(x * 0.19 + T * 5) * Math.sin(x * 0.057 - T * 3.1))) * 1.7);
      h = Math.min(h, Hh);
      cx.fillRect(x, yc - h, 2.5, 2 * h);
    }
  }
  window.DSaver = {
    has: function () { return true; },
    isOn: function () { return on; },
    setLevelFn: function (f) { lvlFn = f; },
    show: function (reader, name) {
      build(); on = true; root.className = 'on'; fit(); t0 = Date.now(); tick = 0;
      clock(); texts(reader, name);
      setTimeout(function () { if (on) texts(reader, name); }, 700);
      clearInterval(timer); timer = setInterval(draw, 50); draw();
      return true;
    },
    update: function (reader, name) { if (on) texts(reader, name); },
    hide: function () { if (!root) return; on = false; root.className = ''; clearInterval(timer); timer = null; }
  };
})();
