export interface Env {
  GEMINI_API_KEY?: string;
  STUDIO_PASSCODE?: string;
  DEMO_MODE?: string;
  UNLOCK_LIMIT: RateLimit;
  GENERATE_LIMIT: RateLimit;
}

/** Sample results are for local work only, and only when there is no key. */
export const isSample = (env: Env) => env.DEMO_MODE === "true" && !env.GEMINI_API_KEY;
