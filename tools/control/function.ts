// وسيط التحكم عن بعد: a phone sends a short allowlisted command to a screen it was paired with (PIN), the screen polls and acks.
// See README.md. Secrets: none beyond the service role that Supabase provides. Tables: schema.sql (RLS on, no policies).
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const CODE = /^[A-HJ-NP-Z2-9]{10}$/;
const ALPH = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const KEYS = new Set(["up", "down", "left", "right", "ok", "back", "home", "vol_up", "vol_down", "mute"]);
const PKG = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+){1,6}$/;
const ALLOWED = new Set(["ping", "key", "launch"]);
const PIN_TTL = 5 * 60 * 1000;
const iso = (d: Date) => d.toISOString();
const ago = (ms: number) => iso(new Date(Date.now() - ms));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function rnd(n: number, al: string) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return [...b].map((x) => al[x % al.length]).join("");
}
async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
// the device that signed the request, or null
async function auth(b: any, kind?: "phone" | "tv") {
  if (!b || !CODE.test(String(b.code || "")) || String(b.token || "").length < 20) return null;
  const { data } = await db.from("ctrl_devices").select("code,token_hash,name,kind").eq("code", b.code).maybeSingle();
  if (!data || data.token_hash !== await sha(String(b.token))) return null;
  if (kind && data.kind !== kind) return null;
  db.from("ctrl_devices").update({ last_seen: iso(new Date()) }).eq("code", b.code).then(() => {});
  return data;
}
async function purge() {
  await db.from("ctrl_cmds").delete().lt("expires_at", iso(new Date()));
  await db.from("ctrl_pins").delete().lt("expires_at", iso(new Date()));
  await db.from("ctrl_fail").delete().lt("ts", ago(24 * 3600 * 1000));
}

async function handle(b: any) {
  switch (b.op) {
    case "register": {
      const kind = b.kind === "tv" ? "tv" : b.kind === "phone" ? "phone" : null;
      if (!kind) return json({ error: "bad_kind" }, 400);
      const code = rnd(10, ALPH), token = rnd(40, ALPH + "abcdefghijkmnpqrstuvwxyz");
      const name = String(b.name ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60);
      const { error } = await db.from("ctrl_devices").insert({ code, token_hash: await sha(token), name, kind });
      if (error) return json({ error: "server" }, 500);
      return json({ code, token, kind });
    }

    case "pin": { // screen asks for a pairing PIN
      const me = await auth(b, "tv"); if (!me) return json({ error: "auth" }, 401);
      await db.from("ctrl_pins").delete().eq("screen", me.code);
      const pin = rnd(6, "0123456789"), expires = new Date(Date.now() + PIN_TTL);
      const { error } = await db.from("ctrl_pins").insert({ pin, screen: me.code, expires_at: iso(expires) });
      if (error) return json({ error: "server" }, 500);
      return json({ pin, expires_at: iso(expires) });
    }

    case "pair": { // phone enters the PIN shown on the screen
      const me = await auth(b, "phone"); if (!me) return json({ error: "auth" }, 401);
      const { count } = await db.from("ctrl_fail").select("*", { count: "exact", head: true }).eq("code", me.code).gt("ts", ago(15 * 60 * 1000));
      if ((count || 0) >= 5) return json({ error: "too_many" }, 429);
      const pin = String(b.pin || "").replace(/\D/g, "");
      const { data: p } = pin.length === 6 ? await db.from("ctrl_pins").select("screen,expires_at").eq("pin", pin).maybeSingle() : { data: null };
      if (!p || new Date(p.expires_at) < new Date()) {
        await db.from("ctrl_fail").insert({ code: me.code });
        return json({ error: "bad_pin" }, 401);
      }
      await db.from("ctrl_pins").delete().eq("pin", pin);
      const { data: scr } = await db.from("ctrl_devices").select("code,name").eq("code", p.screen).maybeSingle();
      if (!scr) return json({ error: "gone" }, 404);
      await db.from("ctrl_links").upsert({ phone: me.code, screen: scr.code });
      return json({ screen: scr.code, name: scr.name });
    }

    case "links": {
      const me = await auth(b, "phone"); if (!me) return json({ error: "auth" }, 401);
      const { data: l } = await db.from("ctrl_links").select("screen").eq("phone", me.code);
      const ids = (l || []).map((x: any) => x.screen).concat(["-"]);
      const { data: d } = await db.from("ctrl_devices").select("code,name,last_seen").in("code", ids);
      const now = Date.now();
      return json({ screens: (d || []).map((x: any) => ({ code: x.code, name: x.name, online: now - new Date(x.last_seen).getTime() < 90000 })) });
    }

    case "unpair": {
      const me = await auth(b, "phone"); if (!me) return json({ error: "auth" }, 401);
      await db.from("ctrl_links").delete().eq("phone", me.code).eq("screen", String(b.screen || ""));
      return json({ ok: true });
    }

    case "send": {
      const me = await auth(b, "phone"); if (!me) return json({ error: "auth" }, 401);
      const to = String(b.to || "");
      const type = String(b.type || "");
      if (!CODE.test(to) || !ALLOWED.has(type)) return json({ error: "bad_input" }, 400);
      const payload = b.payload && typeof b.payload === "object" ? b.payload : {};
      if (type === "key" && !KEYS.has(payload.key)) return json({ error: "bad_key" }, 400);
      if (type === "launch" && !PKG.test(String(payload.pkg || ""))) return json({ error: "bad_pkg" }, 400);
      const { data: link } = await db.from("ctrl_links").select("screen").eq("phone", me.code).eq("screen", to).maybeSingle();
      if (!link) return json({ error: "not_paired" }, 403);
      const { count } = await db.from("ctrl_cmds").select("*", { count: "exact", head: true }).eq("from_code", me.code).gt("created_at", ago(60000));
      if ((count || 0) >= 60) return json({ error: "rate" }, 429);
      const clean = type === "key" ? { key: payload.key } : type === "launch" ? { pkg: payload.pkg } : {};
      const { data, error } = await db.from("ctrl_cmds").insert({ from_code: me.code, to_code: to, type, payload: clean }).select("id").single();
      if (error) return json({ error: "server" }, 500);
      return json({ id: data.id });
    }

    case "status": {
      const me = await auth(b, "phone"); if (!me) return json({ error: "auth" }, 401);
      const { data } = await db.from("ctrl_cmds").select("done_at,result").eq("id", String(b.id || "")).eq("from_code", me.code).maybeSingle();
      if (!data) return json({ error: "nf" }, 404);
      return json({ done: !!data.done_at, result: data.result ?? null });
    }

    case "poll": { // screen waits up to ~20 s for commands
      const me = await auth(b, "tv"); if (!me) return json({ error: "auth" }, 401);
      if (Math.random() < 0.05) await purge();
      const until = Date.now() + 20000;
      while (true) {
        const { data } = await db.from("ctrl_cmds").select("id,from_code,type,payload")
          .eq("to_code", me.code).is("delivered_at", null).gt("expires_at", iso(new Date())).order("created_at").limit(20);
        if (data && data.length) {
          const ids = data.map((x: any) => x.id);
          await db.from("ctrl_cmds").update({ delivered_at: iso(new Date()) }).in("id", ids).is("delivered_at", null);
          return json({ cmds: data.map((x: any) => ({ id: x.id, from: x.from_code, type: x.type, payload: x.payload })) });
        }
        if (Date.now() > until) return json({ cmds: [] });
        await sleep(2000);
      }
    }

    case "ack": {
      const me = await auth(b, "tv"); if (!me) return json({ error: "auth" }, 401);
      const raw = b.result && typeof b.result === "object" ? b.result : {};
      const result = JSON.stringify(raw).length <= 2000 ? raw : {};
      await db.from("ctrl_cmds").update({ done_at: iso(new Date()), result })
        .eq("id", String(b.id || "")).eq("to_code", me.code);
      return json({ ok: true });
    }
  }
  return json({ error: "unknown_op" }, 400);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    if (req.method !== "POST") return json({ service: "control", ok: true });
    const b = await req.json().catch(() => ({}));
    return await handle(b);
  } catch (e) {
    return json({ error: "server", message: String((e as Error).message || e).slice(0, 200) }, 500);
  }
});
