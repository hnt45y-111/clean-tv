import fs from 'node:fs';
import path from 'node:path';
import { AsyncLocalStorage } from 'node:async_hooks';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
pg.types.setTypeParser(20, (v) => Number(v)); // BIGINT (الأزمنة بالميلي ثانية والعدّادات) كأرقام عادية

// يحوّل ? إلى $1,$2 دون المساس بالنصوص بين علامتي اقتباس
function numberParams(sql) {
  let n = 0, out = '', q = false;
  for (const ch of sql) {
    if (ch === "'") q = !q;
    out += ch === '?' && !q ? '$' + ++n : ch;
  }
  return out;
}

// الإنتاج: PostgreSQL (Supabase) عبر DATABASE_URL. التطوير/الاختبار: PGlite (Postgres داخل Node) بنفس اللهجة.
export async function openDb({ url, dir } = {}) {
  const als = new AsyncLocalStorage();
  let exec, close, lock = Promise.resolve(), isPg = false;

  if (url) {
    isPg = true;
    const pool = new pg.Pool({ connectionString: url, max: 10, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false } });
    exec = async (sql, p) => {
      const c = als.getStore();
      const r = await (c || pool).query(sql, p);
      return { rows: r.rows, count: r.rowCount };
    };
    var begin = async (fn) => {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const r = await als.run(c, fn);
        await c.query('COMMIT');
        return r;
      } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
    };
    close = () => pool.end();
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const lite = new PGlite(dir || undefined, { parsers: { 20: (v) => Number(v) } });
    await lite.waitReady;
    // PGlite اتصال واحد: نسلسل الاستعلامات، والمعاملة تحجز القفل حتى تنتهي
    const run = (fn) => { const next = lock.then(fn, fn); lock = next.catch(() => {}); return next; };
    exec = (sql, p) => {
      const go = async () => { const r = await lite.query(sql, p); return { rows: r.rows, count: r.affectedRows ?? r.rows.length }; };
      return als.getStore() ? go() : run(go);
    };
    var begin = (fn) => run(async () => {
      await lite.query('BEGIN');
      try { const r = await als.run(true, fn); await lite.query('COMMIT'); return r; } catch (e) { await lite.query('ROLLBACK'); throw e; }
    });
    close = () => lite.close();
  }

  await exec('SELECT 1'); // تحقّق الاتصال
  for (const stmt of fs.readFileSync(path.join(here, 'schema.sql'), 'utf8').split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) await exec(stmt, []);

  const q = (sql, p) => exec(numberParams(sql), p);
  return {
    isPg,
    get: async (sql, ...p) => (await q(sql, p)).rows[0],
    all: async (sql, ...p) => (await q(sql, p)).rows,
    run: async (sql, ...p) => ({ changes: (await q(sql, p)).count }),
    tx: (fn) => (als.getStore() ? fn() : begin(fn)), // المعاملة المتداخلة تعمل ضمن الخارجية
    close,
  };
}
