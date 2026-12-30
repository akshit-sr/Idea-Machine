import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env";

export type Turn = { ok: true; left: number } | { ok: false; code: "daily_yours" | "daily_everyone" };

/** The day in California, because that is when Google's free allowance starts afresh. */
export const today = (now = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);

/** When the next day starts there. An hour out on the two nights a year the clocks change. */
export function resetsAt(now = Date.now()): number {
  const [h, m, s] = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(now).split(":").map(Number);
  return Math.floor(now / 1000) * 1000 + (86_400 - (h! * 3600 + m! * 60 + s!)) * 1000;
}

/** One home connection owns a whole block of IPv6 addresses, so the block counts as one visitor. */
export function visitorOf(address: string): string {
  if (!address.includes(":")) return address;
  const [front, back] = address.split("::");
  const groups = (part?: string) => (part ? part.split(":") : []);
  const [a, b] = [groups(front), groups(back)];
  const all = back === undefined ? a : [...a, ...Array<string>(Math.max(8 - a.length - b.length, 0)).fill("0"), ...b];
  return all.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":");
}

const limit = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return value && Number.isInteger(n) && n >= 0 ? n : fallback;
};

/**
 * Counts today's requests. There is exactly one of these for the whole site, so the
 * count is exact wherever people are. Addresses are erased when the day is over.
 */
export class Daily extends DurableObject<Env> {
  private get each() {
    return limit(this.env.DAILY_PER_VISITOR, 20);
  }
  private get everyone() {
    return limit(this.env.DAILY_TOTAL, 200);
  }

  async take(visitor: string): Promise<Turn> {
    const store = this.ctx.storage;
    if ((await store.get("day")) !== today()) {
      await store.deleteAll();
      await store.put("day", today());
      await store.setAlarm(resetsAt() + 60_000);
    }
    const used = (await store.get<number>(`v:${visitor}`)) ?? 0;
    const total = (await store.get<number>("total")) ?? 0;
    if (used >= this.each) return { ok: false, code: "daily_yours" };
    if (total >= this.everyone) return { ok: false, code: "daily_everyone" };
    await store.put({ [`v:${visitor}`]: used + 1, total: total + 1 });
    return { ok: true, left: this.each - used - 1 };
  }

  /** For when the AI was the problem, not the visitor. */
  async giveBack(visitor: string): Promise<void> {
    const store = this.ctx.storage;
    if ((await store.get("day")) !== today()) return;
    const used = (await store.get<number>(`v:${visitor}`)) ?? 0;
    const total = (await store.get<number>("total")) ?? 0;
    await store.put({ [`v:${visitor}`]: Math.max(used - 1, 0), total: Math.max(total - 1, 0) });
  }

  override async alarm(): Promise<void> {
    // Someone may already have started the new day's count.
    if ((await this.ctx.storage.get("day")) !== today()) await this.ctx.storage.deleteAll();
  }
}
