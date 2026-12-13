/* «الحركات»: helpers shared by every part of the interface (motion.css draws them) */
(function () {
  function off() { return document.body && document.body.classList.contains('nomo'); }
  /* close a window with a short leave animation: its "on" goes at once (so keys and state move on), the picture stays a moment */
  window.moClose = function (el, cls) {
    if (!el) return;
    cls = cls || 'on';
    if (!el.classList.contains(cls)) return;
    if (off()) { el.classList.remove(cls); return; }
    var d = window.getComputedStyle ? getComputedStyle(el).display : 'block';
    el.classList.remove(cls);
    el.style.display = d; el.classList.add('mo-out');
    clearTimeout(el.__moT);
    el.__moT = setTimeout(function () { el.classList.remove('mo-out'); el.style.display = ''; }, 240);
  };
  /* replay an entrance class (mo-l / mo-r / mo-b / mo-t / mo-stag) on an element */
  window.moPlay = function (el, cls, ms) {
    if (!el || off()) return;
    ['mo-l', 'mo-r', 'mo-b', 'mo-t', 'mo-stag', 'mo-home'].forEach(function (c) { el.classList.remove(c); });
    void el.offsetWidth; el.classList.add(cls);
    clearTimeout(el.__moP);
    el.__moP = setTimeout(function () { el.classList.remove(cls); }, ms || 800);
  };
})();
