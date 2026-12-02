# أشكال شاشة التوقف (looks)

`looks-list.src.js` (الأسماء والاختيار التلقائي، صغير ويتحمّل بصفحة الواجهة وتطبيق الموبايل) و`looks.src.js` (الأشكال نفسها، تتحمّل بشاشة التوقف بس) هم المصدر المقروء (ES6) لأشكال شاشة التوقف (٢٠ شكل للواجهات، من ١١ إلى ٣٠). الملفات اللي تشتغل على التلفزيون هي
`CleanTV/app/src/main/assets/looks-list.js` و`looks.js`، وهي نفس المصدر محوّل إلى ES5 بـ Babel (preset-env, chrome 40):

    npx babel tools/saver/looks-list.src.js --presets=@babel/preset-env --no-comments -o CleanTV/app/src/main/assets/looks-list.js
    npx babel tools/saver/looks.src.js --presets=@babel/preset-env --no-comments -o CleanTV/app/src/main/assets/looks.js

(مع `targets: { chrome: '40' }` بملف إعداد Babel.)

- التنسيق في `assets/looks.css`، وتنرسم الأشكال فوق `saver.html` بطبقة `#lk`.
- الاختيار محفوظ بـ `settings.saverLook`: `auto` (تلقائي حسب الواجهة، الافتراضي)، `custom` (شاشة التوقف القديمة المخصصة)، أو رقم من ١١ إلى ٣٠ (الأرقام المحذوفة ١–١٠ و٣١–٤٠ ترجع تلقائي).
- أشكال الواجهات (١١–٣٠): تاخذ صورة العتبة، أو شعار النادي وملعبه، أو صورة اللاعب، أو صورة الطبيعة والليل من الواجهة المختارة.
- كل البيانات حقيقية: الساعة، التاريخان، مواقيت المدينة (pray.js)، الطقس (open-meteo)، الأخبار (خلاصة شاشة التوقف)، آية الساعة والمناسبة (data.js / faith.js). أي جزء ما عنده بيانات ما يطلع.
- `saver.html?look=12&skin=sh_naj` يعرض شكل معيّن لواجهة معيّنة (تستعمله معاينة «إعدادات الواجهة»).
