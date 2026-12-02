/* v26.3 «أشكال شاشة التوقف»: the forty names, which look each interface gets automatically, and the chooser.
   Small on purpose: the launcher page and the phone app load only this; the looks themselves (looks.js) load only in the screensaver.
   Built with tools/saver/looks.src.js (Babel, chrome 40) like looks.js. */
(function () {
  'use strict';
  /* ---------------- the catalogue ---------------- */
  const LIST = [
    [1, 'الشريط الزمني', 'new', 'يومك بخط واحد مع المواقيت'], [2, 'ساعة الكلمات', 'new', 'الوقت ينكتب بالكلمات'],
    [3, 'البطاقات', 'new', 'ساعة وطقس وصلاة وآية وخبر'], [4, 'الحلقات', 'new', 'تقدّم اليوم والشهر والصلاة'],
    [5, 'ورقة التقويم', 'new', 'ورقة يومية بحكمة ومناسبة'], [6, 'ساعة النجوم', 'new', 'الأرقام مرسومة بالنجوم'],
    [7, 'الشاشة المقسومة', 'new', 'صورتين وساعة عمودية'], [8, 'الطقس الحي', 'new', 'الطقس يملي الشاشة'],
    [9, 'النافذة الدائرية', 'new', 'صورة دائرية والتاريخ يدور حولها'], [10, 'السينما', 'new', 'الوقت فوق والأخبار تحت'],
    [11, 'شاشة ٥٦', 'skin', 'ألوان الواجهة الافتراضية وملخص اليوم'], [12, 'العتبات المقدسة', 'skin', 'صورة العتبة والزيارة والمواقيت'],
    [13, 'المحراب والمسبحة', 'skin', 'مسبحة تضوي مع الدقائق'], [14, 'يومياتك', 'skin', 'شكل جريدة'],
    [15, 'النادي', 'skin', 'ملعب النادي وشعاره'], [16, 'اللاعب', 'skin', 'صورة اللاعب ورقمه'],
    [17, 'الطبيعة', 'skin', 'الشروق والغروب والقمر والطقس'], [18, 'الهدوء', 'skin', 'ألوان دافئة خافتة'],
    [19, 'الساعة القلابة', 'skin', 'ساعة قلابة بسيطة'], [20, 'وضع اللوحة', 'skin', 'لوحة معلّقة بإطار'],
    [21, 'اليوم', 'skin', 'ساعة كبيرة وباقي يومك'], [22, 'الشريط الذهبي', 'skin', 'العتبة والمواقيت بشريط ذهبي'],
    [23, 'صفحة المصحف', 'skin', 'آية الساعة بإطار مصحف'], [24, 'المناسبة القادمة', 'skin', 'عد تنازلي للمناسبة'],
    [25, 'الملصق', 'skin', 'أرقام ضخمة وتقسيم جريدة'], [26, 'يوم المباراة', 'skin', 'لوحة نتائج الملعب'],
    [27, 'بطاقة اللاعب', 'skin', 'بطاقة لامعة للاعب'], [28, 'قوس الشمس', 'skin', 'مسار الشمس وطول النهار'],
    [29, 'التنفّس', 'skin', 'دائرة تساعد على الهدوء'], [30, 'أنابيب نيكسي', 'skin', 'ساعة أنابيب متوهجة'],
    [31, 'الأسيد', 'new2', 'أرقام عملاقة على لون صارخ'], [32, 'الشفق', 'new2', 'ألوان شفق ناعمة'],
    [33, 'الطرفية', 'new2', 'شاشة أوامر خضراء'], [34, 'باوهاوس', 'new2', 'أشكال هندسية وعقارب'],
    [35, 'الخريطة', 'new2', 'خطوط كنتورية'], [36, 'لوحة المطار', 'new2', 'حروف قلابة'],
    [37, 'الورق المقصوص', 'new2', 'طبقات ورق والساعة شمس'], [38, 'الملصق اللوني', 'new2', 'صورة بلونين'],
    [39, 'النيون', 'new2', 'لافتة نيون'], [40, 'المدارات', 'new2', 'الوقت كواكب تدور']
  ];

  /* which look an interface gets when the choice is «تلقائي» */
  const BY_ID = { sh56: 21, jareeda: 14, mihrab: 13, malab: 26, neon: 39, madar: 40, raml: 37, ataba: 22, hijri: 24, salat: 12, ghuroob: 23, mushaf: 23,
    masbaha: 13, timeline: 1, poster: 25, metro: 36, citynight: 39, rain: 8, bulletin: 10, film: 10, cubes: 3, chalk: 5 };
  const OS = ['classic', 'tizen', 'oneui', 'webos', 'vidaa', 'googletv', 'androidtv', 'firetv', 'roku', 'patchwall'];
  function autoFor(id) {
    id = id || 'classic';
    if (BY_ID[id]) return BY_ID[id];
    if (OS.indexOf(id) >= 0) return 30;
    const p = id.slice(0, 3);
    if (p === 'sh_') return 22; if (p === 'cl_') return 26; if (p === 'pl_') return 27; if (p === 'na_') return 28; if (p === 'nt_') return 29;
    if (/^(sahn|arcade|astro|malwiya)$/.test(id)) return 23;
    if (/^(room|balloon|rug|carousel|slabs|ink)$/.test(id)) return 25;
    return 21;
  }
  function name(n) { const x = LIST.filter(function (l) { return l[0] === +n; })[0]; return x ? x[1] : ''; }

  /* «تلقائي» follows the interface (or the night interface during the quiet hours); «مخصص» keeps the old screensaver */
  function choose(set, forced) {
    const v = forced || (set && set.saverLook) || 'auto';
    if (v === 'custom') return 0;
    if (v === 'auto') {
      const quiet = set.quietOn && set.nightSkinOn !== false && set.nightSkin && (function () { const h = new Date(Date.now() + 3 * 3600000).getUTCHours(), a = set.quietHour != null ? set.quietHour : 23, e = set.quietEndHour != null ? set.quietEndHour : 7; return a > e ? (h >= a || h < e) : (h >= a && h < e); })();
      return autoFor(quiet ? set.nightSkin : set.skin);
    }
    return name(+v) ? +v : 0;
  }
  window.LOOKS = { list: LIST, name: name, autoFor: autoFor, choose: choose };
})();
