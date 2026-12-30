import type { ErrorCode, SessionInfo, StreamEvent } from "../shared/types";
import { write } from "./ai";
import { resetsAt, visitorOf } from "./daily";
import { isSample, type Env } from "./env";
import { readRequest } from "./input";
import { writeSample } from "./sample";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (code: ErrorCode, status: number) => json({ error: code }, status);

async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) return null;
  const raw = await request.text();
  if (raw.length > 40_000) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** `local` is true only under `npm run dev`, where nobody else can reach the app and a limit is just in the way. */
export async function handle(request: Request, env: Env, local = false): Promise<Response> {
  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;

  if (!env.GEMINI_API_KEY && !isSample(env)) return fail("not_set_up", 503);

  if (route === "GET /api/session") {
    const info: SessionInfo = { sample: isSample(env) };
    return json(info);
  }

  if (route === "POST /api/generate") {
    const visitor = visitorOf(request.headers.get("CF-Connecting-IP") ?? "local");
    if (!(await env.GENERATE_LIMIT.limit({ key: visitor })).success) return fail("too_many", 429);
    const input = readRequest(await readJson(request));
    if (!input) return fail("bad_input", 400);

    const stop = new AbortController();
    const events = isSample(env) ? writeSample(input, stop.signal) : write(input, env.GEMINI_API_KEY!, stop.signal);
    if (local) return streamed(events, stop);

    const daily = env.DAILY.getByName("everyone");
    const turn = await daily.take(visitor);
    if (!turn.ok) return json({ error: turn.code, resetsAt: resetsAt() }, 429);
    return streamed(counted(events, turn.left, () => daily.giveBack(visitor)), stop);
  }

  return json({ error: "not_found" }, 404);
}

/** Failures the visitor couldn't help, and that cost none of the free allowance. */
const NOT_THEIR_FAULT = new Set<ErrorCode>(["ai_busy", "ai_quota", "ai_key", "unknown"]);

/** Says how many turns are left when it's done, and gives the turn back if the AI let them down. */
async function* counted(events: AsyncGenerator<StreamEvent>, left: number, giveBack: () => Promise<void>): AsyncGenerator<StreamEvent> {
  for await (const event of events) {
    if (event.t === "error" && NOT_THEIR_FAULT.has(event.code)) await giveBack();
    yield event.t === "done" ? { ...event, left } : event;
  }
}

/** Sends events as they happen, and stops paying for the AI if the page goes away. */
function streamed(events: AsyncGenerator<StreamEvent>, stop: AbortController): Response {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await events.next();
      if (done) controller.close();
      else controller.enqueue(enc.encode(JSON.stringify(value) + "\n"));
    },
    cancel() {
      stop.abort();
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}

// Vite replaces DEV with a fixed false when it builds, so the live site can't be talked into skipping the limits.
export { Daily } from "./daily";
export default { fetch: (request, env) => handle(request, env, import.meta.env.DEV) } satisfies ExportedHandler<Env>;
