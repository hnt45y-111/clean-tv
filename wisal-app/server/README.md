# خادم وصال (Wisal) — المرحلة 1

خادم API حقيقي لتطبيق وصال: Node.js 22 + Fastify + PostgreSQL (Supabase)، مع تشفير الحقول والملفات.
التصميم والهوية في `../../wisal-brand/` — هذا المجلد للتنفيذ فقط.

## التشغيل
```bash
npm install
npm test                      # 32 اختباراً (يستعمل PGlite = Postgres داخل Node، بلا حاجة لإنترنت)
# الإنتاج (كلاهما إلزامي):
DATABASE_URL='postgresql://postgres:<كلمة-مرور-القاعدة>@db.jmhkcikqngcgjxavdwxw.supabase.co:5432/postgres' \
WISAL_DATA_KEY=$(openssl rand -hex 32) NODE_ENV=production npm start
ADMIN_PASSWORD='كلمة-مرور-طويلة-12+' npm run create-admin -- you@example.com "الاسم" manager
npm run retention             # حذف الحسابات المغلقة بعد المدة (يعمل تلقائياً كل 6 ساعات أيضاً)
```
متغيرات: `PORT`، `WISAL_DATA_DIR`، `DATABASE_URL` (Supabase)، `WISAL_DATA_KEY` (64 hex)، `WISAL_RETENTION_DAYS` (الافتراضي 180)،
واتساب: `WHATSAPP_TOKEN`، `WHATSAPP_PHONE_ID`، `WHATSAPP_TEMPLATE` (قالب Authentication معتمد، الافتراضي `wisal_otp`)، `WHATSAPP_LANG`.
**كلمة مرور القاعدة والتوكنات لا تُكتب في الشات ولا في Git؛ تُوضع كمتغيرات بيئة على الخادم فقط.**
في التطوير يُولَّد مفتاح محلي تلقائياً؛ **في الإنتاج لا يعمل الخادم بدونه**.

## قاعدة البيانات (Supabase)
المشروع `wisal` (eu-central-1) أُنشئ ومخططه مطبَّق مع **RLS مفعّل على كل الجداول بلا أي سياسة**: لا أحد يصل لها عبر واجهة Supabase العامة (مفتاح anon)، والخادم وحده يتصل بدور postgres. لا تُنشئ سياسات ولا تستعمل مفتاح anon في التطبيق؛ كل الوصول عبر هذا الخادم.

## ما نُفّذ وكيف
| القرار | التنفيذ |
|---|---|
| كلمات المرور لا يقرؤها أحد | Argon2id مملّحة (لا استرجاع، حتى للإدارة)؛ تغييرها ينهي بقية الجلسات؛ قفل 15 دقيقة بعد 5 محاولات فاشلة |
| البريد/الهاتف/الرسائل/الملفات مشفّرة | AES-256-GCM؛ البحث بالبريد عبر فهرس أعمى HMAC؛ الصور والتسجيلات والهويات مشفّرة على القرص |
| موافقة المستخدم أولاً | التسجيل يرفض بدون موافقة على إصدار السياسة، وتُسجَّل الموافقة |
| الإدارة ترى كل الحسابات | `GET /v1/admin/users/:id` (كل البيانات عدا كلمة المرور)، وكل فتح يُسجَّل |
| المحادثات مقفلة | لا يوجد أي مسار إداري يقرؤها؛ الإدارة ترى **فقط** رسائل أرفقها المُبلِّغ بنفسه في بلاغ |
| أمر المحكمة | يُنشئه مدير، ويحتاج موافقة **مديرَين آخرَين** (لا يوافق مقدّم الطلب)، ثم نافذة **24 ساعة**، وكل تصدير مسجّل؛ الحساب «محجوز» فلا يُحذف أثناء القضية |
| سجل تدقيق | مترابط بالتجزئة (SHA-256)؛ أي تعديل يُكتشف عبر `GET /v1/admin/audit` (`chain.ok`) |
| الاحتفاظ والحذف | إغلاق الحساب → حذف نهائي (بيانات + ملفات) بعد المدة، إلا المحجوز قضائياً |
| بلاغ كاذب يُعاقَب | 3 بلاغات كاذبة = إيقاف المُبلِّغ |
| الأدوار | `manager` (الكل)، `verifier` (التوثيق)، `moderator` (البلاغات/الطعون/الإيقاف) |
| حدود الطلبات | 3/يوم للحساب الجديد، 10 للموثّق بالهوية |
| مستويات التوثيق | 1 = بريد + هاتف، 2 = هوية + سيلفي (اختياري، تراجعه الإدارة) |
| المنشورات والتعليقات | `all` / `added` (من أضافهم الكاتب) / `chosen` (قائمة) / `none`، افتراضي في الإعدادات وقابل للتغيير عند النشر وبعده |
| ميزات المحادثة | صور (مرة واحدة اختيارياً)، رسائل صوتية، رد، حذف عندي فقط، علامات القراءة، «المرأة تبدأ»، «موثّقون فقط»، تحذير طلب المال، كشف تعدد الحسابات بالجهاز |

## أهم المسارات (`/v1`)
- **الدخول**: `POST auth/register` · `auth/login` · `auth/logout` · `auth/send-code` · `auth/verify` · `auth/change-password` · `GET auth/username-available`
- **حسابي**: `GET/PATCH me` · `PATCH me/settings` · `PUT/DELETE me/photo` · `PUT/DELETE me/photo-allow/:uid` · `POST me/pause` · `POST me/close` · `POST me/redeem`
- **التعارف**: `GET discover` (فلاتر) · `GET users/:id` · `favorites` · `blocks` · `hidden` · `POST requests` · `POST requests/:id/accept|decline|cancel`
- **المحادثة**: `GET chats` · `GET/POST chats/:id/messages` · `DELETE messages/:id` · `GET messages/:id/media` · `POST chats/:id/matched`
- **المنشورات**: `GET/POST posts` · `PATCH/DELETE posts/:id` · `PUT/DELETE posts/:id/like` · `GET/POST posts/:id/comments` · `DELETE comments/:id`
- **الأمان**: `POST reports` · `POST appeals` · `POST/GET tickets` · `POST/GET verification`
- **الإدارة** (`/v1/admin/...`): `login` · `stats` · `users` · `verifications` · `reports` · `appeals` · `tickets` · `multi-device` · `codes` · `admins` · `audit` · `court` · `retention/run`

## ما لم يُنفَّذ بعد (يحتاج قراراً أو خدمة خارجية)
1. **إعداد حساب WhatsApp Business** (Meta) وقالب Authentication معتمد ليعمل إرسال رمز الهاتف فعلياً (الكود جاهز ومُختبَر بنسخة تجريبية)؛ ومزوّد بريد لرموز البريد.
2. **ربط الواجهة** (النموذج التفاعلي) بهذا الـ API، وتطبيق الجوال النهائي.
3. **الملفات المشفّرة** (صور/تسجيلات/هويات) ما زالت على قرص الخادم؛ للإنتاج تُنقل إلى Supabase Storage (خاص) أو قرص دائم مع نسخ احتياطي.
4. **الإشعارات الفورية** (WebSocket/FCM) والمحادثة اللحظية (الآن polling).
5. **كشف المحتوى المسيء للصور** وتحقق «السيلفي الحي» الآلي (الآن مراجعة بشرية).
6. **المصادقة الثنائية لحسابات الإدارة** وتدوير مفتاح التشفير (`WISAL_DATA_KEY`).
7. **مراجعة محامٍ عراقي** لنص الموافقة وسياسة الخصوصية قبل الإطلاق (إلزامي).
8. HTTPS خلف وكيل عكسي، ونسخ احتياطي مشفّر للقاعدة والملفات.
