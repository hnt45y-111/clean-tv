# أشكال شاشة التوقف (looks)

`looks.src.js` هو المصدر المقروء (ES6) للأشكال الأربعين. الملف اللي يشتغل على التلفزيون هو
`CleanTV/app/src/main/assets/looks.js`، وهو نفس المصدر محوّل إلى ES5 بـ Babel (preset-env, chrome 40):

    npx babel tools/saver/looks.src.js --presets=@babel/preset-env --no-comments -o CleanTV/app/src/main/assets/looks.js

(مع `targets: { chrome: '40' }` بملف إعداد Babel.)

- التنسيق في `assets/looks.css`، وتنرسم الأشكال فوق `saver.html` بطبقة `#lk`.
- الاختيار محفوظ بـ `settings.saverLook`: `auto` (تلقائي حسب الواجهة، الافتراضي)، `custom` (شاشة التوقف القديمة المخصصة)، أو رقم من ١ إلى ٤٠.
- ١–١٠ و٣١–٤٠ أشكال عامة. ١١–٣٠ أشكال الواجهات: تاخذ صورة العتبة، أو شعار النادي وملعبه، أو صورة اللاعب، أو صورة الطبيعة والليل من الواجهة المختارة.
- كل البيانات حقيقية: الساعة، التاريخان، مواقيت المدينة (pray.js)، الطقس (open-meteo)، الأخبار (خلاصة شاشة التوقف)، آية الساعة والمناسبة (data.js / faith.js). أي جزء ما عنده بيانات ما يطلع.
- `saver.html?look=12&skin=sh_naj` يعرض شكل معيّن لواجهة معيّنة (تستعمله معاينة «إعدادات الواجهة»).
