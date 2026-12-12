import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../src/config.js';
import { buildApp } from '../src/app.js';
import { hashPassword } from '../src/crypto.js';
import { uuid } from '../src/util.js';

export async function mkApp(extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wisal-t-'));
  const cfg = loadConfig({ dataDir: dir, dbFile: path.join(dir, 't.db'), rateLimit: false, ...extra });
  const app = await buildApp(cfg);
  const call = async (method, url, { token, body, headers } = {}) => {
    const r = await app.inject({ method, url, payload: body, headers: { ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers } });
    let json; try { json = r.json(); } catch { json = null; }
    return { status: r.statusCode, body: json, raw: r.rawPayload, headers: r.headers };
  };
  const reg = async (over = {}) => {
    const n = Math.random().toString(36).slice(2, 8);
    const gender = over.gender || 'male';
    const r = await call('POST', '/v1/auth/register', { body: {
      consent: { accepted: true, policyVersion: cfg.policyVersion }, gender, name: gender === 'male' ? 'أحمد علي حسن' : 'فاطمة محمد كريم',
      email: `u${n}@example.com`, password: 'Passw0rdOK', age: 30, marital: 'single',
      marriage: gender === 'male' ? { wifeNo: 1 } : { accept: ['only_wife'] }, ...over } , headers: over._h });
    if (r.status !== 201) throw new Error('reg failed ' + JSON.stringify(r.body));
    return { token: r.body.token, user: r.body.user, id: r.body.user.id, email: `u${n}@example.com` };
  };
  const admin = async (role = 'manager', name = 'مدير') => {
    const email = `a${Math.random().toString(36).slice(2, 8)}@wisal.test`;
    app.ctx.db.run('INSERT INTO admins(id,email,name,pw_hash,role,created_at) VALUES(?,?,?,?,?,?)', uuid(), email, name, await hashPassword('AdminPassword123'), role, Date.now());
    const r = await call('POST', '/v1/admin/login', { body: { email, password: 'AdminPassword123' } });
    return { token: r.body.token, id: r.body.admin.id };
  };
  // محادثة جاهزة بين رجل وامرأة
  const pair = async (womenFirst = false) => {
    const m = await reg({ gender: 'male' }), w = await reg({ gender: 'female' });
    await call('PATCH', '/v1/me/settings', { token: w.token, body: { womenStartFirst: womenFirst } });
    const rq = await call('POST', '/v1/requests', { token: m.token, body: { to: w.id } });
    const ac = await call('POST', `/v1/requests/${rq.body.id}/accept`, { token: w.token });
    return { m, w, conv: ac.body.conversationId };
  };
  return { app, cfg, call, reg, admin, pair, db: app.ctx.db, cx: app.ctx.cx };
}

// صورة PNG صغيرة صالحة
export const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
