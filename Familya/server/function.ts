// Familya server. One function with its own accounts: a supervisor signs in with e-mail + password, a child's phone
// is paired with a short code. Every phone gets a random token and only its hash is stored. Tables: schema.sql.
// POST /familya/<action> with a JSON body. Errors come back as { error: code }; the apps turn the code into words.
import postgres from "npm:postgres@3.4.7";

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;
type Sql = postgres.Sql | postgres.TransactionSql;
const env = (k: string) => Deno.env.get(k) ?? "";
// one connection per instance: inside sql.begin only the transaction may be used
const sql = postgres(env("SUPABASE_DB_URL"), { max: 1, idle_timeout: 30, connect_timeout: 10, prepare: false, onnotice: () => {} });

class Fail extends Error {
  constructor(readonly code: string, readonly status = 400) {
    super(code);
  }
}
const reply = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });

// ---- small tools --------------------------------------------------------------------------------
const bytes = (s: string) => new TextEncoder().encode(s);
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
async function sha(s: string) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");
}
// Arabic digits are read as 0-9, so a code or a password works from any keyboard
const digits = (s: string) => s.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (c) => String(c.charCodeAt(0) & 15));
function text(v: unknown, max: number, min = 1): string {
  const s = typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim() : "";
  if (s.length < min) throw new Fail("missing");
  return s.slice(0, max);
}
const optional = (v: unknown, max: number) => text(v, max, 0) || null;
const int = (v: unknown, lo: number, hi: number): number => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) throw new Fail("invalid");
  return v;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const uuid = (v: unknown): string => {
  if (typeof v !== "string" || !UUID.test(v)) throw new Fail("invalid");
  return v;
};
const PKG = /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$/;
const isPkg = (v: unknown): v is string => typeof v === "string" && v.length <= 200 && PKG.test(v);
const pkg = (v: unknown): string => {
  if (!isPkg(v)) throw new Fail("invalid");
  return v;
};
const list = (v: unknown, max: number): Row[] => (Array.isArray(v) ? v.slice(0, max).filter((x) => x && typeof x === "object") : []);
const email = (v: unknown): string => {
  const s = digits(text(v, 200)).toLowerCase();
  if (s.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) throw new Fail("email");
  return s;
};
const password = (v: unknown): string => {
  if (typeof v !== "string" || v.length < 8 || v.length > 100) throw new Fail("password");
  return digits(v.normalize("NFC"));
};
const zone = (v: unknown): string => {
  try {
    return new Intl.DateTimeFormat("en", { timeZone: text(v, 60) }).resolvedOptions().timeZone;
  } catch {
    throw new Fail("invalid");
  }
};

// ---- passwords and codes ------------------------------------------------------------------------
const ROUNDS = 210_000;
async function derive(pass: string, salt: Uint8Array<ArrayBuffer>, rounds: number) {
  const k = await crypto.subtle.importKey("raw", bytes(pass), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-512", salt, iterations: rounds }, k, 256));
}
async function hashPass(pass: string) {
  const salt = random(16);
  return `${ROUNDS}$${b64(salt)}$${b64(await derive(pass, salt, ROUNDS))}`;
}
async function checkPass(pass: string, stored: string) {
  const [r, salt, want] = stored.split("$");
  const a = await derive(pass, unb64(salt), Number(r)), b = unb64(want);
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
// 12 letters and digits without the ones that look alike (I L O 0 1)
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function newRecovery() {
  let s = "";
  while (s.length < 12) for (const b of random(16)) if (b < 248 && s.length < 12) s += LETTERS[b % 31];
  return s.replace(/(.{4})(?=.)/g, "$1-");
}
const recoveryHash = (v: unknown) => sha("recovery:" + digits(typeof v === "string" ? v : "").toUpperCase().replace(/[^A-Z0-9]/g, ""));
async function newCode(t: Sql, kind: "child" | "admin", family: string, child: string | null, minutes: number) {
  await t`delete from familya_codes where family_id = ${family} and kind = ${kind} and child_id is not distinct from ${child}::uuid`;
  for (;;) {
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e8).padStart(8, "0");
    const r = await t`insert into familya_codes (code_hash, family_id, kind, child_id, expires_at)
      values (${await sha("code:" + code)}, ${family}, ${kind}, ${child}, now() + make_interval(mins => ${minutes}))
      on conflict do nothing returning (extract(epoch from expires_at) * 1000)::float8 as until`;
    if (r.length) return { code, until: r[0].until };
  }
}
async function useCode(t: Sql, kind: "child" | "admin", v: unknown) {
  const code = digits(typeof v === "string" ? v : "").replace(/\D/g, "");
  const [c] = await t`delete from familya_codes where code_hash = ${await sha("code:" + code)} and kind = ${kind} and expires_at > now() returning family_id, child_id`;
  return c;
}

// ---- slowing down guesses -----------------------------------------------------------------------
type Try = [who: string, max: number];
async function guard(tries: Try[]) {
  for (const [w, max] of tries) {
    const [r] = await sql`select count(*)::int as n from familya_tries where who = ${await sha(w)} and at > now() - interval '15 minutes'`;
    if (r.n >= max) throw new Fail("slow", 429);
  }
}
const missed = async (tries: Try[]) => {
  for (const [w] of tries) await sql`insert into familya_tries (who) values (${await sha(w)})`;
};
/** The password once more, before something that only its owner may do. */
async function proof(me: Row, pass: unknown) {
  const tries: Try[] = [["pass:" + me.id, 10]];
  await guard(tries);
  if (await checkPass(digits(String(pass ?? "").normalize("NFC")), me.pass_hash)) return;
  await missed(tries);
  throw new Fail("wrong", 403);
}

// ---- phones -------------------------------------------------------------------------------------
type Phone = { model: string | null; android: string | null; app: string | null };
const pushName = (v: unknown): string | null => (typeof v === "string" && /^[\w:.-]{20,500}$/.test(v) ? v : null);
const phone = (v: unknown): Phone => {
  const d = (v && typeof v === "object" ? v : {}) as Row;
  return { model: optional(d.model, 60), android: optional(d.android, 20), app: optional(d.app, 20) };
};
async function newPhone(t: Sql, family: string, who: { admin?: string; child?: string }, d: Phone) {
  const token = b64(random(32));
  await t`insert into familya_devices (family_id, admin_id, child_id, token_hash, topic, model, android, app)
    values (${family}, ${who.admin ?? null}, ${who.child ?? null}, ${await sha(token)}, ${"familya-" + b64(random(24))}, ${d.model}, ${d.android}, ${d.app})`;
  // a supervisor may use ten phones; the one not used for the longest time is signed out
  if (who.admin) await t`delete from familya_devices where id in (select id from familya_devices where admin_id = ${who.admin} order by created_at desc offset 10)`;
  return token;
}
async function admin(req: Request): Promise<Row> {
  const [r] = await sql`with d as (update familya_devices set last_seen = now() where token_hash = ${await sha(req.headers.get("x-token") ?? "")} and admin_id is not null returning *)
    select d.id as device, d.topic, d.family_id, a.id, a.name, a.email, a.owner, a.pass_hash from d join familya_admins a on a.id = d.admin_id`;
  if (!r) throw new Fail("signin", 401);
  return r;
}
async function child(req: Request): Promise<Row> {
  const [r] = await sql`with d as (update familya_devices set last_seen = now() where token_hash = ${await sha(req.headers.get("x-token") ?? "")} and child_id is not null returning *)
    select d.id as device, d.topic, d.family_id, d.child_id as id, c.name, c.policy from d join familya_children c on c.id = d.child_id`;
  if (!r) throw new Fail("gone", 401);
  return r;
}
async function mine(t: Sql, me: Row, v: unknown): Promise<Row> {
  const [c] = await t`select * from familya_children where id = ${uuid(v)} and family_id = ${me.family_id}`;
  if (!c) throw new Fail("missing", 404);
  return c;
}

// ---- instant delivery ----------------------------------------------------------------------------
// A phone keeps a socket open on its own unguessable topic. An empty message says "ask now". A child's phone gets its new state right away,
// sealed with the child's secret, so it needs no trip of its own; an older app does not look into the message and asks.
const KEY = env("SUPABASE_ANON_KEY");
async function seal(secret: string, kind: string, words: string) {
  const k = await crypto.subtle.importKey("raw", unb64(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64(new Uint8Array(await crypto.subtle.sign("HMAC", k, bytes(`${kind}|${words}`))));
}
async function wake(phones: Row[], payload: Row = {}) {
  if (!phones.length) return;
  const r = await fetch(`${env("SUPABASE_URL")}/realtime/v1/api/broadcast`, {
    method: "POST",
    headers: { apikey: KEY, authorization: `Bearer ${KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ messages: phones.map((p) => ({ topic: p.topic, event: "wake", payload })) }),
    signal: AbortSignal.timeout(5000),
  });
  await r.body?.cancel();
  if (!r.ok) console.error("wake", r.status);
}
/** [order]: the lock was closed or opened. This small message reaches a sleeping phone too. */
async function wakeChild(id: string, order: Row | null = null) {
  const [d] = await sql`select d.topic, d.push, d.child_id as id, c.secret from familya_devices d join familya_children c on c.id = d.child_id where d.child_id = ${id}`;
  if (!d) return;
  const sealed = order && { ...order, sig: await seal(d.secret, "lock", `${id}|${order.on ? 1 : 0}|${order.at}|${order.by}`) };
  await Promise.all([
    push([d], sealed ? { order: JSON.stringify(sealed) } : { wake: "1" }),
    childState(d).then(async ({ secret: _s, live: _l, ...rest }) => {
      const state = JSON.stringify(rest);
      await wake([d], { state, sig: await seal(d.secret, "state", state) });
    }),
  ]);
}
/** [loud]: it is worth a sound, so it goes to sleeping phones as well. */
async function wakeAdmins(family: string, except: string | null = null, loud = false) {
  const phones = await sql`select topic, push from familya_devices where family_id = ${family} and admin_id is not null and id is distinct from ${except}::uuid`;
  await Promise.all([wake(phones), loud && push(phones, { wake: "1" })]);
}

// ---- Firebase: wakes a phone that sleeps. It is used once the two secrets are there; everything works without them, only later -----------
// FAMILYA_FCM: the key file of the service account. FAMILYA_FIREBASE: google-services.json with both apps
function secretFile(name: string): Row | null {
  try {
    return JSON.parse(env(name) || "null");
  } catch {
    console.error(name, "is not a JSON file");
    return null;
  }
}
const account = secretFile("FAMILYA_FCM"), services = secretFile("FAMILYA_FIREBASE");
/** What an app needs to know to receive messages, or null. */
function firebase(app: "com.familya.app" | "com.familya.kids"): Row | null {
  const c = account && services?.client?.find((x: Row) => x.client_info?.android_client_info?.package_name === app);
  const key = c?.api_key?.[0]?.current_key, info = services?.project_info;
  return key && info?.project_number ? { app: c.client_info.mobilesdk_app_id, key, project: info.project_id, sender: String(info.project_number) } : null;
}
let pass: { token: string; until: number } | null = null;
async function google(): Promise<string> {
  if (pass && pass.until > Date.now()) return pass.token;
  const a = account!, now = Math.floor(Date.now() / 1000), part = (o: Row) => b64(bytes(JSON.stringify(o)));
  const head = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: a.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: a.token_uri, iat: now, exp: now + 3600 })}`;
  const key = await crypto.subtle.importKey("pkcs8", unb64(a.private_key.replace(/-----[^-]+-----|\s/g, "")), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const jwt = `${head}.${b64(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, bytes(head))))}`;
  const r = await fetch(a.token_uri, { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }), signal: AbortSignal.timeout(8000) });
  const t = await r.json();
  if (!r.ok) throw new Error(`google ${r.status} ${t.error}`);
  pass = { token: t.access_token, until: Date.now() + (t.expires_in - 120) * 1000 };
  return pass.token;
}
async function push(phones: Row[], data: Record<string, string>) {
  const to = phones.filter((p) => p.push);
  if (!account || !to.length) return;
  const token = await google();
  await Promise.all(to.map(async (p) => {
    const r = await fetch(`${env("FCM_URL") || "https://fcm.googleapis.com"}/v1/projects/${account.project_id}/messages:send`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      // whatever is an hour old is known to the phone from its own rounds
      body: JSON.stringify({ message: { fid: p.push, data, android: { priority: "HIGH", ttl: "3600s", collapse_key: "familya" } } }),
      signal: AbortSignal.timeout(8000),
    });
    if (r.ok) return await r.body?.cancel();
    const e = await r.text();
    // the app was removed or has a new name for itself
    if (r.status === 404 || /UNREGISTERED/.test(e)) await sql`update familya_devices set push = null where push = ${p.push}`;
    else console.error("push", r.status, e.slice(0, 200));
  }));
}
// runs after the answer has been sent
function after(...jobs: Promise<unknown>[]) {
  const all = Promise.all(jobs).catch((e) => console.error("after", e?.message));
  // deno-lint-ignore no-explicit-any
  (globalThis as any).EdgeRuntime?.waitUntil(all);
}

// ---- rules of a child ---------------------------------------------------------------------------
// days: 0 = Sunday … 6 = Saturday. Times are minutes from midnight in the family's time zone.
const START = {
  limit: { on: true, min: [120, 120, 120, 120, 120, 180, 180] },
  sleep: { on: true, days: [[1290, 420], [1290, 420], [1290, 420], [1290, 420], [1350, 480], [1350, 480], [1290, 420]] },
  study: { on: false, from: 960, to: 1080, days: [0, 1, 2, 3, 4] },
  approve: true,
  web: { on: true, safe: true, yt: true, block: [], allow: [] },
  place: { on: true, every: 30 },
  guard: true,
};
/** Apps whose endless short videos can be closed. */
const SHORTS = ["yt"];
const flag = (v: unknown): boolean => {
  if (typeof v !== "boolean") throw new Fail("invalid");
  return v;
};
const time = (v: unknown) => int(v, 0, 1439);
const DOMAIN = /^(?=.{3,120}$)([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z0-9-]{2,63}$/;
const domains = (v: unknown): string[] => {
  if (!Array.isArray(v) || v.length > 200) throw new Fail("invalid");
  return [...new Set(v.map((d) => {
    if (typeof d !== "string" || !DOMAIN.test(d)) throw new Fail("invalid");
    return d;
  }))];
};
function rules(v: unknown): Row {
  try {
    const p = v as Row;
    if (p.limit.min.length !== 7 || p.sleep.days.length !== 7) throw new Fail("invalid");
    return {
      limit: { on: flag(p.limit.on), min: p.limit.min.map((m: unknown) => int(m, 0, 1440)) },
      sleep: { on: flag(p.sleep.on), days: p.sleep.days.map((d: unknown) => (d === null ? null : [time((d as unknown[])[0]), time((d as unknown[])[1])])) },
      study: { on: flag(p.study.on), from: time(p.study.from), to: time(p.study.to), days: [...new Set((p.study.days as unknown[]).map((d) => int(d, 0, 6)))].sort() },
      approve: flag(p.approve),
      web: { on: flag(p.web.on), safe: flag(p.web.safe), yt: flag(p.web.yt), block: domains(p.web.block), allow: domains(p.web.allow) },
      place: { on: flag(p.place.on), every: int(p.place.every, 15, 120) },
      guard: flag(p.guard),
      // apps before 1.1 do not know this one
      shorts: p.shorts === undefined ? [] : SHORTS.filter((x) => p.shorts.includes(x)),
    };
  } catch (e) {
    throw e instanceof Fail ? e : new Fail("invalid");
  }
}

// ---- what each app receives ---------------------------------------------------------------------
const event = (t: Sql, family: string, who: string | null, kind: string, data: Row = {}) => t`insert into familya_events (family_id, child_id, kind, data) values (${family}, ${who}, ${kind}, ${t.json(data)})`;
const live = (topic: string) => ({ url: env("SUPABASE_URL").replace(/^http/, "ws") + "/realtime/v1/websocket", key: KEY, topic });

// new versions of the apps lie in a closed bucket; a phone of a family gets a link that works for an hour
let known: { at: number; value: Row } | null = null;
async function releases(): Promise<Row> {
  if (!known?.value.app || Date.now() - known.at > 60_000) known = { at: Date.now(), value: (await sql`select value from familya_settings where key = 'release'`)[0]?.value ?? {} };
  return known.value;
}
const version = (r: Row | undefined) => (r ? { code: r.code, name: r.name } : null);
async function storage(path: string, body: Row, more: Record<string, string> = {}): Promise<Row> {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(`${env("SUPABASE_URL")}/storage/v1/${path}`, { method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json", ...more }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`storage ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
async function download(app: "app" | "kids") {
  const r = (await releases())[app];
  if (!r) throw new Fail("missing", 404);
  const { signedURL } = await storage(`object/sign/familya/${r.file}`, { expiresIn: 3600 });
  return { ...version(r), size: r.size, sha: r.sha, url: `${env("SUPABASE_URL")}/storage/v1${signedURL}` };
}

async function adminState(me: Row, since = 0) {
  const f = me.family_id;
  const [family, admins, children, requests, events, last, news] = await Promise.all([
    sql`select tz, (extract(epoch from now()) * 1000)::float8 as now from familya_families where id = ${f}`,
    sql`select id, name, email, owner from familya_admins where family_id = ${f} order by created_at`,
    sql`select c.id, c.name, c.gender, c.policy, c.lock, c.want, c.secret, c.status, (extract(epoch from c.status_at) * 1000)::float8 as "statusAt",
        case when d.id is null then null else jsonb_build_object('model', d.model, 'android', d.android, 'app', d.app, 'topic', d.topic, 'since', (extract(epoch from d.created_at) * 1000)::float8, 'seen', (extract(epoch from d.last_seen) * 1000)::float8) end as phone,
        (select jsonb_build_object('at', (extract(epoch from p.at) * 1000)::float8, 'lat', p.lat, 'lon', p.lon, 'acc', p.acc) from familya_places p where p.child_id = c.id order by p.at desc limit 1) as place,
        coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'min', g.minutes, 'at', (extract(epoch from g.at) * 1000)::float8) order by g.at) from familya_grants g where g.child_id = c.id and g.at > now() - interval '2 days'), '[]') as grants
      from familya_children c left join familya_devices d on d.child_id = c.id where c.family_id = ${f} order by c.created_at`,
    sql`select r.id, r.child_id as child, r.kind, r.minutes as min, r.pkg, r.label, r.note, (extract(epoch from r.created_at) * 1000)::float8 as at,
        (select a.mode = 'wait' from familya_apps a where a.child_id = r.child_id and a.pkg = r.pkg) as fresh
      from familya_requests r where r.family_id = ${f} and r.state = 'wait' order by r.created_at desc limit 50`,
    sql`select id::float8 as id, child_id as child, (extract(epoch from at) * 1000)::float8 as at, kind, data from familya_events where family_id = ${f} and id > ${since} order by id desc limit 60`,
    sql`select coalesce(max(id), 0)::float8 as id from familya_events where family_id = ${f}`,
    releases(),
  ]);
  return {
    now: family[0].now, tz: family[0].tz, me: { id: me.id, name: me.name, email: me.email, owner: me.owner }, admins, children, requests, events, last: last[0].id, live: live(me.topic),
    push: firebase("com.familya.app"), release: { app: version(news.app), kids: version(news.kids) },
  };
}
async function childState(me: Row) {
  const [[c], apps, grants, requests, news] = await Promise.all([
    sql`select (extract(epoch from now()) * 1000)::float8 as now, c.name, c.gender, c.policy, c.lock, c.want, c.secret, f.tz, to_char(now() at time zone f.tz, 'YYYY-MM-DD') as day,
        coalesce((select u.sec from familya_usage u where u.child_id = c.id and u.pkg = '' and u.day = (now() at time zone f.tz)::date), 0) as used
      from familya_children c join familya_families f on f.id = c.family_id where c.id = ${me.id}`,
    sql`select pkg, mode, study from familya_apps where child_id = ${me.id} and (mode <> 'ok' or study)`,
    sql`select id, minutes as min, (extract(epoch from at) * 1000)::float8 as at from familya_grants where child_id = ${me.id} and at > now() - interval '2 days' order by at`,
    sql`select id, kind, minutes as min, pkg, label, state, answer_min as got, (extract(epoch from created_at) * 1000)::float8 as at, (extract(epoch from answered_at) * 1000)::float8 as answered
      from familya_requests where child_id = ${me.id} and created_at > now() - interval '1 day' order by created_at desc limit 20`,
    releases(),
  ]);
  const pick = (m: string) => apps.filter((a) => a.mode === m).map((a) => a.pkg);
  return {
    now: c.now, id: me.id, name: c.name, gender: c.gender, tz: c.tz, policy: c.policy, lock: c.lock, want: c.want, secret: c.secret, day: c.day, used: c.used,
    apps: { no: pick("no"), wait: pick("wait"), always: pick("always"), study: apps.filter((a) => a.study).map((a) => a.pkg) }, grants, requests, live: live(me.topic),
    push: firebase("com.familya.kids"), release: version(news.kids),
  };
}

// ---- actions anyone can call --------------------------------------------------------------------
type Handler = (req: Request, b: Row, ip: string) => Promise<unknown>;
const MAX_CHILDREN = 12, MAX_ADMINS = 5;

const open: Record<string, Handler> = {
  async signup(_req, b, ip) {
    const mail = email(b.email), pass = password(b.password), name = text(b.name, 30), tz = zone(b.tz ?? "Asia/Baghdad"), recovery = newRecovery();
    const tries: Try[] = [["signup:" + ip, 10]];
    await guard(tries);
    await missed(tries);
    const hash = await hashPass(pass), rec = await recoveryHash(recovery);
    const token = await sql.begin(async (t) => {
      const [f] = await t`insert into familya_families (tz) values (${tz}) returning id`;
      const [a] = await t`insert into familya_admins (family_id, email, name, pass_hash, recovery_hash, owner) values (${f.id}, ${mail}, ${name}, ${hash}, ${rec}, true) on conflict (email) do nothing returning id`;
      if (!a) throw new Fail("taken", 409);
      return newPhone(t, f.id, { admin: a.id }, phone(b.phone));
    });
    return { token, recovery };
  },
  // a second supervisor joins with the code shown on the first one's phone
  async join(_req, b, ip) {
    const mail = email(b.email), pass = password(b.password), name = text(b.name, 30), recovery = newRecovery();
    const tries: Try[] = [["code:" + ip, 12]];
    await guard(tries);
    const hash = await hashPass(pass), rec = await recoveryHash(recovery);
    const r = await sql.begin(async (t) => {
      const c = await useCode(t, "admin", b.code);
      if (!c) return null;
      const [{ n }] = await t`select count(*)::int as n from familya_admins where family_id = ${c.family_id}`;
      if (n >= MAX_ADMINS) throw new Fail("full");
      const [a] = await t`insert into familya_admins (family_id, email, name, pass_hash, recovery_hash) values (${c.family_id}, ${mail}, ${name}, ${hash}, ${rec}) on conflict (email) do nothing returning id`;
      if (!a) throw new Fail("taken", 409);
      await event(t, c.family_id, null, "join", { by: name });
      return { token: await newPhone(t, c.family_id, { admin: a.id }, phone(b.phone)), family: c.family_id };
    });
    if (!r) {
      await missed(tries);
      throw new Fail("code");
    }
    after(wakeAdmins(r.family));
    return { token: r.token, recovery };
  },
  async login(_req, b, ip) {
    const mail = email(b.email), pass = typeof b.password === "string" ? digits(b.password.normalize("NFC")).slice(0, 100) : "";
    const tries: Try[] = [["login:" + ip + mail, 8], ["login:" + mail, 40], ["login:" + ip, 40]];
    await guard(tries);
    const [a] = await sql`select id, family_id, pass_hash from familya_admins where email = ${mail}`;
    // the same work is done for an unknown address, so the answer time says nothing
    const ok = await checkPass(pass, a?.pass_hash ?? `${ROUNDS}$${"A".repeat(22)}$${"A".repeat(43)}`);
    if (!a || !ok) {
      await missed(tries);
      throw new Fail("wrong", 401);
    }
    return { token: await sql.begin((t) => newPhone(t, a.family_id, { admin: a.id }, phone(b.phone))) };
  },
  async recover(_req, b, ip) {
    const mail = email(b.email), pass = password(b.password), recovery = newRecovery();
    const tries: Try[] = [["recover:" + ip, 10], ["recover:" + mail, 20]];
    await guard(tries);
    const hash = await hashPass(pass), rec = await recoveryHash(recovery), old = await recoveryHash(b.code);
    const token = await sql.begin(async (t) => {
      const [a] = await t`update familya_admins set pass_hash = ${hash}, recovery_hash = ${rec} where email = ${mail} and recovery_hash = ${old} returning id, family_id`;
      if (!a) return null;
      await t`delete from familya_devices where admin_id = ${a.id}`;
      return newPhone(t, a.family_id, { admin: a.id }, phone(b.phone));
    });
    if (!token) {
      await missed(tries);
      throw new Fail("code");
    }
    return { token, recovery };
  },
  // the child's phone types the code shown on the supervisor's phone; an older phone of the same child is released
  async pair(_req, b, ip) {
    const tries: Try[] = [["code:" + ip, 12]];
    await guard(tries);
    const d = phone(b.phone);
    const r = await sql.begin(async (t) => {
      const c = await useCode(t, "child", b.code);
      if (!c) return null;
      await t`delete from familya_devices where child_id = ${c.child_id}`;
      const token = await newPhone(t, c.family_id, { child: c.child_id }, d);
      await t`update familya_children set status = null, status_at = null, want = '{}' where id = ${c.child_id}`;
      // the new phone sends its own list of apps; what was chosen for an app stays
      await t`update familya_apps set gone = true where child_id = ${c.child_id}`;
      await t`delete from familya_apps where child_id = ${c.child_id} and mode = 'wait'`;
      await t`delete from familya_requests where child_id = ${c.child_id} and state = 'wait'`;
      await event(t, c.family_id, c.child_id, "paired", { model: d.model });
      return { token, family: c.family_id, child: c.child_id };
    });
    if (!r) {
      await missed(tries);
      throw new Fail("code");
    }
    after(wakeAdmins(r.family));
    const [me] = await sql`select topic, child_id as id from familya_devices where child_id = ${r.child}`;
    return { token: r.token, state: await childState(me) };
  },
  // where the file of a new version is put; only the hash of the key for this is kept, in the settings
  async release(req, b, ip) {
    const tries: Try[] = [["release:" + ip, 10]];
    await guard(tries);
    const [k] = await sql`select value->>'hash' as hash from familya_settings where key = 'release_key'`;
    if (!k?.hash || k.hash !== await sha("release:" + (req.headers.get("x-token") ?? ""))) {
      await missed(tries);
      throw new Fail("signin", 401);
    }
    if (typeof b.file !== "string" || !/^(app|kids)-\d{1,6}\.apk$/.test(b.file)) throw new Fail("invalid");
    return { url: `${env("SUPABASE_URL")}/storage/v1${(await storage(`object/upload/sign/familya/${b.file}`, {}, { "x-upsert": "true" })).url}` };
  },
};

// ---- actions of a supervisor --------------------------------------------------------------------
type Act = (me: Row, b: Row) => Promise<unknown>;
const ONLINE = 90_000;

const supervisor: Record<string, Act> = {
  // fresh: the supervisor opened the app, so phones that have been quiet for a while are asked for their numbers
  async state(me, b) {
    const s = await adminState(me, typeof b.since === "number" ? b.since : 0);
    if (b.fresh === true) after(wake(s.children.filter((c) => c.phone && s.now - (c.statusAt ?? 0) > ONLINE).map((c) => c.phone), { ask: true }));
    return s;
  },
  // every protection on the phone is looked at now; the answer comes with the phone's own state
  async check(me, b) {
    const c = await mine(sql, me, b.child), phones = await sql`select topic, push from familya_devices where child_id = ${c.id}`;
    const [{ at }] = await sql`select (extract(epoch from now()) * 1000)::float8 as at`;
    after(wake(phones, { ask: true }), push(phones, { wake: "1" }));
    return { at };
  },
  // the name under which Firebase finds this phone
  async push(me, b) {
    const name = pushName(b.name);
    if (!name) throw new Fail("invalid");
    await sql`update familya_devices set push = case when id = ${me.device} then ${name} end where id = ${me.device} or push = ${name}`;
  },
  // the file of the newest supervisor app
  update: () => download("app"),
  // the child's phone fetches its new version by itself
  async "child-update"(me, b) {
    const c = await mine(sql, me, b.child), r = (await releases()).kids;
    if (!r) throw new Fail("missing", 404);
    await sql`update familya_children set want = want || ${sql.json({ update: r.code, updateAt: Date.now() })} where id = ${c.id}`;
    after(wakeChild(c.id));
  },
  async "child-add"(me, b) {
    const name = text(b.name, 30), gender = b.gender === "boy" || b.gender === "girl" ? b.gender : null;
    if (!gender) throw new Fail("invalid");
    const id = await sql.begin(async (t) => {
      const [{ n }] = await t`select count(*)::int as n from familya_children where family_id = ${me.family_id}`;
      if (n >= MAX_CHILDREN) throw new Fail("full");
      const [c] = await t`insert into familya_children (family_id, name, gender, policy, secret) values (${me.family_id}, ${name}, ${gender}, ${t.json(START)}, ${b64(random(20))}) returning id`;
      return c.id as string;
    });
    after(wakeAdmins(me.family_id, me.device));
    return { child: id };
  },
  async "child-edit"(me, b) {
    const c = await mine(sql, me, b.child), name = text(b.name ?? c.name, 30), gender = b.gender ?? c.gender;
    if (gender !== "boy" && gender !== "girl") throw new Fail("invalid");
    await sql`update familya_children set name = ${name}, gender = ${gender} where id = ${c.id}`;
    after(wakeChild(c.id), wakeAdmins(me.family_id, me.device));
  },
  async "child-remove"(me, b) {
    const c = await mine(sql, me, b.child), phones = await sql`select topic from familya_devices where child_id = ${c.id}`;
    await sql`delete from familya_children where id = ${c.id}`;
    after(wake(phones), wakeAdmins(me.family_id, me.device));
  },
  async "pair-code"(me, b) {
    const c = await mine(sql, me, b.child);
    return sql.begin((t) => newCode(t, "child", me.family_id, c.id, 15));
  },
  async unpair(me, b) {
    const c = await mine(sql, me, b.child);
    const phones = await sql`delete from familya_devices where child_id = ${c.id} returning topic`;
    if (phones.length) await event(sql, me.family_id, c.id, "unpaired", { by: me.name });
    after(wake(phones), wakeAdmins(me.family_id, me.device));
  },
  async rules(me, b) {
    const p = rules(b.policy);
    const c = await sql.begin(async (t) => {
      const c = await mine(t, me, b.child), old = rules(c.policy);
      if (b.policy.shorts === undefined) p.shorts = old.shorts;
      const what = Object.keys(p).filter((k) => JSON.stringify(p[k]) !== JSON.stringify(old[k]));
      if (!what.length) return c;
      await t`update familya_children set policy = ${t.json(p)}, policy_v = policy_v + 1 where id = ${c.id}`;
      await event(t, me.family_id, c.id, "rules", { what, by: me.name });
      return c;
    });
    after(wakeChild(c.id), wakeAdmins(me.family_id, me.device));
  },
  // at: the same order has gone straight to the phone with this time. Whichever order is the latest holds, in whatever way it came
  async lock(me, b) {
    const on = flag(b.on), id = uuid(b.child);
    const order = await sql.begin(async (t) => {
      const [c] = await t`select lock, want from familya_children where id = ${id} and family_id = ${me.family_id} for update`;
      if (!c) throw new Fail("missing", 404);
      const now = Date.now(), last = Math.max(c.want.lock ?? 0, c.lock?.at ?? 0);
      const at = typeof b.at === "number" && Math.abs(b.at - now) < 60_000 ? Math.round(b.at) : Math.max(now, last + 1);
      if (at <= last) return null;
      await t`update familya_children set lock = ${on ? t.json({ at, by: me.name }) : null}, want = want || ${t.json({ lock: at })} where id = ${id}`;
      if (on !== !!c.lock) await event(t, me.family_id, id, on ? "lock" : "unlock", { by: me.name });
      return { on, at, by: me.name };
    });
    after(wakeChild(id, order), wakeAdmins(me.family_id, me.device));
  },
  // the phone picks the id, so a repeated request never gives the minutes twice
  async grant(me, b) {
    const min = int(b.min, 1, 600), id = uuid(b.id);
    const c = await sql.begin(async (t) => {
      const c = await mine(t, me, b.child);
      const r = await t`insert into familya_grants (id, child_id, minutes) values (${id}, ${c.id}, ${min}) on conflict do nothing returning id`;
      if (r.length) await event(t, me.family_id, c.id, "grant", { min, by: me.name });
      return c;
    });
    after(wakeChild(c.id), wakeAdmins(me.family_id, me.device));
  },
  async answer(me, b) {
    const ok = flag(b.ok), min = ok && b.min !== undefined ? int(b.min, 1, 600) : null;
    const r = await sql.begin(async (t) => {
      const [r] = await t`update familya_requests set state = ${ok ? "ok" : "no"}, answer_min = case when kind = 'time' and ${ok} then coalesce(${min}::int, minutes) end, answered_by = ${me.id}, answered_at = now()
        where id = ${uuid(b.request)} and family_id = ${me.family_id} and state = 'wait' returning *`;
      if (!r) return null; // another supervisor answered first
      if (r.kind === "time" && ok) await t`insert into familya_grants (id, child_id, minutes) values (${r.id}, ${r.child_id}, ${r.answer_min}) on conflict do nothing`;
      if (r.kind === "app") await t`update familya_apps set mode = ${ok ? "ok" : "no"} where child_id = ${r.child_id} and pkg = ${r.pkg}`;
      await event(t, me.family_id, r.child_id, "answer", { ok, ask: r.kind, min: r.answer_min, label: r.label, by: me.name });
      return r;
    });
    if (r) after(wakeChild(r.child_id), wakeAdmins(me.family_id, me.device));
    return { done: !!r };
  },
  async locate(me, b) {
    const c = await mine(sql, me, b.child), at = Date.now();
    await sql`update familya_children set want = want || ${sql.json({ place: at })} where id = ${c.id}`;
    after(wakeChild(c.id));
    return { at };
  },
  async places(me, b) {
    const c = await mine(sql, me, b.child);
    return { places: await sql`select (extract(epoch from at) * 1000)::float8 as at, lat, lon, acc from familya_places where child_id = ${c.id} order by at desc limit 400` };
  },
  async apps(me, b) {
    const c = await mine(sql, me, b.child);
    return {
      apps: await sql`select a.pkg, a.label, a.mode, a.study, (a.icon is not null) as icon, (extract(epoch from a.added_at) * 1000)::float8 as added,
        coalesce((select sum(sec) from familya_usage u where u.child_id = a.child_id and u.pkg = a.pkg and u.day > current_date - 7), 0)::float8 as week
        from familya_apps a where a.child_id = ${c.id} and not a.gone order by a.label`,
    };
  },
  async icons(me, b) {
    const c = await mine(sql, me, b.child), pkgs = (Array.isArray(b.pkgs) ? b.pkgs : []).filter(isPkg).slice(0, 60);
    return { icons: Object.fromEntries((await sql`select pkg, icon from familya_apps where child_id = ${c.id} and pkg = any(${pkgs}) and icon is not null`).map((r) => [r.pkg, r.icon])) };
  },
  async "app-set"(me, b) {
    const p = pkg(b.pkg), study = flag(b.study), mode = ["ok", "no", "always"].includes(b.mode) ? b.mode as string : null;
    if (!mode) throw new Fail("invalid");
    const c = await sql.begin(async (t) => {
      const c = await mine(t, me, b.child);
      const [old] = await t`select mode, study, label from familya_apps where child_id = ${c.id} and pkg = ${p} for update`;
      if (!old) throw new Fail("missing", 404);
      await t`update familya_apps set mode = ${mode}, study = ${study} where child_id = ${c.id} and pkg = ${p}`;
      if (old.mode !== mode) {
        await t`update familya_requests set state = ${mode === "no" ? "no" : "ok"}, answered_by = ${me.id}, answered_at = now() where child_id = ${c.id} and kind = 'app' and pkg = ${p} and state = 'wait'`;
        await event(t, me.family_id, c.id, "app", { label: old.label, mode, by: me.name });
      }
      return c;
    });
    after(wakeChild(c.id), wakeAdmins(me.family_id, me.device));
  },
  async report(me, b) {
    const c = await mine(sql, me, b.child);
    const [days, names] = await Promise.all([
      sql`select day::text as day, pkg, sec from familya_usage where child_id = ${c.id} and day > current_date - 15 order by day, sec desc`,
      sql`select pkg, label from familya_apps where child_id = ${c.id}`,
    ]);
    return { rows: days, names: Object.fromEntries(names.map((n) => [n.pkg, n.label])) };
  },
  async log(me, b) {
    const before = typeof b.before === "number" && Number.isSafeInteger(b.before) ? b.before : Number.MAX_SAFE_INTEGER, one = b.child === undefined ? null : uuid(b.child);
    return {
      events: await sql`select id::float8 as id, child_id as child, (extract(epoch from at) * 1000)::float8 as at, kind, data from familya_events
        where family_id = ${me.family_id} and id < ${before} and (${one}::uuid is null or child_id = ${one}::uuid) order by id desc limit 60`,
    };
  },
  async invite(me) {
    const [{ n }] = await sql`select count(*)::int as n from familya_admins where family_id = ${me.family_id}`;
    if (n >= MAX_ADMINS) throw new Fail("full");
    return sql.begin((t) => newCode(t, "admin", me.family_id, null, 60));
  },
  async "admin-remove"(me, b) {
    if (!me.owner) throw new Fail("owner", 403);
    const phones = await sql`select d.topic from familya_devices d join familya_admins a on a.id = d.admin_id where a.id = ${uuid(b.admin)} and a.family_id = ${me.family_id} and not a.owner`;
    await sql`delete from familya_admins where id = ${uuid(b.admin)} and family_id = ${me.family_id} and not owner`;
    after(wake(phones), wakeAdmins(me.family_id, me.device));
  },
  async me(me, b) {
    const name = text(b.name ?? me.name, 30);
    await sql`update familya_admins set name = ${name} where id = ${me.id}`;
    me.name = name;
    if (b.tz !== undefined) await sql`update familya_families set tz = ${zone(b.tz)} where id = ${me.family_id}`;
    const kids = b.tz === undefined ? [] : await sql`select topic from familya_devices where family_id = ${me.family_id} and child_id is not null`;
    after(wake(kids), wakeAdmins(me.family_id, me.device));
  },
  async password(me, b) {
    const pass = password(b.password);
    await proof(me, b.old);
    const hash = await hashPass(pass);
    await sql.begin(async (t) => {
      await t`update familya_admins set pass_hash = ${hash} where id = ${me.id}`;
      await t`delete from familya_devices where admin_id = ${me.id} and id <> ${me.device}`;
    });
  },
  // the recovery code is shown only once; whoever lost it gets a new one with the password
  async recovery(me, b) {
    await proof(me, b.password);
    const recovery = newRecovery();
    await sql`update familya_admins set recovery_hash = ${await recoveryHash(recovery)} where id = ${me.id}`;
    return { recovery };
  },
  // whoever forgot the PIN of the app on their phone shows with the password who they are
  prove: (me, b) => proof(me, b.password),
  async logout(me) {
    await sql`delete from familya_devices where id = ${me.device}`;
  },
  // the owner deletes the whole family with everything in it; another supervisor deletes only themself
  async "account-delete"(me, b) {
    await proof(me, b.password);
    const phones = await sql`select topic from familya_devices where family_id = ${me.family_id} and id <> ${me.device}`;
    if (me.owner) await sql`delete from familya_families where id = ${me.family_id}`;
    else await sql`delete from familya_admins where id = ${me.id}`;
    after(wake(phones));
  },
};

// ---- actions of a child's phone -----------------------------------------------------------------
// what a phone may write to the log
const FROM_PHONE = new Set(["up", "off", "on", "code", "clock", "guard", "app-del", "soon"]);
// these are shown to the supervisor at once
const LOUD = new Set(["off", "on", "code", "clock", "soon"]);
const isLoud = (e: Row) => LOUD.has(e.kind) || (e.kind === "guard" && e.data?.what === "remove");

function status(v: unknown): Row {
  const s = (v && typeof v === "object" ? v : {}) as Row, num = (x: unknown, hi: number) => (typeof x === "number" && x >= 0 && x <= hi ? Math.round(x) : null);
  const word = (x: unknown) => (typeof x === "string" && /^[a-z0-9._-]{1,40}$/i.test(x) ? x : null);
  return {
    day: typeof s.day === "string" && /^\d{4}-\d\d-\d\d$/.test(s.day) ? s.day : null,
    used: num(s.used, 86400),
    battery: num(s.battery, 100),
    charging: s.charging === true,
    screen: s.screen === true,
    app: isPkg(s.app) ? s.app : null,
    mode: word(s.mode),
    off: (Array.isArray(s.off) ? s.off : []).map(word).filter(Boolean).slice(0, 12),
    // since 1.1: the last order to lock or open that this phone follows, the number of its app, every right with its state, and how far a new version has come
    ...(num(s.lock, 1e14) === null ? {} : { lock: num(s.lock, 1e14) }),
    ...(num(s.build, 1e6) === null ? {} : { build: num(s.build, 1e6) }),
    ...(word(s.update) === null ? {} : { update: word(s.update) }),
    ...(s.rights && typeof s.rights === "object" ? { rights: Object.fromEntries(Object.entries(s.rights).filter(([k, v]) => word(k) && word(v)).slice(0, 20)) } : {}),
  };
}

const kid: Record<string, Act> = {
  async sync(me, b) {
    const now = Date.now(), family = me.family_id;
    const usage = list(b.usage, 400).filter((u) => typeof u.day === "string" && /^\d{4}-\d\d-\d\d$/.test(u.day) && Math.abs(Date.parse(u.day) - now) < 4 * 864e5 && (u.pkg === "" || isPkg(u.pkg)) && Number.isInteger(u.sec) && u.sec >= 0 && u.sec <= 86400);
    const places = list(b.places, 60).filter((p) => typeof p.lat === "number" && Math.abs(p.lat) <= 90 && typeof p.lon === "number" && Math.abs(p.lon) <= 180 && typeof p.at === "number" && p.at > now - 7 * 864e5 && p.at < now + 6e5);
    const events = list(b.events, 40).filter((e) => FROM_PHONE.has(e.kind) && typeof e.at === "number" && e.at > now - 7 * 864e5 && e.at < now + 6e5);
    const apps = list(b.apps, 60).filter((a) => isPkg(a.pkg) && typeof a.label === "string");
    // minutes a supervisor gave on the phone itself, with their code
    const grants = list(b.grants, 20).filter((g) => typeof g.id === "string" && UUID.test(g.id) && Number.isInteger(g.min) && g.min >= 1 && g.min <= 600 && typeof g.at === "number" && g.at > now - 2 * 864e5 && g.at < now + 6e5);
    const gone = (Array.isArray(b.gone) ? b.gone : []).filter(isPkg).slice(0, 200);
    let noisy = events.some(isLoud), loud = b.tell === true || grants.length > 0 || noisy;
    await sql.begin(async (t) => {
      if (b.status) await t`update familya_children set status = ${t.json(status(b.status))}, status_at = now() where id = ${me.id}`;
      if (b.phone) {
        const d = phone(b.phone);
        const name = pushName(b.phone.push);
        await t`update familya_devices set model = coalesce(${d.model}, model), android = coalesce(${d.android}, android), app = coalesce(${d.app}, app), push = coalesce(${name}, push) where id = ${me.device}`;
        if (name) await t`update familya_devices set push = null where push = ${name} and id <> ${me.device}`;
      }
      if (usage.length) {
        // one row per day and app, or the database refuses to update it twice in one go
        const rows = [...new Map(usage.map((u) => [u.day + u.pkg, { child_id: me.id, day: u.day, pkg: u.pkg, sec: u.sec }])).values()];
        await t`insert into familya_usage ${t(rows)} on conflict (child_id, day, pkg) do update set sec = greatest(familya_usage.sec, excluded.sec)`;
      }
      if (places.length) await t`insert into familya_places ${t(places.map((p) => ({ child_id: me.id, at: new Date(p.at), lat: p.lat, lon: p.lon, acc: typeof p.acc === "number" && p.acc >= 0 ? Math.min(p.acc, 1e5) : null })))}`;
      for (const g of grants) await t`insert into familya_grants (id, child_id, minutes, at) values (${g.id}, ${me.id}, ${g.min}, ${new Date(g.at)}) on conflict do nothing`;
      // the lock was opened on the phone with the code; a newer lock stays
      if (typeof b.unlock === "number" && b.unlock < now + 6e5) await t`update familya_children set lock = null, want = want || jsonb_build_object('lock', ${b.unlock}::float8) where id = ${me.id} and greatest((lock->>'at')::float8, (want->>'lock')::float8, 0) <= ${b.unlock}`;
      for (const e of events) {
        const d = (e.data && typeof e.data === "object" ? e.data : {}) as Row, data: Row = {};
        for (const k of ["what", "label", "use"]) if (typeof d[k] === "string") data[k] = text(d[k], 60, 0);
        if (Number.isInteger(d.min)) data.min = d.min;
        await t`insert into familya_events (family_id, child_id, at, kind, data) values (${family}, ${me.id}, ${new Date(e.at)}, ${e.kind}, ${t.json(data)})`;
      }
      for (const a of apps) {
        const label = text(a.label, 60, 0) || a.pkg, icon = typeof a.icon === "string" && a.icon.length <= 12000 && /^[A-Za-z0-9+/=]+$/.test(a.icon) ? a.icon : null;
        // base: the phone's own list when it was paired. Anything later is new and waits when approval is on.
        const mode = b.base === true || !me.policy.approve ? "ok" : "wait";
        const [r] = await t`insert into familya_apps (child_id, pkg, label, icon, mode) values (${me.id}, ${a.pkg}, ${label}, ${icon}, ${mode})
          on conflict (child_id, pkg) do update set label = excluded.label, icon = coalesce(excluded.icon, familya_apps.icon), gone = false returning mode, (xmax = 0) as fresh`;
        if (!r.fresh || b.base === true) continue;
        await event(t, family, me.id, "app-new", { label });
        if (mode === "wait") await t`insert into familya_requests (family_id, child_id, kind, pkg, label) values (${family}, ${me.id}, 'app', ${a.pkg}, ${label})`;
        loud = true;
        noisy ||= mode === "wait";
      }
      if (gone.length) {
        await t`update familya_apps set gone = true where child_id = ${me.id} and pkg = any(${gone})`;
        // nothing to answer once the app is gone; if it comes back it asks again
        await t`delete from familya_requests where child_id = ${me.id} and kind = 'app' and state = 'wait' and pkg = any(${gone})`;
        await t`delete from familya_apps where child_id = ${me.id} and mode = 'wait' and pkg = any(${gone})`;
      }
    });
    if (loud) after(wakeAdmins(family, null, noisy));
    return childState(me);
  },
  async ask(me, b) {
    const id = uuid(b.id), kind = b.kind === "app" ? "app" : "time", note = optional(b.note, 120);
    await sql.begin(async (t) => {
      const [{ n }] = await t`select count(*)::int as n from familya_requests where child_id = ${me.id} and created_at > now() - interval '1 day'`;
      if (n >= 60) throw new Fail("slow", 429);
      if (kind === "time") {
        const min = int(b.min, 1, 240);
        // a new wish for time replaces the one still waiting
        await t`delete from familya_requests where child_id = ${me.id} and kind = 'time' and state = 'wait' and id <> ${id}`;
        const r = await t`insert into familya_requests (id, family_id, child_id, kind, minutes, note) values (${id}, ${me.family_id}, ${me.id}, 'time', ${min}, ${note}) on conflict do nothing returning id`;
        if (r.length) await event(t, me.family_id, me.id, "ask", { ask: "time", min });
      } else {
        const [a] = await t`select pkg, label, mode from familya_apps where child_id = ${me.id} and pkg = ${pkg(b.pkg)}`;
        if (!a) throw new Fail("missing", 404);
        const old = await t`select 1 from familya_requests where child_id = ${me.id} and kind = 'app' and pkg = ${a.pkg} and state = 'wait'`;
        if (old.length || (a.mode !== "no" && a.mode !== "wait")) return;
        const r = await t`insert into familya_requests (id, family_id, child_id, kind, pkg, label, note) values (${id}, ${me.family_id}, ${me.id}, 'app', ${a.pkg}, ${a.label}, ${note}) on conflict do nothing returning id`;
        if (r.length) await event(t, me.family_id, me.id, "ask", { ask: "app", label: a.label });
      }
    });
    after(wakeAdmins(me.family_id, null, true));
    return childState(me);
  },
  // the file of the newest app for a child's phone
  "update-kids": () => download("kids"),
  // the supervisor typed their code on this phone and chose to disconnect it
  async leave(me) {
    await sql.begin(async (t) => {
      await t`delete from familya_devices where id = ${me.device}`;
      await event(t, me.family_id, me.id, "unpaired", { how: "phone" });
    });
    after(wakeAdmins(me.family_id, null, true));
  },
};

// ---- entry --------------------------------------------------------------------------------------
const ASKS = new Set(["state", "check", "push", "update", "places", "apps", "icons", "report", "log", "pair-code", "locate", "invite", "password", "recovery", "prove", "logout", "account-delete"]);
const LOST = /CONNECTION_|CONNECT_TIMEOUT|ECONNRESET|EPIPE/;
async function run(req: Request, act: string, b: Row, ip: string) {
  if (Object.hasOwn(open, act)) return open[act](req, b, ip);
  if (Object.hasOwn(supervisor, act)) {
    const me = await admin(req), r = await supervisor[act](me, b) as Row | undefined;
    // an action that changes something answers with the new state, so the app does not have to ask again
    return ASKS.has(act) ? r : { ok: true, ...r, state: await adminState(me, typeof b.since === "number" ? b.since : 0) };
  }
  if (Object.hasOwn(kid, act)) return kid[act](await child(req), b);
  throw new Fail("missing", 404);
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return reply({ ok: true });
  const act = new URL(req.url).pathname.split("/").pop() ?? "", ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  try {
    const raw = await req.text();
    if (raw.length > 900_000) throw new Fail("big", 413);
    let b: Row;
    try {
      b = raw ? JSON.parse(raw) : {};
    } catch {
      throw new Fail("invalid");
    }
    if (!b || typeof b !== "object" || Array.isArray(b)) throw new Fail("invalid");
    try {
      return reply(await run(req, act, b, ip) ?? { ok: true });
    } catch (e) {
      // the database closed an idle connection: every action is safe to repeat once
      if (e instanceof Fail || !LOST.test(String((e as Row)?.code))) throw e;
      return reply(await run(req, act, b, ip) ?? { ok: true });
    }
  } catch (e) {
    if (e instanceof Fail) return reply({ error: e.code }, e.status);
    console.error(act, (e as Row)?.code ?? "", (e as Error)?.message);
    return reply({ error: "server" }, 500);
  }
});
