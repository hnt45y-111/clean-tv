# nx2: واجهات الجيل الجديد (٢٠ واجهة)

`nx2.src.js` هو المصدر المقروء (ES6) للقوالب. الملف اللي يشتغل على التلفزيون هو
`CleanTV/app/src/main/assets/nx2.js` وهو نفس المصدر محوّل إلى ES5 بـ Babel (preset-env, chrome 40):

    npx babel tools/nx2/nx2.src.js --presets=@babel/preset-env --no-comments -o CleanTV/app/src/main/assets/nx2.js

التنسيق في `nx2.css`، والخطوط الإضافية (Teko, Lalezar, Aref Ruqaa, Katibeh, Baloo Bhaijaan 2, Reem Kufi, Anton) في `assets/fonts/*.woff`.
