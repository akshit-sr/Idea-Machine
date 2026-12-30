import type { Daily } from "./daily";

export interface Env {
  GEMINI_API_KEY?: string;
  DEMO_MODE?: string;
  /** How many times a day one visitor, and everyone together, can ask the AI. Set in wrangler.jsonc. */
  DAILY_PER_VISITOR?: string;
  DAILY_TOTAL?: string;
  DAILY: DurableObjectNamespace<Daily>;
  GENERATE_LIMIT: RateLimit;
}

/** Sample results are for local work only, and only when there is no key. */
export const isSample = (env: Env) => env.DEMO_MODE === "true" && !env.GEMINI_API_KEY;
