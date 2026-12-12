import { fail, need, now, str, int, uuid, DAY, jparse } from '../util.js';
import { settingsOf } from '../profile.js';

export default function (app, ctx) {
  const { db, cfg } = ctx;
  const P = ctx.profiles;
  const fresh = async (id) => db.get('SELECT * FROM users WHERE id=?', id);
  const blockedEither = async (a, b) => !!(await db.get('SELECT 1 FROM blocks WHERE (user_id=? AND target_id=?) OR (user_id=? AND target_id=?)', a, b, b, a));
  ctx.blockedEither = blockedEither;

  // ---- الاستكشاف مع الفلاتر ----
  app.get('/v1/discover', { preHandler: app.auth }, async (req) => {
    const q = req.query, me = req.user;
    const year = new Date().getFullYear();
    const where = ["u.status='active'", 'u.gender<>?', 'u.id<>?',
      'NOT EXISTS(SELECT 1 FROM blocks b WHERE (b.user_id=u.id AND b.target_id=?) OR (b.user_id=? AND b.target_id=u.id))',
      'NOT EXISTS(SELECT 1 FROM hidden h WHERE h.user_id=? AND h.target_id=u.id)'];
    const p = [me.gender, me.id, me.id, me.id, me.id];
    const add = (c, ...v) => { where.push(c); p.push(...v); };
    if (q.ageMin) add('u.birth_year<=?', year - int(q.ageMin, { min: 18, max: 90, field: 'ageMin' }));
    if (q.ageMax) add('u.birth_year>=?', year - int(q.ageMax, { min: 18, max: 90, field: 'ageMax' }));
    if (q.marital) add('u.marital=?', str(q.marital, { max: 20 }));
    if (q.country) add('u.country=?', str(q.country, { max: 40 }));
    if (q.city) add('u.city=?', str(q.city, { max: 40 }));
    if (q.minLevel) add('u.level>=?', int(q.minLevel, { min: 0, max: 2, field: 'minLevel' }));
    if (q.hasChildren === 'yes') where.push('u.children>0');
    if (q.hasChildren === 'no') where.push('(u.children IS NULL OR u.children=0)');
    if (q.minHeight) add('u.height>=?', int(q.minHeight, { min: 100, max: 250, field: 'minHeight' }));
    if (q.maxHeight) add('u.height<=?', int(q.maxHeight, { min: 100, max: 250, field: 'maxHeight' }));
    if (q.onlineOnly === '1') add('u.last_seen>?', now() - 120000);
    if (q.q) { const s = '%' + str(q.q, { max: 40 }).replace(/[%_]/g, '') + '%'; add('(u.name LIKE ? OR u.username LIKE ?)', s, s); }
    const limit = Math.min(Number(q.limit) || 20, 50), offset = Math.max(Number(q.offset) || 0, 0);
    let rows = await db.all(`SELECT u.* FROM users u WHERE ${where.join(' AND ')} ORDER BY u.last_seen DESC LIMIT ? OFFSET ?`, ...p, limit * 3, offset);
    // فلاتر على الحقول المخزّنة JSON
    if (q.wifeNo) rows = rows.filter((r) => jparse(r.marriage_json, {}).wifeNo === Number(q.wifeNo));
    if (q.accepts) rows = rows.filter((r) => (jparse(r.marriage_json, {}).accept || []).includes(q.accepts));
    // ما يخص «المتأكد من الجدية»: لا نكشف المحظورين/المخفيين، ونحترم تفضيل الرد للرسائل الموثّقة فقط في الإرسال لا العرض
    return { users: await P.publicViews(rows.slice(0, limit), me.id), nextOffset: offset + limit * 3 };
  });

  app.get('/v1/users/:id', { preHandler: app.auth }, async (req) => {
    const u = await fresh(req.params.id);
    need(u && u.status !== 'closed' && u.status !== 'suspended' && !await blockedEither(req.user.id, u.id), 404, 'not_found', 'الملف غير موجود');
    const v = await P.publicView(u, req.user.id);
    v.favorite = !!await db.get('SELECT 1 FROM favorites WHERE user_id=? AND target_id=?', req.user.id, u.id);
    return { user: v };
  });

  // ---- مفضّلة / حظر / إخفاء ----
  for (const [path, table] of [['favorites', 'favorites'], ['blocks', 'blocks']]) {
    app.get(`/v1/${path}`, { preHandler: app.auth }, async (req) => {
      const rows = await db.all(`SELECT u.* FROM ${table} f JOIN users u ON u.id=f.target_id WHERE f.user_id=? AND u.status<>'closed'`, req.user.id);
      return { users: path === 'blocks' ? rows.map((u) => ({ id: u.id, username: u.username, name: u.name })) : await P.publicViews(rows, req.user.id) };
    });
    app.put(`/v1/${path}/:id`, { preHandler: app.auth }, async (req) => {
      need(req.params.id !== req.user.id && await fresh(req.params.id), 400, 'bad_target', 'غير صالح');
      await db.run(`INSERT INTO ${table}(user_id,target_id,created_at) VALUES(?,?,?) ON CONFLICT DO NOTHING`, req.user.id, req.params.id, now());
      return { ok: true };
    });
    app.delete(`/v1/${path}/:id`, { preHandler: app.auth }, async (req) => {
      await db.run(`DELETE FROM ${table} WHERE user_id=? AND target_id=?`, req.user.id, req.params.id);
      return { ok: true };
    });
  }
  app.put('/v1/hidden/:id', { preHandler: app.auth }, async (req) => {
    await db.run('INSERT INTO hidden(user_id,target_id) VALUES(?,?) ON CONFLICT DO NOTHING', req.user.id, req.params.id);
    return { ok: true };
  });

  // ---- طلبات التعارف ----
  const reqView = async (r, meId) => {
    const other = await fresh(r.from_id === meId ? r.to_id : r.from_id);
    return { id: r.id, status: r.status, note: r.note, createdAt: r.created_at, direction: r.from_id === meId ? 'out' : 'in', user: await P.publicView(other, meId) };
  };

  app.post('/v1/requests', { preHandler: app.auth }, async (req) => {
    const me = req.user, to = await fresh(req.body?.to);
    need(to && to.id !== me.id && to.status === 'active' && to.gender !== me.gender, 404, 'not_found', 'غير متاح');
    need(!await blockedEither(me.id, to.id), 403, 'blocked', 'غير متاح');
    const ts = settingsOf(to);
    if (ts.verifiedOnlyMessages && me.level < 1) fail(403, 'verified_only', 'هذا الشخص يستقبل الطلبات من الحسابات الموثّقة فقط');
    if (await db.get('SELECT 1 FROM conversations WHERE (user_a=? AND user_b=?) OR (user_a=? AND user_b=?)', me.id, to.id, to.id, me.id)) fail(409, 'already', 'لديكما محادثة بالفعل');
    if (await db.get("SELECT 1 FROM requests WHERE from_id=? AND to_id=? AND status='pending'", me.id, to.id)) fail(409, 'pending', 'طلبك قيد الانتظار');
    // حدّ الطلبات اليومية: الحسابات الجديدة 3، والموثّقة بالهوية 10
    const newAcc = now() - me.created_at < cfg.newAccountDays * DAY;
    const lim = me.level >= 2 ? cfg.reqLimitVerified : newAcc ? cfg.reqLimitNew : cfg.reqLimitVerified;
    const used = (await db.get('SELECT COUNT(*) c FROM requests WHERE from_id=? AND created_at>?', me.id, now() - DAY)).c;
    if (used >= lim) fail(429, 'daily_limit', `وصلت للحد اليومي (${lim} طلبات). ${me.level < 2 ? 'وثّق هويتك لرفع الحد.' : ''}`);
    const id = uuid();
    await db.run('INSERT INTO requests(id,from_id,to_id,note,created_at) VALUES(?,?,?,?,?)', id, me.id, to.id, str(req.body?.note, { max: 300, field: 'note' }) || null, now());
    return { id, remainingToday: lim - used - 1 };
  });

  app.get('/v1/requests', { preHandler: app.auth }, async (req) => {
    const rows = await db.all("SELECT * FROM requests WHERE (to_id=? OR from_id=?) AND status='pending' ORDER BY created_at DESC LIMIT 100", req.user.id, req.user.id);
    const out = [];
    for (const r of rows) if (!(await blockedEither(r.from_id, r.to_id))) out.push(await reqView(r, req.user.id));
    return { requests: out };
  });

  app.post('/v1/requests/:id/:action', { preHandler: app.auth }, async (req) => {
    const r = await db.get('SELECT * FROM requests WHERE id=?', req.params.id);
    const act = req.params.action;
    need(r && r.status === 'pending', 404, 'not_found', 'الطلب غير موجود');
    if (act === 'cancel') { need(r.from_id === req.user.id, 403, 'forbidden', 'غير مسموح'); await db.run("UPDATE requests SET status='cancelled',answered_at=? WHERE id=?", now(), r.id); return { ok: true }; }
    need(r.to_id === req.user.id && ['accept', 'decline'].includes(act), 403, 'forbidden', 'غير مسموح');
    if (act === 'decline') { await db.run("UPDATE requests SET status='declined',answered_at=? WHERE id=?", now(), r.id); return { ok: true }; }
    let convId;
    await db.tx(async () => {
      await db.run("UPDATE requests SET status='accepted',answered_at=? WHERE id=?", now(), r.id);
      const [a, b] = [r.from_id, r.to_id].sort();
      convId = uuid();
      await db.run('INSERT INTO conversations(id,user_a,user_b,created_at) VALUES(?,?,?,?)', convId, a, b, now());
    });
    return { ok: true, conversationId: convId };
  });
}
