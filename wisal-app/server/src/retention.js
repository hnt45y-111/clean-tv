import { DAY, now } from './util.js';

// يحذف نهائياً الحسابات المغلقة بعد انتهاء مدة الاحتفاظ، ما لم يكن عليها أمر قضائي (hold)
export async function runRetention(ctx, at = now()) {
  const { db, cx, cfg, audit } = ctx;
  const cutoff = at - cfg.retentionDays * DAY;
  const users = await db.all("SELECT id,photo_blob FROM users WHERE status='closed' AND hold=0 AND closed_at<?", cutoff);
  for (const u of users) {
    const blobs = [u.photo_blob,
      ...(await db.all('SELECT m.blob_id b FROM messages m JOIN conversations c ON c.id=m.conv_id WHERE (c.user_a=? OR c.user_b=?) AND m.blob_id IS NOT NULL', u.id, u.id)).map((r) => r.b),
      ...(await db.all('SELECT id_blob,selfie_blob FROM verifications WHERE user_id=?', u.id)).flatMap((r) => [r.id_blob, r.selfie_blob]),
      ...(await db.all('SELECT blob_id b FROM posts WHERE author_id=? AND blob_id IS NOT NULL', u.id)).map((r) => r.b)];
    blobs.forEach((b) => cx.delBlob(b));
    await db.tx(async () => {
      await db.run('DELETE FROM reports WHERE reporter_id=? OR target_id=?', u.id, u.id);
      await db.run('DELETE FROM strikes WHERE user_id=?', u.id);
      await db.run('DELETE FROM requests WHERE from_id=? OR to_id=?', u.id, u.id);
      await db.run('DELETE FROM post_allowed WHERE user_id=?', u.id);
      await db.run('DELETE FROM users WHERE id=?', u.id); // باقي الجداول تُحذف بـ CASCADE
    });
    await audit.log('system', 'retention.purge', u.id);
  }
  await db.run('DELETE FROM sessions WHERE expires_at<?', at);
  await db.run('DELETE FROM codes WHERE expires_at<?', at);
  return { purged: users.length };
}
