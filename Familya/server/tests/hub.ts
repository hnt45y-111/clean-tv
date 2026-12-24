// A stand-in for the realtime service and the storage, for tests on a phone: whatever is sent to a topic goes on to the phones that listen to it,
// and the files of new versions come from the folder RELEASES.
const topics = new Map<string, Set<WebSocket>>();
function pass(topic: string, body: unknown, from?: WebSocket) {
  for (const s of topics.get(topic) ?? []) {
    if (s !== from && s.readyState === WebSocket.OPEN) s.send(JSON.stringify({ topic, event: "broadcast", payload: body, ref: null }));
  }
}
Deno.serve({ port: 8792, hostname: "127.0.0.1", onListen() {} }, async (r) => {
  const path = new URL(r.url).pathname;
  if (path.endsWith("/websocket")) {
    const { socket, response } = Deno.upgradeWebSocket(r);
    socket.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.event === "phx_join") topics.set(m.topic, (topics.get(m.topic) ?? new Set()).add(socket));
      if (m.event === "phx_leave") topics.get(m.topic)?.delete(socket);
      if (["phx_join", "phx_leave", "heartbeat"].includes(m.event)) socket.send(JSON.stringify({ topic: m.topic, event: "phx_reply", payload: { status: "ok", response: {} }, ref: m.ref }));
      // only who has joined may speak
      if (m.event === "broadcast" && topics.get(m.topic)?.has(socket)) pass(m.topic, m.payload, socket);
    };
    socket.onclose = () => topics.forEach((s) => s.delete(socket));
    socket.onerror = () => {};
    return response;
  }
  if (path.startsWith("/storage/v1/object/sign/familya/")) {
    if (r.method === "POST") return Response.json({ signedURL: path.replace("/storage/v1", "") + "?token=t" });
    return new Response((await Deno.open(`${Deno.env.get("RELEASES")}/${path.split("/").pop()}`)).readable);
  }
  const b = await r.json();
  for (const m of b.messages ?? []) pass(`realtime:${m.topic}`, { event: m.event, payload: m.payload, type: "broadcast" });
  return new Response(null, { status: 202 });
});
