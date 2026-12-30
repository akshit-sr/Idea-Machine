import type { Package } from "./types";

/** "ai film" -> "#aifilm". Keeps letters and numbers in any language. */
export function cleanHashtag(raw: string): string {
  const body = raw.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}_]/gu, "");
  return body ? `#${body}` : "";
}

export function cleanHashtags(raw: string[]): string[] {
  const seen = new Set<string>();
  return raw.map(cleanHashtag).filter((tag) => {
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Turns whatever has arrived so far into the parts that are safe to show. */
export function readPackage(raw: unknown): Partial<Package> {
  if (typeof raw !== "object" || raw === null) return {};
  const r = raw as Record<string, unknown>;
  const out: Partial<Package> = {};
  if (Array.isArray(r.titles)) {
    out.titles = r.titles
      .filter((t): t is { text: string; angle?: unknown } => typeof t?.text === "string" && t.text.trim() !== "")
      .map((t) => ({ text: t.text, angle: typeof t.angle === "string" ? t.angle : "" }));
  }
  if (typeof r.description === "string") out.description = r.description;
  if (Array.isArray(r.hashtags)) {
    out.hashtags = cleanHashtags(r.hashtags.filter((h): h is string => typeof h === "string"));
  }
  return out;
}

/** Blanks the writer left for facts it was not given, such as [artist name]. */
export function findBlanks(text: string): string[] {
  return [...new Set(text.match(/\[[^[\]\n]{2,60}\]/g) ?? [])];
}

/** What goes in YouTube's description box: the text, then the hashtags. */
export function descriptionBox(p: Pick<Package, "description" | "hashtags">): string {
  return [p.description.trim(), p.hashtags.join(" ")].filter(Boolean).join("\n\n");
}
