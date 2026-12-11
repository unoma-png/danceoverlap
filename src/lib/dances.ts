import dancesJson from "@data/dances.json";
import type { Dance } from "@/lib/types";

export const DANCES: Dance[] = dancesJson as Dance[];

export const DANCES_BY_ID: ReadonlyMap<number, Dance> = new Map(DANCES.map((d) => [d.id, d]));

export function danceName(id: number): string {
  return DANCES_BY_ID.get(id)?.name ?? "Unknown dance";
}

export function danceNames(ids: readonly number[]): string[] {
  return ids.map(danceName);
}

function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Searchable dance lookup. Matches names and aliases (so "WCS" finds West Coast
 * Swing) but always resolves to the single canonical dance, which keeps
 * "West Coast Swing", "WCS" and "Westcoast Swing" from becoming separate entries.
 */
export function searchDances(query: string, pool: readonly Dance[] = DANCES): Dance[] {
  const q = normalize(query);
  if (!q) return [...pool];
  const scored: { dance: Dance; score: number }[] = [];
  for (const dance of pool) {
    const name = normalize(dance.name);
    let score = -1;
    if (name === q) score = 0;
    else if (name.startsWith(q)) score = 1;
    else if (name.split(" ").some((w) => w.startsWith(q))) score = 2;
    else if (name.includes(q)) score = 3;
    else {
      for (const alias of dance.aliases) {
        const a = normalize(alias);
        const aliasScore = a === q ? 1 : a.startsWith(q) || a.includes(q) ? 4 : -1;
        if (aliasScore >= 0 && (score === -1 || aliasScore < score)) score = aliasScore;
      }
    }
    if (score >= 0) scored.push({ dance, score });
  }
  return scored.sort((a, b) => a.score - b.score || a.dance.name.localeCompare(b.dance.name)).map((s) => s.dance);
}
