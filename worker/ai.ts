import type { ErrorCode, GenerateRequest, StreamEvent } from "../shared/types";
import { SYSTEM, schemaFor, userPrompt } from "./prompt";

// This file is the only one that knows which AI is in use. To switch provider,
// keep the signature of `write` and yield the same JSON text.

/** Tried in order. Each has its own free allowance, so a full one hands over to the next. */
const BEST = ["gemini-3.8-flash", "gemini-3.6-flash"];
/** Plainer writers, but they usually answer even when the best ones are overloaded. */
const STEADY = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
export const MODELS = [...BEST, ...STEADY];
const THINKING = "low";
/** How long a model may stay silent before the next one takes over. */
const PATIENCE_MS = { best: 6_000, steady: 12_000 };
/** A model that is overloaded or full is skipped for a minute, so only one request pays for finding out. */
const REST_MS = 60_000;
const RETRY_MS = 1_500;
export const resting = new Map<string, number>();
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

/** The parts of Gemini's reply that we read. */
interface Chunk {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { code?: number };
}

const DECLINED = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"]);

export async function* write(req: GenerateRequest, apiKey: string, signal: AbortSignal): AsyncGenerator<StreamEvent> {
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: "user", parts: [{ text: userPrompt(req) }] }],
    generationConfig: {
      maxOutputTokens: 16_000,
      thinkingConfig: { thinkingLevel: THINKING },
      responseMimeType: "application/json",
      responseJsonSchema: schemaFor(req.section),
    },
  });
  let failure: ErrorCode = "ai_busy";
  // The steady ones get a second try, because an overload often lasts only a moment.
  const awake = MODELS.filter((m) => (resting.get(m) ?? 0) < Date.now());
  const full = new Set<string>();
  for (const [i, model] of [...awake, ...STEADY].entries()) {
    if (full.has(model)) continue;
    if (i === awake.length && i > 0) await new Promise((r) => setTimeout(r, RETRY_MS));
    let wrote = false;
    let code: ErrorCode | undefined;
    for await (const event of attempt(model, body, apiKey, signal, BEST.includes(model) ? PATIENCE_MS.best : PATIENCE_MS.steady)) {
      if (event.t === "error") code = event.code;
      else {
        wrote ||= event.t === "delta";
        yield event;
      }
    }
    if (!code || signal.aborted) return;
    // Another model may do better at anything except a bad key or a topic it won't write about.
    if (code === "ai_key" || code === "declined" || code === "unknown") {
      yield { t: "error", code };
      return;
    }
    if (code !== "ai_busy") failure = code;
    if (code === "ai_quota") full.add(model);
    if (code !== "incomplete") resting.set(model, Date.now() + REST_MS);
    if (wrote) yield { t: "restart" };
  }
  yield { t: "error", code: failure };
}

/** One model, one try. Ends with `done` or `error`, or with nothing if the page went away. */
async function* attempt(model: string, body: string, apiKey: string, signal: AbortSignal, patience: number): AsyncGenerator<StreamEvent> {
  const quiet = new AbortController();
  let timer = setTimeout(() => quiet.abort(), patience);
  try {
    const res = await fetch(`${BASE}/${model}:streamGenerateContent?alt=sse`, {
      method: "POST",
      // In a header, not the address, so the key can't end up in logs.
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body,
      signal: AbortSignal.any([signal, quiet.signal]),
    });
    if (!res.ok || !res.body) {
      const code = explain(res.status, await res.text());
      // Google's own message can quote the key, so only the status is logged.
      console.error("AI request failed", { model, status: res.status, code });
      yield { t: "error", code };
      return;
    }
    for await (const event of read(res.body)) {
      clearTimeout(timer);
      timer = setTimeout(() => quiet.abort(), patience);
      if (event.t === "error") console.error("AI stopped early", { model, code: event.code });
      yield event;
    }
  } catch (error) {
    if (signal.aborted) return;
    console.error("AI connection failed", { model, reason: quiet.signal.aborted ? "too slow" : error instanceof Error ? error.name : "unknown" });
    yield { t: "error", code: "ai_busy" };
  } finally {
    clearTimeout(timer);
  }
}

async function* read(body: ReadableStream<Uint8Array>): AsyncGenerator<StreamEvent> {
  let stop: string | undefined;
  for await (const chunk of chunks(body)) {
    if (chunk.error) {
      yield { t: "error", code: explain(chunk.error.code ?? 500, "") };
      return;
    }
    if (chunk.promptFeedback?.blockReason) {
      yield { t: "error", code: "declined" };
      return;
    }
    const candidate = chunk.candidates?.[0];
    const text = (candidate?.content?.parts ?? []).map((p) => (p.thought ? "" : (p.text ?? ""))).join("");
    if (text) yield { t: "delta", text };
    stop = candidate?.finishReason ?? stop;
  }
  if (stop === "STOP") yield { t: "done", sample: false };
  else yield { t: "error", code: stop && DECLINED.has(stop) ? "declined" : "incomplete" };
}

/** Splits the stream into its `data:` lines, wherever the network happened to cut it. */
async function* chunks(body: ReadableStream<Uint8Array>): AsyncGenerator<Chunk> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      pending += done ? decoder.decode() + "\n" : decoder.decode(value, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop()!;
      for (const line of lines) {
        if (line.startsWith("data:")) yield JSON.parse(line.slice(5)) as Chunk;
      }
      if (done) return;
    }
  } finally {
    // Also runs when the page goes away, which stops Gemini writing for nobody.
    await reader.cancel().catch(() => {});
  }
}

export function explain(status: number, body: string): ErrorCode {
  if (status === 401 || status === 403 || /API_KEY_INVALID|API key not valid|API key expired/i.test(body)) return "ai_key";
  if (status === 429) return "ai_quota";
  // 404: Google has retired that model, so the next one should be tried.
  if (status >= 500 || status === 404) return "ai_busy";
  return "unknown";
}
