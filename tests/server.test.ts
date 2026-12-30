import { afterEach, describe, expect, it, vi } from "vitest";
import type { StreamEvent } from "../shared/types";
import { MODELS, resting } from "../worker/ai";
import { Daily, resetsAt, today, visitorOf } from "../worker/daily";
import type { Env } from "../worker/env";
import { handle } from "../worker/index";
import { schemaFor, userPrompt } from "../worker/prompt";

const allow = { limit: async () => ({ success: true }) } as unknown as RateLimit;
const deny = { limit: async () => ({ success: false }) } as unknown as RateLimit;

/** The real counter, on a storage that lives in memory. */
function counter(vars: Partial<Env> = {}) {
  const kept = new Map<string, unknown>();
  const storage = {
    get: async (k: string) => kept.get(k),
    put: async (k: string | object, v?: unknown) => (typeof k === "string" ? void kept.set(k, v) : Object.entries(k).forEach(([a, b]) => kept.set(a, b))),
    deleteAll: async () => kept.clear(),
    setAlarm: async () => {},
  };
  const daily = new Daily({ storage } as unknown as DurableObjectState, vars as Env);
  return { daily, kept, DAILY: { getByName: () => daily } as unknown as Env["DAILY"] };
}
const env = (over: Partial<Env> = {}): Env => ({ GEMINI_API_KEY: "test-key", GENERATE_LIMIT: allow, DAILY: counter().DAILY, ...over });

const song = { kind: "song", topic: "rain", mood: "", credits: "" };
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

describe("daily limit", () => {
  const from = (address: string) => ({ "CF-Connecting-IP": address });
  const session = (e: Env) => handle(new Request("https://x.test/api/session"), e);

  it("lets anyone in, without a passcode", async () => {
    fakeAi(sse(say("{}", "STOP")));
    expect((await handle(post("/api/generate", song), env())).status).toBe(200);
    expect((await handle(post("/api/unlock", { passcode: "x" }), env())).status).toBe(404);
  });

  it("counts down, then stops before reaching the AI and says when to come back", async () => {
    const calls = fakeAi(sse(say("{}", "STOP")));
    const e = env({ DAILY: counter({ DAILY_PER_VISITOR: "2" }).DAILY });
    const go = () => handle(post("/api/generate", song, from("1.1.1.1")), e);
    expect((await events(await go())).at(-1)).toMatchObject({ t: "done", left: 1 });
    expect((await events(await go())).at(-1)).toMatchObject({ t: "done", left: 0 });
    const res = await go();
    expect(res.status).toBe(429);
    const body = (await res.json()) as { error: string; resetsAt: number };
    expect(body.error).toBe("daily_yours");
    expect(body.resetsAt).toBeGreaterThan(Date.now());
    expect(calls).toHaveLength(2);
    // Somebody else still has theirs.
    expect((await handle(post("/api/generate", song, from("2.2.2.2")), e)).status).toBe(200);
  });

  it("stops everyone once the whole site has used its share", async () => {
    const { daily } = counter({ DAILY_TOTAL: "3" });
    for (const who of ["a", "b", "c"]) expect((await daily.take(who)).ok).toBe(true);
    expect(await daily.take("d")).toEqual({ ok: false, code: "daily_everyone" });
  });

  it("gives the turn back when the AI is the problem, but not when the topic is", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { DAILY, kept } = counter();
    fakeAi(apiError(403, "suspended"));
    await events(await handle(post("/api/generate", song), env({ DAILY })));
    expect(kept.get("total")).toBe(0);
    fakeAi(sse({ promptFeedback: { blockReason: "SAFETY" } }));
    await events(await handle(post("/api/generate", song), env({ DAILY })));
    expect(kept.get("total")).toBe(1);
  });

  it("starts afresh, and forgets every address, on a new day", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-30T12:00:00Z") });
    const { daily, kept } = counter({ DAILY_PER_VISITOR: "1" });
    await daily.take("1.1.1.1");
    expect((await daily.take("1.1.1.1")).ok).toBe(false);
    vi.setSystemTime(resetsAt() + 60_000);
    await daily.alarm();
    expect(kept.size).toBe(0);
    expect((await daily.take("1.1.1.1")).ok).toBe(true);
  });

  it("uses Google's day, which starts at midnight in California", () => {
    expect(today(Date.parse("2026-12-30T07:59:59Z"))).toBe("2026-12-29");
    expect(today(Date.parse("2026-12-30T08:00:00Z"))).toBe("2026-12-30");
    expect(resetsAt(Date.parse("2026-12-30T07:00:00.500Z"))).toBe(Date.parse("2026-12-30T08:00:00Z"));
    expect(resetsAt(Date.parse("2026-12-30T08:00:00Z"))).toBe(Date.parse("2026-12-31T08:00:00Z"));
  });

  it("treats one home's block of addresses as one visitor", () => {
    expect(visitorOf("203.0.113.7")).toBe("203.0.113.7");
    expect(visitorOf("2001:db8:0:1:aaaa::1")).toBe(visitorOf("2001:0db8::1:bbbb:2:3:4"));
    expect(visitorOf("2001:db8:0:2::1")).not.toBe(visitorOf("2001:db8:0:1::1"));
  });

  it("falls back to safe numbers when the settings are missing or wrong", async () => {
    for (const wrong of [undefined, "", "lots", "-1"]) expect(await counter({ DAILY_PER_VISITOR: wrong }).daily.take("a")).toEqual({ ok: true, left: 19 });
  });

  it("counts nothing on your own computer", async () => {
    fakeAi(sse(say("{}", "STOP")));
    const { DAILY, kept } = counter();
    expect((await events(await handle(post("/api/generate", song), env({ DAILY }), true))).at(-1)).toEqual({ t: "done", sample: false });
    expect(kept.size).toBe(0);
  });

  it("only serves samples when asked to and there is no key", async () => {
    expect(await (await session(env({ DEMO_MODE: "true" }))).json()).toEqual({ sample: false });
    expect(await (await session(env({ DEMO_MODE: "true", GEMINI_API_KEY: "" }))).json()).toEqual({ sample: true });
    expect((await session(env({ GEMINI_API_KEY: "" }))).status).toBe(503);
    expect((await handle(post("/api/generate", song), env({ GEMINI_API_KEY: "" }))).status).toBe(503);
  });
});

describe("generate", () => {
  it("limits requests and refuses bad input before counting or paying for anything", async () => {
    const calls = fakeAi(sse(say("{}", "STOP")));
    const { DAILY, kept } = counter();
    expect((await handle(post("/api/generate", song), env({ GENERATE_LIMIT: deny, DAILY }))).status).toBe(429);
    for (const bad of [{}, { ...song, kind: "poem" }, { ...song, topic: "  " }, { ...song, topic: "x".repeat(601) }, { ...song, section: "titles" }, { ...song, section: "nope", current: {} }])
      expect((await handle(post("/api/generate", bad), env({ DAILY }))).status).toBe(400);
    expect(calls).toHaveLength(0);
    expect(kept.size).toBe(0);
  });

  const ask = async (body: object = song) => events(await handle(post("/api/generate", body), env()));

  it("passes the writing through, leaves out the thinking, and finishes", async () => {
    const calls = fakeAi(sse(say("hmm", undefined, true), say('{"titles":'), say('["बारिश 🌧️"]}'), say("", "STOP")));
    expect(await ask()).toEqual([{ t: "delta", text: '{"titles":' }, { t: "delta", text: '["बारिश 🌧️"]}' }, { t: "done", sample: false, left: 19 }]);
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
      expect((await ask()).at(-1)).toEqual({ t: "done", sample: false, left: 19 });
      expect(calls.map((c) => c.model)).toEqual(MODELS.slice(0, 2));
    }
  });

  it("starts again with the next model when one breaks off half way", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeAi(sse(say('{"titles":[{"te'), { error: { code: 503 } }), sse(say("{}", "STOP")));
    expect(await ask()).toEqual([{ t: "delta", text: '{"titles":[{"te' }, { t: "restart" }, { t: "delta", text: "{}" }, { t: "done", sample: false, left: 19 }]);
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
    expect((await answer).at(-1)).toEqual({ t: "done", sample: false, left: 19 });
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
    expect((await ask()).at(-1)).toEqual({ t: "done", sample: false, left: 19 });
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
});

it("asks for one section only when rewriting", () => {
  expect(Object.keys(schemaFor("hashtags").properties as object)).toEqual(["hashtags"]);
  const prompt = userPrompt({ kind: "film", topic: "sea", mood: "", credits: "", section: "titles", current: { titles: [{ text: "Old one", angle: "Bold" }], description: "", hashtags: [] } });
  expect(prompt).toContain("Rewrite only the titles");
  expect(prompt).toContain("Old one");
});
