(function () {
  'use strict';
  var LIST = [[1, 'الشريط الزمني', 'new', 'يومك بخط واحد مع المواقيت'], [2, 'ساعة الكلمات', 'new', 'الوقت ينكتب بالكلمات'], [3, 'البطاقات', 'new', 'ساعة وطقس وصلاة وآية وخبر'], [4, 'الحلقات', 'new', 'تقدّم اليوم والشهر والصلاة'], [5, 'ورقة التقويم', 'new', 'ورقة يومية بحكمة ومناسبة'], [6, 'ساعة النجوم', 'new', 'الأرقام مرسومة بالنجوم'], [7, 'الشاشة المقسومة', 'new', 'صورتين وساعة عمودية'], [8, 'الطقس الحي', 'new', 'الطقس يملي الشاشة'], [9, 'النافذة الدائرية', 'new', 'صورة دائرية والتاريخ يدور حولها'], [10, 'السينما', 'new', 'الوقت فوق والأخبار تحت'], [11, 'شاشة ٥٦', 'skin', 'ألوان الواجهة الافتراضية وملخص اليوم'], [12, 'العتبات المقدسة', 'skin', 'صورة العتبة والزيارة والمواقيت'], [13, 'المحراب والمسبحة', 'skin', 'مسبحة تضوي مع الدقائق'], [14, 'يومياتك', 'skin', 'شكل جريدة'], [15, 'النادي', 'skin', 'ملعب النادي وشعاره'], [16, 'اللاعب', 'skin', 'صورة اللاعب ورقمه'], [17, 'الطبيعة', 'skin', 'الشروق والغروب والقمر والطقس'], [18, 'الهدوء', 'skin', 'ألوان دافئة خافتة'], [19, 'الساعة القلابة', 'skin', 'ساعة قلابة بسيطة'], [20, 'وضع اللوحة', 'skin', 'لوحة معلّقة بإطار'], [21, 'اليوم', 'skin', 'ساعة كبيرة وباقي يومك'], [22, 'الشريط الذهبي', 'skin', 'العتبة والمواقيت بشريط ذهبي'], [23, 'صفحة المصحف', 'skin', 'آية الساعة بإطار مصحف'], [24, 'المناسبة القادمة', 'skin', 'عد تنازلي للمناسبة'], [25, 'الملصق', 'skin', 'أرقام ضخمة وتقسيم جريدة'], [26, 'يوم المباراة', 'skin', 'لوحة نتائج الملعب'], [27, 'بطاقة اللاعب', 'skin', 'بطاقة لامعة للاعب'], [28, 'قوس الشمس', 'skin', 'مسار الشمس وطول النهار'], [29, 'التنفّس', 'skin', 'دائرة تساعد على الهدوء'], [30, 'أنابيب نيكسي', 'skin', 'ساعة أنابيب متوهجة'], [31, 'الأسيد', 'new2', 'أرقام عملاقة على لون صارخ'], [32, 'الشفق', 'new2', 'ألوان شفق ناعمة'], [33, 'الطرفية', 'new2', 'شاشة أوامر خضراء'], [34, 'باوهاوس', 'new2', 'أشكال هندسية وعقارب'], [35, 'الخريطة', 'new2', 'خطوط كنتورية'], [36, 'لوحة المطار', 'new2', 'حروف قلابة'], [37, 'الورق المقصوص', 'new2', 'طبقات ورق والساعة شمس'], [38, 'الملصق اللوني', 'new2', 'صورة بلونين'], [39, 'النيون', 'new2', 'لافتة نيون'], [40, 'المدارات', 'new2', 'الوقت كواكب تدور']];
  var BY_ID = {
    sh56: 21,
    jareeda: 14,
    mihrab: 13,
    malab: 26,
    neon: 39,
    madar: 40,
    raml: 37,
    ataba: 22,
    hijri: 24,
    salat: 12,
    ghuroob: 23,
    mushaf: 23,
    masbaha: 13,
    timeline: 1,
    poster: 25,
    metro: 36,
    citynight: 39,
    rain: 8,
    bulletin: 10,
    film: 10,
    cubes: 3,
    chalk: 5
  };
  var OS = ['classic', 'tizen', 'oneui', 'webos', 'vidaa', 'googletv', 'androidtv', 'firetv', 'roku', 'patchwall'];
  function autoFor(id) {
    id = id || 'classic';
    if (BY_ID[id]) return BY_ID[id];
    if (OS.indexOf(id) >= 0) return 30;
    var p = id.slice(0, 3);
    if (p === 'sh_') return 22;
    if (p === 'cl_') return 26;
    if (p === 'pl_') return 27;
    if (p === 'na_') return 28;
    if (p === 'nt_') return 29;
    if (/^(sahn|arcade|astro|malwiya)$/.test(id)) return 23;
    if (/^(room|balloon|rug|carousel|slabs|ink)$/.test(id)) return 25;
    return 21;
  }
  function name(n) {
    var x = LIST.filter(function (l) {
      return l[0] === +n;
    })[0];
    return x ? x[1] : '';
  }
  var PP = 'p3/';
  var SHR = {
    hus: ['العتبة الحسينية', 'السلام عليك يا أبا عبد الله الحسين'],
    abb: ['العتبة العباسية', 'السلام عليك يا أبا الفضل العباس'],
    naj: ['العتبة العلوية', 'السلام عليك يا أمير المؤمنين'],
    kad: ['العتبة الكاظمية', 'السلام على الإمامين الكاظمين الجوادين'],
    ask: ['العتبة العسكرية', 'السلام على الإمامين العسكريين']
  };
  var SHK = ['hus', 'abb', 'naj', 'kad', 'ask'];
  var CLUBS = {
    tot: ['توتنهام هوتسبير', '#13204f', '#2d4ea8', '#cfe0ff', 'AUDERE EST FACERE'],
    liv: ['ليفربول', '#7b0a1a', '#d3122c', '#ffd84a', 'لن تسير وحدك'],
    mci: ['مانشستر سيتي', '#0e2347', '#6cabdd', '#e8f4ff', 'SUPERBIA IN PROELIO'],
    mun: ['مانشستر يونايتد', '#3b0710', '#da291c', '#fbe122', 'مسرح الأحلام'],
    che: ['تشيلسي', '#031b46', '#0a56c4', '#e1b84a', 'الأزرق هو اللون'],
    ars: ['أرسنال', '#3c0508', '#ef0107', '#e8d6a8', 'VICTORIA CONCORDIA CRESCIT'],
    rma: ['ريال مدريد', '#14284d', '#febe10', '#ffffff', 'هلا مدريد'],
    fcb: ['برشلونة', '#13214f', '#a50044', '#edbb00', 'أكثر من مجرد نادي'],
    psg: ['باريس سان جيرمان', '#07163a', '#da291c', '#dfe9ff', 'ICI C’EST PARIS'],
    bay: ['بايرن ميونخ', '#4a0613', '#dc052d', '#8cc8ff', 'MIA SAN MIA'],
    mil: ['ميلان', '#120305', '#fb090b', '#ffffff', 'ROSSONERI'],
    int: ['إنتر ميلان', '#04122e', '#0068a8', '#ffd200', 'نيراتزوري'],
    juv: ['يوفنتوس', '#0a0a0c', '#4a4a52', '#ffffff', 'FINO ALLA FINE'],
    rom: ['روما', '#3a0a14', '#a8283c', '#f0bc42', 'ROMA CAPUT MUNDI']
  };
  var PLAYERS = {
    ron: ['كريستيانو رونالدو', '7', 'البرتغال', '#3a0a0f', '#d2232a', '#ffd24a', [['5', 'الكرة الذهبية'], ['5', 'دوري أبطال أوروبا'], ['1', 'كأس أمم أوروبا 2016']]],
    mes: ['ليونيل ميسي', '10', 'الأرجنتين', '#0a2540', '#6cb4ee', '#ffd24a', [['8', 'الكرة الذهبية'], ['1', 'كأس العالم 2022'], ['2', 'بطولتا كوبا أمريكا']]],
    yam: ['لامين يامال', '19', 'إسبانيا', '#3a0710', '#e8212e', '#ffc400', [['1', 'كأس أمم أوروبا 2024'], ['1', 'أفضل لاعب شاب باليورو']]],
    ney: ['نيمار جونيور', '10', 'البرازيل', '#04180b', '#12803a', '#f4d00c', [['79', 'هدفاً مع البرازيل'], ['1', 'ذهبية أولمبياد 2016'], ['1', 'دوري أبطال أوروبا 2015']]],
    kro: ['توني كروس', '8', 'ألمانيا', '#0c0c10', '#5a5a68', '#ffd24a', [['6', 'دوري أبطال أوروبا'], ['1', 'كأس العالم 2014']]],
    mba: ['كيليان مبابي', '10', 'فرنسا', '#08143a', '#1e4fd8', '#ffffff', [['1', 'كأس العالم 2018'], ['8', 'أهداف بمونديال 2022']]]
  };
  var TOPS = {
    pl_eng: ['haa', 'الدوري الإنجليزي', ['إيرلينغ هالاند', 'بوكايو ساكا', 'ديكلان رايس', 'كول بالمر', 'مارتن أوديغارد'], '#2a0845', '#d20a8b', '#00ff85'],
    pl_esp: ['yam', 'الدوري الإسباني', ['لامين يامال', 'فينيسيوس جونيور', 'جود بيلينغهام', 'روبرت ليفاندوفسكي', 'كيليان مبابي'], '#1a0a2e', '#ee2b3f', '#ffd24a'],
    pl_ita: ['lau', 'الدوري الإيطالي', ['لاوتارو مارتينيز', 'رافائيل لياو', 'ماركوس ثورام', 'روميلو لوكاكو', 'باولو ديبالا'], '#06203f', '#0a6ad0', '#38e1c4'],
    pl_ger: ['kan', 'البوندسليغا', ['هاري كين', 'جمال موسيالا', 'فلوريان فيرتس', 'مايكل أوليس', 'باتريك شيك'], '#2a0508', '#d70d1d', '#ffffff'],
    pl_fra: ['dem', 'الدوري الفرنسي', ['عثمان ديمبيلي', 'أشرف حكيمي', 'فيتينيا', 'ديزيريه دوي', 'برادلي باركولا'], '#05103a', '#1d3fd0', '#ff4a5c']
  };
  var NAT = {
    na_forest: 'b20',
    na_beach: 'b21',
    na_lake: 'b22',
    na_hills: 'b23',
    na_autumn: 'b24'
  };
  var NIT = {
    nt_moon: 'b25',
    nt_stars: 'b26',
    nt_lamp: 'b27',
    nt_fly: 'b28',
    nt_min: 'b29'
  };
  var ART = [['b20', 'غابة الضباب'], ['b21', 'شاطئ الغروب'], ['b22', 'بحيرة الجبال'], ['b23', 'التلال الخضراء'], ['b24', 'غابة الخريف'], ['b25', 'قمر على الماء'], ['b26', 'سماء النجوم'], ['b27', 'غرفة بمصباح'], ['b28', 'غابة اليراعات'], ['b29', 'توهج الليل']];
  var C = null;
  var TZ = 'Asia/Baghdad',
    DAY = 86400000;
  var esc = function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;'
      }[c];
    });
  };
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function nf(n) {
    var s = String(n);
    return C && C.sv.latin ? s : s.replace(/[0-9]/g, function (d) {
      return AR[+d];
    });
  }
  function n2(n) {
    return nf((n < 10 ? '0' : '') + n);
  }
  function J() {
    return Array.prototype.slice.call(arguments).filter(function (x) {
      return x;
    }).join(' · ');
  }
  function img(f) {
    return PP + f + '.jpg';
  }
  function fs(t, base, max) {
    var l = String(t || '').length;
    return l > max ? Math.max(Math.round(base * max / l), Math.round(base * .45)) : base;
  }
  function seeded(seed) {
    var s = seed;
    return function () {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }
  function hx(c, a) {
    var n = parseInt(c.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function plural(n, one, two, few, many) {
    return n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? nf(n) + ' ' + few : nf(n) + ' ' + many;
  }
  function left(mins) {
    mins = Math.max(0, Math.round(mins));
    var h = Math.floor(mins / 60),
      m = mins % 60;
    return h ? nf(h) + ' س' + (m ? ' ' + nf(m) + ' د' : '') : nf(m) + ' دقيقة';
  }
  var WX = {
    0: ['☀️', 'صافي'],
    1: ['🌤', 'صافي غالباً'],
    2: ['⛅', 'غائم جزئياً'],
    3: ['☁️', 'غائم'],
    45: ['🌫', 'ضباب'],
    48: ['🌫', 'ضباب'],
    51: ['🌦', 'رذاذ'],
    53: ['🌦', 'رذاذ'],
    55: ['🌦', 'رذاذ'],
    61: ['🌧', 'مطر خفيف'],
    63: ['🌧', 'مطر'],
    65: ['🌧', 'مطر غزير'],
    66: ['🌧', 'مطر بارد'],
    67: ['🌧', 'مطر بارد'],
    71: ['🌨', 'ثلج'],
    73: ['🌨', 'ثلج'],
    75: ['🌨', 'ثلج'],
    80: ['🌦', 'زخات مطر'],
    81: ['🌧', 'زخات مطر'],
    82: ['⛈', 'زخات غزيرة'],
    95: ['⛈', 'عاصفة رعدية'],
    96: ['⛈', 'عاصفة رعدية'],
    99: ['⛈', 'عاصفة رعدية']
  };
  var RAIN = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];
  function wxw(c) {
    return WX[c] || ['🌡', ''];
  }
  var wx = null,
    news = [],
    cache = {};
  function city() {
    var L = window.CITIES || [['بغداد', 33.3152, 44.3661]],
      i = C.load('cityIdx', 0) || 0;
    return L[i] || L[0];
  }
  function fetchWx() {
    var c = city(),
      ci = C.load('cityIdx', 0) || 0,
      own = C.load('lkWx', null);
    if (own && own.city === ci && Date.now() - own.t < 30 * 60000) {
      wx = own.d;
      return;
    }
    if (own && own.city === ci) wx = own.d;else {
      var lc = C.load('wxCache', null);
      if (lc && lc.city === ci && lc.d) wx = lc.d;
    }
    C.getJSON('https://api.open-meteo.com/v1/forecast?latitude=' + c[1] + '&longitude=' + c[2] + '&current=temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m,apparent_temperature,is_day&hourly=temperature_2m,weather_code' + '&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FBaghdad&forecast_days=4').then(function (j) {
      if (j && j.current) {
        wx = j;
        C.store('lkWx', {
          t: Date.now(),
          city: ci,
          d: j
        });
        dirty = true;
      }
    });
  }
  function fetchNews() {
    var c = C.load('saverNews', null);
    if (c && c.items) news = c.items;
    if (c && Date.now() - c.t < 30 * 60000) return;
    C.getText('https://feeds.bbci.co.uk/arabic/rss.xml').then(function (x) {
      if (!x) return;
      var doc = new DOMParser().parseFromString(x, 'text/xml'),
        out = [];
      Array.prototype.forEach.call(doc.getElementsByTagName('item'), function (it) {
        var t = (it.getElementsByTagName('title')[0] || {}).textContent || '',
          th = it.getElementsByTagName('media:thumbnail')[0] || it.getElementsByTagName('thumbnail')[0];
        out.push({
          t: t.trim(),
          img: th ? th.getAttribute('url').replace(/\/\d+\//, '/800/') : '',
          d: ''
        });
      });
      if (out.length) {
        news = out.slice(0, 8);
        C.store('saverNews', {
          t: Date.now(),
          items: news
        });
        dirty = true;
      }
    }).catch(function () {});
  }
  function partsOf(d) {
    var o = {};
    new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      timeZone: TZ
    }).formatToParts(d).forEach(function (x) {
      if (x.type !== 'literal') o[x.type] = +x.value;
    });
    if (o.hour === 24) o.hour = 0;
    return o;
  }
  var cal = 'islamic-umalqura';
  try {
    new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura');
  } catch (e) {
    cal = 'islamic';
  }
  function hijriOf(d) {
    var o = {},
      nu = C.sv.latin ? 'latn' : 'arab';
    new Intl.DateTimeFormat('ar-u-ca-' + cal + '-nu-' + nu, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: TZ
    }).formatToParts(new Date(d.getTime() + C.off * DAY)).forEach(function (x) {
      if (x.type === 'day') o.d = x.value;
      if (x.type === 'month') o.m = x.value;
      if (x.type === 'year') o.y = x.value.replace(/\s*هـ\s*$/, '');
    });
    var n = {};
    new Intl.DateTimeFormat('en-u-ca-' + cal + '-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      timeZone: TZ
    }).formatToParts(new Date(d.getTime() + C.off * DAY)).forEach(function (x) {
      if (x.type === 'day') n.d = +x.value;
      if (x.type === 'month') n.m = +x.value;
    });
    o.dn = n.d;
    o.mn = n.m;
    return o;
  }
  function fmtH(h) {
    h = (h % 24 + 24) % 24;
    var H = Math.floor(h),
      M = Math.round((h - H) * 60);
    if (M === 60) {
      H = (H + 1) % 24;
      M = 0;
    }
    return C.sv.h24 ? n2(H) + ':' + n2(M) : nf(H % 12 || 12) + ':' + n2(M);
  }
  var prDay = '',
    prT = null,
    prT2 = null,
    occDay = '',
    occL = [];
  function prayers(p) {
    var key = p.year + '-' + p.month + '-' + p.day;
    if (key !== prDay) {
      prDay = key;
      prT = prT2 = null;
      try {
        var c = city();
        prT = window.PRAY.compute({
          y: p.year,
          m: p.month,
          d: p.day
        }, c[1], c[2], 3);
        var nx = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
        prT2 = window.PRAY.compute({
          y: nx.getUTCFullYear(),
          m: nx.getUTCMonth() + 1,
          d: nx.getUTCDate()
        }, c[1], c[2], 3);
      } catch (e) {
        prT = null;
      }
    }
    return prT;
  }
  function occasions(now) {
    var key = Math.floor((now.getTime() + 3 * 3600000) / DAY);
    if (key === occDay) return occL;
    occDay = key;
    occL = [];
    try {
      var hm = {};
      for (var i = 0; i < 390; i++) {
        var h = hijriOf(new Date(now.getTime() + i * DAY)),
          k = h.mn + '-' + h.dn;
        if (!(k in hm)) hm[k] = i;
      }
      (window.OCCASIONS || []).forEach(function (o) {
        var x = hm[o[0] + '-' + o[1]];
        if (x != null) occL.push({
          i: x,
          n: o[2]
        });
      });
      (window.GREG_OCC || []).forEach(function (o) {
        var x = Math.round((o.date - now) / DAY);
        if (x >= 0) occL.push({
          i: x,
          n: o.name
        });
      });
      occL.sort(function (a, b) {
        return a.i - b.i;
      });
    } catch (e) {
      occL = [];
    }
    return occL;
  }
  function moon(now) {
    var ref = Date.UTC(2000, 0, 6, 18, 14),
      syn = 29.530588853,
      age = ((now.getTime() - ref) / DAY % syn + syn) % syn;
    return {
      age: age,
      pct: Math.round((1 - Math.cos(2 * Math.PI * age / syn)) / 2 * 100),
      waxing: age < syn / 2
    };
  }
  function skinInfo() {
    var set = C.set,
      q = set.quietOn && set.nightSkinOn !== false && inQuiet() && set.nightSkin ? set.nightSkin : null;
    var id = C.skinOverride || q || set.skin || 'classic',
      s = {
        id: id
      };
    var k = id.slice(3);
    if (id.indexOf('sh_') === 0 && SHR[k]) s.shrine = k;
    if (id.indexOf('cl_') === 0 && CLUBS[k]) s.club = k;
    if (id.indexOf('pl_') === 0) s.player = PLAYERS[k] ? k : null, s.top = TOPS[id] ? id : null, s.all = id === 'pl_all';
    if (NAT[id]) s.nat = NAT[id];
    if (NIT[id]) s.nit = NIT[id];
    return s;
  }
  function inQuiet() {
    var set = C.set,
      h = partsOf(new Date()).hour,
      a = set.quietHour != null ? set.quietHour : 23,
      e = set.quietEndHour != null ? set.quietEndHour : 7;
    return a > e ? h >= a || h < e : h >= a && h < e;
  }
  var DHIKR_SH = ['سبحان الله', 'الحمد لله', 'لا إله إلا الله', 'الله أكبر', 'أستغفر الله ربي وأتوب إليه', 'اللهم صلّ على محمد وآل محمد', 'لا حول ولا قوة إلا بالله'];
  var DHIKR_SU = ['سبحان الله', 'الحمد لله', 'لا إله إلا الله', 'الله أكبر', 'أستغفر الله ربي وأتوب إليه', 'اللهم صلّ على محمد ﷺ', 'لا حول ولا قوة إلا بالله'];
  function data() {
    var now = new Date(),
      p = partsOf(now),
      sv = C.sv,
      F = C.F,
      set = C.set;
    var H = p.hour,
      M = p.minute,
      S = p.second,
      h12 = H % 12 || 12;
    var D = {
      H: H,
      M: M,
      S: S,
      now: now
    };
    D.hm = sv.h24 ? n2(H) + ':' + n2(M) : nf(h12) + ':' + n2(M);
    D.hh = sv.h24 ? n2(H) : nf(h12);
    D.mm = n2(M);
    D.hh2 = sv.h24 ? n2(H) : n2(h12);
    D.ap = sv.h24 ? '' : H < 12 ? 'صباحاً' : 'مساءً';
    D.hmLat = (sv.h24 ? (H < 10 ? '0' : '') + H : String(h12)) + ':' + (M < 10 ? '0' : '') + M;
    D.wd = new Intl.DateTimeFormat('ar-IQ', {
      weekday: 'long',
      timeZone: TZ
    }).format(now);
    D.day = nf(p.day);
    D.mon = new Intl.DateTimeFormat('ar-IQ', {
      month: 'long',
      timeZone: TZ
    }).format(now);
    D.year = nf(p.year);
    D.dG = D.day + ' ' + D.mon;
    D.dGy = D.dG + ' ' + D.year;
    D.showDate = sv.date !== false;
    D.muslim = !!F.muslim;
    D.showHijri = D.muslim && sv.hijri !== false;
    var hj = hijriOf(now);
    D.hd = hj.d;
    D.hmn = hj.m;
    D.hy = hj.y;
    D.hdn = hj.dn;
    D.hj = D.showHijri ? hj.d + ' ' + hj.m : '';
    D.hjy = D.showHijri ? D.hj + ' ' + hj.y + ' هـ' : '';
    D.greet = H >= 4 && H < 12 ? 'صباح الخير' : H < 17 && H >= 12 ? 'نهارك سعيد' : H >= 17 ? 'مساء الخير' : 'ليلة هادئة';
    D.part = H >= 4 && H < 12 ? 'صباحاً' : H >= 12 && H < 15 ? 'ظهراً' : H >= 15 && H < 18 ? 'عصراً' : H >= 18 && H < 22 ? 'مساءً' : 'ليلاً';
    var nowH = H + M / 60 + S / 3600,
      t = prayers(p);
    D.pr = [];
    D.next = null;
    D.sun = null;
    if (t) {
      D.sun = {
        rise: t.sunrise,
        set: t.sunset,
        riseS: fmtH(t.sunrise),
        setS: fmtH(t.sunset),
        len: t.sunset - t.sunrise
      };
      var all = D.muslim ? [['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']] : [['sunrise', 'الشروق'], ['dhuhr', 'منتصف النهار'], ['sunset', 'الغروب']];
      D.pr = all.map(function (a) {
        return {
          k: a[0],
          n: a[1],
          h: t[a[0]],
          s: fmtH(t[a[0]])
        };
      });
      var fut = D.pr.filter(function (x) {
        return x.h > nowH && x.k !== 'sunrise' || x.k === 'sunrise' && !D.muslim && x.h > nowH;
      });
      var nx = fut[0] || (prT2 ? {
        k: all[0][0],
        n: all[0][1],
        h: prT2[all[0][0]] + 24,
        s: fmtH(prT2[all[0][0]])
      } : null);
      if (nx) {
        var prev = D.pr.filter(function (x) {
            return x.h <= nowH;
          }).pop(),
          _ph = prev ? prev.h : (t.isha || t.sunset) - 24;
        D.next = {
          k: nx.k,
          n: nx.n,
          s: nx.s,
          h: nx.h,
          left: left((nx.h - nowH) * 60),
          frac: Math.max(0, Math.min(1, (nowH - _ph) / (nx.h - _ph)))
        };
      }
      D.mid = t.midnight;
    }
    D.nextLbl = D.muslim ? 'الصلاة القادمة' : 'التالي';
    D.wx = null;
    if (wx && wx.current) {
      var c = wx.current,
        w = wxw(c.weather_code);
      D.wx = {
        t: nf(Math.round(c.temperature_2m)),
        ic: w[0],
        d: w[1],
        city: city()[0],
        rain: RAIN.indexOf(c.weather_code) >= 0,
        code: c.weather_code,
        hum: c.relative_humidity_2m != null ? nf(Math.round(c.relative_humidity_2m)) : '',
        wind: c.wind_speed_10m != null ? nf(Math.round(c.wind_speed_10m)) : '',
        feel: c.apparent_temperature != null ? nf(Math.round(c.apparent_temperature)) : '',
        day: c.is_day !== 0,
        days: [],
        hours: []
      };
      if (wx.daily && wx.daily.time) for (var i = 0; i < Math.min(4, wx.daily.time.length); i++) D.wx.days.push({
        wd: i === 0 ? 'اليوم' : new Intl.DateTimeFormat('ar-IQ', {
          weekday: 'long',
          timeZone: TZ
        }).format(new Date(wx.daily.time[i] + 'T12:00:00+03:00')),
        ic: wxw(wx.daily.weather_code[i])[0],
        max: nf(Math.round(wx.daily.temperature_2m_max[i])),
        min: nf(Math.round(wx.daily.temperature_2m_min[i]))
      });
      if (wx.hourly && wx.hourly.time) {
        var stamp = p.year + '-' + (p.month < 10 ? '0' : '') + p.month + '-' + (p.day < 10 ? '0' : '') + p.day + 'T' + (H < 10 ? '0' : '') + H + ':00';
        var i0 = wx.hourly.time.indexOf(stamp);
        if (i0 < 0) i0 = 0;
        for (var _i = i0 + 1; _i < Math.min(wx.hourly.time.length, i0 + 10); _i++) {
          var hh = +wx.hourly.time[_i].slice(11, 13);
          D.wx.hours.push({
            l: C.sv.h24 ? n2(hh) : nf(hh % 12 || 12) + (hh < 12 ? 'ص' : 'م'),
            v: Math.round(wx.hourly.temperature_2m[_i]),
            t: nf(Math.round(wx.hourly.temperature_2m[_i])),
            ic: wxw(wx.hourly.weather_code[_i])[0]
          });
        }
      }
    }
    D.news = news.filter(function (n) {
      return n && n.t;
    });
    D.occ = occasions(now);
    D.moon = moon(now);
    var W = window.WISDOM || [],
      ay = W.filter(function (w) {
        return w[2] === 'ayah';
      }),
      hr = Math.floor(now.getTime() / 3600000);
    var pickW = function pickW(l, k) {
      var w = l[(hr + k) % l.length];
      return w ? {
        t: w[0],
        src: w[1],
        ayah: w[2] === 'ayah'
      } : null;
    };
    D.v = W.length ? pickW(W, 0) : null;
    D.v2 = W.length > 1 ? pickW(W, 1) : null;
    D.ayah = ay.length ? pickW(ay, 0) : D.v;
    D.dhikr = D.muslim ? (F.shia ? DHIKR_SH : DHIKR_SU)[hr % 7] : '';
    D.sk = skinInfo();
    D.quiet = !!(set.quietOn && inQuiet());
    D.quietEnd = set.quietEndHour != null ? set.quietEndHour : 7;
    D.match = null;
    var tm = set.team;
    if (tm && tm.ids) {
      var ml = ((C.load('matchesCache_' + tm.ids.join('_'), {
        list: []
      }) || {}).list || []).filter(function (m) {
        return Date.parse(m.date) > Date.now() - 2 * 3600000;
      });
      var m = ml[0];
      if (m && m.home && m.away) {
        var ms = Date.parse(m.date),
          dl = (ms - Date.now()) / 60000;
        D.match = {
          team: tm.name || '',
          home: m.home.name || '',
          away: m.away.name || '',
          hl: m.home.logo || '',
          al: m.away.logo || '',
          league: m.league || '',
          when: new Intl.DateTimeFormat('ar-IQ' + (C.sv.latin ? '-u-nu-latn' : '-u-nu-arab'), {
            weekday: 'long',
            hour: 'numeric',
            minute: '2-digit',
            timeZone: TZ
          }).format(new Date(ms)),
          left: dl <= 0 ? 'جارية الآن' : dl < 60 * 24 ? 'بعد ' + left(dl) : 'بعد ' + plural(Math.round(dl / 1440), 'يوم', 'يومين', 'أيام', 'يوماً')
        };
      }
    }
    return D;
  }
  function clubOf(D) {
    var k = D.sk.club;
    if (!k && C.set.team && C.set.team.name) Object.keys(CLUBS).forEach(function (x) {
      if (CLUBS[x][0] === C.set.team.name) k = x;
    });
    k = k || 'liv';
    var c = CLUBS[k];
    return {
      k: k,
      name: c[0],
      c1: c[1],
      c2: c[2],
      c3: c[3],
      motto: c[4],
      crest: PP + 'c_' + k + '.png',
      st: img('st_' + (k === 'int' ? 'mil' : k))
    };
  }
  function matchFor(D, cl) {
    return D.match && (!D.sk.club || D.match.team === cl.name || D.match.home === cl.name || D.match.away === cl.name) ? D.match : null;
  }
  function playerOf(D) {
    var s = D.sk;
    if (s.top) {
      var t = TOPS[s.top];
      return {
        top: true,
        ph: img('p_' + t[0]),
        name: t[2][0],
        league: t[1],
        list: t[2],
        c1: t[3],
        c2: t[4],
        c3: t[5]
      };
    }
    var k = s.player || (s.all ? 'mes' : 'ron'),
      p = PLAYERS[k];
    return {
      ph: img('p_' + k),
      name: p[0],
      num: p[1],
      nat: p[2],
      c1: p[3],
      c2: p[4],
      c3: p[5],
      hon: p[6]
    };
  }
  function shrineOf(D) {
    var k = D.sk.shrine || SHK[Math.floor(D.now.getTime() / DAY) % SHK.length];
    return {
      k: k,
      name: SHR[k][0],
      greet: SHR[k][1],
      ph: img('s_' + k)
    };
  }
  function photoOf(D, dflt) {
    var s = D.sk;
    if (s.nat) return img(s.nat);
    if (s.nit) return img(s.nit);
    if (s.shrine) return img('s_' + s.shrine);
    if (s.club) return clubOf(D).st;
    return img(dflt);
  }
  function nextOcc(D) {
    return D.occ[0] || null;
  }
  function occTxt(o) {
    return !o ? '' : o.i === 0 ? 'اليوم: ' + o.n : o.i === 1 ? 'غداً: ' + o.n : 'بعد ' + plural(o.i, 'يوم', 'يومين', 'أيام', 'يوماً') + ': ' + o.n;
  }
  function prNext(D) {
    return D.next ? D.nextLbl + ': ' + D.next.n + ' ' + D.next.s : '';
  }
  var ph = function ph(u, extra) {
    return "<div class=\"lk-ph\" style=\"background-image:url('".concat(u, "');").concat(extra || '', "\"></div>");
  };
  function stars(n, seed, op) {
    var r = seeded(seed);
    var s = '';
    for (var i = 0; i < n; i++) s += "<circle cx=\"".concat((r() * 1920).toFixed(0), "\" cy=\"").concat((r() * 1080).toFixed(0), "\" r=\"").concat((r() * 1.8 + .4).toFixed(1), "\" fill=\"rgba(255,255,255,").concat((r() * .6 + (op || .25)).toFixed(2), ")\"/>");
    return "<svg class=\"lk-a\" width=\"1920\" height=\"1080\" style=\"left:0;top:0\">".concat(s, "</svg>");
  }
  function apTag(D, st) {
    return D.ap ? "<small style=\"".concat(st || '', "\">").concat(D.ap, "</small>") : '';
  }
  var L = {};
  L[1] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:linear-gradient(180deg,#0a0f2a 0%,#1b1f4a 55%,#3b2a55 100%)"></div>';
    },
    fg: function fg(D) {
      var x0 = 120,
        x1 = 1800,
        X = function X(h) {
          return x1 - h / 24 * (x1 - x0);
        },
        nowH = D.H + D.M / 60;
      var tk = '';
      D.pr.forEach(function (p, i) {
        var up = i % 2 === 0;
        tk += "<div class=\"lk-a\" style=\"left:".concat(X(p.h) - 90, "px;width:180px;top:").concat(up ? 520 : 650, "px;text-align:center;font-size:26px;color:#c9cfe8\">").concat(up ? "<b style=\"display:block;font-size:30px;color:#fff;font-weight:500\">".concat(p.n, "</b>").concat(p.s, "<i style=\"display:block;width:3px;height:40px;margin:10px auto 0;background:rgba(255,255,255,.45)\"></i>") : "<i style=\"display:block;width:3px;height:40px;margin:0 auto 10px;background:rgba(255,255,255,.45)\"></i><b style=\"display:block;font-size:30px;color:#fff;font-weight:500\">".concat(p.n, "</b>").concat(p.s), "</div>");
      });
      var nx = X(nowH);
      return "<div class=\"lk-a lk-c\" style=\"top:110px;font-family:ReadexPro;font-weight:200\"><div style=\"font-size:250px;line-height:1\">".concat(D.hm, "<small style=\"font-size:52px;margin-right:18px;opacity:.7\">").concat(D.ap, "</small></div>\n        <div style=\"font-size:42px;color:#c9cfe8;margin-top:10px;font-weight:300\">").concat(J(D.wd + ' ' + D.dG, D.hjy), "</div></div>\n        <div class=\"lk-a\" style=\"left:").concat(x0, "px;width:").concat(x1 - x0, "px;top:640px;height:4px;border-radius:4px;background:linear-gradient(270deg,#2b3170 0%,#6b74c9 22%,#f6b86b 30%,#fff7d6 50%,#f6b86b 70%,#6b74c9 80%,#2b3170 100%)\"></div>\n        ").concat(tk, "<div class=\"lk-a lk-glow\" style=\"left:").concat(nx - 50, "px;top:592px;width:100px;height:100px;border-radius:50%;background:radial-gradient(#fff,#bcc6ff 45%,rgba(150,160,255,0) 70%)\"></div>\n        <div class=\"lk-a lk-c\" style=\"top:800px;font-size:34px;color:#dfe4ff\">").concat(D.next ? "\u0627\u0644\u0622\u0646 ".concat(D.hm, " \xB7 ").concat(D.next.n, " \u0628\u0639\u062F ").concat(D.next.left) : '', "</div>\n        <div class=\"lk-a lk-c\" style=\"bottom:70px;font-size:30px;color:#8e96bf\">").concat(J(D.wx ? D.wx.ic + ' ' + D.wx.t + '° ' + D.wx.d : '', occTxt(nextOcc(D))), "</div>");
    }
  };
  var HW = ['الثانية عشرة', 'الواحدة', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة', 'الحادية عشرة'];
  var WGRID = [[['الساعة', 's'], ['الآن', 'n'], ['الواحدة', 'h1'], ['الثانية', 'h2']], [['الثالثة', 'h3'], ['الرابعة', 'h4'], ['الخامسة', 'h5'], ['السادسة', 'h6']], [['السابعة', 'h7'], ['الثامنة', 'h8'], ['التاسعة', 'h9'], ['العاشرة', 'h10']], [['الحادية عشرة', 'h11'], ['الثانية عشرة', 'h0'], ['و', 'w'], ['إلا', 'il']], [['خمس', 'f'], ['عشر', 't'], ['ربع', 'q'], ['ثلث', 'th'], ['نصف', 'hf']], [['و', 'w2'], ['خمس', 'f2'], ['دقائق', 'dq'], ['تماماً', 'ex']], [['صباحاً', 'p1'], ['ظهراً', 'p2'], ['عصراً', 'p3'], ['مساءً', 'p4'], ['ليلاً', 'p5']]];
  L[2] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:#07080b"></div>';
    },
    fg: function fg(D) {
      var r = Math.round(D.M / 5) * 5 % 60,
        hr = (D.H + (D.M >= 58 ? 1 : 0)) % 12,
        nh = (hr + 1) % 12,
        on = {
          s: 1,
          n: 1
        };
      var W = {
        0: ['ex'],
        5: ['w2', 'f2', 'dq'],
        10: ['w', 't', 'dq'],
        15: ['w', 'q'],
        20: ['w', 'th'],
        25: ['w', 'th', 'w2', 'f2', 'dq'],
        30: ['w', 'hf'],
        35: ['w', 'hf', 'w2', 'f2', 'dq'],
        40: ['il', 'th'],
        45: ['il', 'q'],
        50: ['il', 't', 'dq'],
        55: ['il', 'f', 'dq']
      }[r];
      on['h' + (r >= 40 ? nh : hr)] = 1;
      W.forEach(function (k) {
        on[k] = 1;
      });
      var ph = D.H + (r >= 40 ? 1 : 0);
      on[ph >= 4 && ph < 12 ? 'p1' : ph >= 12 && ph < 15 ? 'p2' : ph >= 15 && ph < 18 ? 'p3' : ph >= 18 && ph < 22 ? 'p4' : 'p5'] = 1;
      return "<div class=\"lk-a lk-wc\" style=\"left:0;right:0;top:120px\">".concat(WGRID.map(function (row) {
        return '<div>' + row.map(function (w) {
          return "<span class=\"".concat(on[w[1]] ? 'l' : '', "\">").concat(w[0], "</span>");
        }).join('') + '</div>';
      }).join(''), "</div>\n        <div class=\"lk-a lk-c\" style=\"bottom:90px;font-size:34px;color:rgba(255,255,255,.4)\">").concat(J(D.wd + ' ' + D.dG, D.hj, D.wx ? D.wx.t + '°' : ''), "</div>");
    }
  };
  L[3] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:#0e1015"></div>';
    },
    fg: function fg(D) {
      var o = nextOcc(D),
        n = D.news[0],
        w = D.wx,
        v = D.v;
      var tW = w ? "<div style=\"font-size:32px\">".concat(esc(w.city), " \xB7 ").concat(w.d, "</div><div style=\"font-size:150px;font-weight:700;line-height:1.1\">").concat(w.t, "\xB0</div><div style=\"font-size:30px\">").concat(w.days[0] ? 'العظمى ' + w.days[0].max + '° · الصغرى ' + w.days[0].min + '°' : '', "</div><div class=\"lk-a\" style=\"top:30px;left:40px;font-size:110px\">").concat(w.ic, "</div>") : D.sun ? "<div style=\"font-size:32px\">\u0627\u0644\u0634\u0645\u0633 \u0627\u0644\u064A\u0648\u0645</div><div style=\"font-size:64px;font-weight:700;margin-top:24px\">\u0627\u0644\u0634\u0631\u0648\u0642 ".concat(D.sun.riseS, "</div><div style=\"font-size:64px;font-weight:700\">\u0627\u0644\u063A\u0631\u0648\u0628 ").concat(D.sun.setS, "</div>") : '';
      return "<div class=\"lk-a\" style=\"left:56px;top:56px;right:56px;bottom:56px\"><div class=\"lk-bento\">\n        <div class=\"t\" style=\"grid-row:span 2;background:linear-gradient(160deg,#2c3a8f,#141a45)\"><div style=\"font-size:36px;opacity:.6\">".concat(D.greet, "</div>\n          <div style=\"font-size:230px;font-weight:300;line-height:1.1;margin-top:40px\">").concat(D.hm, "</div><div style=\"font-size:40px;margin-top:18px\">").concat(D.wd, " ").concat(D.dG, "</div><div style=\"font-size:34px;opacity:.6\">").concat(D.hjy, "</div>\n          ").concat(o ? "<div class=\"lk-a\" style=\"bottom:40px;right:40px;left:40px;font-size:30px;padding:24px;border-radius:24px;background:rgba(255,255,255,.1)\">".concat(esc(occTxt(o)), "</div>") : '', "</div>\n        <div class=\"t\" style=\"background:linear-gradient(160deg,#f2a65a,#d9663b)\">").concat(tW, "</div>\n        <div class=\"t\" style=\"background:#1d4d3f\">").concat(D.next ? "<div style=\"font-size:32px;opacity:.6\">".concat(D.nextLbl, "</div><div style=\"font-size:90px;font-weight:700;margin-top:16px\">").concat(D.next.n, "</div><div style=\"font-size:48px\">").concat(D.next.s, "</div><div style=\"font-size:30px;margin-top:10px;opacity:.6\">\u0628\u0639\u062F ").concat(D.next.left, "</div>") : '', "</div>\n        <div class=\"t\" style=\"background:#f3efe6;color:#2a2520\">").concat(v ? "<div style=\"font-size:30px;color:#8a7f70\">".concat(v.ayah ? 'آية الساعة' : 'كلمة الساعة', "</div><div style=\"font-family:Amiri;font-size:").concat(fs(v.t, 54, 60), "px;line-height:1.6;margin-top:14px\">").concat(esc(v.t), "</div><div style=\"font-size:26px;color:#8a7f70\">").concat(esc(v.src), "</div>") : '', "</div>\n        <div class=\"t\" style=\"background:url('").concat(n && n.img ? esc(n.img) : img('b21'), "') center/cover\">\n          <div class=\"lk-a\" style=\"left:0;top:0;right:0;bottom:0;background:linear-gradient(0deg,rgba(0,0,0,.8),transparent 65%)\"></div>\n          <div class=\"lk-a\" style=\"bottom:36px;right:40px;left:40px\">").concat(n ? "<div style=\"font-size:26px;opacity:.6\">\u0622\u062E\u0631 \u0627\u0644\u0623\u062E\u0628\u0627\u0631</div><div style=\"font-size:".concat(fs(n.t, 36, 70), "px;font-weight:700;line-height:1.4\">").concat(esc(n.t), "</div>") : '', "</div></div>\n      </div></div>");
    }
  };
  function ring(r, col, frac, w) {
    var c = 2 * Math.PI * r;
    return "<circle cx=\"400\" cy=\"400\" r=\"".concat(r, "\" fill=\"none\" stroke=\"").concat(hx(col, .14), "\" stroke-width=\"").concat(w, "\"/><circle cx=\"400\" cy=\"400\" r=\"").concat(r, "\" fill=\"none\" stroke=\"").concat(col, "\" stroke-width=\"").concat(w, "\" stroke-linecap=\"round\" stroke-dasharray=\"").concat(c.toFixed(1), "\" stroke-dashoffset=\"").concat((c * (1 - frac)).toFixed(1), "\"/>");
  }
  L[4] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:radial-gradient(circle at 50% 50%,#141a2e,#05060a 70%)"></div>';
    },
    fg: function fg(D) {
      var fd = (D.H * 60 + D.M) / 1440,
        fm = D.showHijri ? Math.min(1, D.hdn / 30) : D.now.getDate() / 31,
        fp = D.next ? D.next.frac : 0;
      return "<svg class=\"lk-a\" style=\"left:560px;top:140px\" width=\"800\" height=\"800\" viewBox=\"0 0 800 800\"><g transform=\"rotate(-90 400 400)\">".concat(ring(360, '#f6dc9b', fd, 34)).concat(ring(300, '#6ec8ff', fm, 34)).concat(D.next ? ring(240, '#82e6a0', fp, 34) : '', "</g></svg>\n        <div class=\"lk-a lk-col\" style=\"left:560px;top:140px;width:800px;height:800px\"><div style=\"font-size:160px;font-weight:300;line-height:1\">").concat(D.hm, "</div><div style=\"font-size:34px;opacity:.6\">").concat(D.wd).concat(D.ap ? ' · ' + D.ap : '', "</div></div>\n        <div class=\"lk-a\" style=\"right:110px;top:380px;font-size:34px;line-height:2.2\">\n          <div><span style=\"color:#f6dc9b\">\u25CF</span> \u0645\u0636\u0649 \u0645\u0646 \u0627\u0644\u064A\u0648\u0645 ").concat(nf(Math.round(fd * 100)), "\u066A</div>\n          <div><span style=\"color:#6ec8ff\">\u25CF</span> ").concat(D.showHijri ? 'مضى من ' + D.hmn + ' ' + nf(Math.round(fm * 100)) + '٪' : 'مضى من الشهر ' + nf(Math.round(fm * 100)) + '٪', "</div>\n          ").concat(D.next ? "<div><span style=\"color:#82e6a0\">\u25CF</span> ".concat(D.next.n, " \u0628\u0639\u062F ").concat(D.next.left, "</div>") : '', "</div>\n        <div class=\"lk-a\" style=\"left:120px;top:400px;font-size:34px;line-height:1.8;text-align:left\">").concat(D.wx ? "<div style=\"font-size:90px;font-weight:700\">".concat(D.wx.t, "\xB0</div><div style=\"opacity:.6\">").concat(esc(D.wx.city), " \xB7 ").concat(D.wx.d, "</div>") : '', "<div style=\"opacity:.6\">").concat(D.dG, "</div><div style=\"opacity:.6\">").concat(D.hj, "</div></div>");
    }
  };
  L[5] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:linear-gradient(135deg,#3a2a1e,#1c140e)"></div>';
    },
    fg: function fg(D) {
      var v = D.v2 || D.v,
        o = nextOcc(D);
      return "<div class=\"lk-a lk-page\"><div class=\"top\">".concat(D.mon, " ").concat(D.year, "</div><div style=\"font-size:330px;font-weight:800;line-height:1.05;color:#b23a2e\">").concat(D.day, "</div>\n        <div style=\"font-size:60px;font-weight:700\">").concat(D.wd, "</div><div style=\"font-family:Amiri;font-size:44px;color:#6b5a48;margin-top:6px\">").concat(D.hjy, "</div>\n        ").concat(v ? "<div style=\"margin:30px 80px 0;border-top:2px dashed #d6c8b2;padding-top:26px;font-family:Amiri;font-size:".concat(fs(v.t, 38, 60), "px;line-height:1.6\">").concat(v.ayah ? '﴿ ' + esc(v.t) + ' ﴾' : '« ' + esc(v.t) + ' »', "<div style=\"font-family:Tajawal;font-size:24px;color:#8a7a66\">").concat(esc(v.src), "</div></div>") : '', "</div>\n        <div class=\"lk-a\" style=\"left:110px;bottom:110px;font-size:120px;font-weight:300\">").concat(D.hm, "<small style=\"font-size:34px;opacity:.6;margin-right:12px\">").concat(D.ap, "</small></div>\n        <div class=\"lk-a\" style=\"right:80px;bottom:120px;width:400px;font-size:30px;color:#e8d9c4;line-height:1.6\">").concat(J(D.wx ? D.wx.ic + ' ' + D.wx.t + '°' : '', prNext(D)), "<br><span style=\"color:#b49c80\">").concat(esc(occTxt(o)), "</span></div>");
    }
  };
  var SEG = {
    0: [1, 1, 1, 0, 1, 1, 1],
    1: [0, 0, 1, 0, 0, 1, 0],
    2: [1, 0, 1, 1, 1, 0, 1],
    3: [1, 0, 1, 1, 0, 1, 1],
    4: [0, 1, 1, 1, 0, 1, 0],
    5: [1, 1, 0, 1, 0, 1, 1],
    6: [1, 1, 0, 1, 1, 1, 1],
    7: [1, 0, 1, 0, 0, 1, 0],
    8: [1, 1, 1, 1, 1, 1, 1],
    9: [1, 1, 1, 1, 0, 1, 1]
  };
  function starDigit(d, ox, oy) {
    var w = 150,
      h = 150,
      P = [[0, 0], [w, 0], [0, h], [w, h], [0, 2 * h], [w, 2 * h]],
      Ls = [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5]],
      s = SEG[d] || SEG[0];
    var o = '',
      used = {};
    Ls.forEach(function (l, i) {
      if (!s[i]) return;
      used[l[0]] = used[l[1]] = 1;
      o += "<line x1=\"".concat(ox + P[l[0]][0], "\" y1=\"").concat(oy + P[l[0]][1], "\" x2=\"").concat(ox + P[l[1]][0], "\" y2=\"").concat(oy + P[l[1]][1], "\" stroke=\"rgba(170,190,255,.35)\" stroke-width=\"2\"/>");
      o += "<circle cx=\"".concat(ox + (P[l[0]][0] + P[l[1]][0]) / 2, "\" cy=\"").concat(oy + (P[l[0]][1] + P[l[1]][1]) / 2, "\" r=\"4\" fill=\"rgba(255,255,255,.75)\"/>");
    });
    for (var k = 0; k < 6; k++) if (used[k]) o += "<circle class=\"lk-tw\" cx=\"".concat(ox + P[k][0], "\" cy=\"").concat(oy + P[k][1], "\" r=\"").concat(k % 2 ? 9 : 7, "\" fill=\"#fff\"/>");
    return o;
  }
  L[6] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:radial-gradient(ellipse at 50% 120%,#1b2350,#05061a 60%)"></div>' + stars(260, 6);
    },
    fg: function fg(D) {
      var t = D.hmLat.split(':'),
        hh = (t[0].length < 2 ? ' ' : '') + t[0],
        ds = [hh[0], hh[1], t[1][0], t[1][1]];
      var o = '';
      var X = [500, 740, 1030, 1270];
      ds.forEach(function (d, i) {
        if (d !== ' ') o += starDigit(+d, X[i], 320);
      });
      o += '<circle class="lk-tw" cx="960" cy="420" r="9" fill="#fff"/><circle class="lk-tw" cx="960" cy="520" r="9" fill="#fff"/>';
      return "<svg class=\"lk-a\" width=\"1920\" height=\"1080\" style=\"left:0;top:0;filter:drop-shadow(0 0 10px rgba(170,190,255,.8))\">".concat(o, "</svg>\n        <div class=\"lk-a lk-c\" style=\"top:720px;font-size:40px;color:#c4cbf0\">").concat(D.ap ? D.ap + ' · ' : '').concat(D.wd, " ").concat(D.dG, "</div>\n        <div class=\"lk-a lk-c\" style=\"bottom:110px;font-size:32px;color:#8e96c8\">").concat(J(D.hj, D.wx ? D.wx.t + '° ' + D.wx.d : '', prNext(D)), "</div>");
    }
  };
  L[7] = {
    bg: function bg(D) {
      var a = photoOf(D, 'b29'),
        b = a === img('b22') ? img('b23') : img('b22');
      return "<div class=\"lk-ph\" style=\"background:#c7442f\"></div>".concat(ph(a)).concat(ph(b, '-webkit-clip-path:polygon(0 0,58% 0,44% 100%,0 100%);clip-path:polygon(0 0,58% 0,44% 100%,0 100%)'), "\n      <div class=\"lk-ph\" style=\"background:linear-gradient(270deg,rgba(0,0,0,.45),transparent 45%)\"></div>");
    },
    fg: function fg(D) {
      return "<div class=\"lk-a\" style=\"right:110px;top:80px;text-align:right;text-shadow:0 6px 30px rgba(0,0,0,.35)\"><div style=\"font-size:330px;font-weight:800;line-height:.95\">".concat(D.hh2, "</div><div style=\"font-size:330px;font-weight:300;line-height:.95\">").concat(D.mm, "</div>\n        <div style=\"font-size:44px;margin-top:40px;font-weight:500\">").concat(D.wd, " \xB7 ").concat(D.dG, "</div><div style=\"font-size:36px;opacity:.8\">").concat(D.hjy, "</div>\n        <div style=\"font-size:36px;margin-top:26px\">").concat(J(D.wx ? D.wx.ic + ' ' + D.wx.t + '°' : '', D.next ? D.next.n + ' ' + D.next.s : ''), "</div></div>");
    }
  };
  L[8] = {
    bg: function bg() {
      return '<div class="lk-ph" id="lk8sky"></div><div class="lk-ph lk-rain" id="lk8rain"></div>';
    },
    fg: function fg(D) {
      var w = D.wx,
        sky = !w ? 'linear-gradient(180deg,#1d2440,#3b4a63)' : w.rain ? 'linear-gradient(180deg,#3b4a63,#6f7f96 60%,#a3acb8)' : !w.day ? 'linear-gradient(180deg,#070b1e,#1b2350 70%,#2c2f5a)' : w.code <= 1 ? 'linear-gradient(180deg,#2f7fd8,#6fb3ef 60%,#cfe7f8)' : 'linear-gradient(180deg,#5d7896,#90a6bd 60%,#c9d3dd)';
      var s = document.getElementById('lk8sky');
      if (s) s.style.background = sky;
      var r = document.getElementById('lk8rain');
      if (r) r.style.display = w && w.rain ? 'block' : 'none';
      if (!w) return "<div class=\"lk-a lk-c\" style=\"top:330px\"><div style=\"font-size:240px;font-weight:200;line-height:1\">".concat(D.hm, "</div><div style=\"font-size:40px;opacity:.7\">").concat(D.wd, " ").concat(D.dG, "</div><div style=\"font-size:30px;opacity:.5;margin-top:30px\">\u0627\u0644\u0637\u0642\u0633 \u064A\u0637\u0644\u0639 \u0645\u0646 \u064A\u062A\u0635\u0644 \u0627\u0644\u062A\u0644\u0641\u0632\u064A\u0648\u0646 \u0628\u0627\u0644\u0625\u0646\u062A\u0631\u0646\u062A</div></div>");
      var max = Math.max.apply(null, w.hours.map(function (h) {
          return h.v;
        }).concat([1])),
        min = Math.min.apply(null, w.hours.map(function (h) {
          return h.v;
        }).concat([max - 1]));
      return "<div class=\"lk-a\" style=\"right:120px;top:100px\"><div style=\"font-size:300px;font-weight:200;line-height:1\">".concat(w.t, "\xB0</div><div style=\"font-size:52px;font-weight:500\">").concat(w.ic, " ").concat(w.d, " \xB7 ").concat(esc(w.city), "</div>\n          <div style=\"font-size:34px;opacity:.85\">").concat(J(w.feel ? 'الإحساس ' + w.feel + '°' : '', w.hum ? 'الرطوبة ' + w.hum + '٪' : '', w.wind ? 'الرياح ' + w.wind + ' كم/س' : ''), "</div></div>\n        <div class=\"lk-a\" style=\"left:120px;top:120px;text-align:left\"><div style=\"font-size:110px;font-weight:300\">").concat(D.hm, "</div><div style=\"font-size:32px;opacity:.85\">").concat(D.wd, " ").concat(D.dG, "</div><div style=\"font-size:30px;opacity:.7\">").concat(D.hj, "</div></div>\n        ").concat(w.hours.length ? "<div class=\"lk-a lk-glass lk-row\" style=\"left:120px;right:120px;bottom:90px;height:300px;justify-content:space-around;align-items:flex-end;padding:30px 40px\">".concat(w.hours.map(function (h) {
        return "<div style=\"text-align:center;font-size:28px\"><div>".concat(h.ic, "</div><div style=\"width:46px;height:").concat(Math.round(40 + 130 * (h.v - min) / Math.max(1, max - min)), "px;background:rgba(255,255,255,.55);border-radius:12px;margin:10px auto\"></div><div>").concat(h.t, "\xB0</div><div style=\"opacity:.7\">").concat(h.l, "</div></div>");
      }).join(''), "</div>") : '');
    }
  };
  L[9] = {
    bg: function bg(D) {
      return "<div class=\"lk-ph\" style=\"background:#020203\"></div><div class=\"lk-a\" style=\"left:610px;top:190px;width:700px;height:700px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 18px #111,0 0 120px rgba(246,180,110,.3)\">".concat(ph(photoOf(D, 'b21'), 'animation:lkkb 50s ease-in-out infinite alternate'), "</div>");
    },
    fg: function fg(D) {
      var ring = J(D.wd + ' ' + D.dGy, D.hjy, D.wx ? D.wx.t + '° ' + D.wx.d : '', D.next ? D.next.n + ' ' + D.next.s : '');
      return "<svg class=\"lk-a\" style=\"left:510px;top:90px\" width=\"900\" height=\"900\" viewBox=\"0 0 900 900\"><defs><path id=\"lk9arc\" d=\"M450,870 A420,420 0 1,1 450,30 A420,420 0 1,1 450,870\"/></defs>\n          <text font-family=\"Tajawal\" font-size=\"38\" fill=\"rgba(255,255,255,.6)\" text-anchor=\"middle\"><textPath href=\"#lk9arc\" xlink:href=\"#lk9arc\" startOffset=\"50%\">".concat(esc(ring.replace(/ · /g, ' ✦ ')), "</textPath></text></svg>\n        <div class=\"lk-a lk-col\" style=\"left:610px;top:190px;width:700px;height:700px;text-shadow:0 6px 30px rgba(0,0,0,.6)\"><div style=\"font-size:170px;font-weight:300;line-height:1\">").concat(D.hm, "</div><div style=\"font-size:34px\">").concat(D.ap, "</div></div>");
    }
  };
  L[10] = {
    bg: function bg(D) {
      return "<div class=\"lk-ph\" style=\"background:#000\"></div><div class=\"lk-a\" style=\"left:0;right:0;top:170px;bottom:170px;overflow:hidden\">".concat(ph(photoOf(D, 'b23'), 'animation:lkkb 60s ease-in-out infinite alternate'), "</div>");
    },
    fg: function fg(D) {
      var n = D.news.length ? D.news[Math.floor(D.now.getTime() / 60000) % D.news.length] : null,
        v = D.v;
      return "<div class=\"lk-a lk-row\" style=\"top:0;height:170px;left:0;right:0;justify-content:space-between;padding:0 90px\"><div style=\"font-size:80px;font-weight:300\">".concat(D.hm, " <span style=\"font-size:34px;opacity:.6\">").concat(D.ap, "</span></div>\n          <div style=\"font-size:32px;text-align:left;opacity:.6\">").concat(D.wd, " ").concat(D.dG, "<br>").concat(D.hjy, "</div></div>\n        <div class=\"lk-a lk-row\" style=\"bottom:0;height:170px;left:0;right:0;padding:0 90px\">").concat(n ? "<div style=\"background:#e8b24a;color:#111;font-weight:800;font-size:30px;padding:10px 22px;border-radius:10px;margin-left:40px\">\u0623\u062E\u0628\u0627\u0631</div>\n          <div style=\"font-size:".concat(fs(n.t, 42, 70), "px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:1500px\">").concat(esc(n.t), "</div>") : "<div style=\"font-size:40px;opacity:.7\">".concat(J(D.wx ? D.wx.ic + ' ' + D.wx.t + '° ' + D.wx.d : '', prNext(D)), "</div>"), "</div>\n        ").concat(v ? "<div class=\"lk-a lk-c\" style=\"bottom:200px\"><span style=\"background:rgba(0,0,0,.65);padding:10px 26px;font-size:".concat(fs(v.t, 40, 70), "px;border-radius:8px\">").concat(esc(v.t), "</span></div>") : '');
    }
  };
  L[11] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:linear-gradient(135deg,var(--g1,#0b1020),var(--g2,#3a2a6b) 60%,#05060a)"></div>';
    },
    fg: function fg(D) {
      var n = D.news[0],
        o = nextOcc(D),
        tile = function tile(lb, v, f) {
          return v ? "<div class=\"lk-glass\" style=\"flex:".concat(f || 1, ";padding:34px;margin-left:28px\"><div style=\"font-size:28px;opacity:.6\">").concat(lb, "</div><div style=\"font-size:").concat(fs(v, 56, 22), "px;font-weight:700;line-height:1.3\">").concat(v, "</div></div>") : '';
        };
      return "<div class=\"lk-a\" style=\"right:110px;top:110px\"><div style=\"font-size:40px;color:var(--acc,#f6dc9b)\">".concat(D.greet, "</div><div style=\"font-size:240px;font-weight:300;line-height:1\">").concat(D.hm, "<small style=\"font-size:52px;opacity:.6;margin-right:16px\">").concat(D.ap, "</small></div>\n          <div style=\"font-size:42px\">").concat(D.wd, " ").concat(D.dG).concat(D.hj ? " \xB7 <span style=\"color:var(--acc,#f6dc9b)\">".concat(D.hj, "</span>") : '', "</div></div>\n        <div class=\"lk-a lk-row\" style=\"right:110px;left:82px;bottom:100px;align-items:stretch\">").concat(tile('الطقس', D.wx ? D.wx.ic + ' ' + D.wx.t + '°' : '')).concat(tile(D.nextLbl, D.next ? D.next.n + ' ' + D.next.s : ''), "\n          ").concat(tile('المناسبة القادمة', o ? esc(o.n) : '', 1.4)).concat(tile('آخر الأخبار', n ? esc(n.t) : '', 2), "</div>");
    }
  };
  L[12] = {
    bg: function bg(D) {
      var s = shrineOf(D);
      return ph(s.ph, 'animation:lkkb 70s ease-in-out infinite alternate') + '<div class="lk-ph" style="background:linear-gradient(0deg,rgba(0,0,0,.85),rgba(0,0,0,.1) 55%),linear-gradient(270deg,rgba(0,0,0,.6),transparent 50%)"></div>';
    },
    fg: function fg(D) {
      var s = shrineOf(D),
        o = nextOcc(D),
        three = D.pr.filter(function (p) {
          return /fajr|dhuhr|maghrib|sunrise|sunset/.test(p.k) && (D.muslim ? p.k !== 'sunrise' : true);
        }).slice(0, 3);
      return "<div class=\"lk-a\" style=\"right:110px;top:100px\"><div style=\"font-family:Amiri;font-size:".concat(fs(s.greet, 52, 34), "px;color:#f3d98a\">").concat(D.muslim ? s.greet : s.name, "</div>\n          <div style=\"font-size:200px;font-weight:300;line-height:1.1\">").concat(D.hm, "<small style=\"font-size:44px;opacity:.7;margin-right:14px\">").concat(D.ap, "</small></div><div style=\"font-family:Amiri;font-size:46px\">").concat(D.hjy || D.wd + ' ' + D.dG, "</div></div>\n        <div class=\"lk-a lk-row\" style=\"left:110px;right:110px;bottom:80px;justify-content:space-between;align-items:flex-end\">\n          <div class=\"lk-row\" style=\"font-size:30px;text-align:center\">").concat(three.map(function (p) {
        return "<div style=\"margin-left:44px\"><div style=\"opacity:.6\">".concat(p.n, "</div><div style=\"font-size:44px;").concat(D.next && D.next.k === p.k ? 'color:#f3d98a;font-weight:700' : '', "\">").concat(p.s, "</div></div>");
      }).join(''), "</div>\n          <div style=\"text-align:left;font-size:30px\"><div style=\"color:#f3d98a\">").concat(D.next ? D.next.n + ' بعد ' + D.next.left : '', "</div><div style=\"opacity:.6\">").concat(esc(occTxt(o)), "</div><div style=\"font-size:24px;opacity:.5\">").concat(s.name, "</div></div></div>");
    }
  };
  L[13] = {
    bg: function bg() {
      return "<div class=\"lk-ph\" style=\"background:radial-gradient(ellipse at 50% 40%,#123a32,#04120f 70%)\"></div>\n      <svg class=\"lk-a\" style=\"left:560px;top:60px\" width=\"800\" height=\"960\" viewBox=\"0 0 800 960\"><path d=\"M60 960V420Q60 150 400 40Q740 150 740 420V960\" fill=\"rgba(255,255,255,.03)\" stroke=\"#c9a85a\" stroke-width=\"6\"/><path d=\"M110 960V430Q110 200 400 100Q690 200 690 430V960\" fill=\"none\" stroke=\"rgba(201,168,90,.4)\" stroke-width=\"2\"/></svg>";
    },
    fg: function fg(D) {
      var lit = D.M % 33 + 1;
      var b = '';
      for (var i = 0; i < 33; i++) {
        var a = i / 33 * 2 * Math.PI - Math.PI / 2;
        b += "<circle cx=\"".concat((250 + 215 * Math.cos(a)).toFixed(1), "\" cy=\"").concat((250 + 215 * Math.sin(a)).toFixed(1), "\" r=\"15\" fill=\"").concat(i < lit ? '#e6cf8f' : 'rgba(230,207,143,.18)', "\"/>");
      }
      var v = D.muslim ? null : D.v;
      return "<div class=\"lk-a lk-c\" style=\"top:150px;font-family:Amiri;font-size:44px;color:#e6cf8f\">".concat(D.muslim ? 'بسم الله الرحمن الرحيم' : '', "</div>\n        <svg class=\"lk-a\" style=\"left:710px;top:300px\" width=\"500\" height=\"500\">").concat(b, "</svg>\n        <div class=\"lk-a lk-col\" style=\"left:710px;top:300px;width:500px;height:500px\"><div style=\"font-size:130px;font-weight:300\">").concat(D.hm, "</div><div style=\"font-family:Amiri;font-size:").concat(fs(D.dhikr, 40, 16), "px;color:#e6cf8f;max-width:360px;text-align:center\">").concat(D.dhikr || D.ap, "</div></div>\n        <div class=\"lk-a\" style=\"right:110px;top:420px;width:420px;font-size:32px;line-height:1.9\"><div style=\"opacity:.6\">").concat(D.muslim ? 'ذكر الساعة' : 'كلمة الساعة', "</div><div style=\"font-family:Amiri;font-size:44px\">").concat(D.muslim ? 'تسبيح الزهراء' : v ? esc(v.t) : '', "</div><div style=\"opacity:.6\">").concat(D.muslim ? '٣٤ الله أكبر · ٣٣ الحمد لله · ٣٣ سبحان الله' : '', "</div></div>\n        <div class=\"lk-a\" style=\"left:110px;top:420px;width:420px;font-size:32px;line-height:1.9;text-align:left\">").concat(D.next ? "<div style=\"opacity:.6\">".concat(D.nextLbl, "</div><div style=\"font-size:60px;font-weight:700\">").concat(D.next.n, " ").concat(D.next.s, "</div>") : '', "<div style=\"opacity:.6\">").concat(D.hj || D.dG, "</div></div>");
    }
  };
  L[14] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:#f2efe9"></div>';
    },
    fg: function fg(D) {
      var n = D.news[0],
        more = D.news.slice(1, 4),
        o = nextOcc(D);
      return "<div class=\"lk-a lk-row\" style=\"right:110px;left:110px;top:70px;justify-content:space-between;border-bottom:4px solid #1b1b1f;padding-bottom:20px;font-size:36px;font-weight:700;color:#1b1b1f\"><span>\u064A\u0648\u0645\u064A\u0627\u062A\u0643</span><span>".concat(D.wd, " ").concat(D.dGy, "</span></div>\n        <div class=\"lk-a\" style=\"right:110px;top:190px;width:900px;color:#1b1b1f\">").concat(n ? "<div style=\"font-size:30px;color:#c7442f;font-weight:700\">\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0623\u0628\u0631\u0632</div><div style=\"font-size:".concat(fs(n.t, 68, 50), "px;font-weight:800;line-height:1.25;margin-top:10px\">").concat(esc(n.t), "</div>\n          <div style=\"height:340px;border-radius:20px;margin-top:26px;background:url('").concat(n.img ? esc(n.img) : img('b23'), "') center/cover\"></div>") : "<div style=\"font-size:72px;font-weight:800;line-height:1.25\">".concat(D.greet, "</div><div style=\"height:420px;border-radius:20px;margin-top:26px;background:url('").concat(img('b23'), "') center/cover\"></div>"), "\n          ").concat(more.length ? "<div style=\"margin-top:20px;font-size:26px;line-height:1.6;color:#444\">".concat(more.map(function (m) {
        return '▪ ' + esc(m.t);
      }).join('<br>'), "</div>") : '', "</div>\n        <div class=\"lk-a\" style=\"left:110px;top:190px;width:660px;color:#1b1b1f\"><div style=\"font-size:200px;font-weight:300;line-height:1\">").concat(D.hm, "</div><div style=\"font-size:34px;color:#666\">").concat(J(D.ap, D.hj), "</div>\n          <div style=\"margin-top:40px;border-top:2px solid #ccc;padding-top:24px;font-size:34px;line-height:1.8\">").concat(D.wx ? "<div>".concat(D.wx.ic, " ").concat(D.wx.t, "\xB0 ").concat(D.wx.d, "</div>") : '').concat(D.next ? "<div>\uD83D\uDD4C ".concat(D.next.n, " ").concat(D.next.s, "</div>") : '').concat(o ? "<div style=\"font-size:30px\">\uD83D\uDCC5 ".concat(esc(occTxt(o)), "</div>") : '', "</div></div>");
    }
  };
  L[15] = {
    bg: function bg(D) {
      var c = clubOf(D);
      return ph(c.st, 'animation:lkkb 70s ease-in-out infinite alternate') + "<div class=\"lk-ph\" style=\"background:linear-gradient(270deg,".concat(hx(c.c1, .94), " 0%,").concat(hx(c.c1, .72), " 40%,rgba(0,0,0,.2) 75%)\"></div>");
    },
    fg: function fg(D) {
      var c = clubOf(D),
        m = matchFor(D, c);
      return "<div class=\"lk-a lk-row\" style=\"right:110px;top:90px\"><img src=\"".concat(c.crest, "\" style=\"height:150px;margin-left:30px\"><div><div style=\"font-size:").concat(fs(c.name, 56, 12), "px;font-weight:800\">").concat(c.name, "</div><div style=\"font-size:30px;opacity:.8\">").concat(esc(c.motto), "</div></div></div>\n        <div class=\"lk-a\" style=\"right:110px;top:300px;font-size:220px;font-weight:300;line-height:1\">").concat(D.hm, "</div><div class=\"lk-a\" style=\"right:110px;top:540px;font-size:36px;opacity:.85\">").concat(J(D.wd + ' ' + D.dG, D.hj), "</div>\n        ").concat(m ? "<div class=\"lk-a lk-glass\" style=\"right:110px;bottom:90px;width:900px;padding:34px 44px;background:rgba(0,0,0,.35)\"><div style=\"font-size:28px;opacity:.75\">\u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629".concat(m.league ? ' · ' + esc(m.league) : '', "</div>\n          <div class=\"lk-row\" style=\"justify-content:space-between;margin-top:14px;font-size:").concat(fs(m.home + m.away, 46, 26), "px;font-weight:700\"><div>").concat(esc(m.home), "</div><div style=\"color:").concat(c.c3, ";font-size:36px\">\u0636\u062F</div><div>").concat(esc(m.away), "</div></div>\n          <div class=\"lk-row\" style=\"margin-top:20px;font-size:32px\"><span style=\"background:").concat(c.c3, ";color:#111;padding:6px 18px;border-radius:12px;font-weight:800;margin-left:24px\">").concat(m.left, "</span><span>").concat(esc(m.when), "</span></div></div>") : "<div class=\"lk-a\" style=\"right:110px;bottom:110px;font-size:34px;opacity:.85\">".concat(J(D.wx ? D.wx.ic + ' ' + D.wx.t + '°' : '', prNext(D)), "</div>"));
    }
  };
  L[16] = {
    bg: function bg(D) {
      var p = playerOf(D);
      return "<div class=\"lk-ph\" style=\"background:linear-gradient(120deg,".concat(p.c2, ",").concat(p.c1, " 60%,#07070f)\"></div>").concat(p.num ? "<div class=\"lk-a\" style=\"left:40px;top:-120px;font-family:Kufi;font-size:1000px;color:rgba(255,255,255,.07);line-height:1\">".concat(nf(p.num), "</div>") : '', "\n      <div class=\"lk-a\" style=\"left:120px;top:110px;width:620px;height:860px;border-radius:40px;background:url('").concat(p.ph, "') center top/cover;box-shadow:0 40px 80px rgba(0,0,0,.5)\"></div>");
    },
    fg: function fg(D) {
      var p = playerOf(D);
      return "<div class=\"lk-a\" style=\"right:120px;top:130px;width:1000px\"><div style=\"font-size:36px;opacity:.8\">".concat(p.top ? 'أشهر ٥ لاعبين · ' + p.league : 'لاعبك المفضل', "</div><div style=\"font-size:").concat(fs(p.name, 110, 11), "px;font-weight:800;line-height:1.1\">").concat(p.name, "</div>\n          <div style=\"font-size:36px;margin-top:10px\">").concat(p.top ? p.list.slice(1).join(' · ') : J(p.nat, p.num ? 'رقم ' + nf(p.num) : ''), "</div></div>\n        <div class=\"lk-a\" style=\"right:120px;top:520px;font-size:240px;font-weight:300;line-height:1\">").concat(D.hm, "</div>\n        <div class=\"lk-a\" style=\"right:120px;bottom:110px;font-size:34px;line-height:1.7\"><div>").concat(J(D.wd + ' ' + D.dG, D.hj), "</div><div style=\"opacity:.75\">").concat(p.hon ? p.hon.map(function (h) {
        return nf(h[0]) + ' ' + h[1];
      }).join(' · ') : '', "</div></div>");
    }
  };
  L[17] = {
    bg: function bg(D) {
      return ph(img(D.sk.nat || 'b20'), 'animation:lkkb 70s ease-in-out infinite alternate') + '<div class="lk-ph" style="background:linear-gradient(0deg,rgba(10,30,20,.75),transparent 50%),linear-gradient(180deg,rgba(255,255,255,.35),transparent 35%)"></div>';
    },
    fg: function fg(D) {
      var w = D.wx;
      return "<div class=\"lk-a lk-c\" style=\"top:80px;color:#12301f\"><div style=\"font-family:Kufi;font-size:200px;line-height:1\">".concat(D.hm, "</div><div style=\"font-size:38px\">").concat(J(D.wd + ' ' + D.dG, D.hj), "</div></div>\n        <div class=\"lk-a lk-row\" style=\"left:110px;right:110px;bottom:80px;justify-content:space-between;align-items:flex-end;text-shadow:0 2px 12px rgba(0,0,0,.5)\">\n          <div class=\"lk-row\" style=\"font-size:30px;text-align:center\">").concat(D.sun ? "<div style=\"margin-left:56px\">\uD83C\uDF05<br>\u0627\u0644\u0634\u0631\u0648\u0642<br><b style=\"font-size:42px\">".concat(D.sun.riseS, "</b></div><div style=\"margin-left:56px\">\uD83C\uDF07<br>\u0627\u0644\u063A\u0631\u0648\u0628<br><b style=\"font-size:42px\">").concat(D.sun.setS, "</b></div>") : '', "<div>").concat(D.moon.waxing ? '🌔' : '🌖', "<br>\u0627\u0644\u0642\u0645\u0631<br><b style=\"font-size:42px\">").concat(nf(D.moon.pct), "\u066A</b></div></div>\n          <div class=\"lk-row\" style=\"font-size:30px;text-align:center\">").concat(w ? w.days.map(function (d) {
        return "<div style=\"margin-right:40px\">".concat(d.wd, "<br>").concat(d.ic, "<br>").concat(d.max, "\xB0 / ").concat(d.min, "\xB0</div>");
      }).join('') : '', "</div></div>");
    }
  };
  L[18] = {
    bg: function bg(D) {
      return ph(img(D.sk.nit || 'b25'), 'filter:brightness(.5)');
    },
    fg: function fg(D) {
      return "<div class=\"lk-a lk-c\" style=\"top:330px;color:#d98c6a\"><div style=\"font-size:190px;font-weight:200;line-height:1\">".concat(D.hm, "</div>\n          <div style=\"font-size:34px;opacity:.7\">").concat(D.quiet ? 'ساعات الهدوء · تنتهي ' + fmtH(D.quietEnd) + ' صباحاً' : J(D.wd + ' ' + D.dG, D.hj), "</div></div>\n        <div class=\"lk-a lk-c\" style=\"bottom:90px;font-size:30px;color:#a7745d\">").concat(J(D.next ? '🌙 ' + D.next.n + ' ' + D.next.s : '', D.quiet ? '🔕 التنبيهات صامتة' : '', D.wx ? D.wx.t + '°' : ''), "</div>");
    }
  };
  function flip(t, w) {
    return "<div class=\"lk-flip\" style=\"width:".concat(w, "px\">").concat(t, "</div>");
  }
  L[19] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:radial-gradient(#1d1d22,#09090b)"></div>';
    },
    fg: function fg(D) {
      return "<div class=\"lk-a lk-row\" dir=\"ltr\" style=\"left:0;right:0;top:220px;justify-content:center\">".concat(flip(D.hh2, 330), "<div style=\"font-size:200px;color:#555;margin:0 30px\">:</div>").concat(flip(D.mm, 330), "</div>\n        <div class=\"lk-a lk-c\" style=\"top:700px;font-size:44px;color:#ccc\">").concat(J(D.wd + ' ' + D.dG, D.hj), "</div>\n        <div class=\"lk-a lk-c\" style=\"top:790px;font-size:32px;color:#777\">").concat(J(D.ap, D.wx ? D.wx.ic + ' ' + D.wx.t + '°' : '', D.next ? D.next.n + ' ' + D.next.s : ''), "</div>");
    }
  };
  L[20] = {
    bg: function bg(D) {
      var a = ART[Math.floor(D.now.getTime() / 3600000) % ART.length];
      return "<div class=\"lk-ph\" style=\"background:#d9d4cb\"></div><div class=\"lk-a\" style=\"left:300px;top:110px;width:1320px;height:760px;background:#f4f1ea;box-shadow:0 30px 60px rgba(0,0,0,.25);padding:70px\">\n        <div style=\"width:100%;height:100%;background:url('".concat(img(a[0]), "') center/cover;box-shadow:inset 0 0 20px rgba(0,0,0,.3)\"></div></div><div class=\"lk-a\" style=\"left:300px;top:900px;font-size:30px;color:#3a3630\"><b>").concat(a[1], "</b><br><span style=\"color:#7a7368\">\u0644\u0648\u062D\u0629 \u0631\u0642\u0645\u064A\u0629 \xB7 \u062A\u062A\u0628\u062F\u0644 \u0643\u0644 \u0633\u0627\u0639\u0629</span></div>");
    },
    fg: function fg(D) {
      return "<div class=\"lk-a\" style=\"right:300px;top:900px;font-size:64px;font-weight:300;color:#3a3630\">".concat(D.hm, " <span style=\"font-size:28px;color:#7a7368\">").concat(J(D.wd + ' ' + D.dG, D.hj), "</span></div>");
    }
  };
  L[21] = {
    bg: function bg() {
      return "<div class=\"lk-ph\" style=\"background:#0a0b14\"></div><div class=\"lk-a lk-drift\" style=\"width:900px;height:900px;border-radius:50%;left:-200px;top:-260px;background:radial-gradient(var(--g2,#4b2f9a),rgba(75,47,154,0) 65%)\"></div>\n      <div class=\"lk-a lk-drift2\" style=\"width:800px;height:800px;border-radius:50%;left:420px;top:520px;background:radial-gradient(rgba(246,220,155,.3),rgba(246,220,155,0) 65%)\"></div>";
    },
    fg: function fg(D) {
      var nowH = D.H + D.M / 60,
        ev = [];
      D.pr.forEach(function (p) {
        ev.push({
          n: p.n,
          h: p.h,
          s: p.s
        });
      });
      if (D.mid != null) ev.push({
        n: 'منتصف الليل',
        h: D.mid % 24 < 12 ? D.mid % 24 + 24 : D.mid,
        s: fmtH(D.mid)
      });
      if (prT2 && D.pr.length) ev.push({
        n: D.pr[0].n,
        h: prT2[D.pr[0].k] + 24,
        s: fmtH(prT2[D.pr[0].k]),
        tm: 1
      });
      ev.sort(function (a, b) {
        return a.h - b.h;
      });
      var past = ev.filter(function (e) {
          return e.h <= nowH;
        }).slice(-1),
        fut = ev.filter(function (e) {
          return e.h > nowH;
        }).slice(0, 4);
      var rows = past.map(function (e) {
        return [e.n, e.s, 'مضى', 0];
      }).concat([['الآن', D.hm, D.greet, 1]]).concat(fut.map(function (e, i) {
        return [e.n + (e.tm ? ' (غداً)' : ''), e.s, 'بعد ' + left((e.h - nowH) * 60), i === 0 ? 2 : 0];
      }));
      return "<div class=\"lk-a\" dir=\"ltr\" style=\"left:130px;top:150px;font-family:ReadexPro\"><div style=\"font-size:330px;font-weight:160;line-height:1\">".concat(D.hm, "</div>\n          <div dir=\"rtl\" style=\"font-size:44px;font-weight:300;margin-top:20px;text-align:left\">").concat(D.wd, " ").concat(D.dG).concat(D.hj ? " <span style=\"color:var(--acc,#f6dc9b)\">\xB7 ".concat(D.hj, "</span>") : '', "</div></div>\n        <div class=\"lk-a\" style=\"left:130px;bottom:110px;font-family:ReadexPro;font-weight:300;font-size:32px;color:#c9c6dd;text-align:left\">").concat(J(D.wx ? D.wx.ic + ' ' + D.wx.t + '° ' + esc(D.wx.city) : '', D.news[0] ? '📰 ' + esc(D.news[0].t.slice(0, 60)) : ''), "</div>\n        <div class=\"lk-a\" style=\"right:0;top:0;bottom:0;width:560px;background:rgba(255,255,255,.04);border-left:1px solid rgba(255,255,255,.08);padding:110px 70px;font-family:ReadexPro\">\n          <div style=\"font-size:30px;color:var(--acc,#f6dc9b);font-weight:500\">\u0628\u0627\u0642\u064A \u064A\u0648\u0645\u0643</div>\n          <div style=\"position:relative;margin-top:40px;padding-right:40px;border-right:2px solid rgba(255,255,255,.15)\">").concat(rows.map(function (r) {
        return "<div style=\"position:relative;margin-bottom:54px;".concat(r[2] === 'مضى' ? 'opacity:.35' : '', "\"><span style=\"position:absolute;right:-52px;top:12px;width:22px;height:22px;border-radius:50%;background:").concat(r[3] === 1 ? 'var(--acc,#f6dc9b)' : r[3] === 2 ? '#8f7bff' : '#2a2b3a', ";box-shadow:0 0 0 6px #0f1019\"></span>\n              <div style=\"font-size:26px;opacity:.55\">").concat(r[1], "</div><div style=\"font-size:42px;font-weight:500\">").concat(r[0], "</div><div style=\"font-size:26px;opacity:.6\">").concat(r[2], "</div></div>");
      }).join(''), "</div></div>");
    }
  };
  L[22] = {
    bg: function bg(D) {
      return ph(shrineOf(D).ph, 'animation:lkkb 70s ease-in-out infinite alternate') + '<div class="lk-ph" style="background:linear-gradient(180deg,rgba(5,10,30,.75),rgba(5,10,30,0) 35%,rgba(5,10,30,0) 55%,rgba(5,8,20,.92))"></div>';
    },
    fg: function fg(D) {
      var s = shrineOf(D);
      return "<div class=\"lk-a lk-c\" style=\"top:60px;font-family:Amiri;font-size:".concat(fs(s.greet, 40, 40), "px;color:#e9cf86\">").concat(D.muslim ? s.greet : s.name, "</div>\n        <div class=\"lk-a\" style=\"top:140px;right:120px;font-family:ElMessiri;font-size:180px;font-weight:600;line-height:1;text-shadow:0 8px 40px rgba(0,0,0,.6)\">").concat(D.hm, "</div>\n        <div class=\"lk-a\" style=\"top:150px;left:120px;text-align:center;font-family:Amiri;width:300px\">").concat(D.showHijri ? "<div style=\"font-size:150px;line-height:1;color:#e9cf86\">".concat(D.hd, "</div><div style=\"font-size:42px\">").concat(D.hmn, "</div><div style=\"font-size:30px;opacity:.7\">").concat(D.hy, " \u0647\u0640</div>") : "<div style=\"font-size:150px;line-height:1;color:#e9cf86\">".concat(D.day, "</div><div style=\"font-size:42px\">").concat(D.mon, "</div><div style=\"font-size:30px;opacity:.7\">").concat(D.wd, "</div>"), "</div>\n        <div class=\"lk-a lk-row\" style=\"left:100px;right:100px;bottom:70px;height:190px;border-top:2px solid #c9a24d;border-bottom:2px solid #c9a24d;font-family:ElMessiri;background:linear-gradient(90deg,rgba(201,162,77,0),rgba(201,162,77,.12),rgba(201,162,77,0));align-items:stretch\">\n          ").concat(D.pr.map(function (p, i) {
        var on = D.next && D.next.k === p.k;
        return "<div style=\"flex:1;text-align:center;padding-top:30px;".concat(i ? 'border-right:1px solid rgba(201,162,77,.35);' : '').concat(on ? 'background:linear-gradient(180deg,rgba(233,207,134,.28),rgba(233,207,134,.05))' : '', "\"><div style=\"font-size:32px;").concat(on ? 'color:#ffe7a6' : 'opacity:.75', "\">").concat(p.n, "</div><div style=\"font-size:60px;font-weight:600\">").concat(p.s, "</div>").concat(on ? "<div style=\"font-size:24px;color:#ffe7a6\">\u0628\u0639\u062F ".concat(D.next.left, "</div>") : '', "</div>");
      }).join(''), "</div>");
    }
  };
  L[23] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:radial-gradient(ellipse at 50% 40%,#1f4a3b,#0a1f18 70%)"></div>';
    },
    fg: function fg(D) {
      var v = D.ayah,
        m = v && /^(سورة [^-–]+?)\s*[-–]\s*الآية\s*(.+)$/.exec(v.src || ''),
        head = v ? v.ayah ? 'آيــة السـاعـة' + (m ? ' · ' + m[1] : '') : 'كلمة السـاعـة' : '';
      return "<div class=\"lk-a lk-mushaf\"><div class=\"in\"><div class=\"hd\">".concat(head, "</div>\n          ").concat(v ? "<div style=\"font-family:Amiri;font-size:".concat(fs(v.t, 92, 42), "px;line-height:1.75;margin-top:50px\">").concat(esc(v.t), " ").concat(m ? "<span style=\"color:#b0893c\">\uFD3F".concat(m[2], "\uFD3E</span>") : '', "</div>").concat(!m ? "<div style=\"font-size:30px;color:#8a7a5a;margin-top:10px\">".concat(esc(v.src), "</div>") : '') : '', "\n          <div class=\"lk-a lk-row\" style=\"bottom:46px;left:0;right:0;justify-content:center;font-family:Amiri;font-size:38px;color:#5b4a2a\">\n            <span>").concat(D.wd, " ").concat(D.hj || D.dG, "</span><span class=\"md\">").concat(D.hm, "</span><span>").concat(D.next ? D.next.n + ' ' + D.next.s : D.dG, "</span></div></div></div>");
    }
  };
  L[24] = {
    bg: function bg(D) {
      return ph(D.sk.shrine ? img('s_' + D.sk.shrine) : img('s_abb'), 'filter:saturate(.8)') + '<div class="lk-ph" style="background:linear-gradient(0deg,rgba(8,12,10,.95) 20%,rgba(8,12,10,.55))"></div>';
    },
    fg: function fg(D) {
      var o = nextOcc(D),
        rest = D.occ.slice(1, 3);
      var box = '';
      if (o) {
        var mins = Math.max(0, o.i * 1440 - (D.H * 60 + D.M)),
          d = Math.floor(mins / 1440),
          h = Math.floor(mins % 1440 / 60),
          mi = mins % 60;
        box = o.i === 0 ? "<div style=\"font-family:ElMessiri;font-size:110px;color:#ffe7a6\">\u0627\u0644\u064A\u0648\u0645</div>" : [[d, 'يوم'], [h, 'ساعة'], [mi, 'دقيقة']].map(function (x) {
          return "<div class=\"lk-cd\"><div>".concat(n2(x[0]), "</div><span>").concat(x[1], "</span></div>");
        }).join('');
      }
      return "<div class=\"lk-a lk-c\" style=\"top:110px\">".concat(o ? "<div style=\"font-family:Amiri;font-size:46px;color:#e3c97f\">\u0627\u0644\u0645\u0646\u0627\u0633\u0628\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629</div><div style=\"font-family:'Aref Ruqaa';font-size:".concat(fs(o.n, 110, 22), "px;line-height:1.3\">").concat(esc(o.n), "</div>") : "<div style=\"font-family:'Aref Ruqaa';font-size:110px\">".concat(D.hj || D.dG, "</div><div style=\"font-size:34px;opacity:.7\">\u0645\u0627 \u0641\u064A \u0645\u0646\u0627\u0633\u0628\u0629 \u0642\u0631\u064A\u0628\u0629</div>"), "</div>\n        <div class=\"lk-a lk-row\" style=\"top:520px;left:0;right:0;justify-content:center\">").concat(box, "</div>\n        <div class=\"lk-a lk-row\" style=\"bottom:70px;left:120px;right:120px;justify-content:space-between;font-size:30px\">\n          <div style=\"opacity:.75\">").concat(rest.map(function (r) {
        return esc(r.n) + ' · بعد ' + plural(r.i, 'يوم', 'يومين', 'أيام', 'يوماً');
      }).join('&nbsp;&nbsp;&nbsp;'), "</div>\n          <div style=\"font-family:ElMessiri;font-size:64px;font-weight:600\">").concat(D.hm, " <span style=\"font-size:28px;opacity:.6\">").concat(D.ap, "</span></div></div>");
    }
  };
  L[25] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:#efebe3"></div><div class="lk-a" style="left:0;top:0;width:640px;height:1080px;background:#e4322b"></div>';
    },
    fg: function fg(D) {
      var n = D.news[0];
      return "<div class=\"lk-a\" style=\"right:100px;top:40px;font-family:Cairo;font-size:620px;font-weight:900;line-height:.95;color:#111\">".concat(D.hh, "</div>\n        <div class=\"lk-a\" style=\"right:").concat(D.hh.length > 1 ? 760 : 520, "px;top:300px;font-family:Cairo;font-size:520px;font-weight:200;line-height:.95;color:#111\">").concat(D.mm, "</div>\n        <div class=\"lk-a\" style=\"left:70px;top:80px;width:500px;color:#fff;font-family:Cairo\"><div style=\"font-size:30px;font-weight:700;border-bottom:3px solid #fff;padding-bottom:14px\">").concat(D.wd, "<br>").concat(D.dGy, "</div><div style=\"font-size:26px;margin-top:22px\">").concat(D.hjy, "</div>\n          ").concat(D.wx ? "<div style=\"font-size:120px;font-weight:900;margin-top:50px;line-height:1\">".concat(D.wx.t, "\xB0</div><div style=\"font-size:26px\">").concat(D.wx.d, " \xB7 ").concat(esc(D.wx.city), "</div>") : '', "</div>\n        ").concat(n ? "<div class=\"lk-a\" style=\"left:70px;bottom:80px;width:500px;color:#fff;border-top:3px solid #fff;padding-top:18px;font-family:Cairo\"><div style=\"font-size:22px;font-weight:700\">\u062E\u0628\u0631</div><div style=\"font-size:".concat(fs(n.t, 34, 70), "px;font-weight:700;line-height:1.4\">").concat(esc(n.t), "</div></div>") : '', "\n        <div class=\"lk-a lk-row\" style=\"right:100px;bottom:80px;left:720px;border-top:3px solid #111;padding-top:18px;justify-content:space-between;font-family:Cairo;font-size:28px;font-weight:700;color:#111\"><span>").concat(D.next ? D.next.n + ' ' + D.next.s : '', "</span><span>").concat(D.ap || D.part, "</span><span>").concat(esc(occTxt(nextOcc(D)).slice(0, 40)), "</span></div>");
    }
  };
  L[26] = {
    bg: function bg(D) {
      var c = clubOf(D);
      return ph(c.st) + "<div class=\"lk-ph\" style=\"background:linear-gradient(180deg,rgba(0,0,0,.35),rgba(0,0,0,.85)),linear-gradient(90deg,".concat(hx(c.c2, .4), ",transparent 40%,transparent 60%,").concat(hx(c.c2, .4), ")\"></div>\n      <div class=\"lk-a\" style=\"top:0;left:0;right:0;height:22px;background:repeating-linear-gradient(90deg,").concat(c.c2, " 0 80px,#111 80px 160px)\"></div>");
    },
    fg: function fg(D) {
      var c = clubOf(D),
        m = matchFor(D, c);
      return "<div class=\"lk-a lk-led\"><div>".concat(D.hm, "</div></div>\n        <div class=\"lk-a lk-c\" style=\"top:540px;font-family:Changa;font-size:34px;color:#ffd98a\">").concat(J(D.wd + ' ' + D.dG, D.ap), "</div>\n        <div class=\"lk-a lk-row\" style=\"bottom:70px;left:320px;width:1280px;height:250px;background:rgba(0,0,0,.6);border-radius:24px;border:1px solid rgba(255,255,255,.15);padding:0 60px;font-family:Changa\">\n          <img src=\"").concat(c.crest, "\" style=\"height:170px\">\n          <div style=\"flex:1;text-align:center\">").concat(m ? "<div style=\"font-size:28px;color:#ffb21e\">\u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629".concat(m.league ? ' · ' + esc(m.league) : '', "</div><div style=\"font-size:").concat(fs(m.home + m.away, 58, 22), "px;font-weight:800\">").concat(esc(m.home), " <span style=\"color:#888;font-weight:200\">\u0636\u062F</span> ").concat(esc(m.away), "</div><div style=\"font-size:30px;opacity:.8\">").concat(esc(m.when), " \xB7 ").concat(m.left, "</div>") : "<div style=\"font-size:".concat(fs(c.name, 64, 14), "px;font-weight:800\">").concat(c.name, "</div><div style=\"font-size:32px;color:#ffb21e\">").concat(esc(c.motto), "</div>"), "</div>\n          ").concat(m && m.al ? "<img src=\"".concat(esc(m.home === c.name ? m.al : m.hl), "\" style=\"height:150px\">") : '', "</div>");
    }
  };
  L[27] = {
    bg: function bg(D) {
      var p = playerOf(D);
      return "<div class=\"lk-ph\" style=\"background:radial-gradient(ellipse at 70% 40%,".concat(p.c2, ",").concat(p.c1, " 55%,#05040c)\"></div>\n      <div class=\"lk-a\" style=\"right:180px;top:80px;width:600px;height:900px;border-radius:36px;padding:8px;background:linear-gradient(135deg,#f9d976,#ff6fd8 30%,#6fd3ff 60%,#7dffb3 80%,#f9d976);box-shadow:0 50px 120px rgba(0,0,0,.6);-webkit-transform:rotate(-4deg);transform:rotate(-4deg)\">\n        <div style=\"width:100%;height:100%;border-radius:30px;overflow:hidden;position:relative;background:#120a1f\"><div class=\"lk-a\" style=\"left:0;top:0;right:0;bottom:230px;background:url('").concat(p.ph, "') center 20%/cover\"></div>\n          <div class=\"lk-a\" style=\"left:0;right:0;bottom:0;height:300px;background:linear-gradient(0deg,#120a1f 70%,rgba(18,10,31,0));padding:80px 40px 0;text-align:center\"><div style=\"font-family:Lalezar;font-size:").concat(fs(p.name, 76, 12), "px;line-height:1\">").concat(p.name, "</div>\n          <div style=\"font-size:28px;opacity:.75;margin-top:8px\">").concat(p.top ? p.league : p.nat, "</div></div>").concat(p.num ? "<div class=\"lk-a\" style=\"top:26px;right:30px;font-family:Lalezar;font-size:110px;line-height:1;color:#f9d976;text-shadow:0 4px 0 #000\">".concat(nf(p.num), "</div>") : '', "</div></div>");
    },
    fg: function fg(D) {
      var p = playerOf(D);
      return "<div class=\"lk-a\" style=\"left:150px;top:230px;font-family:ReadexPro;width:900px\"><div style=\"font-size:34px;color:".concat(p.c3, ";font-weight:500\">").concat(p.top ? 'أشهر ٥ لاعبين' : 'لاعبك المفضل', "</div><div style=\"font-size:250px;font-weight:200;line-height:1.05\">").concat(D.hm, "</div>\n        <div style=\"font-size:38px;font-weight:300\">").concat(J(D.wd + ' ' + D.dG, D.hj), "</div>\n        <div style=\"margin-top:50px;font-size:30px;font-weight:300;padding:22px 30px;border-radius:20px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12)\">").concat(p.top ? p.list.join(' · ') : p.hon.map(function (h) {
        return nf(h[0]) + ' ' + h[1];
      }).join('<br>'), "</div></div>");
    }
  };
  L[28] = {
    bg: function bg(D) {
      return ph(img(D.sk.nat || 'b28'), 'animation:lkkb 70s ease-in-out infinite alternate') + '<div class="lk-ph" style="background:linear-gradient(0deg,rgba(3,12,8,.9),rgba(3,12,8,.1) 60%)"></div>';
    },
    fg: function fg(D) {
      var s = D.sun,
        nowH = D.H + D.M / 60;
      var arc = '';
      if (s) {
        var day = nowH >= s.rise && nowH <= s.set,
          f = day ? (nowH - s.rise) / s.len : 0,
          a = Math.PI * (1 - f),
          x = 450 + 400 * Math.cos(Math.PI - a) * -1,
          y = 380 - 340 * Math.sin(a);
        var len = s.len,
          lh = Math.floor(len),
          lm = Math.round((len - lh) * 60),
          toRise = (s.rise - nowH + 24) % 24;
        arc = "<svg class=\"lk-a\" style=\"left:120px;bottom:90px\" width=\"900\" height=\"430\" viewBox=\"0 0 900 430\"><path d=\"M50 380 A400 340 0 0 1 850 380\" fill=\"none\" stroke=\"rgba(255,230,160,.35)\" stroke-width=\"4\" stroke-dasharray=\"10 12\"/>\n          <line x1=\"20\" y1=\"380\" x2=\"880\" y2=\"380\" stroke=\"rgba(255,255,255,.3)\" stroke-width=\"2\"/>".concat(day ? "<circle cx=\"".concat(x.toFixed(0), "\" cy=\"").concat(y.toFixed(0), "\" r=\"26\" fill=\"#ffd36b\" style=\"filter:drop-shadow(0 0 18px #ffb000)\"/>") : '', "\n          <text x=\"850\" y=\"418\" fill=\"#cfe3bf\" font-size=\"26\" text-anchor=\"middle\" font-family=\"ElMessiri\">\u0627\u0644\u0634\u0631\u0648\u0642 ").concat(s.riseS, "</text><text x=\"50\" y=\"418\" fill=\"#cfe3bf\" font-size=\"26\" text-anchor=\"middle\" font-family=\"ElMessiri\">\u0627\u0644\u063A\u0631\u0648\u0628 ").concat(s.setS, "</text>\n          <text x=\"450\" y=\"250\" fill=\"#e8f5d9\" font-size=\"34\" text-anchor=\"middle\" font-family=\"ElMessiri\">\u0637\u0648\u0644 \u0627\u0644\u0646\u0647\u0627\u0631 ").concat(nf(lh), " \u0633 ").concat(nf(lm), " \u062F</text>\n          <text x=\"450\" y=\"295\" fill=\"#a8c494\" font-size=\"26\" text-anchor=\"middle\" font-family=\"ElMessiri\">").concat(day ? 'الشمس تغيب بعد ' + left((s.set - nowH) * 60) : 'الشمس تشرق بعد ' + left(toRise * 60), "</text></svg>");
      }
      var sh = (D.moon.waxing ? 1 : -1) * (1 - D.moon.pct / 100) * 60;
      return "<div class=\"lk-a\" style=\"top:90px;right:120px;font-family:ElMessiri;text-align:right\"><div style=\"font-size:200px;line-height:1;color:#e8f5d9\">".concat(D.hm, "</div><div style=\"font-size:38px;color:#b9d6a4\">").concat(J(D.wd + ' ' + D.dG, D.hj), "</div></div>").concat(arc, "\n        <div class=\"lk-a lk-row\" style=\"right:120px;bottom:110px;font-family:ElMessiri;color:#e8f5d9;text-align:center\">\n          <div style=\"margin-left:60px\"><div style=\"width:120px;height:120px;border-radius:50%;background:#f4f1df;box-shadow:inset ").concat(sh.toFixed(0), "px 0 0 0 #2b3328,0 0 40px rgba(244,241,223,.4);margin:0 auto 14px\"></div><div style=\"font-size:28px\">\u0627\u0644\u0642\u0645\u0631 ").concat(nf(D.moon.pct), "\u066A</div></div>\n          ").concat(D.wx ? "<div><div style=\"font-size:100px;line-height:1.2\">".concat(D.wx.t, "\xB0</div><div style=\"font-size:28px\">").concat(D.wx.hum ? 'رطوبة ' + D.wx.hum + '٪' : D.wx.d, "</div></div>") : '', "</div>");
    }
  };
  L[29] = {
    bg: function bg(D) {
      return ph(img(D.sk.nit || 'b27'), 'filter:brightness(.35) saturate(.7)') + "<div class=\"lk-a lk-breath\" style=\"left:660px;top:190px;width:600px;height:600px;border-radius:50%;background:radial-gradient(rgba(255,170,110,.22),rgba(255,170,110,.05) 60%,transparent 70%);box-shadow:0 0 0 2px rgba(255,180,120,.25),0 0 0 60px rgba(255,180,120,.04),0 0 0 120px rgba(255,180,120,.025)\"></div>";
    },
    fg: function fg(D) {
      return "<div class=\"lk-a lk-c\" style=\"top:80px;font-family:Plex;font-weight:300;font-size:30px;color:#8a5f4b\">\u0627\u0644\u062F\u0627\u0626\u0631\u0629 \u062A\u0643\u0628\u0631 \u0648\u062A\u0635\u063A\u0631 \u0628\u0628\u0637\u0621 \xB7 \u062A\u0646\u0641\u0651\u0633 \u0645\u0639\u0647\u0627</div>\n        <div class=\"lk-a lk-col\" style=\"left:660px;top:190px;width:600px;height:600px;color:#e9a985;font-family:Plex\"><div style=\"font-size:150px;font-weight:200;line-height:1\">".concat(D.hm, "</div><div style=\"font-size:34px;font-weight:300;opacity:.8;margin-top:10px\">\u0634\u0647\u064A\u0642\u2026 \u0632\u0641\u064A\u0631</div></div>\n        <div class=\"lk-a lk-c\" style=\"bottom:90px;font-family:Plex;font-weight:300;font-size:30px;color:#a7745d\">").concat(J(D.next ? D.next.n + ' ' + D.next.s + ' · بعد ' + D.next.left : '', D.quiet ? 'الهدوء حتى ' + fmtH(D.quietEnd) + ' ص' : D.wd), "</div>");
    }
  };
  function tube(d) {
    return "<div class=\"lk-tube\"><i></i><span>".concat(d, "</span></div>");
  }
  L[30] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:radial-gradient(ellipse at 50% 30%,#2a1c12,#0c0806 70%)"></div><div class="lk-a" style="left:200px;top:240px;width:1520px;height:460px;border-radius:30px;background:linear-gradient(180deg,#5a3a22,#3a2414);box-shadow:inset 0 2px 0 rgba(255,255,255,.15),0 40px 80px rgba(0,0,0,.7)"></div>';
    },
    fg: function fg(D) {
      var a = D.hh2.split(''),
        b = D.mm.split(''),
        dot = '<span style="display:block;width:26px;height:26px;border-radius:50%;background:#ff7a1a;box-shadow:0 0 20px #ff6a00;margin:30px 0"></span>';
      return "<div class=\"lk-a lk-row\" dir=\"ltr\" style=\"left:200px;top:280px;width:1520px;height:380px;justify-content:center\">".concat(tube(a[0])).concat(tube(a[1]), "<div style=\"margin:0 10px\">").concat(dot).concat(dot, "</div>").concat(tube(b[0])).concat(tube(b[1]), "</div>\n        <div class=\"lk-a lk-c\" style=\"top:760px;font-family:Changa;font-size:40px;color:#d9a46f\">").concat(J(D.wd, D.dG, D.hj), "</div>\n        <div class=\"lk-a lk-c\" style=\"top:830px;font-family:Changa;font-size:30px;color:#8a6646\">").concat(J(D.ap, D.wx ? D.wx.ic + ' ' + D.wx.t + '°' : '', D.next ? D.next.n + ' ' + D.next.s : ''), "</div>");
    }
  };
  L[31] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:#d4ff2e"></div><div class="lk-a" style="left:0;right:0;top:860px;border-top:4px solid #0b0b0b"></div>';
    },
    fg: function fg(D) {
      var col = function col(a, b) {
        return a ? "<div style=\"margin-left:40px\">".concat(a, "<br><span style=\"font-weight:300\">").concat(b || '', "</span></div>") : '';
      };
      return "<div class=\"lk-a\" dir=\"ltr\" style=\"left:-40px;top:-170px;font-family:Lalezar;font-size:1000px;line-height:1;letter-spacing:-20px;color:#0b0b0b;white-space:nowrap\">".concat(D.hm, "</div>\n        <div class=\"lk-a lk-row\" style=\"left:80px;right:80px;top:890px;justify-content:space-between;font-family:Plex;font-size:30px;font-weight:600;color:#0b0b0b\">\n          ").concat(col(D.wd, D.dGy)).concat(col(D.hj, D.hj ? D.hy + ' هـ' : '')).concat(col(D.wx ? D.wx.t + '° ' + D.wx.d : '', D.wx ? esc(D.wx.city) : '')).concat(col(D.next ? D.next.n : '', D.next ? D.next.s : ''), "\n          <div style=\"background:#0b0b0b;color:#d4ff2e;padding:18px 30px;font-weight:700\">").concat(D.ap || D.part, "</div></div>");
    }
  };
  L[32] = {
    bg: function bg() {
      return "<div class=\"lk-ph\" style=\"background:#03040a\"></div><div class=\"lk-a lk-au1\" style=\"width:1500px;height:700px;left:-200px;top:-100px;background:radial-gradient(ellipse,#19e6a0 0%,rgba(25,230,160,0) 60%);opacity:.55\"></div>\n      <div class=\"lk-a lk-au2\" style=\"width:1400px;height:700px;right:-300px;top:120px;background:radial-gradient(ellipse,#7b3cff 0%,rgba(123,60,255,0) 60%);opacity:.6\"></div>\n      <div class=\"lk-a lk-au1\" style=\"width:900px;height:500px;left:500px;top:-60px;background:radial-gradient(ellipse,#2fb6ff 0%,rgba(47,182,255,0) 60%);opacity:.45\"></div>";
    },
    fg: function fg(D) {
      return "<div class=\"lk-a lk-c\" style=\"top:560px;font-family:ReadexPro;font-weight:160;font-size:360px;line-height:1;letter-spacing:10px;color:rgba(255,255,255,.92)\">".concat(D.hm, "</div>\n        <div class=\"lk-a lk-c\" style=\"top:960px;font-family:ReadexPro;font-weight:200;font-size:28px;letter-spacing:2px;color:rgba(255,255,255,.6)\">").concat(J(D.wd, D.hj || D.dG, D.wx ? D.wx.t + '°' : '', D.next ? D.next.n + ' ' + D.next.s : '').replace(/ · /g, '&nbsp;&nbsp;&nbsp;&nbsp;'), "</div>");
    }
  };
  L[33] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:radial-gradient(ellipse,#0b1a0e,#020502 75%)"></div><div class="lk-ph lk-scan"></div>';
    },
    fg: function fg(D) {
      var ln = function ln(k, v) {
        return v ? "<div>&gt; ".concat(k, " ").concat(new Array(Math.max(3, 17 - k.length)).join('.'), " ").concat(v, "</div>") : '';
      };
      return "<div class=\"lk-a lk-term\" style=\"left:140px;right:140px;top:100px\"><div style=\"opacity:.6\">\u250C\u2500 \u0627\u0644\u062A\u0644\u0641\u0632\u064A\u0648\u0646 \xB7 \u0648\u0636\u0639 \u0627\u0644\u0627\u0646\u062A\u0638\u0627\u0631 \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500</div><div>&gt; \u0627\u0644\u0648\u0642\u062A</div>\n          <div class=\"big\" dir=\"ltr\"><span id=\"lk33t\">".concat(String(D.H).length < 2 ? '0' + D.H : D.H, ":").concat((D.M < 10 ? '0' : '') + D.M, "</span><span style=\"opacity:.5\" id=\"lk33s\">:").concat((D.S < 10 ? '0' : '') + D.S, "</span></div>\n          ").concat(ln('التاريخ', J(D.wd + ' ' + D.dGy, D.hj))).concat(ln('الطقس', D.wx ? esc(D.wx.city) + ' ' + D.wx.t + '° ' + D.wx.d : '')).concat(ln(D.nextLbl, D.next ? D.next.n + ' ' + D.next.s + ' [ بعد ' + D.next.left + ' ]' : ''), "\n          ").concat(ln('المناسبة', esc(occTxt(nextOcc(D))))).concat(ln('آخر خبر', D.news[0] ? esc(D.news[0].t.slice(0, 54)) : ''), "<div>&gt; <span class=\"cur\">\u2588</span></div><div style=\"opacity:.6\">\u2514\u2500 \u0627\u0636\u063A\u0637 \u0623\u064A \u0632\u0631 \u0644\u0644\u0631\u062C\u0648\u0639 \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500</div></div>");
    },
    sec: function sec(D) {
      var e = document.getElementById('lk33s');
      if (e) e.textContent = ':' + (D.S < 10 ? '0' : '') + D.S;
    }
  };
  L[34] = {
    bg: function bg() {
      return "<div class=\"lk-ph\" style=\"background:#f1e9d8\"></div><div class=\"lk-a\" style=\"left:180px;top:140px;width:800px;height:800px;border-radius:50%;background:#e2402f\"></div>\n      <div class=\"lk-a\" style=\"left:880px;top:80px;width:300px;height:300px;background:#1d4fa8\"></div><div class=\"lk-a\" style=\"left:110px;top:760px;width:0;height:0;border-left:170px solid transparent;border-right:170px solid transparent;border-bottom:280px solid #f6c628\"></div>";
    },
    fg: function fg(D) {
      var ha = (D.H % 12 + D.M / 60) * 30 - 90,
        ma = D.M * 6 - 90;
      return "<div class=\"lk-a\" style=\"left:580px;top:518px;width:260px;height:44px;background:#141414;-webkit-transform-origin:0 50%;transform-origin:0 50%;-webkit-transform:rotate(".concat(ha, "deg);transform:rotate(").concat(ha, "deg)\"></div>\n        <div class=\"lk-a\" style=\"left:580px;top:528px;width:370px;height:24px;background:#141414;-webkit-transform-origin:0 50%;transform-origin:0 50%;-webkit-transform:rotate(").concat(ma, "deg);transform:rotate(").concat(ma, "deg)\"></div>\n        <div class=\"lk-a\" style=\"left:550px;top:510px;width:60px;height:60px;border-radius:50%;background:#f6c628;border:10px solid #141414\"></div>\n        <div class=\"lk-a\" style=\"right:110px;top:200px;text-align:right;font-family:Changa;color:#141414\"><div style=\"font-size:250px;font-weight:800;line-height:.9\">").concat(D.hm, "</div><div style=\"font-size:46px;margin-top:30px\">").concat(D.wd, "</div><div style=\"font-size:36px;font-weight:200\">").concat(J(D.dG, D.hj), "</div>\n          <div class=\"lk-row\" style=\"margin-top:70px;font-size:32px;font-weight:700;justify-content:flex-end\">").concat(D.wx ? "<span style=\"background:#141414;color:#f1e9d8;padding:10px 26px;margin-left:30px\">".concat(D.wx.t, "\xB0</span>") : '').concat(D.next ? "<span style=\"border:4px solid #141414;padding:6px 22px\">".concat(D.next.n, " ").concat(D.next.s, "</span>") : '', "</div></div>");
    }
  };
  L[35] = {
    bg: function bg() {
      var s = '';
      var cx = 1250,
        cy = 480;
      for (var k = 1; k < 34; k++) {
        var r = k * 34;
        var d = '';
        for (var t = 0; t <= 64; t++) {
          var an = t / 64 * 2 * Math.PI,
            rr = r * (1 + .12 * Math.sin(3 * an + k * .3) + .07 * Math.cos(5 * an - k * .2));
          d += (t ? 'L' : 'M') + (cx + rr * Math.cos(an) * 1.35).toFixed(1) + ' ' + (cy + rr * Math.sin(an)).toFixed(1);
        }
        s += "<path d=\"".concat(d, "Z\" fill=\"none\" stroke=\"").concat(k % 5 ? 'rgba(120,170,220,.22)' : 'rgba(240,163,94,.5)', "\" stroke-width=\"").concat(k % 5 ? 1.5 : 2.5, "\"/>");
      }
      return "<div class=\"lk-ph\" style=\"background:#0c1622\"></div><svg class=\"lk-a\" width=\"1920\" height=\"1080\" style=\"left:0;top:0\">".concat(s, "</svg>");
    },
    fg: function fg(D) {
      var c = city();
      return "<div class=\"lk-a\" style=\"left:1060px;top:320px;font-family:Plex;color:#e6eef7;text-align:right;width:760px\"><div style=\"font-size:26px;color:#f0a35e\">\u25B2 ".concat(esc(c[0]), "</div>\n          <div style=\"font-size:240px;font-weight:200;line-height:1\">").concat(D.hm, "</div><div style=\"font-size:34px;font-weight:300;color:#9fb3c8\">").concat(J(D.wd + ' ' + D.dG, D.hj), "</div></div>\n        <div class=\"lk-a\" style=\"left:110px;bottom:90px;font-size:24px;color:#6f8aa5;line-height:1.8;text-align:left\"><span dir=\"ltr\" style=\"font-family:'PlexMono',monospace\">").concat(c[1].toFixed(2), "\xB0 N \xB7 ").concat(c[2].toFixed(2), "\xB0 E</span><br>\n          <span style=\"font-family:Plex\">").concat(J(esc(c[0]), D.wx ? D.wx.t + '°' : '', D.wx && D.wx.wind ? 'رياح ' + D.wx.wind + ' كم/س' : '', D.next ? D.next.n + ' ' + D.next.s : ''), "</span></div>");
    }
  };
  function flaps(t, sz, c) {
    var dig = /^[0-9٠-٩:]+$/.test(t),
      parts = dig ? t.split('') : t.split(' ');
    return "<span class=\"lk-fl\" dir=\"".concat(dig ? 'ltr' : 'rtl', "\">").concat(parts.map(function (ch) {
      return "<b style=\"min-width:".concat(Math.round(sz * .72), "px;height:").concat(Math.round(sz * 1.15), "px;font-size:").concat(sz, "px;color:").concat(c || '#f2f2f2', "\">").concat(ch === ' ' ? '&nbsp;' : ch, "</b>");
    }).join(''), "</span>");
  }
  L[36] = {
    bg: function bg() {
      return '<div class="lk-ph" style="background:#111214"></div>';
    },
    fg: function fg(D) {
      var rows = [];
      D.pr.filter(function (p) {
        return D.next && (p.h >= D.next.h - .01 || D.next.h > 24);
      }).slice(0, 3).forEach(function (p) {
        rows.push([p.n, p.s, 'في الموعد', '#5dd17a']);
      });
      if (rows.length < 3 && D.next && D.next.h > 24) rows.unshift([D.next.n, D.next.s, 'غداً', '#5dd17a']);
      if (D.wx && D.wx.days[1]) rows.push(['طقس ' + D.wx.days[1].wd, D.wx.days[1].max + '°', D.wx.days[1].ic + ' العظمى', '#ffd23f']);
      var o = nextOcc(D);
      if (o) rows.push([o.n.replace(/\s*\(.*?\)\s*/g, ' ').trim().split(' ').slice(0, 3).join(' '), o.i === 0 ? 'اليوم' : nf(o.i) + ' يوم', o.i === 0 ? 'اليوم' : 'قادمة', '#ffd23f']);
      return "<div class=\"lk-a lk-row\" style=\"top:70px;left:120px;right:120px;justify-content:space-between;font-family:Changa\"><div style=\"font-size:46px;color:#ffd23f;font-weight:700\">\u25C9 \u0627\u0644\u0642\u0627\u062F\u0645 \u0627\u0644\u064A\u0648\u0645</div>".concat(flaps(D.hmLat.length < 5 ? '0' + D.hmLat : D.hmLat, 130, '#fff'), "</div>\n        <div class=\"lk-a\" style=\"top:330px;left:120px;right:120px;font-family:Changa\"><div class=\"lk-row\" style=\"font-size:28px;color:#888;padding-bottom:16px;border-bottom:2px solid #333\"><span style=\"width:640px\">\u0627\u0644\u062D\u062F\u062B</span><span style=\"width:360px\">\u0627\u0644\u0648\u0642\u062A</span><span>\u0627\u0644\u062D\u0627\u0644\u0629</span></div>\n          ").concat(rows.slice(0, 5).map(function (r) {
        return "<div class=\"lk-row\" style=\"padding:20px 0;border-bottom:2px solid #222\"><span style=\"width:640px\">".concat(flaps(r[0], 42), "</span><span style=\"width:360px\">").concat(flaps(r[1], 42, '#ffd23f'), "</span><span style=\"font-size:40px;color:").concat(r[3], ";font-weight:700\">").concat(r[2], "</span></div>");
      }).join(''), "</div>");
    }
  };
  L[37] = {
    bg: function bg() {
      return "<div class=\"lk-ph\" style=\"background:linear-gradient(180deg,#fbe3c4,#f6b98b)\"></div>\n      <svg class=\"lk-a\" width=\"1920\" height=\"1080\" viewBox=\"0 0 1920 1080\" style=\"left:0;top:0;z-index:2\"><defs><filter id=\"lksh\" x=\"-10%\" y=\"-30%\" width=\"120%\" height=\"160%\"><feDropShadow dx=\"0\" dy=\"-14\" stdDeviation=\"14\" flood-color=\"#5a2312\" flood-opacity=\".35\"/></filter></defs>\n        <path filter=\"url(#lksh)\" fill=\"#f19a6a\" d=\"M0 560 C300 470 520 600 820 520 S1400 430 1920 540 V1080 H0Z\"/><path filter=\"url(#lksh)\" fill=\"#df7552\" d=\"M0 680 C260 610 560 720 900 650 S1500 600 1920 690 V1080 H0Z\"/>\n        <path filter=\"url(#lksh)\" fill=\"#bf5540\" d=\"M0 800 C340 730 640 850 1000 780 S1560 740 1920 820 V1080 H0Z\"/><path filter=\"url(#lksh)\" fill=\"#8f3a33\" d=\"M0 930 C400 880 760 980 1120 910 S1640 890 1920 940 V1080 H0Z\"/></svg>";
    },
    fg: function fg(D) {
      return "<div class=\"lk-a lk-col\" style=\"left:1180px;top:140px;width:460px;height:460px;border-radius:50%;background:#fff4e0;box-shadow:0 20px 50px rgba(160,70,30,.3);color:#b2512d;font-family:ElMessiri\"><div style=\"font-size:150px;font-weight:700;line-height:1\">".concat(D.hm, "</div><div style=\"font-size:32px\">").concat(D.wd, " ").concat(D.dG, "</div></div>\n        <div class=\"lk-a\" style=\"left:120px;top:120px;font-family:'Aref Ruqaa';font-size:70px;color:#a5452a\">").concat(D.greet, "</div>\n        <div class=\"lk-a\" style=\"left:120px;bottom:50px;z-index:3;color:#fde2cc;font-family:ElMessiri;font-size:34px\">").concat(J(D.hj, D.wx ? D.wx.t + '° ' + D.wx.d : '', D.next ? D.next.n + ' ' + D.next.s : '').replace(/ · /g, '&nbsp;&nbsp;&nbsp;&nbsp;'), "</div>");
    }
  };
  L[38] = {
    bg: function bg(D) {
      return "<div class=\"lk-ph\" style=\"background:#1b1464\"></div>".concat(ph(photoOf(D, 'b22'), 'filter:grayscale(1) contrast(1.3);mix-blend-mode:screen;opacity:.9'), "<div class=\"lk-ph\" style=\"background:#ff3d7f;mix-blend-mode:multiply\"></div>");
    },
    fg: function fg(D) {
      return "<div class=\"lk-a lk-c lk-out\" style=\"top:120px\">".concat(D.hm, "</div>\n        <div class=\"lk-a lk-row\" style=\"left:110px;right:110px;bottom:80px;justify-content:space-between;font-family:Lalezar;font-size:56px;color:#fff3f8\"><span>").concat(D.wd, "</span><span>").concat(D.dG, "</span>").concat(D.hj ? "<span>".concat(D.hj, "</span>") : '').concat(D.wx ? "<span>".concat(D.wx.t, "\xB0</span>") : '', "</div>");
    }
  };
  L[39] = {
    bg: function bg() {
      return '<div class="lk-ph lk-brick"></div><div class="lk-ph" style="background:radial-gradient(ellipse at 50% 45%,rgba(255,60,170,.22),transparent 60%)"></div>';
    },
    fg: function fg(D) {
      return "<div class=\"lk-a lk-c lk-neonb\" style=\"top:110px\">".concat(D.greet, "</div><div class=\"lk-a lk-c lk-neonp\" style=\"top:330px\">").concat(D.hm, "</div>\n        <div class=\"lk-a lk-c lk-neony\" style=\"bottom:120px\">").concat(J(D.wd, D.wx ? D.wx.t + '°' : '', D.next ? D.next.n + ' ' + D.next.s : '').replace(/ · /g, '&nbsp;&nbsp;&nbsp;&nbsp;'), "</div>");
    }
  };
  function planet(r, deg, col, sz) {
    var a = (deg - 90) * Math.PI / 180;
    return "<circle cx=\"".concat((960 + r * 1.3 * Math.cos(a)).toFixed(1), "\" cy=\"").concat((540 + r * .82 * Math.sin(a)).toFixed(1), "\" r=\"").concat(sz, "\" fill=\"").concat(col, "\" style=\"filter:drop-shadow(0 0 16px ").concat(col, ")\"/>");
  }
  L[40] = {
    bg: function bg() {
      return "<div class=\"lk-ph\" style=\"background:radial-gradient(ellipse at 50% 50%,#0f1330,#020208 70%)\"></div>".concat(stars(200, 40, .3), "<svg class=\"lk-a\" width=\"1920\" height=\"1080\" style=\"left:0;top:0\">\n      <defs><radialGradient id=\"lksun\"><stop offset=\"0\" stop-color=\"#fff3c4\"/><stop offset=\".7\" stop-color=\"#ffc35a\"/><stop offset=\"1\" stop-color=\"#ff9a3c\"/></radialGradient></defs><circle cx=\"960\" cy=\"540\" r=\"190\" fill=\"url(#lksun)\"/>\n      ").concat([[280, 'rgba(255,210,122,.35)'], [400, 'rgba(111,211,255,.3)'], [490, 'rgba(198,156,255,.25)']].map(function (o) {
        return "<ellipse cx=\"960\" cy=\"540\" rx=\"".concat(o[0] * 1.3, "\" ry=\"").concat(o[0] * .82, "\" fill=\"none\" stroke=\"").concat(o[1], "\" stroke-width=\"2\"/>");
      }).join(''), "</svg>");
    },
    fg: function fg(D) {
      return "<svg class=\"lk-a\" width=\"1920\" height=\"1080\" style=\"left:0;top:0\">".concat(planet(280, (D.H % 12 + D.M / 60) * 30, '#ffd27a', 30)).concat(planet(400, D.M * 6, '#6fd3ff', 22), "<g id=\"lk40s\">").concat(planet(490, D.S * 6, '#c69cff', 12), "</g></svg>\n        <div class=\"lk-a lk-col\" style=\"left:760px;top:340px;width:400px;height:400px;font-family:ReadexPro;color:#1b1206\"><div style=\"font-size:120px;font-weight:500;line-height:1\">").concat(D.hm, "</div><div style=\"font-size:28px;font-weight:500\">").concat(D.wd, "</div></div>\n        <div class=\"lk-a\" style=\"right:110px;top:110px;font-family:ReadexPro;font-weight:200;font-size:28px;line-height:2;color:#9aa3d8\"><div><span style=\"color:#ffd27a\">\u25CF</span> \u0643\u0648\u0643\u0628 \u0627\u0644\u0633\u0627\u0639\u0627\u062A</div><div><span style=\"color:#6fd3ff\">\u25CF</span> \u0643\u0648\u0643\u0628 \u0627\u0644\u062F\u0642\u0627\u0626\u0642</div><div><span style=\"color:#c69cff\">\u25CF</span> \u0642\u0645\u0631 \u0627\u0644\u062B\u0648\u0627\u0646\u064A</div></div>\n        <div class=\"lk-a\" style=\"left:110px;bottom:100px;font-family:ReadexPro;font-weight:200;font-size:30px;line-height:1.8;color:#c9cff0;text-align:left\">").concat(J(D.dG, D.hj), "<br>").concat(J(D.wx ? D.wx.t + '°' : '', D.next ? D.next.n + ' ' + D.next.s : ''), "</div>");
    },
    sec: function sec(D) {
      var g = document.getElementById('lk40s');
      if (g) g.innerHTML = planet(490, D.S * 6, '#c69cff', 12);
    }
  };
  var cur = 0,
    root = null,
    bgEl = null,
    fgEl = null,
    T = null,
    lastKey = '',
    dirty = false,
    dataT = null,
    bgKey = '';
  function stop() {
    clearInterval(T);
    clearInterval(dataT);
    T = dataT = null;
    cur = 0;
    if (root) root.innerHTML = '';
    document.body.classList.remove('looks');
  }
  function frame(force) {
    if (!cur) return;
    var D = data(),
      lk = L[cur],
      key = D.hm + '|' + (D.sk.id || '');
    try {
      var bk = cur + '|' + D.sk.id + '|' + (cur === 20 ? Math.floor(Date.now() / 3600000) : cur === 12 || cur === 22 ? Math.floor(Date.now() / DAY) : '');
      if (bk !== bgKey) {
        bgKey = bk;
        bgEl.innerHTML = lk.bg ? lk.bg(D) : '';
        force = true;
      }
      if (force || dirty || key !== lastKey) {
        lastKey = key;
        dirty = false;
        fgEl.innerHTML = lk.fg(D);
      } else if (lk.sec) lk.sec(D);
      var k = Math.floor(Date.now() / 300000),
        dx = k * 37 % 21 - 10,
        dy = k * 53 % 17 - 8;
      fgEl.style.transform = fgEl.style.webkitTransform = 'translate(' + dx + 'px,' + dy + 'px)';
    } catch (e) {
      if (window.console) console.error('look ' + cur, e);
    }
  }
  function start(n, ctx) {
    stop();
    n = +n;
    if (!L[n]) return false;
    C = ctx;
    cur = n;
    bgKey = '';
    lastKey = '';
    root = document.getElementById('lk');
    if (!root) return false;
    root.innerHTML = '<div id="lkb" class="lk-layer"></div><div id="lkf" class="lk-layer"></div>';
    bgEl = document.getElementById('lkb');
    fgEl = document.getElementById('lkf');
    document.body.classList.add('looks');
    root.setAttribute('data-look', String(n));
    fetchWx();
    fetchNews();
    frame(true);
    T = setInterval(function () {
      frame(false);
    }, 1000);
    dataT = setInterval(function () {
      fetchWx();
      fetchNews();
    }, 10 * 60000);
    return true;
  }
  function choose(set, forced) {
    var v = forced || set && set.saverLook || 'auto';
    if (v === 'custom') return 0;
    if (v === 'auto') {
      var quiet = set.quietOn && set.nightSkinOn !== false && set.nightSkin && function () {
        var h = new Date(Date.now() + 3 * 3600000).getUTCHours(),
          a = set.quietHour != null ? set.quietHour : 23,
          e = set.quietEndHour != null ? set.quietEndHour : 7;
        return a > e ? h >= a || h < e : h >= a && h < e;
      }();
      return autoFor(quiet ? set.nightSkin : set.skin);
    }
    return L[+v] ? +v : 0;
  }
  window.LOOKS = {
    list: LIST,
    name: name,
    autoFor: autoFor,
    choose: choose,
    start: start,
    stop: stop
  };
})();
