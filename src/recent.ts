import type { Kind, Package } from "../shared/types";

export interface Idea {
  id: string;
  at: number;
  kind: Kind;
  topic: string;
  mood: string;
  credits: string;
  selected: number;
  /** Picture of the glass from when this was written. */
  picture?: string;
  /** The thumbnail someone added to the preview. */
  thumb?: string;
  pkg: Package;
}

const KEY = "idea-machine/recent";
const MAX = 20;

export function loadRecent(): Idea[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((i) => i?.id && i?.pkg?.titles && i?.pkg?.hashtags) : [];
  } catch {
    return [];
  }
}

export function saveRecent(ideas: Idea[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(ideas));
  } catch {
    // Storage is full or blocked. The app still works; ideas just won't be kept.
  }
}

export const withIdea = (ideas: Idea[], idea: Idea) => [idea, ...ideas.filter((i) => i.id !== idea.id)].slice(0, MAX);
