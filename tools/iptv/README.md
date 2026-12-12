# لوحة IPTV (Xtream)

- الخلفية: Supabase مشروع `massar` — جداول `iptv_*` (`schema.sql`) + دالة `iptv` (`function.ts`, `verify_jwt=false`).
- اللوحة: `panel/index.html` (صفحة واحدة، تدخل بكلمة السر).
- كلمة سر اللوحة: Supabase ← Edge Functions ← Secrets ← `IPTV_ADMIN_PASSWORD`.
- واجهة المشترك (متوافقة Xtream): `/functions/v1/iptv/player_api.php` و`/get.php?username=..&password=..&type=m3u_plus` و`/live/<user>/<pass>/<id>.m3u8` (توجيه 302 لبث القناة نفسها، لا نقل فيديو).
- «أجهزة متصلة» تقدير من عناوين IP التي طلبت بثاً آخر ٣ دقائق.
- فحص القنوات يتم من سيرفر Supabase (كوريا)؛ القنوات المحجوبة جغرافياً قد تظهر معطّلة.
- الاستيراد: زر «استيراد قنوات قنواتي» يقرأ `channels.js` و`tools/channel_logos.json` من فرع main.
