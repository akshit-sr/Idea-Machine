import { afterEach, describe, expect, it, vi } from "vitest";
import type { StreamEvent } from "../shared/types";
import { MODELS, resting } from "../worker/ai";
import { hasSession, makeSessionCookie } from "../worker/auth";
import type { Env } from "../worker/env";
import { handle } from "../worker/index";
import { schemaFor, userPrompt } from "../worker/prompt";

const PASS = "test-passcode";
const allow = { limit: async () => ({ success: true }) } as unknown as RateLimit;
const deny = { limit: async () => ({ success: false }) } as unknown as RateLimit;
const env = (over: Partial<Env> = {}): Env => ({ STUDIO_PASSCODE: PASS, GEMINI_API_KEY: "test-key", UNLOCK_LIMIT: allow, GENERATE_LIMIT: allow, ...over });

const song = { kind: "song", topic: "rain", mood: "", credits: "" };
const cookie = async () => (await makeSessionCookie(PASS, true)).split(";")[0]!;
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://x.test${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
const events = async (res: Response) => (await res.text()).trim().split("\n").map((l) => JSON.parse(l) as StreamEvent);

/** Stands in for Gemini. Each request gets the next reply; the last one repeats. */
function fakeAi(...replies: (() => Response)[]) {
  const calls: { url: string; model: string; body: any; headers: Headers }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, model: /models\/([^:]+):/.exec(url)![1]!, body: JSON.parse(String(init.body)), headers: new Headers(init.headers) });
    return replies[Math.min(calls.length, replies.length) - 1]!();
  });
  return calls;
}
const say = (text: string, finishReason?: string, thought?: boolean) => ({ candidates: [{ content: { role: "model", parts: [{ text, thought }] }, finishReason }] });
/** Sends the reply a few bytes at a time, so lines and letters are cut in awkward places. */
const sse = (...chunks: object[]) => () => {
  const bytes = new TextEncoder().encode(chunks.map((c) => `data: ${JSON.stringify(c)}\r\n\r\n`).join(""));
  let at = 0;
  return new Response(new ReadableStream({ pull: (c) => (at < bytes.length ? c.enqueue(bytes.slice(at, (at += 7))) : c.close()) }));
};
const apiError = (status: number, message = "", reason = "") => () => Response.json({ error: { code: status, message, details: [{ reason }] } }, { status });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  resting.clear();
});

describe("passcode", () => {
  it("stays shut when no passcode has been set", async () => {
    expect((await handle(post("/api/generate", song), env({ STUDIO_PASSCODE: undefined }))).status).toBe(503);
  });

  it("is not asked for on your own computer", async () => {
    fakeAi(sse(say("{}", "STOP")));
    expect((await handle(post("/api/generate", song), env({ STUDIO_PASSCODE: undefined }), true)).status).toBe(200);
  });

  it("turns down a wrong passcode and gives no cookie", async () => {
    const res = await handle(post("/api/unlock", { passcode: "nope" }), env());
    expect(res.status).toBe(401);
    expect(res.headers.get("Set-Cookie")).toBeNull();
  });

  it("accepts the right one with a locked-down cookie", async () => {
    const res = await handle(post("/api/unlock", { passcode: PASS }), env());
    expect(res.status).toBe(200);
    for (const part of ["HttpOnly", "SameSite=Strict", "Secure"]) expect(res.headers.get("Set-Cookie")).toContain(part);
    expect(res.headers.get("Set-Cookie")).not.toContain(PASS);
  });

  it("limits guesses", async () => {
    expect((await handle(post("/api/unlock", { passcode: PASS }), env({ UNLOCK_LIMIT: deny }))).status).toBe(429);
  });

  it("rejects forged, altered, expired and old-passcode sessions", async () => {
    const good = await cookie();
    expect(await hasSession(good, PASS)).toBe(true);
    expect(await hasSession(`other=1; ${good}`, PASS)).toBe(true);
    expect(await hasSession(good, "new-passcode")).toBe(false);
    expect(await hasSession(good.replace(/=(\d+)/, (_, n) => `=${Number(n) + 1}`), PASS)).toBe(false);
    expect(await hasSession(good, PASS, Date.now() + 31 * 864e5)).toBe(false);
    for (const bad of [null, "", "im_session=", "im_session=9999999999.", "im_session=9999999999.abc"]) expect(await hasSession(bad, PASS)).toBe(false);
  });
});

describe("generate", () => {
  it("never reaches the AI without a session", async () => {
    const calls = fakeAi(sse(say("{}", "STOP")));
    expect((await handle(post("/api/generate", song), env())).status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it("limits requests and refuses bad input before paying for anything", async () => {
    const calls = fakeAi(sse(say("{}", "STOP")));
    const Cookie = await cookie();
    expect((await handle(post("/api/generate", song, { Cookie }), env({ GENERATE_LIMIT: deny }))).status).toBe(429);
    for (const bad of [{}, { ...song, kind: "poem" }, { ...song, topic: "  " }, { ...song, topic: "x".repeat(601) }, { ...song, section: "titles" }, { ...song, section: "nope", current: {} }])
      expect((await handle(post("/api/generate", bad, { Cookie }), env())).status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  const ask = async (body: object = song) => events(await handle(post("/api/generate", body, { Cookie: await cookie() }), env()));

  it("passes the writing through, leaves out the thinking, and finishes", async () => {
    const calls = fakeAi(sse(say("hmm", undefined, true), say('{"titles":'), say('["बारिश 🌧️"]}'), say("", "STOP")));
    expect(await ask()).toEqual([{ t: "delta", text: '{"titles":' }, { t: "delta", text: '["बारिश 🌧️"]}' }, { t: "done", sample: false }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.body.generationConfig).toMatchObject({ responseMimeType: "application/json", responseJsonSchema: { type: "object" } });
  });

  it("sends the key in a header, never in the address", async () => {
    const calls = fakeAi(sse(say("{}", "STOP")));
    await ask();
    expect(calls[0]!.headers.get("x-goog-api-key")).toBe("test-key");
    expect(calls[0]!.url).not.toContain("test-key");
  });

  it.each([
    ["SAFETY", "declined"],
    ["PROHIBITED_CONTENT", "declined"],
    ["MAX_TOKENS", "incomplete"],
    [undefined, "incomplete"],
  ])("reports a %s stop as %s", async (reason, code) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeAi(sse(say('{"tit', reason)));
    expect((await ask()).at(-1)).toEqual({ t: "error", code });
  });

  it("reports a blocked topic as declined", async () => {
    fakeAi(sse({ promptFeedback: { blockReason: "SAFETY" } }));
    expect(await ask()).toEqual([{ t: "error", code: "declined" }]);
  });

  it("moves to the next free model when one is full, busy or retired", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const status of [429, 503, 404]) {
      resting.clear();
      const calls = fakeAi(apiError(status), sse(say("{}", "STOP")));
      expect((await ask()).at(-1)).toEqual({ t: "done", sample: false });
      expect(calls.map((c) => c.model)).toEqual(MODELS.slice(0, 2));
    }
  });

  it("starts again with the next model when one breaks off half way", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeAi(sse(say('{"titles":[{"te'), { error: { code: 503 } }), sse(say("{}", "STOP")));
    expect(await ask()).toEqual([{ t: "delta", text: '{"titles":[{"te' }, { t: "restart" }, { t: "delta", text: "{}" }, { t: "done", sample: false }]);
  });

  it("does not wait for a model that says nothing", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const models: string[] = [];
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
      models.push(url);
      if (models.length > 1) return Promise.resolve(sse(say("{}", "STOP"))());
      return new Promise((_, no) => init.signal!.addEventListener("abort", () => no(new DOMException("", "AbortError"))));
    });
    const answer = ask();
    while (!models.length) await new Promise((r) => setImmediate(r));
    await vi.advanceTimersByTimeAsync(7_500);
    expect((await answer).at(-1)).toEqual({ t: "done", sample: false });
    expect(models).toHaveLength(2);
  });

  it("skips a struggling model for a minute, then gives it another chance", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const calls = fakeAi(apiError(503), sse(say("{}", "STOP")));
    await ask();
    await ask();
    expect(calls.map((c) => c.model)).toEqual([MODELS[0], MODELS[1], MODELS[1]]);
    resting.set(MODELS[0]!, Date.now() - 1);
    await ask();
    expect(calls.at(-1)!.model).toBe(MODELS[0]);
  });

  it("gives the two steady models a second try when everything is overloaded", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const busy = apiError(503);
    const calls = fakeAi(busy, busy, busy, busy, busy, sse(say("{}", "STOP")));
    expect((await ask()).at(-1)).toEqual({ t: "done", sample: false });
    expect(calls.map((c) => c.model)).toEqual([...MODELS, ...MODELS.slice(2)]);
  });

  it("says the free limit is used up only after trying every model", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const calls = fakeAi(apiError(429));
    expect(await ask()).toEqual([{ t: "error", code: "ai_quota" }]);
    expect(calls.map((c) => c.model)).toEqual(MODELS);
  });

  it.each([
    [400, "API key not valid. Please pass a valid API key.", "API_KEY_INVALID", "ai_key"],
    [403, "Consumer 'api_key:test-key' has been suspended.", "CONSUMER_SUSPENDED", "ai_key"],
    [400, "Unknown field", "", "unknown"],
  ])("stops at once on a %i (%s), without logging the key", async (status, message, reason, code) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    log.mockClear();
    const calls = fakeAi(apiError(status, message, reason));
    expect(await ask()).toEqual([{ t: "error", code }]);
    expect(calls).toHaveLength(1);
    expect(JSON.stringify(log.mock.calls)).not.toContain("test-key");
  });

  it("only serves samples when asked to and there is no key", async () => {
    const Cookie = await cookie();
    const session = (e: Env) => handle(new Request("https://x.test/api/session", { headers: { Cookie } }), e).then((r) => r.json());
    expect(await session(env({ DEMO_MODE: "true" }))).toEqual({ unlocked: true, sample: false });
    expect(await session(env({ DEMO_MODE: "true", GEMINI_API_KEY: "" }))).toEqual({ unlocked: true, sample: true });
    expect((await handle(post("/api/generate", song, { Cookie }), env({ GEMINI_API_KEY: "" }))).status).toBe(503);
  });
});

it("asks for one section only when rewriting", () => {
  expect(Object.keys(schemaFor("hashtags").properties as object)).toEqual(["hashtags"]);
  const prompt = userPrompt({ kind: "film", topic: "sea", mood: "", credits: "", section: "titles", current: { titles: [{ text: "Old one", angle: "Bold" }], description: "", hashtags: [] } });
  expect(prompt).toContain("Rewrite only the titles");
  expect(prompt).toContain("Old one");
});
