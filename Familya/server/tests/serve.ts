// starts the function on a fixed port for the tests
const serve = Deno.serve;
// deno-lint-ignore no-explicit-any
(Deno as any).serve = (h: Deno.ServeHandler) => serve({ port: Number(Deno.env.get("PORT")), onListen() {} }, h);
await import("../function.ts");
