// الاستعمال: ADMIN_PASSWORD=... npm run create-admin -- email "الاسم" manager|verifier|moderator
import { loadConfig } from '../src/config.js';
import { openDb } from '../src/db.js';
import { makeAudit } from '../src/audit.js';
import { hashPassword } from '../src/crypto.js';
import { uuid } from '../src/util.js';

const [email, name, role = 'manager'] = process.argv.slice(2);
const pw = process.env.ADMIN_PASSWORD;
if (!email || !name || !pw || pw.length < 12) { console.error('الاستعمال: ADMIN_PASSWORD=<12+ رمز> npm run create-admin -- email "الاسم" [manager|verifier|moderator]'); process.exit(1); }
const cfg = loadConfig();
const db = await openDb({ url: cfg.databaseUrl, dir: cfg.pgliteDir });
const id = uuid();
await db.run('INSERT INTO admins(id,email,name,pw_hash,role,created_at) VALUES(?,?,?,?,?,?)', id, email.toLowerCase(), name, await hashPassword(pw), role, Date.now());
await makeAudit(db).log('cli', 'admin.create', id, role);
console.log('تم إنشاء حساب الإدارة:', email, role);
await db.close();
