import crypto from 'node:crypto';
export const uuid = () => crypto.randomUUID();
export class HttpError extends Error {
  constructor(status, code, msg) { super(msg || code); this.status = status; this.code = code; }
}
export const fail = (status, code, msg) => { throw new HttpError(status, code, msg); };
export const now = () => Date.now();
export const DAY = 86400000;

export function need(cond, status, code, msg) { if (!cond) fail(status, code, msg); }

export function str(v, { min = 0, max = 500, field = 'field' } = {}) {
  if (v == null) v = '';
  if (typeof v !== 'string') fail(400, 'bad_' + field, 'قيمة غير صالحة');
  v = v.trim().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  if (v.length < min || v.length > max) fail(400, 'bad_' + field, `الحقل (${field}) يجب أن يكون بين ${min} و${max} حرفاً`);
  return v;
}
export function int(v, { min, max, field = 'field', optional = false } = {}) {
  if (v == null || v === '') { if (optional) return null; fail(400, 'bad_' + field, 'قيمة مطلوبة'); }
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) fail(400, 'bad_' + field, `القيمة (${field}) خارج المدى`);
  return n;
}

const MIME = { 'image/jpeg': [0xff, 0xd8], 'image/png': [0x89, 0x50], 'image/webp': [0x52, 0x49] };
const AUDIO = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac'];

// يقبل data URL فقط، مع حد للحجم وفحص الرؤوس
export function parseMedia(dataUrl, kind /* image|audio */) {
  const m = /^data:([a-z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!m) fail(400, 'bad_media', 'ملف غير صالح');
  const mime = m[1].split(';')[0];
  const buf = Buffer.from(m[2], 'base64');
  if (kind === 'image') {
    const sig = MIME[mime];
    if (!sig || buf[0] !== sig[0] || buf[1] !== sig[1]) fail(400, 'bad_media', 'نوع الصورة غير مدعوم (JPG/PNG/WebP)');
    if (buf.length > 5 * 1024 * 1024) fail(413, 'too_big', 'الصورة أكبر من 5 ميغابايت');
  } else {
    if (!AUDIO.includes(mime)) fail(400, 'bad_media', 'نوع الصوت غير مدعوم');
    if (buf.length > 2 * 1024 * 1024) fail(413, 'too_big', 'التسجيل كبير');
  }
  return { buf, mime };
}

export const jparse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
