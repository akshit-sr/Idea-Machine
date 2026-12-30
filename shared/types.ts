export type Kind = "song" | "film";
export type Section = "titles" | "description" | "hashtags";

export interface Title {
  text: string;
  angle: string;
}

export interface Package {
  titles: Title[];
  description: string;
  hashtags: string[];
}

export interface GenerateRequest {
  kind: Kind;
  topic: string;
  mood: string;
  credits: string;
  /** Set when only one part is being rewritten. */
  section?: Section;
  /** What is on screen now, so a rewrite can fit it and differ from it. */
  current?: Package;
}

export type ErrorCode =
  | "daily_yours"
  | "daily_everyone"
  | "not_set_up"
  | "too_many"
  | "bad_input"
  | "ai_key"
  | "ai_quota"
  | "ai_busy"
  | "declined"
  | "incomplete"
  | "unknown";

/** One line of the newline-delimited JSON the server streams back. */
export type StreamEvent =
  | { t: "delta"; text: string }
  /** Another model is taking over from the beginning. Drop what came before. */
  | { t: "restart" }
  /** `left` is how many more times this visitor can ask today. Not sent when nothing is counted. */
  | { t: "done"; sample: boolean; left?: number }
  | { t: "error"; code: ErrorCode };

export interface SessionInfo {
  sample: boolean;
}

export const LIMITS = {
  topic: 600,
  mood: 200,
  credits: 1500,
  /** YouTube's own limits. */
  title: 100,
  description: 5000,
  hashtags: 60,
} as const;
