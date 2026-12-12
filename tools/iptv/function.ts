// لوحة IPTV: Xtream-compatible API (player_api.php, get.php, /live/<user>/<pass>/<id>.m3u8) + the admin API used by panel/index.html.
// Streams are NOT relayed: /live/... answers with a 302 to the channel's own address, so the bandwidth never touches this server.
// Secret IPTV_ADMIN_PASSWORD = the panel password. Tables are in schema.sql (RLS on, no policies: only this function reads them).
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const text = (t: string, type: string, s = 200) => new Response(t, { status: s, headers: { ...CORS, "Content-Type": type } });
const ADMIN = () => Deno.env.get("IPTV_ADMIN_PASSWORD") || "";
const CATS: Record<string, string> = { news: "الأخبار", ent: "منوعات", sport: "رياضة", quran: "قرآن وأدعية", movies: "أفلام ومسلسلات", kids: "أطفال", docs: "وثائقي" };
const clean = (s: unknown, n: number) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, n);
const ipOf = (r: Request) => (r.headers.get("x-forwarded-for") || "").split(",")[0].trim().slice(0, 64);
const now = () => new Date();
const iso = (d: Date) => d.toISOString();
const ago = (sec: number) => iso(new Date(Date.now() - sec * 1000));

async function event(kind: string, t: string) { await db.from("iptv_events").insert({ kind, text: clean(t, 300) }); }

// ---------- admin token (HMAC of the expiry with the panel password) ----------
const b64u = (b: ArrayBuffer | Uint8Array) => { let s = ""; new Uint8Array(b as ArrayBuffer).forEach((c) => (s += String.fromCharCode(c))); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
async function hmac(msg: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(ADMIN() + ":iptv"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)));
}
async function makeToken() { const exp = String(Date.now() + 12 * 3600 * 1000); return exp + "." + await hmac(exp); }
async function okToken(t: unknown) {
  const s = String(t || ""); const i = s.indexOf(".");
  if (!ADMIN() || i < 1) return false;
  const exp = s.slice(0, i); if (!(Number(exp) > Date.now())) return false;
  const want = await hmac(exp), got = s.slice(i + 1);
  if (want.length !== got.length) return false;
  let d = 0; for (let k = 0; k < want.length; k++) d |= want.charCodeAt(k) ^ got.charCodeAt(k);
  return d === 0;
}

// ---------- channel catalogue cache (30 s) ----------
type Cat = { ch: any[]; pk: Record<number, Set<number>>; at: number };
let cache: Cat | null = null;
const dropCache = () => { cache = null; };
async function catalogue(): Promise<Cat> {
  if (cache && Date.now() - cache.at < 30000) return cache;
  const [{ data: ch }, { data: pk }, { data: pc }] = await Promise.all([
    db.from("iptv_channels").select("id,name,country,cat,url,tvg_id,logo,sort").eq("enabled", true).order("sort").order("id").limit(5000),
    db.from("iptv_packages").select("id").eq("active", true),
    db.from("iptv_package_channels").select("package_id,channel_id").limit(50000),
  ]);
  const act = new Set((pk || []).map((p: any) => p.id)); const m: Record<number, Set<number>> = {};
  (pc || []).forEach((r: any) => { if (act.has(r.package_id)) (m[r.package_id] ||= new Set()).add(r.channel_id); });
  cache = { ch: ch || [], pk: m, at: Date.now() };
  return cache;
}
function visible(c: Cat, u: any) {
  const ids = new Set<number>(); (u.package_ids || []).forEach((p: number) => c.pk[p]?.forEach((x) => ids.add(x)));
  return c.ch.filter((x) => ids.has(x.id));
}

// ---------- subscriber lookup ----------
async function userAuth(name: unknown, pass: unknown) {
  const n = clean(name, 64), p = clean(pass, 64); if (!n || !p) return null;
  const { data } = await db.from("iptv_users").select("*").eq("username", n).maybeSingle();
  if (!data || data.password !== p) return null;
  return data;
}
const state = (u: any) => !u.enabled ? "Disabled" : (u.expires_at && new Date(u.expires_at) < now()) ? "Expired" : "Active";
function userInfo(u: any, active: number) {
  return {
    username: u.username, password: u.password, message: "", auth: 1, status: state(u),
    exp_date: u.expires_at ? String(Math.floor(new Date(u.expires_at).getTime() / 1000)) : null,
    is_trial: u.plan === "trial" ? "1" : "0", active_cons: String(active), created_at: String(Math.floor(new Date(u.created_at).getTime() / 1000)),
    max_connections: String(u.max_conn), allowed_output_formats: ["m3u8", "ts"],
  };
}
async function activeIps(uid: number) {
  const { data } = await db.from("iptv_conn").select("ip").eq("user_id", uid).gt("ts", ago(180)).limit(200);
  return new Set((data || []).map((x: any) => x.ip));
}

async function xtream(req: Request, url: URL, base: string, route: string, parts: string[]) {
  const q = url.searchParams;
  if (route === "live") { // /live/<user>/<pass>/<id>.m3u8
    const u = await userAuth(parts[1], parts[2]); if (!u) return text("Unauthorized", "text/plain", 401);
    if (state(u) !== "Active") return text("Subscription " + state(u), "text/plain", 403);
    const id = parseInt(String(parts[3] || "").replace(/\..*$/, ""), 10);
    const c = await catalogue(); const ch = visible(c, u).find((x) => x.id === id);
    if (!ch) return text("Not found", "text/plain", 404);
    const ip = ipOf(req); const ips = await activeIps(u.id);
    if (!ips.has(ip) && ips.size >= u.max_conn) return text("Max connections reached", "text/plain", 403);
    db.from("iptv_conn").insert({ user_id: u.id, ip, channel_id: id, ua: clean(req.headers.get("user-agent"), 120) }).then(() => {});
    db.from("iptv_users").update({ last_seen: iso(now()), last_ip: ip }).eq("id", u.id).then(() => {});
    return new Response(null, { status: 302, headers: { ...CORS, Location: ch.url, "Cache-Control": "no-store" } });
  }
  const u = await userAuth(q.get("username"), q.get("password"));
  if (route === "get.php") {
    if (!u) return text("Unauthorized", "text/plain", 401);
    if (state(u) !== "Active") return text("Subscription " + state(u), "text/plain", 403);
    const c = await catalogue(); const out = ["#EXTM3U"];
    for (const x of visible(c, u)) {
      out.push(`#EXTINF:-1 tvg-id="${x.tvg_id}" tvg-name="${x.name.replace(/"/g, "")}" tvg-logo="${x.logo}" group-title="${CATS[x.cat] || x.cat}",${x.name}`);
      out.push(`${base}/live/${encodeURIComponent(u.username)}/${encodeURIComponent(u.password)}/${x.id}.m3u8`);
    }
    return text(out.join("\n") + "\n", "audio/x-mpegurl; charset=utf-8");
  }
  if (route === "xmltv.php") return text('<?xml version="1.0" encoding="UTF-8"?><tv generator-info-name="iptv"></tv>', "application/xml");
  // player_api.php
  if (!u) return json({ user_info: { auth: 0, status: "Unauthorized" } });
  const action = q.get("action");
  const sv = new URL(base);
  if (!action) {
    const ips = await activeIps(u.id);
    return json({ user_info: userInfo(u, ips.size), server_info: { url: sv.hostname, port: "443", https_port: "443", server_protocol: "https", rtmp_port: "0", timezone: "UTC", timestamp_now: Math.floor(Date.now() / 1000), time_now: iso(now()).slice(0, 19).replace("T", " ") } });
  }
  if (state(u) !== "Active") return json([]);
  const c = await catalogue(); const list = visible(c, u);
  const cats = Object.keys(CATS).filter((k) => list.some((x) => x.cat === k));
  const catId = (k: string) => String(Object.keys(CATS).indexOf(k) + 1);
  if (action === "get_live_categories") return json(cats.map((k) => ({ category_id: catId(k), category_name: CATS[k], parent_id: 0 })));
  if (action === "get_live_streams") {
    const want = q.get("category_id");
    return json(list.filter((x) => !want || catId(x.cat) === want).map((x, i) => ({
      num: i + 1, name: x.name, stream_type: "live", stream_id: x.id, stream_icon: x.logo, epg_channel_id: x.tvg_id || null,
      added: "0", category_id: catId(x.cat), custom_sid: "", tv_archive: 0, direct_source: "", tv_archive_duration: 0,
    })));
  }
  return json([]); // vod / series are not part of the free package
}

// ---------- admin ----------
const rnd = (n: number, al = "abcdefghjkmnpqrstuvwxyz23456789") => { const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map((x) => al[x % al.length]).join(""); };
const days = (n: number) => iso(new Date(Date.now() + n * 86400000));

async function runCheck(offset: number, limit: number) {
  const { data } = await db.from("iptv_channels").select("id,url").order("id").range(offset, offset + limit - 1);
  const rows = data || []; let good = 0, bad = 0, i = 0;
  const work = async () => {
    while (i < rows.length) {
      const ch = rows[i++]; let ok = false, note = "";
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
        const r = await fetch(ch.url, { signal: ctl.signal, headers: { "User-Agent": "Mozilla/5.0" } });
        const body = r.ok ? (await r.text()).slice(0, 4000) : ""; clearTimeout(t);
        ok = r.ok && (!/\.m3u8?(\?|$)/i.test(ch.url) || body.includes("#EXT")); note = ok ? "" : "HTTP " + r.status;
      } catch (e) { note = (e as Error).name === "AbortError" ? "لا يرد (مهلة)" : "فشل الاتصال"; }
      ok ? good++ : bad++;
      await db.from("iptv_channels").update({ ok, last_check: iso(now()), check_note: note }).eq("id", ch.id);
    }
  };
  await Promise.all(Array.from({ length: 12 }, work));
  return { done: rows.length, good, bad };
}

async function admin(req: Request, b: any) {
  const ip = ipOf(req);
  if (b.op === "login") {
    if (!ADMIN()) return json({ error: "no_password_set" }, 500);
    const { count } = await db.from("iptv_login_fail").select("*", { count: "exact", head: true }).eq("ip", ip).gt("ts", ago(900));
    if ((count || 0) >= 8) return json({ error: "too_many" }, 429);
    if (String(b.password || "") !== ADMIN()) { await db.from("iptv_login_fail").insert({ ip }); await event("warn", "محاولة دخول خاطئة للوحة " + ip); return json({ error: "bad_password" }, 401); }
    await db.from("iptv_login_fail").delete().eq("ip", ip);
    return json({ token: await makeToken() });
  }
  if (!(await okToken(b.token))) return json({ error: "auth" }, 401);

  switch (b.op) {
    case "stats": {
      const t0 = Date.now();
      const [{ data: us }, { data: ch }, { data: ev }, { data: cn }] = await Promise.all([
        db.from("iptv_users").select("id,enabled,expires_at,plan").limit(100000),
        db.from("iptv_channels").select("ok,enabled").limit(5000),
        db.from("iptv_events").select("ts,kind,text").order("id", { ascending: false }).limit(8),
        db.from("iptv_conn").select("user_id,ts").gt("ts", ago(86400)).limit(50000),
      ]);
      const ms = Date.now() - t0; const t = Date.now(); const week = t + 7 * 86400000;
      let active = 0, trial = 0, soon = 0, expired = 0, disabled = 0;
      (us || []).forEach((u: any) => {
        const ex = u.expires_at ? new Date(u.expires_at).getTime() : null;
        if (!u.enabled) disabled++; else if (ex !== null && ex < t) expired++; else { active++; if (u.plan === "trial") trial++; if (ex !== null && ex < week) soon++; }
      });
      const hours: Record<number, Set<number>> = {}; const online = new Set<number>();
      (cn || []).forEach((r: any) => { const ts = new Date(r.ts).getTime(); const h = Math.floor((t - ts) / 3600000); (hours[h] ||= new Set()).add(r.user_id); if (t - ts < 300000) online.add(r.user_id); });
      const series = Array.from({ length: 24 }, (_, i) => (hours[23 - i]?.size) || 0);
      const en = (ch || []).filter((x: any) => x.enabled);
      return json({ users: (us || []).length, active, trial, soon, expired, disabled, online: online.size, series, peak: Math.max(0, ...series), channels: en.length, ok: en.filter((x: any) => x.ok === true).length, bad: en.filter((x: any) => x.ok === false).length, events: ev || [], db_ms: ms, requests24: (cn || []).length });
    }
    case "users": {
      let q = db.from("iptv_users").select("*", { count: "exact" });
      const f = String(b.filter || "all"), s = clean(b.q, 60);
      if (s) q = q.or(`username.ilike.%${s.replace(/[%,()]/g, "")}%,note.ilike.%${s.replace(/[%,()]/g, "")}%`);
      if (f === "active") q = q.eq("enabled", true).or(`expires_at.is.null,expires_at.gt.${iso(now())}`);
      if (f === "trial") q = q.eq("plan", "trial");
      if (f === "soon") q = q.eq("enabled", true).gt("expires_at", iso(now())).lt("expires_at", days(7));
      if (f === "expired") q = q.lt("expires_at", iso(now()));
      if (f === "disabled") q = q.eq("enabled", false);
      const size = Math.min(100, Number(b.size) || 25), page = Math.max(0, Number(b.page) || 0);
      const { data, count } = await q.order("id", { ascending: false }).range(page * size, page * size + size - 1);
      const { data: cn } = await db.from("iptv_conn").select("user_id,ip").gt("ts", ago(180)).limit(5000);
      const m: Record<number, Set<string>> = {}; (cn || []).forEach((r: any) => (m[r.user_id] ||= new Set()).add(r.ip));
      return json({ total: count || 0, rows: (data || []).map((u: any) => ({ ...u, now: m[u.id]?.size || 0, state: state(u) })) });
    }
    case "user.save": {
      const row: any = {
        plan: ["trial", "paid", "free"].includes(b.plan) ? b.plan : "paid", enabled: b.enabled !== false,
        max_conn: Math.max(1, Math.min(20, Number(b.max_conn) || 1)), note: clean(b.note, 300),
        package_ids: Array.isArray(b.package_ids) ? b.package_ids.map(Number).filter((x: number) => x > 0) : [],
      };
      if (b.expires_at === null || b.expires_at === "") row.expires_at = null;
      else if (b.expires_at) { const d = new Date(b.expires_at); if (isNaN(+d)) return json({ error: "bad_date" }, 400); row.expires_at = iso(d); }
      else if (b.days) row.expires_at = days(Number(b.days));
      if (b.id) {
        if (b.password) row.password = clean(b.password, 64);
        const { error } = await db.from("iptv_users").update(row).eq("id", b.id); if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }
      row.username = clean(b.username, 64).replace(/[^\w.\-@]/g, "") || ("u" + rnd(6));
      row.password = clean(b.password, 64) || rnd(8);
      if (row.expires_at === undefined) row.expires_at = row.plan === "trial" ? days(3) : days(30);
      const { data, error } = await db.from("iptv_users").insert(row).select().single();
      if (error) return json({ error: /duplicate/.test(error.message) ? "exists" : error.message }, 400);
      await event("new", "أُضيف المشترك " + row.username);
      return json({ ok: true, user: data });
    }
    case "user.extend": {
      const { data: u } = await db.from("iptv_users").select("expires_at,username").eq("id", b.id).maybeSingle(); if (!u) return json({ error: "nf" }, 404);
      const from = u.expires_at && new Date(u.expires_at) > now() ? new Date(u.expires_at) : now();
      const exp = iso(new Date(+from + Number(b.days || 30) * 86400000));
      await db.from("iptv_users").update({ expires_at: exp, enabled: true }).eq("id", b.id); await event("renew", `تجديد ${u.username} ${b.days || 30} يوم`);
      return json({ ok: true, expires_at: exp });
    }
    case "user.delete": { await db.from("iptv_users").delete().in("id", (b.ids || [b.id]).map(Number)); await event("del", "حذف مشتركين: " + (b.ids || [b.id]).length); return json({ ok: true }); }
    case "user.toggle": { await db.from("iptv_users").update({ enabled: !!b.enabled }).in("id", (b.ids || [b.id]).map(Number)); return json({ ok: true }); }
    case "packages": {
      const [{ data: p }, { data: pc }, { data: us }] = await Promise.all([
        db.from("iptv_packages").select("*").order("id"), db.from("iptv_package_channels").select("package_id").limit(50000), db.from("iptv_users").select("package_ids").limit(100000),
      ]);
      const cc: Record<number, number> = {}, uc: Record<number, number> = {};
      (pc || []).forEach((r: any) => (cc[r.package_id] = (cc[r.package_id] || 0) + 1));
      (us || []).forEach((r: any) => (r.package_ids || []).forEach((i: number) => (uc[i] = (uc[i] || 0) + 1)));
      return json({ rows: (p || []).map((x: any) => ({ ...x, channels: cc[x.id] || 0, users: uc[x.id] || 0 })) });
    }
    case "pkg.save": {
      const row = { name: clean(b.name, 80) || "باقة", kind: b.kind === "licensed" ? "licensed" : "free", note: clean(b.note, 200), active: b.active !== false };
      const r = b.id ? await db.from("iptv_packages").update(row).eq("id", b.id).select().single() : await db.from("iptv_packages").insert(row).select().single();
      dropCache(); return r.error ? json({ error: r.error.message }, 400) : json({ ok: true, pkg: r.data });
    }
    case "pkg.delete": { await db.from("iptv_packages").delete().eq("id", b.id); dropCache(); return json({ ok: true }); }
    case "pkg.channels": { // add / remove channels in a package
      const id = Number(b.package_id);
      if (Array.isArray(b.add) && b.add.length) await db.from("iptv_package_channels").upsert(b.add.map((c: number) => ({ package_id: id, channel_id: Number(c) })));
      if (Array.isArray(b.remove) && b.remove.length) await db.from("iptv_package_channels").delete().eq("package_id", id).in("channel_id", b.remove.map(Number));
      dropCache(); return json({ ok: true });
    }
    case "channels": {
      let q = db.from("iptv_channels").select("*", { count: "exact" });
      const s = clean(b.q, 60).replace(/[%,()]/g, ""); if (s) q = q.ilike("name", `%${s}%`);
      if (b.cat) q = q.eq("cat", b.cat);
      if (b.country) q = q.eq("country", b.country);
      if (b.bad) q = q.eq("ok", false);
      if (b.package_id) { const { data } = await db.from("iptv_package_channels").select("channel_id").eq("package_id", b.package_id).limit(20000); q = q.in("id", (data || []).map((x: any) => x.channel_id).concat([-1])); }
      const size = Math.min(200, Number(b.size) || 50), page = Math.max(0, Number(b.page) || 0);
      const { data, count } = await q.order("sort").order("id").range(page * size, page * size + size - 1);
      return json({ total: count || 0, rows: data || [] });
    }
    case "ch.save": {
      const row: any = { name: clean(b.name, 120), country: clean(b.country, 8), cat: clean(b.cat, 16) || "ent", url: clean(b.url, 1000), tvg_id: clean(b.tvg_id, 80), logo: clean(b.logo, 500), enabled: b.enabled !== false };
      if (!row.name || !/^https?:\/\//.test(row.url)) return json({ error: "bad_input" }, 400);
      const r = b.id ? await db.from("iptv_channels").update(row).eq("id", b.id).select().single() : await db.from("iptv_channels").insert({ ...row, source: clean(b.source, 20) || "official" }).select().single();
      if (r.error) return json({ error: r.error.message }, 400);
      if (!b.id && Array.isArray(b.package_ids) && b.package_ids.length) await db.from("iptv_package_channels").upsert(b.package_ids.map((p: number) => ({ package_id: p, channel_id: r.data.id })));
      dropCache(); return json({ ok: true });
    }
    case "ch.toggle": { await db.from("iptv_channels").update({ enabled: !!b.enabled }).in("id", (b.ids || [b.id]).map(Number)); dropCache(); return json({ ok: true }); }
    case "ch.delete": { await db.from("iptv_channels").delete().in("id", (b.ids || [b.id]).map(Number)); dropCache(); return json({ ok: true }); }
    case "seed": { // import channels [{n,c,g,u,i,l}] into a package; urls that already exist are skipped
      const list = Array.isArray(b.channels) ? b.channels : []; const pk = Number(b.package_id) || 1;
      const { data: have } = await db.from("iptv_channels").select("id,url").limit(10000); const m = new Map((have || []).map((x: any) => [x.url, x.id]));
      const fresh = list.filter((x: any) => x && x.u && !m.has(x.u)).map((x: any, i: number) => ({ name: clean(x.n, 120), country: clean(x.c, 8), cat: clean(x.g, 16) || "ent", url: clean(x.u, 1000), tvg_id: clean(x.i, 80), logo: clean(x.l, 500), sort: (m.size + i + 1) }));
      let added = 0;
      for (let i = 0; i < fresh.length; i += 100) { const { data } = await db.from("iptv_channels").insert(fresh.slice(i, i + 100)).select("id,url"); (data || []).forEach((r: any) => m.set(r.url, r.id)); added += (data || []).length; }
      const ids = list.map((x: any) => m.get(x.u)).filter(Boolean);
      for (let i = 0; i < ids.length; i += 200) await db.from("iptv_package_channels").upsert(ids.slice(i, i + 200).map((c: number) => ({ package_id: pk, channel_id: c })));
      dropCache(); await event("import", `استيراد قنوات: ${added} جديدة من ${list.length}`);
      return json({ ok: true, added, total: list.length });
    }
    case "import_repo": { // all free channels of the قنواتي app, read from the repo (channels.js + channel_logos.json)
      const ref = /^[\w.\-\/]{1,80}$/.test(String(b.ref || "main")) ? String(b.ref || "main") : "main";
      const raw = `https://raw.githubusercontent.com/hnt45y-111/clean-tv/${ref}/`;
      const [js, lg] = await Promise.all([fetch(raw + "CleanTV/app/src/main/assets/channels.js"), fetch(raw + "tools/channel_logos.json")]);
      if (!js.ok) return json({ error: "fetch_failed", status: js.status }, 502);
      const src = await js.text(); const m = src.match(/window\.CHANNELS\s*=\s*(\[[\s\S]*\]);?\s*$/);
      if (!m) return json({ error: "parse_failed" }, 502);
      const logos = lg.ok ? await lg.json() : {};
      const list = JSON.parse(m[1]).map((x: any) => ({ ...x, l: logos[x.i] || "" }));
      return await admin(req, { op: "seed", token: b.token, channels: list, package_id: b.package_id });
    }
    case "check": {
      const r = await runCheck(Math.max(0, Number(b.offset) || 0), Math.min(80, Number(b.limit) || 60));
      const { count } = await db.from("iptv_channels").select("*", { count: "exact", head: true });
      return json({ ...r, total: count || 0 });
    }
    case "logs": {
      const [{ data: ev }, { data: cn }] = await Promise.all([
        db.from("iptv_events").select("ts,kind,text").order("id", { ascending: false }).limit(60),
        db.from("iptv_conn").select("ts,ip,ua,channel_id,user_id").order("id", { ascending: false }).limit(60),
      ]);
      const ids = [...new Set((cn || []).map((x: any) => x.user_id))]; const cids = [...new Set((cn || []).map((x: any) => x.channel_id).filter(Boolean))];
      const [{ data: us }, { data: chs }] = await Promise.all([
        db.from("iptv_users").select("id,username").in("id", ids.concat([-1])), db.from("iptv_channels").select("id,name").in("id", cids.concat([-1])),
      ]);
      const un = Object.fromEntries((us || []).map((x: any) => [x.id, x.username])), cnm = Object.fromEntries((chs || []).map((x: any) => [x.id, x.name]));
      return json({ events: ev || [], conns: (cn || []).map((x: any) => ({ ts: x.ts, ip: x.ip, ua: x.ua, user: un[x.user_id] || "", channel: cnm[x.channel_id] || "" })) });
    }
    case "purge": {
      await db.from("iptv_conn").delete().lt("ts", ago(7 * 86400)); await db.from("iptv_events").delete().lt("ts", ago(30 * 86400)); await db.from("iptv_login_fail").delete().lt("ts", ago(86400));
      return json({ ok: true });
    }
  }
  return json({ error: "unknown_op" }, 400);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    const url = new URL(req.url);
    const parts = url.pathname.replace(/^\/+/, "").split("/").filter(Boolean);
    const i = parts.indexOf("iptv"); const rest = i >= 0 ? parts.slice(i + 1) : parts;
    const base = `https://${url.host}/functions/v1/iptv`;
    const route = rest[0] || "";
    if (req.method === "POST" && (route === "admin" || route === "")) return await admin(req, await req.json().catch(() => ({})));
    if (route === "live" || route === "get.php" || route === "player_api.php" || route === "xmltv.php") return await xtream(req, url, base, route, rest);
    return json({ service: "iptv", ok: true });
  } catch (e) {
    return json({ error: "server", message: String((e as Error).message || e).slice(0, 200) }, 500);
  }
});
