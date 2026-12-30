import type { ErrorCode, SessionInfo, StreamEvent } from "../shared/types";
import { write } from "./ai";
import { hasSession, makeSessionCookie, sameText } from "./auth";
import { isSample, type Env } from "./env";
import { readRequest } from "./input";
import { writeSample } from "./sample";

const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
const fail = (code: ErrorCode, status: number) => json({ error: code }, status);

const visitor = (request: Request) => request.headers.get("CF-Connecting-IP") ?? "local";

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

/** `local` is true only under `npm run dev`, where nobody else can reach the app and a lock is just in the way. */
export async function handle(request: Request, env: Env, local = false): Promise<Response> {
  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  const passcode = env.STUDIO_PASSCODE || (local ? "local" : "");
  const unlocked = async () => local || hasSession(request.headers.get("Cookie"), passcode);

  // Without a passcode the app stays shut, so a missed setup step can't expose the AI key.
  if (!passcode) return fail("not_set_up", 503);

  if (route === "GET /api/session") {
    const info: SessionInfo = { unlocked: await unlocked(), sample: isSample(env) };
    return json(info);
  }

  if (route === "POST /api/unlock") {
    if (!(await env.UNLOCK_LIMIT.limit({ key: visitor(request) })).success) return fail("too_many", 429);
    const body = (await readJson(request)) as { passcode?: unknown } | null;
    if (typeof body?.passcode !== "string" || !(await sameText(body.passcode, passcode))) return fail("wrong_passcode", 401);
    return json({ ok: true }, 200, { "Set-Cookie": await makeSessionCookie(passcode, url.protocol === "https:") });
  }

  if (route === "POST /api/generate") {
    if (!(await unlocked())) return fail("locked", 401);
    if (!(await env.GENERATE_LIMIT.limit({ key: visitor(request) })).success) return fail("too_many", 429);
    const input = readRequest(await readJson(request));
    if (!input) return fail("bad_input", 400);

    const stop = new AbortController();
    if (isSample(env)) return streamed(writeSample(input, stop.signal), stop);
    if (!env.GEMINI_API_KEY) return fail("not_set_up", 503);
    return streamed(write(input, env.GEMINI_API_KEY, stop.signal), stop);
  }

  return json({ error: "not_found" }, 404);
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

// Vite replaces DEV with a fixed false when it builds, so the live site can't be talked into skipping the lock.
export default { fetch: (request, env) => handle(request, env, import.meta.env.DEV) } satisfies ExportedHandler<Env>;
