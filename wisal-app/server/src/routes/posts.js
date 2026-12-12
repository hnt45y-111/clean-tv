import { fail, need, now, str, uuid, parseMedia } from '../util.js';
import { settingsOf } from '../profile.js';

export default function (app, ctx) {
  const { db, cx } = ctx;
  const P = ctx.profiles;
  const fresh = async (id) => db.get('SELECT * FROM users WHERE id=?', id);

  // هل يحق لـ viewer التعليق على منشور؟
  async function canComment(p, viewerId) {
    if (p.author_id === viewerId) return true;
    if (await ctx.blockedEither(p.author_id, viewerId)) return false;
    if (p.comment_mode === 'all') return true;
    if (p.comment_mode === 'none') return false;
    if (p.comment_mode === 'added') return !!await db.get('SELECT 1 FROM favorites WHERE user_id=? AND target_id=?', p.author_id, viewerId);
    return !!await db.get('SELECT 1 FROM post_allowed WHERE post_id=? AND user_id=?', p.id, viewerId);
  }

  async function pview(p, me) {
    const a = await fresh(p.author_id);
    return {
      id: p.id, author: await P.publicView(a, me), body: p.body, image: p.blob_id ? `/v1/posts/${p.id}/image` : null,
      commentMode: p.comment_mode, createdAt: p.created_at,
      likes: (await db.get('SELECT COUNT(*) n FROM post_likes WHERE post_id=?', p.id)).n,
      liked: !!await db.get('SELECT 1 FROM post_likes WHERE post_id=? AND user_id=?', p.id, me),
      comments: (await db.get('SELECT COUNT(*) n FROM comments WHERE post_id=?', p.id)).n,
      canComment: await canComment(p, me),
      allowed: p.author_id === me && p.comment_mode === 'chosen' ? (await db.all('SELECT user_id FROM post_allowed WHERE post_id=?', p.id)).map((r) => r.user_id) : undefined,
    };
  }
  const getPost = async (id, me) => {
    const p = await db.get('SELECT * FROM posts WHERE id=? AND deleted=0', id);
    need(p && !await ctx.blockedEither(p.author_id, me), 404, 'not_found', 'المنشور غير موجود');
    const a = await fresh(p.author_id);
    need(a && a.status === 'active' || p.author_id === me, 404, 'not_found', 'المنشور غير موجود');
    return p;
  };

  app.get('/v1/posts', { preHandler: app.auth }, async (req) => {
    const me = req.user;
    const rows = await db.all(`SELECT p.* FROM posts p JOIN users u ON u.id=p.author_id
      WHERE p.deleted=0 AND u.status='active' AND p.created_at<?
      AND NOT EXISTS(SELECT 1 FROM blocks b WHERE (b.user_id=p.author_id AND b.target_id=?) OR (b.user_id=? AND b.target_id=p.author_id))
      ORDER BY p.created_at DESC LIMIT ?`, Number(req.query.before) || now() + 1, me.id, me.id, Math.min(Number(req.query.limit) || 20, 50));
    return { posts: await Promise.all(rows.map((p) => pview(p, me.id))) };
  });

  app.post('/v1/posts', { preHandler: app.auth }, async (req) => {
    const b = req.body || {}, me = req.user;
    const body = str(b.body, { max: 2000, field: 'body' });
    need(body || b.image, 400, 'empty', 'اكتب نصاً أو أضف صورة');
    const mode = b.commentMode || settingsOf(me).commentDefault;
    need(['all', 'added', 'chosen', 'none'].includes(mode), 400, 'bad_mode', 'خيار التعليقات غير صالح');
    let blob = null;
    if (b.image) { const { buf, mime } = parseMedia(b.image, 'image'); blob = cx.putBlob(buf, mime); }
    const id = uuid();
    await db.tx(async () => {
      await db.run('INSERT INTO posts(id,author_id,body,blob_id,comment_mode,created_at) VALUES(?,?,?,?,?,?)', id, me.id, body || null, blob, mode, now());
      if (mode === 'chosen') for (const uid of (Array.isArray(b.allowed) ? b.allowed.slice(0, 200) : [])) if (await fresh(uid)) await db.run('INSERT INTO post_allowed(post_id,user_id) VALUES(?,?) ON CONFLICT DO NOTHING', id, uid);
    });
    return { post: await pview(await db.get('SELECT * FROM posts WHERE id=?', id), me.id) };
  });

  // الكاتب يغيّر خيار التعليقات لاحقاً
  app.patch('/v1/posts/:id', { preHandler: app.auth }, async (req) => {
    const p = await getPost(req.params.id, req.user.id);
    need(p.author_id === req.user.id, 403, 'forbidden', 'غير مسموح');
    const mode = req.body?.commentMode;
    need(['all', 'added', 'chosen', 'none'].includes(mode), 400, 'bad_mode', 'خيار غير صالح');
    await db.tx(async () => {
      await db.run('UPDATE posts SET comment_mode=? WHERE id=?', mode, p.id);
      if (Array.isArray(req.body.allowed)) {
        await db.run('DELETE FROM post_allowed WHERE post_id=?', p.id);
        for (const uid of req.body.allowed.slice(0, 200)) if (await fresh(uid)) await db.run('INSERT INTO post_allowed(post_id,user_id) VALUES(?,?) ON CONFLICT DO NOTHING', p.id, uid);
      }
    });
    return { post: await pview(await db.get('SELECT * FROM posts WHERE id=?', p.id), req.user.id) };
  });

  app.delete('/v1/posts/:id', { preHandler: app.auth }, async (req) => {
    const p = await getPost(req.params.id, req.user.id);
    need(p.author_id === req.user.id, 403, 'forbidden', 'غير مسموح');
    await db.run('UPDATE posts SET deleted=1 WHERE id=?', p.id);
    return { ok: true };
  });

  app.get('/v1/posts/:id/image', { preHandler: app.auth }, async (req, reply) => {
    const p = await getPost(req.params.id, req.user.id);
    const buf = p.blob_id && cx.getBlob(p.blob_id);
    need(buf, 404, 'not_found', 'غير موجود');
    reply.header('x-content-type-options', 'nosniff');
    return reply.type(buf[0] === 0xff ? 'image/jpeg' : buf[0] === 0x89 ? 'image/png' : 'image/webp').send(buf);
  });

  app.put('/v1/posts/:id/like', { preHandler: app.auth }, async (req) => {
    const p = await getPost(req.params.id, req.user.id);
    await db.run('INSERT INTO post_likes(post_id,user_id) VALUES(?,?) ON CONFLICT DO NOTHING', p.id, req.user.id);
    return { ok: true };
  });
  app.delete('/v1/posts/:id/like', { preHandler: app.auth }, async (req) => {
    await db.run('DELETE FROM post_likes WHERE post_id=? AND user_id=?', req.params.id, req.user.id);
    return { ok: true };
  });

  app.get('/v1/posts/:id/comments', { preHandler: app.auth }, async (req) => {
    const p = await getPost(req.params.id, req.user.id);
    const rows = await db.all('SELECT * FROM comments WHERE post_id=? ORDER BY created_at LIMIT 200', p.id);
    const out = [];
    for (const c of rows) {
      if (await ctx.blockedEither(c.user_id, req.user.id)) continue;
      out.push({ id: c.id, body: c.body, createdAt: c.created_at, user: await P.publicView(await fresh(c.user_id), req.user.id),
        canDelete: c.user_id === req.user.id || p.author_id === req.user.id });
    }
    return { comments: out };
  });
  app.post('/v1/posts/:id/comments', { preHandler: app.auth }, async (req) => {
    const p = await getPost(req.params.id, req.user.id);
    need(await canComment(p, req.user.id), 403, 'comments_closed', 'صاحب المنشور لم يسمح لك بالتعليق');
    const id = uuid();
    await db.run('INSERT INTO comments(id,post_id,user_id,body,created_at) VALUES(?,?,?,?,?)', id, p.id, req.user.id, str(req.body?.body, { min: 1, max: 600, field: 'body' }), now());
    return { id };
  });
  // صاحب المنشور أو كاتب التعليق يحذفه
  app.delete('/v1/comments/:id', { preHandler: app.auth }, async (req) => {
    const c = await db.get('SELECT c.*, p.author_id pa FROM comments c JOIN posts p ON p.id=c.post_id WHERE c.id=?', req.params.id);
    need(c, 404, 'not_found', 'غير موجود');
    need(c.user_id === req.user.id || c.pa === req.user.id, 403, 'forbidden', 'غير مسموح');
    await db.run('DELETE FROM comments WHERE id=?', c.id);
    return { ok: true };
  });
}
