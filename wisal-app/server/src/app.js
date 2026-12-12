import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { makeCrypto, sha } from './crypto.js';
import { openDb } from './db.js';
import { makeAudit } from './audit.js';
import { makeProfiles } from './profile.js';
import { HttpError, now, fail } from './util.js';
import authRoutes from './routes/auth.js';
import meRoutes from './routes/me.js';
import socialRoutes from './routes/social.js';
import chatRoutes from './routes/chat.js';
import postRoutes from './routes/posts.js';
import safetyRoutes from './routes/safety.js';
import adminRoutes from './routes/admin.js';

export async function buildApp(cfg) {
  const db = openDb(cfg.dbFile);
  const cx = makeCrypto(cfg);
  const audit = makeAudit(db);
  const outbox = [];
  const mail = { outbox, send: async (to, subject, text) => { outbox.push({ to, subject, text }); if (!cfg.production) console.log(`[mail] ${subject}`); } };
  const ctx = { cfg, db, cx, audit, mail };
  ctx.profiles = makeProfiles(ctx);

  const app = Fastify({ logger: cfg.production, bodyLimit: 9 * 1024 * 1024, trustProxy: true });
  await app.register(cors, { origin: true });
  if (cfg.rateLimit) await app.register(rateLimit, { max: 240, timeWindow: '1 minute' });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof HttpError) return reply.status(err.status).send({ error: err.code, message: err.message });
    if (err.statusCode === 429) return reply.status(429).send({ error: 'rate_limited', message: 'محاولات كثيرة، حاول لاحقاً' });
    if (err.validation || (err.statusCode && err.statusCode < 500)) return reply.status(err.statusCode || 400).send({ error: 'bad_request', message: 'طلب غير صالح' });
    req.log.error(err);
    if (!cfg.production) console.error(err);
    return reply.status(500).send({ error: 'server_error', message: 'حدث خطأ في الخادم' });
  });

  const touch = (u, sessionId) => {
    if (now() - (u.last_seen || 0) > 60000) db.run('UPDATE users SET last_seen=? WHERE id=?', now(), u.id);
  };

  // مصادقة المستخدم: توكن عشوائي يُخزَّن مجزّأً فقط
  const authWith = (allowSuspended) => async (req) => {
    const h = req.headers.authorization || '';
    const tok = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!tok) fail(401, 'no_auth', 'سجّل الدخول أولاً');
    const s = db.get('SELECT * FROM sessions WHERE token_hash=?', sha(tok));
    if (!s || s.expires_at < now()) fail(401, 'bad_token', 'انتهت الجلسة');
    const u = db.get('SELECT * FROM users WHERE id=?', s.user_id);
    if (!u || u.status === 'closed') fail(401, 'closed', 'الحساب مغلق');
    if (u.status === 'suspended' && !allowSuspended) fail(403, 'suspended', 'حسابك موقوف. يمكنك تقديم طعن.');
    req.user = u; req.sessionId = s.id;
    touch(u);
  };
  app.decorate('auth', authWith(false));
  app.decorate('authAny', authWith(true));

  // مصادقة الإدارة + الصلاحيات حسب الدور
  const PERMS = {
    manager: ['*'],
    verifier: ['users.read', 'verify.review', 'tickets'],
    moderator: ['users.read', 'reports.review', 'users.moderate', 'appeals.review', 'tickets'],
  };
  app.decorate('admin', (perm) => async (req) => {
    const h = req.headers.authorization || '';
    const tok = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!tok) fail(401, 'no_auth', 'سجّل دخول الإدارة');
    const s = db.get('SELECT * FROM admin_sessions WHERE token_hash=?', sha(tok));
    if (!s || s.expires_at < now()) fail(401, 'bad_token', 'انتهت الجلسة');
    const a = db.get('SELECT * FROM admins WHERE id=? AND active=1', s.admin_id);
    if (!a) fail(401, 'bad_token', 'الحساب غير مفعّل');
    const p = PERMS[a.role];
    if (perm && !p.includes('*') && !p.includes(perm)) {
      audit.log('admin:' + a.id, 'denied', perm, req.url);
      fail(403, 'forbidden', 'لا تملك هذه الصلاحية');
    }
    req.adminUser = a;
  });

  app.get('/health', async () => ({ ok: true }));
  for (const r of [authRoutes, meRoutes, socialRoutes, chatRoutes, postRoutes, safetyRoutes, adminRoutes]) r(app, ctx);

  app.ctx = ctx;
  app.addHook('onClose', async () => db.close());
  return app;
}
