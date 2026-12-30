import { LIMITS, type GenerateRequest, type Package, type Section } from "../shared/types";

const SECTIONS: Section[] = ["titles", "description", "hashtags"];

const text = (v: unknown, max: number): string | null =>
  v === undefined || v === null ? "" : typeof v === "string" && v.length <= max ? v.trim() : null;

/** Returns null for anything the app itself would never send. */
export function readRequest(body: unknown): GenerateRequest | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  if (b.kind !== "song" && b.kind !== "film") return null;

  const topic = text(b.topic, LIMITS.topic);
  const mood = text(b.mood, LIMITS.mood);
  const credits = text(b.credits, LIMITS.credits);
  if (!topic || mood === null || credits === null) return null;

  const req: GenerateRequest = { kind: b.kind, topic, mood, credits };
  if (b.section !== undefined) {
    const current = readCurrent(b.current);
    if (!SECTIONS.includes(b.section as Section) || !current) return null;
    req.section = b.section as Section;
    req.current = current;
  }
  return req;
}

function readCurrent(raw: unknown): Package | null {
  if (typeof raw !== "object" || raw === null) return null;
  const c = raw as Record<string, unknown>;
  if (!Array.isArray(c.titles) || !Array.isArray(c.hashtags) || typeof c.description !== "string") return null;
  return {
    titles: c.titles.slice(0, 12).map((t) => ({ text: String(t?.text ?? "").slice(0, 200), angle: String(t?.angle ?? "").slice(0, 40) })),
    description: c.description.slice(0, 6000),
    hashtags: c.hashtags.slice(0, 60).map((h) => String(h).slice(0, 80)),
  };
}
