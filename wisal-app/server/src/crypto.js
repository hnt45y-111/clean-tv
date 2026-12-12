import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { hash as argonHash, verify as argonVerify } from '@node-rs/argon2';

// تشفير الحقول الحساسة AES-256-GCM. الصيغة: v1.<iv|tag|ct بـ base64url>
export function makeCrypto(cfg) {
  const key = cfg.dataKey;
  const idxKey = Buffer.from(crypto.hkdfSync('sha256', key, Buffer.alloc(0), 'wisal-blind-index', 32));

  const encBuf = (buf) => {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', key, iv);
    const ct = Buffer.concat([c.update(buf), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), ct]);
  };
  const decBuf = (raw) => {
    const d = crypto.createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]);
  };

  return {
    enc: (s) => (s == null ? null : 'v1.' + encBuf(Buffer.from(String(s), 'utf8')).toString('base64url')),
    dec: (s) => (s == null ? null : decBuf(Buffer.from(String(s).slice(3), 'base64url')).toString('utf8')),
    // فهرس أعمى: للبحث بالبريد دون تخزينه مقروءاً
    blind: (s) => crypto.createHmac('sha256', idxKey).update(String(s).trim().toLowerCase()).digest('hex'),
    // الملفات (صور، رسائل صوتية، وثائق) مشفّرة على القرص
    putBlob(buf, mime) {
      const id = crypto.randomUUID();
      fs.writeFileSync(path.join(cfg.dataDir, 'media', id), encBuf(buf), { mode: 0o600 });
      return id;
    },
    getBlob(id) {
      if (!/^[0-9a-f-]{36}$/.test(id)) return null;
      const f = path.join(cfg.dataDir, 'media', id);
      return fs.existsSync(f) ? decBuf(fs.readFileSync(f)) : null;
    },
    delBlob(id) {
      if (!id || !/^[0-9a-f-]{36}$/.test(id)) return;
      fs.rmSync(path.join(cfg.dataDir, 'media', id), { force: true });
    },
  };
}

// كلمات المرور: Argon2id مملّحة، لا يمكن استرجاعها لأي أحد
export const hashPassword = (pw) => argonHash(pw, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
export const checkPassword = (h, pw) => argonVerify(h, pw).catch(() => false);

export const newToken = () => crypto.randomBytes(32).toString('base64url');
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const uuid = () => crypto.randomUUID();
export const code6 = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');
export const redeemCode = () => 'WSL-' + [0, 1, 2].map(() => crypto.randomBytes(2).toString('hex').toUpperCase()).join('-');
