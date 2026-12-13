/* node tools/skins/v4/build.js -> skins/v4_*.js and their rows (and the «v4» folder) in skins/index.json.
   Sources: src/dNN.txt = the approved 1600x900 design (CSS, a line "%%", then its ES5 drawing code).
   The drawing code is kept as it was drawn; this file only wires it: tiles become real focusable items (.nxi + data-a),
   ".on" (the drawn focus) becomes ".nxf" (the live focus), photos come from skins/img/v4/, and the few parts that showed
   the focused tile's name are drawn once per tile and shown only with the focus. */
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var OUT = path.join(__dirname, '../../../skins'), eng = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8');

/* id, name, description, colours {bg, ink, acc, dark, font} */
var D = [
  ['01', 'المتحف', 'قاعة متحف: كل تطبيق لوحة بإطار ذهبي تحت ضوء السقف', { bg: '#d9cdb8', ink: '#2b2218', acc: '#a8782c', dark: 0, font: 'ElMessiri' }],
  ['02', 'المشربية', 'شبابيك خشب مشربية يدخل منها الضوء، والمختار يتوهج', { bg: '#1a0e05', ink: '#f0d7a4', acc: '#ffbe5a', dark: 1, font: 'Amiri' }],
  ['03', 'الصدف', 'لوح جوز دمشقي مطعّم بالصدف، والتطبيقات بلاطات محفورة', { bg: '#2a1a0e', ink: '#5a3a1a', acc: '#c9a46a', dark: 1, font: 'Amiri' }],
  ['04', 'الفهرس', 'ورقة مخطوطة قديمة: فهرس التطبيقات بالأرقام العربية وآية الضحى', { bg: '#efe2c4', ink: '#3a2a18', acc: '#8a2a1a', dark: 0, font: 'Amiri' }],
  ['05', 'النور المعشّق', 'نوافذ زجاج معشّق ملوّن بجدار جامع، والمختارة تضوي', { bg: '#120d08', ink: '#fff', acc: '#e9c97a', dark: 1, font: 'ReemKufi' }],
  ['06', 'الكسوة', 'حزام الكسوة الذهبي على الحرير الأسود، والتطبيقات مقاطع منه', { bg: '#050505', ink: '#e9c977', acc: '#d4a94a', dark: 1, font: 'Amiri' }],
  ['07', 'الحضرة', 'شبّاك الضريح الذهبي، والتطبيقات قائمة بجانب السلام', { bg: '#120c04', ink: '#f6e3b0', acc: '#e9c56a', dark: 1, font: 'Amiri' }],
  ['08', 'السهرة', 'شكل منصات البث: صورة بغداد الليلية وصف تطبيقات بصور', { bg: '#0b0b0f', ink: '#fff', acc: '#e50914', dark: 1, font: 'Cairo' }],
  ['09', 'الزجاج الهادئ', 'بطاقات زجاج فاتحة: الوقت والطقس والصلاة والتطبيقات بألوانها', { bg: '#e9e6f5', ink: '#1c2333', acc: '#6b5cff', dark: 0, font: 'Almarai' }],
  ['10', 'المجلة', 'غلاف مجلة يومية وفهرس العدد هو قائمة التطبيقات', { bg: '#f3efe7', ink: '#141414', acc: '#c8102e', dark: 0, font: 'Amiri' }],
  ['11', 'الزليج', 'جدار زليج مغربي ولوحة عاجية بأقواس للتطبيقات', { bg: '#1a2a3a', ink: '#3a2e22', acc: '#1f4a5a', dark: 0, font: 'ReemKufi' }],
  ['12', 'النيون', 'زقاق ممطر بالليل ولافتات نيون للتطبيقات', { bg: '#07060f', ink: '#bff', acc: '#ff4fd8', dark: 1, font: 'Lalezar' }],
  ['13', 'غرفة القيادة', 'شاشة تحكم مستقبلية بإطارات وأرقام حية والتطبيقات سداسيات', { bg: '#02080c', ink: '#e8fdff', acc: '#4ef0ff', dark: 1, font: 'PlexArabic' }],
  ['14', 'الذكريات', 'صور فورية معلّقة بملاقط على حبل، كل صورة تطبيق', { bg: '#e8dccb', ink: '#2a2420', acc: '#e0533a', dark: 0, font: 'Marhey' }],
  ['15', 'العيادة', 'لوحة نظيفة مثل شاشات العيادات: جدول التطبيقات والقلب الزجاجي', { bg: '#f4f7f7', ink: '#0d2b2a', acc: '#0a8a7a', dark: 0, font: 'PlexArabic' }],
  ['16', 'مدينة الألعاب', 'مدينة صلصال ملوّنة وأزرار كبيرة مدورة، تناسب الصغار', { bg: '#bfe3f7', ink: '#3b2a55', acc: '#ff8a6b', dark: 0, font: 'BalooBhaijaan2' }],
  ['17', 'الكوكب', 'كوكب بحلقات يطلع من الفضاء وقائمة وجهات', { bg: '#04060c', ink: '#dfe8f2', acc: '#ffcf8a', dark: 1, font: 'Alexandria' }],
  ['18', 'المكتب', 'مكتب خشب: تقويم ورقي وبطاقات فهرسة للتطبيقات وملاحظة الصلاة', { bg: '#b98a5a', ink: '#2a241c', acc: '#b8322a', dark: 0, font: 'Amiri' }],
  ['19', 'المقهى', 'لوح طباشير بمقهى عراقي واستكانات چاي، التطبيقات قائمة طلبات', { bg: '#1a1410', ink: '#f3ead8', acc: '#e8a650', dark: 1, font: 'Rakkas' }],
  ['20', 'الأسطوانات', 'أغلفة ألبومات وأسطوانات تطلع منها، كل ألبوم تطبيق', { bg: '#1a1410', ink: '#f1ece4', acc: '#d9432a', dark: 1, font: 'Changa' }],
  ['21', 'السجادة الفارسية', 'سجادة فارسية بلون القرمز وميداليات للتطبيقات', { bg: '#5a1418', ink: '#f3e6cc', acc: '#f3e6cc', dark: 1, font: 'ElMessiri' }],
  ['22', 'الخط الذهبي', 'اسم التطبيق المختار بخط الرقعة الذهبي العملاق وقائمة نظيفة', { bg: '#070605', ink: '#e9dcc0', acc: '#d8a94a', dark: 1, font: 'Tajawal' }],
  ['23', 'آرت ديكو', 'زخارف آرت ديكو ذهبية على الأسود وإطارات للتطبيقات', { bg: '#0c1a1c', ink: '#e9d6a8', acc: '#c9a25a', dark: 1, font: 'ReemKufi' }],
  ['24', 'الأيقونات الزجاجية', 'أيقونات زجاج ثلاثية الأبعاد على أرضية لامعة تعكسها', { bg: '#140a24', ink: '#fff', acc: '#a98bff', dark: 1, font: 'ReadexPro' }],
  ['25', 'الأشكال الناعمة', 'أشكال ورقية بألوان الباستيل، لكل تطبيق شكل', { bg: '#f4ece2', ink: '#3a332c', acc: '#5c1a00', dark: 0, font: 'ReadexPro' }]
];

/* the parts that followed the drawn focus: [from, to] on the drawing code */
var P = {
  '01': [["<div class=\"pl\">'+a[1]+'</div></div>'", "<div class=\"pl\">'+a[1]+'</div><div class=\"cap v4c\"><div class=\"n\">'+a[1]+' · '+a[2]+'</div><div class=\"s\">'+PRAY+' '+PRAYIN+' · اضغط موافق للدخول</div></div></div>'"],
    ["h+='</div><div class=\"cap\"><div class=\"n\">'+APPS[0][1]+' · '+APPS[0][2]+'</div><div class=\"s\">'+PRAY+' '+PRAYIN+' · اضغط موافق للدخول</div></div>';", "h+='</div>';"]],
  '02': [["'<div class=\"w '+(i==0?'on':'off')+'\">'+ic(a[0],40,null,1.8)+'<span>'+a[1]+'</span></div>'", "'<div class=\"nxi w\" data-a=\"'+A(i)+'\">'+ic(a[0],40,null,1.8)+'<span>'+a[1]+'</span><div class=\"ft v4c fx\"><span>المختار: <b>'+a[1]+'</b> · '+a[2]+'</span><span>'+CITY+' '+DEG+' · '+PRAY+' '+PRAYIN+'</span></div></div>'"],
    ["h+='</div><div class=\"ft\"><span>المختار: <b>'+APPS[0][1]+'</b> · '+APPS[0][2]+'</span><span>'+CITY+' '+DEG+' · '+PRAY+' '+PRAYIN+'</span></div>';", "h+='</div>';"]],
  '03': [["'<div class=\"t add\">'", "'<div class=\"nxi t add\" data-a=\"h:apps\">'"]],
  '05': [["style=\"background-position:'+(-i*24)+'px 0;'+(i?'filter:brightness(.6) hue-rotate('+hue[i]+'deg)':'')+'\"", "style=\"background-position:'+(-i*24)+'px 0;--h:'+hue[i]+'deg\""]],
  '08': [["<span class=\"on\">الرئيسية</span>", "<span class=\"cur\">الرئيسية</span>"],
    ["<div class=\"b\"><span style=\"background:#fff;color:#000\">▶ شاهد</span>", "<div class=\"b\"><span class=\"nxi\" data-a=\"h:live\" style=\"background:#fff;color:#000\">▶ شاهد</span>"],
    ["<span style=\"background:rgba(120,120,130,.5)\">ⓘ التفاصيل</span>", "<span class=\"nxi\" data-a=\"h:resume\" style=\"background:rgba(120,120,130,.5)\">↺ أكمل المشاهدة</span>"],
    ["جولة على ضفاف دجلة، من الجسر المعلّق إلى شارع أبو نواس. بث حي بدقة عالية على قنواتي.", "قنواتك المفضلة والأفلام والمباريات بمكان واحد. اضغط شاهد وابدأ البث مباشرة."]],
  '09': [["<div class=\"c clk\">", "<div class=\"nxi c clk\" data-a=\"w:pray\">"],
    ["<div class=\"c wx\">", "<div class=\"nxi c wx\" data-a=\"w:wx\">"], ["'+CITY+' · صحو · شط العرب</div>", "'+CITY+' · الطقس الآن</div>"],
    ["<div class=\"c pr\"><div class=\"k\">تكمل المشاهدة</div><div class=\"n\">وثائقي الأهوار</div><div class=\"s\">الحلقة ٣ · بقي ١٢ د</div>", "<div class=\"nxi c pr\" data-a=\"h:resume\"><div class=\"k\">تكمل المشاهدة</div><div class=\"n\">آخر ما شاهدته</div><div class=\"s\">ارجع من نفس المكان</div>"],
    ["<div class=\"c np\">", "<div class=\"nxi c np\" data-a=\"w:quran\">"], ["<div class=\"k\">يُتلى الآن</div><div class=\"n\">سورة الكهف</div><div class=\"s\">القارئ: مشاري العفاسي · ١٤:٢٠ / ٤٢:٠٠</div>", "<div class=\"k\">القرآن الكريم</div><div class=\"n\">استمع لتلاوة</div><div class=\"s\">١١٤ سورة بأصوات القرّاء</div>"]],
  '13': [["h+='<div class=\"mid\"><div class=\"c\"><span>FOCUS · ١/٧</span><b>'+APPS[0][1]+'</b><span>'+APPS[0][2]+'</span></div></div>';", ""],
    ["<b>'+a[1]+'</b></div>'", "<b>'+a[1]+'</b><div class=\"mid v4c\"><div class=\"c\"><span>FOCUS · '+AR[i]+'/٧</span><b>'+a[1]+'</b><span>'+a[2]+'</span></div></div></div>'"],
    ["<div class=\"r\">الشبكة<span>متصل</span></div><div class=\"r\">التخزين<span>٦٢٪</span></div><div class=\"r\">الحرارة<span>٤١°</span></div>", "<div class=\"r\">اليوم<span>'+DAY+'</span></div><div class=\"r\">المدينة<span>'+CITY+'</span></div><div class=\"r\">الجو<span>'+DEG+'</span></div>"]],
  '14': [["(X[i]-95+(i==0?0:0))", "(X[i]-95)"], ["transform:rotate('+R[i]+'deg)'+(i==0?' scale(1.08)':'')+'\"", "--r:'+R[i]+'deg\""]],
  '15': [["<tr'+(on?' class=\"on\"':'')+'>", "<tr class=\"nxi\" data-a=\"'+A(i)+'\">"], ["'+(on?'← افتح':'')+'", "<x-i class=\"v4on\">← افتح</x-i>"]],
  '22': [["var h='<div class=\"bg\"></div><div class=\"w\">'+APPS[0][1]+'</div><div class=\"s\">'+APPS[0][2]+' · اضغط للدخول</div><div class=\"mn\">';", "var h='<div class=\"bg\"></div><div class=\"mn\">';"],
    ["<div'+(i==0?' class=\"on\"':'')+'>'+a[1]+'</div>'", "<div class=\"nxi\" data-a=\"'+A(i)+'\">'+a[1]+'<p class=\"w v4c\">'+a[1]+'</p><p class=\"s v4c\">'+a[2]+' · اضغط للدخول</p></div>'"]],
  '25': [["style=\"'+sh[i]+';background:'+(on?fg[i]:bg[i])+'\"", "style=\"'+sh[i]+';--b:'+bg[i]+';--f:'+fg[i]+'\""]]
};
/* style that replaces what the drawing did inline for the first tile only */
var C = {
  '02': '.w:not(.nxf){background:radial-gradient(circle at 50% 60%,#8a5a2a,#4a2a10 60%,#2a1606);color:#f0d7a4}',
  '05': '.it:not(.nxf) .wn{filter:brightness(.6) hue-rotate(var(--h))}',
  '08': '.nav span.cur{color:#fff;font-weight:700}.ht .b span.nxf{box-shadow:0 0 0 4px #fff}',
  '09': '.c.nxi.nxf{box-shadow:0 0 0 4px #6b5cff,0 10px 30px rgba(40,50,90,.2)}',
  '14': '.p{transform:rotate(var(--r))}.p.nxf{transform:rotate(var(--r)) scale(1.08);z-index:3}',
  '25': '.a i{background:var(--b)}.a.nxf i{background:var(--f)}'
};
function scope(css, S) {
  /* one rule per "}" (the designs have no @-rules); every selector of a rule is put under the interface */
  var out = [];
  css.replace(/\s*([^{}]+)\{([^{}]*)\}/g, function (m, sel, body) {
    sel = sel.split(',').map(function (x) {
      x = x.trim().replace(/\.on\b/g, '.nxf').replace(/\.off\b/g, ':not(.nxf)');
      if (x === 'body' || x === 'html,body') return S;
      return S + ' ' + x;
    }).join(',');
    out.push(sel + '{' + body + '}');
  });
  return out.join('\n');
}
function wire(js, n) {
  (P[n] || []).forEach(function (p) { if (js.indexOf(p[0]) < 0) throw new Error('d' + n + ': patch not found: ' + p[0].slice(0, 70)); js = js.split(p[0]).join(p[1]); });
  /* a drawn tile: '<div class="X'+(i==0?' on':'')+'"  ->  a real item */
  js = js.replace(/'<(div) class="([^"']*)'\+\((?:i==0|on)\?' on':''\)\+'"/g, function (m, t, c) { return '\'<' + t + ' class="nxi ' + c + '" data-a="\'+A(i)+\'"'; });
  /* an icon coloured by the drawn focus */
  js = js.replace(/ic\(([^,()]+),(\d+),(?:on|i==0)\?([^:]+):([^,]+),/g, 'ic2($1,$2,$3,$4,');
  js = js.replace(/url\(img\//g, "url('+IMG+'");
  if (/i==0|\bon\?|\bon\b ?\?/.test(js.replace(/var on=i==0;/g, ''))) throw new Error('d' + n + ': a drawn focus is left: ' + (js.match(/.{30}(i==0|on\?).{30}/) || [''])[0]);
  if ((js.match(/class="nxi/g) || []).length < 1) throw new Error('d' + n + ': no items');
  return js;
}

var idx = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'));
var old = {}; idx.list.forEach(function (x) { if (/^v4_/.test(x.id)) old[x.id] = x; });
idx.list = idx.list.filter(function (x) { return !/^v4_/.test(x.id); });
var today = Math.floor(Date.now() / 864e5);
D.forEach(function (x) {
  var n = x[0], id = 'v4_' + n, src = fs.readFileSync(path.join(__dirname, 'src/d' + n + '.txt'), 'utf8').split(/\n%%\n/);
  var S = '[data-s=' + id + '] .v4w';
  var css = scope(src[0].replace(/url\(img\//g, 'url(IMG/'), S) + (C[n] ? '\n' + scope(C[n], S) : '');
  var js = wire(src[1].trim(), n);
  var body = 'function (d, K) {\nvar T = K.T, DAY = K.DAY, HIJ = K.HIJ, GRE = K.GRE, PRAY = K.PRAY, PRAYIN = K.PRAYIN, CITY = K.CITY, DEG = K.DEG, APPS = K.APPS, AR = K.AR, ic = K.ic, ic2 = K.ic2, grain = K.grain, A = K.A, IMG = K.IMG, OUT = \'\';\nfunction $(x) { OUT = x; }\n' + js + '\nreturn OUT;\n}';
  var c = x[3];
  var out = '(function () {\n' + eng + '\nV4.add(' + JSON.stringify(id) + ', ' + JSON.stringify(x[1]) + ', ' + JSON.stringify(x[2]) + ', ' + JSON.stringify({ bg: c.bg, ink: c.ink, acc: c.acc, dark: c.dark, font: "'" + c.font + "',sans-serif" }) + ',\n' + JSON.stringify(css) + ',\n' + body + ');\n})();\n';
  fs.writeFileSync(path.join(OUT, id + '.js'), out);
  var h = crypto.createHash('md5').update(out).digest('hex').slice(0, 8);
  idx.list.push({ id: id, n: x[1], d: x[2], k: 'v4', acc: c.acc, bg: c.bg, dark: c.dark, sz: Buffer.byteLength(out), h: h, t: (old[id] && old[id].t) || today });
});
idx.folders = (idx.folders || []).filter(function (f) { return f.id !== 'v4'; });
idx.folders.unshift({ id: 'v4', n: 'الفن العربي والتصاميم الجديدة', d: 'خمس وعشرون واجهة: مشربية وصدف وكسوة ومتحف ونيون وغيرها', k: ['v4'] });
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(idx));
console.log(D.length, 'v4 interfaces');
