import { readPackage } from "../shared/package";
import { parsePartialJson } from "../shared/partial-json";
import type { ErrorCode, GenerateRequest, Package, SessionInfo, StreamEvent } from "../shared/types";

export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode | "offline",
    /** When a daily limit starts afresh. */
    readonly resetsAt?: number,
  ) {
    super(code);
  }
}

async function call(path: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch (error) {
    if (init?.signal?.aborted) throw error;
    throw new ApiError("offline");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: ErrorCode; resetsAt?: number };
    throw new ApiError(body.error ?? "unknown", body.resetsAt);
  }
  return res;
}

const post = (body: unknown, signal?: AbortSignal): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
  signal,
});

export const getSession = async () => (await (await call("/api/session")).json()) as SessionInfo;

/** Calls `onUpdate` with everything written so far, each time more arrives. */
export async function generate(req: GenerateRequest, onUpdate: (soFar: Partial<Package>, chars: number) => void, signal: AbortSignal): Promise<{ sample: boolean; left?: number }> {
  const res = await call("/api/generate", post(req, signal));
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  let text = "";
  for (;;) {
    let chunk: ReadableStreamReadResult<string>;
    try {
      chunk = await reader.read();
    } catch (error) {
      if (signal.aborted) throw error;
      throw new ApiError("offline");
    }
    if (chunk.done) throw new ApiError("incomplete");
    pending += chunk.value;
    const lines = pending.split("\n");
    pending = lines.pop()!;
    let grew = false;
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line) as StreamEvent;
      if (event.t === "delta") {
        text += event.text;
        grew = true;
      } else if (event.t === "restart") {
        text = "";
      } else {
        if (event.t === "error") throw new ApiError(event.code);
        onUpdate(readPackage(parsePartialJson(text)), text.length);
        return { sample: event.sample, left: event.left };
      }
    }
    if (grew) onUpdate(readPackage(parsePartialJson(text)), text.length);
  }
}

export const MESSAGES: Record<ErrorCode | "offline", string> = {
  daily_yours: "You've used all your ideas for today.",
  daily_everyone: "Everyone's free ideas for today are used up.",
  not_set_up: "The app isn't set up yet. Add GEMINI_API_KEY on the server; the README shows how.",
  too_many: "That was a lot of tries in a row. Wait a minute, then try again.",
  bad_input: "Something in the form is too long. Shorten the topic or details and try again.",
  ai_key: "The AI key was turned down. Check GEMINI_API_KEY on the server.",
  ai_quota: "Gemini's free limit is used up for now. Wait a minute and try again. If that doesn't help, today's limit is gone and comes back at midnight Pacific time.",
  ai_busy: "The AI service is busy or can't be reached. Try again in a moment.",
  declined: "The AI wouldn't write about this one. Try describing the topic another way.",
  incomplete: "The writing stopped before it was finished. Try again.",
  offline: "Can't reach the server. Check your connection and try again.",
  unknown: "Something went wrong on the server. Try again.",
};

/** What to tell people, with the time to come back in their own time zone. */
export function explain(error: unknown): string {
  if (!(error instanceof ApiError)) return MESSAGES.unknown;
  if (!error.resetsAt) return MESSAGES[error.code];
  const time = new Date(error.resetsAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return `${MESSAGES[error.code]} You can write more after ${time}.`;
}
