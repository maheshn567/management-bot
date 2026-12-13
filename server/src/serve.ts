// Runs the handler on Node's http server. In a Supabase Edge Function this file becomes Deno.serve(handler).
import { createServer } from "node:http";
import { loadConfig, ConfigError } from "./config.ts";
import { createLlm } from "./llm.ts";
import { createHandler } from "./handler.ts";

let config;
try {
  config = loadConfig(process.env);
} catch (error) {
  if (error instanceof ConfigError) { console.error(`Can't start: ${error.message}`); process.exit(1); }
  throw error;
}
const handler = createHandler({ config, llm: createLlm(config) });

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 64 * 1024) { res.writeHead(413).end(); return; }
    chunks.push(chunk);
  }
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
  // The rate limiter keys on x-forwarded-for. Only trust a client-sent value behind a proxy you
  // control (TRUST_PROXY=1); otherwise use the real connection address so it can't be spoofed.
  if (process.env.TRUST_PROXY !== "1" || !req.headers["x-forwarded-for"]) {
    headers.set("x-forwarded-for", req.socket.remoteAddress ?? "local");
  }
  const hasBody = req.method !== "GET" && req.method !== "HEAD" && chunks.length > 0;
  const response = await handler(new Request(`http://localhost${req.url}`, {
    method: req.method, headers, body: hasBody ? Buffer.concat(chunks) : undefined,
  }));
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(config.port, () => {
  console.log(`Chat server for ${config.companyName} on http://localhost:${config.port}/chat (backend: ${config.backend})`);
});
