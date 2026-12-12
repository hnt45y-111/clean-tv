import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function loadConfig(over = {}) {
  const env = process.env;
  const production = (over.production ?? env.NODE_ENV === 'production');
  const dataDir = over.dataDir ?? env.WISAL_DATA_DIR ?? path.resolve('data');
  fs.mkdirSync(path.join(dataDir, 'media'), { recursive: true });

  let key = over.dataKey ?? env.WISAL_DATA_KEY;
  if (!key) {
    if (production) throw new Error('WISAL_DATA_KEY مطلوب في الإنتاج (64 رمز hex).');
    const f = path.join(dataDir, '.devkey');
    if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
    key = fs.readFileSync(f, 'utf8').trim();
  }
  if (!/^[0-9a-f]{64}$/i.test(key)) throw new Error('WISAL_DATA_KEY يجب أن يكون 64 رمز hex (32 بايت).');

  return {
    production,
    dataDir,
    dbFile: over.dbFile ?? env.WISAL_DB ?? path.join(dataDir, 'wisal.db'),
    dataKey: Buffer.from(key, 'hex'),
    port: Number(over.port ?? env.PORT ?? 8080),
    policyVersion: '1.0',
    retentionDays: Number(over.retentionDays ?? env.WISAL_RETENTION_DAYS ?? 180),
    courtWindowHours: 24,
    courtApprovalsNeeded: 2,
    rateLimit: over.rateLimit ?? true,
    reqLimitNew: 3,
    reqLimitVerified: 10,
    newAccountDays: 7,
    sessionDays: 60,
    ...over.extra,
  };
}
