import { jparse, now, fail, str, int } from './util.js';

export const MARITAL = {
  male: ['single', 'divorced', 'separated', 'widowed', 'married'],
  female: ['single', 'divorced', 'separated', 'widowed'],
};
export const FEMALE_ACCEPT = ['only_wife', 'accept_second', 'accept_husband_second', 'no_difference'];
export const RESERVED = ['admin', 'administrator', 'wisal', 'support', 'help', 'moderator', 'root', 'system', 'staff', 'وصال', 'ادارة', 'الادارة'];
export const CURRENCIES = ['IQD', 'USD', 'SAR', 'AED', 'KWD', 'EGP', 'JOD', 'QAR', 'BHD', 'OMR', 'LBP', 'MAD', 'DZD', 'TND', 'LYD', 'SDG', 'SYP', 'YER', 'EUR'];

export const SETTINGS_SPEC = {
  showLastSeen: 'bool', showOnline: 'bool', showIncome: 'bool', verifiedOnlyMessages: 'bool', womenStartFirst: 'bool',
  appLock: 'bool', hideNotifText: 'bool', lowData: 'bool', ramadan: 'bool', readReceipts: 'bool',
  photoVisibility: ['all', 'connected', 'allowed'],
  commentDefault: ['all', 'added', 'chosen', 'none'],
  lang: ['ar', 'en'],
};

export const defaultSettings = (gender) => ({
  showLastSeen: true, showOnline: true, showIncome: false, verifiedOnlyMessages: false,
  womenStartFirst: gender === 'female', appLock: false, hideNotifText: false, lowData: false, ramadan: false,
  readReceipts: true, photoVisibility: 'all', commentDefault: 'all', lang: 'ar',
});

export function mergeSettings(cur, patch) {
  const out = { ...cur };
  for (const [k, v] of Object.entries(patch || {})) {
    const spec = SETTINGS_SPEC[k];
    if (!spec) continue;
    if (spec === 'bool') { if (typeof v !== 'boolean') fail(400, 'bad_setting', `الإعداد ${k} يجب أن يكون صح/خطأ`); out[k] = v; }
    else { if (!spec.includes(v)) fail(400, 'bad_setting', `قيمة غير صالحة للإعداد ${k}`); out[k] = v; }
  }
  return out;
}

export const ageOf = (u) => new Date().getFullYear() - u.birth_year;
export const settingsOf = (u) => ({ ...defaultSettings(u.gender), ...jparse(u.settings_json, {}) });

// يتحقق من حقول الملف الشخصي (التسجيل والتعديل)
export function validateProfile(b, gender, { partial = false } = {}) {
  const out = {};
  const has = (k) => b[k] !== undefined;
  if (!partial || has('name')) {
    out.name = str(b.name, { min: 2, max: 60, field: 'name' });
    if (out.name.split(/\s+/).length < 2) fail(400, 'bad_name', 'اكتب الاسم الكامل (اسمين على الأقل)');
  }
  if (!partial || has('age')) {
    const age = int(b.age, { min: 18, max: 90, field: 'age' });
    out.birth_year = new Date().getFullYear() - age;
  }
  if (!partial || has('marital')) {
    if (!MARITAL[gender].includes(b.marital)) fail(400, 'bad_marital', 'الحالة الاجتماعية غير صالحة');
    out.marital = b.marital;
  }
  if (out.marital !== undefined || has('children')) {
    const marital = out.marital ?? b.maritalCurrent;
    if (marital && marital !== 'single') out.children = int(b.children, { min: 0, max: 20, field: 'children' });
    else if (marital === 'single') out.children = null;
  }
  if (has('height')) out.height = int(b.height, { min: 120, max: 230, field: 'height', optional: true });
  if (has('weight')) out.weight = int(b.weight, { min: 30, max: 250, field: 'weight', optional: true });
  if (has('income')) out.income = int(b.income, { min: 0, max: 2_000_000_000, field: 'income', optional: true });
  if (has('currency')) { if (b.currency && !CURRENCIES.includes(b.currency)) fail(400, 'bad_currency', 'عملة غير مدعومة'); out.currency = b.currency || null; }
  if (has('job')) out.job = str(b.job, { max: 80, field: 'job' }) || null;
  if (has('about')) out.about = str(b.about, { max: 1200, field: 'about' }) || null;
  if (has('partnerAbout')) out.partner_about = str(b.partnerAbout, { max: 1200, field: 'partnerAbout' }) || null;
  if (has('religion')) out.religion = str(b.religion, { max: 40, field: 'religion' }) || null;
  if (has('mahr')) out.mahr = str(b.mahr, { max: 60, field: 'mahr' }) || null;
  if (has('country')) out.country = str(b.country, { max: 40, field: 'country' }) || null;
  if (has('city')) out.city = str(b.city, { max: 40, field: 'city' }) || null;
  if (has('marriage')) {
    const m = b.marriage || {};
    if (gender === 'male') out.marriage_json = JSON.stringify({ wifeNo: int(m.wifeNo, { min: 1, max: 4, field: 'wifeNo' }) });
    else {
      const a = Array.isArray(m.accept) ? [...new Set(m.accept)] : [];
      if (!a.length || a.some((x) => !FEMALE_ACCEPT.includes(x))) fail(400, 'bad_marriage', 'اختيارات الزواج غير صالحة');
      out.marriage_json = JSON.stringify({ accept: a });
    }
  }
  if (has('serious')) {
    const arr = Array.isArray(b.serious) ? b.serious : [];
    if (arr.length > 8) fail(400, 'bad_serious', 'عدد الإجابات كبير');
    out.serious_json = JSON.stringify(arr.map((x) => ({ q: int(x.q, { min: 0, max: 7, field: 'q' }), a: str(x.a, { max: 120, field: 'a' }) })));
  }
  return out;
}

export function makeProfiles(ctx) {
  const { db } = ctx;
  const connected = async (a, b) => !!(await db.get('SELECT 1 FROM conversations WHERE (user_a=? AND user_b=?) OR (user_a=? AND user_b=?)', a, b, b, a));

  async function canSeePhoto(viewerId, u, s) {
    if (viewerId === u.id) return true;
    const v = s.photoVisibility;
    if (v === 'all') return true;
    if (v === 'connected') return connected(viewerId, u.id);
    return !!(await db.get('SELECT 1 FROM photo_allow WHERE owner_id=? AND viewer_id=?', u.id, viewerId));
  }

  // عرض الملف للمستخدمين الآخرين (يحترم الخصوصية)
  async function publicView(u, viewerId) {
    const s = settingsOf(u);
    const self = viewerId === u.id;
    const seen = u.last_seen || 0;
    const photoOk = !!u.photo_blob && await canSeePhoto(viewerId, u, s);
    return {
      id: u.id, username: u.username, name: u.name, gender: u.gender, age: ageOf(u), marital: u.marital, children: u.children,
      height: u.height, weight: u.weight,
      income: (s.showIncome || self) ? u.income : null, currency: (s.showIncome || self) ? u.currency : null,
      job: u.job, about: u.about, partnerAbout: u.partner_about, marriage: jparse(u.marriage_json, null),
      religion: u.religion, mahr: u.mahr, country: u.country, city: u.city, serious: jparse(u.serious_json, []),
      level: u.level, paused: u.status === 'paused',
      photo: photoOk ? `/v1/users/${u.id}/photo` : null, photoLocked: !!u.photo_blob && !photoOk,
      online: (s.showOnline || self) ? now() - seen < 120000 : null,
      lastSeen: (s.showLastSeen || self) ? seen || null : null,
      joined: u.created_at,
    };
  }
  const publicViews = (rows, viewerId) => Promise.all(rows.map((r) => publicView(r, viewerId)));

  // العرض الكامل لصاحب الحساب
  async function selfView(u) {
    return { ...(await publicView(u, u.id)), email: ctx.cx.dec(u.email_enc), phone: u.phone_enc ? ctx.cx.dec(u.phone_enc) : null,
      emailVerified: !!u.email_verified, phoneVerified: !!u.phone_verified, status: u.status, settings: settingsOf(u) };
  }

  // عرض الإدارة: كل البيانات، ويُسجَّل الفتح في سجل التدقيق من الراوت
  async function adminView(u) {
    return { ...(await selfView(u)), createdAt: u.created_at, closedAt: u.closed_at, hold: !!u.hold,
      strikes: await db.all('SELECT kind,note,created_at FROM strikes WHERE user_id=? ORDER BY created_at DESC', u.id),
      devices: await db.all('SELECT device_hash,first_seen FROM devices WHERE user_id=?', u.id) };
  }

  return { publicView, publicViews, selfView, adminView, canSeePhoto, connected };
}
