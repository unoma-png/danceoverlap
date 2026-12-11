import { MAX_RANKED_DANCES } from "@/lib/types";

/**
 * Normalizes a private ranking: only known dances, no duplicates, at most 6,
 * preserving the user's order.
 */
export function normalizeRanking(
  ranked: readonly number[],
  known: readonly number[],
  max = MAX_RANKED_DANCES,
): number[] {
  const knownSet = new Set(known);
  const seen = new Set<number>();
  const out: number[] = [];
  for (const id of ranked) {
    if (!knownSet.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length === max) break;
  }
  return out;
}

export function isValidRanking(ranked: readonly number[], known: readonly number[]): boolean {
  return (
    ranked.length <= MAX_RANKED_DANCES &&
    new Set(ranked).size === ranked.length &&
    ranked.every((id) => known.includes(id))
  );
}

/** Move the item at `from` to position `to` (drag-and-drop reorder). */
export function reorder<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
