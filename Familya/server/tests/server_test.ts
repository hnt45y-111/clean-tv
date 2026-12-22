// Runs the real function against a local PostgreSQL (DB_URL, schema.sql already applied) and a stand-in for the realtime service.
// deno test -A tests/server_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1";

const DB = Deno.env.get("DB_URL")!, PORT = 8791, HUB = 8792, URL_ = `http://127.0.0.1:${PORT}/familya/`;
// deno-lint-ignore no-explicit-any
type Any = any;
const woken: string[] = [];
const hub = Deno.serve({ port: HUB, onListen() {} }, async (r) => {
  const b = await r.json().catch(() => ({}));
  for (const m of b.messages ?? []) {
    assertEquals(m.payload, {});
    woken.push(m.topic);
  }
  return new Response(null, { status: 202 });
});
const server = new Deno.Command(Deno.execPath(), {
  args: ["run", "-A", "--no-lock", new URL("./serve.ts", import.meta.url).pathname],
  env: { SUPABASE_DB_URL: DB, SUPABASE_URL: `http://127.0.0.1:${HUB}`, SUPABASE_ANON_KEY: "public-key", PORT: String(PORT) },
  stdout: "inherit",
  stderr: "inherit",
}).spawn();
for (let i = 0; i < 100; i++) {
  try {
    await (await fetch(URL_)).body?.cancel();
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 100));
  }
}
globalThis.addEventListener("unload", () => {
  try {
    server.kill();
  } catch { /* already stopped */ }
});

// other addresses in every run, so the limits on guessing do not remember the run before
const NET = `10.${crypto.getRandomValues(new Uint8Array(2)).join(".")}`;
let ip = 1;
async function call(act: string, body: Any = {}, token = "", from = `${NET}.${ip}`): Promise<Any> {
  const r = await fetch(URL_ + act, { method: "POST", headers: { "x-token": token, "x-forwarded-for": from }, body: typeof body === "string" ? body : JSON.stringify(body) });
  return { ...(await r.json()), http: r.status };
}
const settle = () => new Promise((r) => setTimeout(r, 150));
async function wakes(f: () => Promise<Any>) {
  await settle();
  woken.length = 0;
  const r = await f();
  await settle();
  return { r, topics: [...woken] };
}
const mail = () => `t${crypto.randomUUID().slice(0, 8)}@example.com`;
const phone = { model: "Test phone", android: "14", app: "1.0" };
async function family() {
  const email = mail(), s = await call("signup", { email, password: "password-1", name: "المشرف", tz: "Asia/Baghdad", phone });
  assertEquals(s.http, 200, JSON.stringify(s));
  const add = await call("child-add", { name: "يوسف", gender: "boy" }, s.token);
  const code = await call("pair-code", { child: add.child }, s.token);
  const kid = await call("pair", { code: code.code, phone }, "");
  assertEquals(kid.http, 200, JSON.stringify(kid));
  return { email, admin: s.token as string, recovery: s.recovery as string, child: add.child as string, kid: kid.token as string, state: kid.state };
}
const opts = { sanitizeResources: false, sanitizeOps: false };
const test = (name: string, fn: () => Promise<void>) =>
  Deno.test({
    name,
    ...opts,
    fn: async () => {
      ip++;
      await fn();
    },
  });

test("account: sign up, sign in, wrong password, repeated address", async () => {
  const email = mail(), a = await call("signup", { email: " " + email.toUpperCase() + " ", password: "كلمة١٢٣٤٥", name: "سارة", tz: "Asia/Baghdad" });
  assertEquals(a.http, 200);
  assert(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(a.recovery));
  assertEquals((await call("signup", { email, password: "password-1", name: "x" })).error, "taken");
  assertEquals((await call("login", { email, password: "كلمة12345" })).http, 200, "Arabic and Western digits are the same password");
  assertEquals((await call("login", { email, password: "nope" })).error, "wrong");
  assertEquals((await call("login", { email: mail(), password: "nope" })).error, "wrong");
  assertEquals((await call("signup", { email: "no", password: "password-1", name: "x" })).error, "email");
  assertEquals((await call("signup", { email: mail(), password: "short", name: "x" })).error, "password");
  assertEquals((await call("signup", { email: mail(), password: "password-1", name: "  " })).error, "missing");
  const s = await call("state", {}, a.token);
  assertEquals([s.me.name, s.me.email, s.me.owner, s.tz, s.children.length], ["سارة", email, true, "Asia/Baghdad", 0]);
  assert(!JSON.stringify(s).includes("pass_hash"));
});

test("account: guessing is slowed down, other addresses still work", async () => {
  const email = mail();
  await call("signup", { email, password: "password-1", name: "x" });
  for (let i = 0; i < 8; i++) assertEquals((await call("login", { email, password: "wrong" + i })).error, "wrong");
  assertEquals((await call("login", { email, password: "password-1" })).error, "slow");
  assertEquals((await call("login", { email, password: "password-1" }, "", `${NET}.250`)).http, 200);
});

test("account: recovery code works once and signs the other phones out", async () => {
  const f = await family();
  assertEquals((await call("recover", { email: f.email, code: "AAAA-BBBB-CCCC", password: "password-2" })).error, "code");
  const r = await call("recover", { email: f.email, code: f.recovery.toLowerCase().replaceAll("-", " "), password: "password-2", phone });
  assertEquals(r.http, 200);
  assertEquals((await call("state", {}, f.admin)).http, 401);
  assertEquals((await call("state", {}, r.token)).children.length, 1);
  assertEquals((await call("recover", { email: f.email, code: f.recovery, password: "password-3" })).error, "code");
  assertEquals((await call("recovery", { password: "password-9" }, r.token)).error, "wrong");
  const again = await call("recovery", { password: "password-2" }, r.token);
  assertEquals((await call("recover", { email: f.email, code: r.recovery, password: "password-3" })).error, "code", "a new code replaces the old one");
  assert((await call("recover", { email: f.email, code: again.recovery, password: "password-3" })).token);
  assertEquals((await call("login", { email: f.email, password: "password-3" })).http, 200);
});

test("account: change password, sign out, delete", async () => {
  const f = await family(), second = (await call("login", { email: f.email, password: "password-1" })).token;
  assertEquals((await call("password", { old: "bad", password: "password-9" }, f.admin)).error, "wrong");
  assertEquals((await call("password", { old: "password-1", password: "password-9" }, f.admin)).ok, true);
  assertEquals((await call("state", {}, second)).http, 401);
  assertEquals((await call("state", {}, f.admin)).http, 200);
  const third = (await call("login", { email: f.email, password: "password-9" })).token;
  assertEquals((await call("logout", {}, third)).ok, true);
  assertEquals((await call("state", {}, third)).http, 401);
  assertEquals((await call("account-delete", { password: "x" }, f.admin)).error, "wrong");
  assertEquals((await call("account-delete", { password: "password-9" }, f.admin)).ok, true);
  assertEquals((await call("sync", {}, f.kid)).error, "gone");
  assertEquals((await call("login", { email: f.email, password: "password-9" })).error, "wrong");
});

test("a second supervisor joins, sees the family, cannot remove the owner, can be removed", async () => {
  const f = await family(), inv = await call("invite", {}, f.admin), email = mail();
  assert(/^\d{8}$/.test(inv.code));
  assertEquals((await call("join", { code: "00000000", email, password: "password-1", name: "الأب" })).error, "code");
  // an address already in use must not burn the invitation
  assertEquals((await call("join", { code: inv.code, email: f.email, password: "password-1", name: "الأب" })).error, "taken");
  const j = await call("join", { code: inv.code, email, password: "password-1", name: "الأب" });
  assertEquals(j.http, 200, JSON.stringify(j));
  assertEquals((await call("join", { code: inv.code, email: mail(), password: "password-1", name: "x" })).error, "code");
  const s = await call("state", {}, j.token);
  assertEquals([s.children.length, s.admins.length, s.me.owner], [1, 2, false]);
  const owner = s.admins.find((a: Any) => a.owner).id;
  assertEquals((await call("admin-remove", { admin: owner }, j.token)).error, "owner");
  await call("admin-remove", { admin: owner }, f.admin);
  assertEquals((await call("state", {}, f.admin)).admins.length, 2, "the owner cannot remove themself");
  await call("admin-remove", { admin: s.me.id }, f.admin);
  assertEquals((await call("state", {}, j.token)).http, 401);
});

test("pairing: code works once, only for its child, a new phone replaces the old one", async () => {
  const f = await family();
  assertEquals([f.state.name, f.state.gender, f.state.tz], ["يوسف", "boy", "Asia/Baghdad"]);
  assert(f.state.live.topic.startsWith("familya-") && f.state.live.url.startsWith("ws://"));
  await call("sync", { base: true, apps: [{ pkg: "com.one", label: "One" }, { pkg: "com.two", label: "Two" }] }, f.kid);
  await call("app-set", { child: f.child, pkg: "com.one", mode: "no", study: false }, f.admin);
  await call("sync", { apps: [{ pkg: "com.new", label: "New" }] }, f.kid);
  const since = (await call("state", {}, f.admin)).children[0].phone.since;
  assert(Math.abs(since - Date.now()) < 60_000);
  const a = await call("pair-code", { child: f.child }, f.admin), b = await call("pair-code", { child: f.child }, f.admin);
  assertEquals((await call("pair", { code: a.code })).error, "code", "a newer code replaces the older one");
  const arabic = b.code.replace(/\d/g, (d: string) => String.fromCharCode(0x660 + Number(d)));
  const again = await call("pair", { code: arabic.slice(0, 4) + " " + arabic.slice(4), phone });
  assertEquals(again.http, 200);
  assertEquals((await call("pair", { code: b.code })).error, "code");
  assertEquals((await call("sync", {}, f.kid)).error, "gone");
  assertEquals((await call("sync", {}, again.token)).http, 200);
  // the new phone starts with its own apps; an app chosen before keeps its rule when it is there again
  const s = await call("state", {}, f.admin);
  assert(s.children[0].phone.since > since && s.requests.length === 0);
  assertEquals((await call("apps", { child: f.child }, f.admin)).apps, []);
  assertEquals((await call("sync", { base: true, apps: [{ pkg: "com.one", label: "One" }] }, again.token)).apps.no, ["com.one"]);
  assertEquals((await call("apps", { child: f.child }, f.admin)).apps.map((x: Any) => x.pkg), ["com.one"]);
  for (let i = 0; i < 12; i++) await call("pair", { code: "1111111" + (i % 10) });
  assertEquals((await call("pair", { code: "22222222" })).error, "slow");
});

test("families cannot touch each other", async () => {
  const a = await family(), b = await family();
  for (const [act, body] of Object.entries({ "child-edit": { name: "x" }, "child-remove": {}, "pair-code": {}, unpair: {}, lock: { on: true }, grant: { min: 5, id: crypto.randomUUID() }, locate: {}, places: {}, apps: {}, icons: { pkgs: [] }, "app-set": { pkg: "a.b", mode: "no", study: false }, report: {}, rules: { policy: a.state.policy } })) {
    assertEquals((await call(act, { ...body, child: a.child }, b.admin)).http, 404, act);
  }
  await call("ask", { id: crypto.randomUUID(), kind: "time", min: 15 }, a.kid);
  const req = (await call("state", {}, a.admin)).requests[0];
  assertEquals((await call("answer", { request: req.id, ok: true }, b.admin)).done, false);
  assertEquals((await call("log", { child: a.child }, b.admin)).events.length, 0);
  // a child's token opens nothing of the supervisor and the other way round
  assertEquals((await call("state", {}, a.kid)).http, 401);
  assertEquals((await call("lock", { child: a.child, on: false }, a.kid)).http, 401);
  assertEquals((await call("sync", {}, a.admin)).http, 401);
  assertEquals((await call("state", {}, "")).http, 401);
});

test("rules: saved, checked, logged, and the child is woken", async () => {
  const f = await family(), p = structuredClone(f.state.policy);
  p.limit.min = [60, 60, 60, 60, 60, 90, 1440];
  p.sleep.days[5] = null;
  p.web.block = ["example.com", "example.com"];
  const { r, topics } = await wakes(() => call("rules", { child: f.child, policy: p }, f.admin));
  assert(topics.includes(f.state.live.topic));
  assertEquals(r.state.children[0].policy.limit.min[6], 1440, "the answer carries the new state");
  const s = await call("sync", {}, f.kid);
  assertEquals([s.policy.limit.min[6], s.policy.sleep.days[5], s.policy.web.block], [1440, null, ["example.com"]]);
  const log = (await call("log", {}, f.admin)).events;
  assertEquals([log[0].kind, log[0].data.what, log[0].data.by], ["rules", ["limit", "sleep", "web"], "المشرف"]);
  await call("rules", { child: f.child, policy: s.policy }, f.admin);
  assertEquals((await call("log", {}, f.admin)).events[0].id, log[0].id, "saving the same rules adds nothing to the log");
  for (const bad of [null, {}, { ...p, guard: "yes" }, { ...p, limit: { on: true, min: [1, 2] } }, { ...p, limit: { on: true, min: [1, 2, 3, 4, 5, 6, 9999] } }, { ...p, web: { ...p.web, block: ["not a site"] } }, { ...p, place: { on: true, every: 1 } }]) {
    assertEquals((await call("rules", { child: f.child, policy: bad }, f.admin)).error, "invalid");
  }
});

test("lock and unlock", async () => {
  const f = await family(), { topics } = await wakes(() => call("lock", { child: f.child, on: true }, f.admin));
  assertEquals(topics, [f.state.live.topic]);
  assertEquals((await call("sync", {}, f.kid)).lock.by, "المشرف");
  await call("lock", { child: f.child, on: true }, f.admin);
  await call("lock", { child: f.child, on: false }, f.admin);
  assertEquals((await call("sync", {}, f.kid)).lock, null);
  assertEquals((await call("log", {}, f.admin)).events.slice(0, 2).map((e: Any) => e.kind), ["unlock", "lock"]);
});

test("extra time: ask, answer once, minutes given once", async () => {
  const f = await family(), id = crypto.randomUUID(), older = crypto.randomUUID();
  await call("ask", { id: older, kind: "time", min: 5 }, f.kid);
  const { r: asked, topics } = await wakes(() => call("ask", { id, kind: "time", min: 15, note: "لأكمل الدرس" }, f.kid));
  assertEquals(topics.length, 1);
  assertEquals(asked.requests[0].state, "wait");
  await call("ask", { id, kind: "time", min: 15 }, f.kid);
  const s = await call("state", {}, f.admin);
  assertEquals(s.requests.map((r: Any) => [r.id, r.min, r.note]), [[id, 15, "لأكمل الدرس"]], "only the newest wish for time waits");
  assertEquals((await call("answer", { request: id, ok: true, min: 30 }, f.admin)).done, true);
  assertEquals((await call("answer", { request: id, ok: false }, f.admin)).done, false);
  const k = await call("sync", {}, f.kid);
  assertEquals([k.requests[0].state, k.requests[0].got, k.grants.map((g: Any) => [g.id, g.min])], ["ok", 30, [[id, 30]]]);
  const gift = crypto.randomUUID();
  await call("grant", { child: f.child, min: 10, id: gift }, f.admin);
  await call("grant", { child: f.child, min: 10, id: gift }, f.admin);
  assertEquals((await call("sync", {}, f.kid)).grants.map((g: Any) => g.min), [30, 10]);
  assertEquals((await call("ask", { id: crypto.randomUUID(), kind: "time", min: 9999 }, f.kid)).error, "invalid");
});

test("apps: first list is normal, a new app waits, answer, block, ask again, remove", async () => {
  const f = await family();
  await call("sync", { base: true, apps: [{ pkg: "com.one", label: "One", icon: "QUJD" }, { pkg: "com.two", label: "Two" }, { pkg: "bad name", label: "x" }] }, f.kid);
  assertEquals((await call("apps", { child: f.child }, f.admin)).apps.map((a: Any) => [a.pkg, a.mode, a.icon]), [["com.one", "ok", true], ["com.two", "ok", false]]);
  assertEquals((await call("icons", { child: f.child, pkgs: ["com.one", "com.two"] }, f.admin)).icons, { "com.one": "QUJD" });
  const { r, topics } = await wakes(() => call("sync", { apps: [{ pkg: "com.game", label: "Game" }] }, f.kid));
  assertEquals([r.apps.wait, topics.length], [["com.game"], 1]);
  let s = await call("state", {}, f.admin);
  assertEquals([s.requests[0].kind, s.requests[0].label], ["app", "Game"]);
  await call("answer", { request: s.requests[0].id, ok: false }, f.admin);
  assertEquals((await call("sync", {}, f.kid)).apps, { no: ["com.game"], wait: [], always: [], study: [] });
  await call("ask", { id: crypto.randomUUID(), kind: "app", pkg: "com.game" }, f.kid);
  await call("ask", { id: crypto.randomUUID(), kind: "app", pkg: "com.game" }, f.kid);
  s = await call("state", {}, f.admin);
  assertEquals(s.requests.length, 1);
  await call("app-set", { child: f.child, pkg: "com.game", mode: "always", study: true }, f.admin);
  const k = await call("sync", {}, f.kid);
  assertEquals([k.apps.always, k.apps.study, k.requests.find((x: Any) => x.kind === "app").state], [["com.game"], ["com.game"], "ok"]);
  assertEquals((await call("state", {}, f.admin)).requests.length, 0, "changing the app answers its request");
  await call("sync", { gone: ["com.game"] }, f.kid);
  assertEquals((await call("apps", { child: f.child }, f.admin)).apps.length, 2);
  assertEquals((await call("sync", { apps: [{ pkg: "com.game", label: "Game" }] }, f.kid)).apps.wait, [], "an app that was allowed before does not ask again");
  // an app removed while it still waits leaves nothing behind and asks again when it returns
  await call("sync", { apps: [{ pkg: "com.new", label: "New" }] }, f.kid);
  await call("sync", { gone: ["com.new"] }, f.kid);
  assertEquals((await call("state", {}, f.admin)).requests.length, 0);
  assertEquals((await call("sync", { apps: [{ pkg: "com.new", label: "New" }] }, f.kid)).apps.wait, ["com.new"]);
  assertEquals((await call("app-set", { child: f.child, pkg: "com.none", mode: "no", study: false }, f.admin)).http, 404);
  assertEquals((await call("app-set", { child: f.child, pkg: "com.one", mode: "wait", study: false }, f.admin)).error, "invalid");
});

test("without approval a new app opens normally and is only logged", async () => {
  const f = await family(), p = { ...f.state.policy, approve: false };
  await call("rules", { child: f.child, policy: p }, f.admin);
  assertEquals((await call("sync", { apps: [{ pkg: "com.free", label: "Free" }] }, f.kid)).apps.wait, []);
  assertEquals((await call("log", {}, f.admin)).events[0].kind, "app-new");
});

test("report: the larger number of a day stays, odd rows are ignored", async () => {
  const f = await family(), day = f.state.day;
  await call("sync", { usage: [{ day, pkg: "", sec: 600 }, { day, pkg: "com.one", sec: 400 }, { day, pkg: "com.one", sec: 500 }] }, f.kid);
  await call("sync", { usage: [{ day, pkg: "", sec: 300 }, { day: "2001-01-01", pkg: "", sec: 5 }, { day, pkg: "x y", sec: 5 }, { day, pkg: "com.two", sec: 999999 }] }, f.kid);
  const r = await call("report", { child: f.child }, f.admin);
  assertEquals(r.rows, [{ day, pkg: "", sec: 600 }, { day, pkg: "com.one", sec: 500 }]);
  assertEquals((await call("sync", {}, f.kid)).used, 600, "a phone paired again continues from the server's number");
});

test("places: asked for, stored, limited to real coordinates", async () => {
  const f = await family(), { r, topics } = await wakes(() => call("locate", { child: f.child }, f.admin));
  assertEquals(topics, [f.state.live.topic]);
  assertEquals((await call("sync", {}, f.kid)).want.place, r.at);
  const now = Date.now(), up = await wakes(() => call("sync", { tell: true, places: [{ at: now, lat: 33.31, lon: 44.36, acc: 12 }, { at: now - 864e5 * 9, lat: 33, lon: 44 }, { at: now, lat: 133, lon: 44 }] }, f.kid));
  assertEquals(up.topics.length, 1);
  const p = (await call("places", { child: f.child }, f.admin)).places;
  assertEquals(p.length, 1);
  assertEquals([p[0].lat, p[0].lon, p[0].acc, Math.abs(p[0].at - now) < 2], [33.31, 44.36, 12, true]);
  assertEquals((await call("state", {}, f.admin)).children[0].place.lat, 33.31);
});

test("the supervisor's code on the phone: minutes given there and the lock opened there reach the server", async () => {
  const f = await family(), id = crypto.randomUUID(), now = Date.now();
  await call("lock", { child: f.child, on: true }, f.admin);
  const at = (await call("sync", {}, f.kid)).lock.at;
  assert((await call("sync", { unlock: at - 1 }, f.kid)).lock, "an older lock says nothing about this one");
  const s = await call("sync", { unlock: at, grants: [{ id, min: 30, at: now }, { id, min: 30, at: now }, { id: "x", min: 5, at: now }, { id: crypto.randomUUID(), min: 5000, at: now }] }, f.kid);
  assertEquals([s.lock, s.grants.map((g: Any) => g.min)], [null, [30]]);
  await call("sync", { grants: [{ id, min: 30, at: now }] }, f.kid);
  assertEquals((await call("state", {}, f.admin)).children[0].grants.length, 1);
});

test("status and log from the phone: only known values are kept", async () => {
  const f = await family();
  const { topics } = await wakes(() => call("sync", { status: { day: f.state.day, used: 61.4, battery: 80, charging: true, screen: true, app: "com.one", mode: "free", off: ["reader", "<b>"], extra: "x" }, events: [{ kind: "off", at: Date.now(), data: { what: "reader", evil: "x" } }, { kind: "lock", at: Date.now(), data: { by: "fake" } }] }, f.kid));
  assertEquals(topics.length, 1);
  const s = await call("state", {}, f.admin);
  assertEquals(s.children[0].status, { day: f.state.day, used: 61, battery: 80, charging: true, screen: true, app: "com.one", mode: "free", off: ["reader"] });
  assertEquals([s.events[0].kind, s.events[0].data], ["off", { what: "reader" }]);
  assert(!s.events.some((e: Any) => e.kind === "lock"));
  assertEquals((await call("state", { since: s.last }, f.admin)).events.length, 0);
});

test("opening the supervisor app wakes only phones that have been quiet", async () => {
  const f = await family(), quiet = await wakes(() => call("state", { fresh: true }, f.admin));
  assertEquals(quiet.topics, [f.state.live.topic]);
  await call("sync", { status: { used: 1 } }, f.kid);
  assertEquals((await wakes(() => call("state", { fresh: true }, f.admin))).topics, []);
});

test("disconnecting: from the supervisor, from the phone, removing the child", async () => {
  const f = await family(), { topics } = await wakes(() => call("unpair", { child: f.child }, f.admin));
  assert(topics.includes(f.state.live.topic));
  assertEquals((await call("sync", {}, f.kid)).error, "gone");
  assertEquals((await call("state", {}, f.admin)).children[0].phone, null);
  const code = (await call("pair-code", { child: f.child }, f.admin)).code, k = await call("pair", { code });
  await call("leave", {}, k.token);
  assertEquals((await call("sync", {}, k.token)).error, "gone");
  assertEquals((await call("log", {}, f.admin)).events[0].data.how, "phone");
  await call("child-remove", { child: f.child }, f.admin);
  assertEquals((await call("state", {}, f.admin)).children.length, 0);
});

test("limits and broken input", async () => {
  const f = await family();
  assertEquals((await call("child-add", { name: "x", gender: "other" }, f.admin)).error, "invalid");
  for (let i = 0; i < 11; i++) assertEquals((await call("child-add", { name: "x" + i, gender: "girl" }, f.admin)).http, 200);
  assertEquals((await call("child-add", { name: "x", gender: "girl" }, f.admin)).error, "full");
  assertEquals((await call("state", "{not json", f.admin)).error, "invalid");
  assertEquals((await call("state", "[]", f.admin)).error, "invalid");
  assertEquals((await call("nothing", {}, f.admin)).http, 404);
  assertEquals((await call("constructor", {}, f.admin)).http, 404);
  assertEquals((await call("lock", { child: "' or 1=1", on: true }, f.admin)).error, "invalid");
  assertEquals((await call("sync", "x".repeat(1_000_000), f.kid)).http, 413);
  assertEquals((await call("me", { tz: "Nowhere/None" }, f.admin)).error, "invalid");
  const renamed = await call("me", { name: "سارة", tz: "Europe/London" }, f.admin);
  assertEquals([renamed.state.me.name, renamed.state.tz], ["سارة", "Europe/London"]);
  assertEquals((await call("sync", {}, f.kid)).tz, "Europe/London");
});

test("many calls at the same time do not block each other", async () => {
  const f = await family();
  const all = await Promise.all(Array.from({ length: 30 }, (_, i) => (i % 3 ? call("sync", { status: { used: i }, usage: [{ day: f.state.day, pkg: "", sec: i }] }, f.kid) : call("grant", { child: f.child, min: 1, id: crypto.randomUUID() }, f.admin))));
  assert(all.every((r) => r.http === 200));
  assertEquals((await call("sync", {}, f.kid)).grants.length, 10);
});

Deno.test({
  name: "stop",
  ...opts,
  fn: async () => {
    server.kill();
    await server.status;
    await hub.shutdown();
  },
});
