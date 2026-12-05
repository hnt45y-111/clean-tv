# مسحة · Mishha Scan

ماسح مستندات وقارئ ومحوّل PDF لأندرويد، عربي أولاً، يعمل بالكامل بدون إنترنت.

- **التقنية:** Kotlin + Jetpack Compose (أصلي). السبب: المكتبات الثقيلة (OpenCV للحواف والفلاتر، Tesseract للـOCR، PDFBox) تعمل بأداء أصلي مباشرةً بلا جسر، والحجم والذاكرة أفضل على الأجهزة المتوسطة.
- **الحد الأدنى:** Android 7 (API 24) · المعماريات: arm64-v8a و armeabi-v7a.
- **الصلاحيات:** الكاميرا، والتخزين لأندرويد 9 وأقدم فقط. البصمة صلاحية عادية بلا سؤال. لا إنترنت.

## البناء

المتطلبات: JDK 17، Android SDK 35، Gradle 8.7 أو أحدث.

```bash
cd Mishha
echo "sdk.dir=/path/to/android-sdk" > local.properties
gradle testDebugUnitTest          # الاختبارات
gradle assembleDebug              # نسخة تجريبية
gradle assembleRelease -PbuildNum=2   # نسخة موقّعة (تحتاج signing.properties)
```

ملفات OCR (`ara`/`eng` traineddata) تُنزَّل تلقائياً أول بناء إلى `app/src/main/assets/tessdata/` (غير محفوظة في git).

### التوقيع وأكواد Pro

ضع بجانب هذا الملف `signing.properties` (مستثنى من git):

```
MISHHA_KEYSTORE=/مسار/mishha-release.jks
MISHHA_STORE_PASS=...
MISHHA_KEY_ALIAS=mishha
MISHHA_KEY_PASS=...
MISHHA_CODE_SECRET=...
```

نفس القيم تُقرأ أيضاً من متغيرات البيئة. للبناء على GitHub Actions أضف أسرار المستودع:
`MISHHA_KEYSTORE_B64` (المفتاح بصيغة base64)، `MISHHA_STORE_PASS`، `MISHHA_KEY_ALIAS`، `MISHHA_KEY_PASS`، `MISHHA_CODE_SECRET`.

أكواد التفعيل (تعمل أوفلاين، تُستعمل خلال 60 يوماً من إصدارها):

```bash
python3 tools/mishha_codes.py month 10     # 10 أكواد شهرية
python3 tools/mishha_codes.py year 5
python3 tools/mishha_codes.py lifetime 1
```

> احتفظ بالمفتاح والسر في مكان آمن: بدون نفس المفتاح لا يمكن تحديث التطبيق المثبّت، وبدون نفس السر لا تعمل الأكواد.

## البنية

```
core/     الإعدادات، اللغة، الترخيص والحصة اليومية، التسمية الذكية، الملفات
data/     Room (مستندات، صفحات، مجلدات، وسوم، فهرس بحث FTS)، طابور OCR، النسخ الاحتياطي
image/    كشف الحواف وتصحيح المنظور والفلاتر (OpenCV)
ocr/      Tesseract 5 (عربي + إنجليزي)
pdf/      إنشاء/تشفير/دمج/تقسيم/ضغط/تحرير PDF، تشكيل الحروف العربية
convert/  تحليل البنية وكتّاب Word/Excel/PowerPoint وقرّاؤها
ui/       الشاشات (Compose)
```
