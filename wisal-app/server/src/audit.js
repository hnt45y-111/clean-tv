import crypto from 'node:crypto';
import { now } from './util.js';

export function makeAudit(db) {
  const log = async (actor, action, target = null, detail = null) => {
    return db.tx(async () => {
      if (db.isPg) await db.run('SELECT pg_advisory_xact_lock(7001)'); // يسلسل كتابة السلسلة
      const last = await db.get('SELECT hash FROM audit ORDER BY seq DESC LIMIT 1');
      const prev = last ? last.hash : 'GENESIS';
      const ts = now();
      const d = detail == null ? null : (typeof detail === 'string' ? detail : JSON.stringify(detail));
      const hash = crypto.createHash('sha256').update([prev, ts, actor, action, target, d].join('|')).digest('hex');
      await db.run('INSERT INTO audit(ts,actor,action,target,detail,prev_hash,hash) VALUES(?,?,?,?,?,?,?)', ts, actor, action, target, d, prev, hash);
    });
  };
  const verify = async () => {
    let prev = 'GENESIS';
    for (const r of await db.all('SELECT * FROM audit ORDER BY seq')) {
      const h = crypto.createHash('sha256').update([prev, r.ts, r.actor, r.action, r.target, r.detail].join('|')).digest('hex');
      if (r.prev_hash !== prev || r.hash !== h) return { ok: false, brokenAt: r.seq };
      prev = r.hash;
    }
    return { ok: true };
  };
  return { log, verify };
}
