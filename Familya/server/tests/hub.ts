// A stand-in for the realtime service, for tests on a phone: whatever is sent to a topic goes on to the phones that listen to it.
const topics = new Map<string, Set<WebSocket>>();
Deno.serve({ port: 8792, hostname: "127.0.0.1", onListen() {} }, async (r) => {
  if (new URL(r.url).pathname.endsWith("/websocket")) {
    const { socket, response } = Deno.upgradeWebSocket(r);
    socket.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.event === "phx_join") topics.set(m.topic, (topics.get(m.topic) ?? new Set()).add(socket));
      if (m.event === "phx_join" || m.event === "heartbeat") socket.send(JSON.stringify({ topic: m.topic, event: "phx_reply", payload: { status: "ok", response: {} }, ref: m.ref }));
    };
    socket.onclose = () => topics.forEach((s) => s.delete(socket));
    socket.onerror = () => {};
    return response;
  }
  const b = await r.json();
  for (const m of b.messages ?? []) {
    for (const s of topics.get(`realtime:${m.topic}`) ?? []) {
      if (s.readyState === WebSocket.OPEN) s.send(JSON.stringify({ topic: `realtime:${m.topic}`, event: "broadcast", payload: { event: m.event, payload: m.payload, type: "broadcast" }, ref: null }));
    }
  }
  return new Response(null, { status: 202 });
});
