import { MIN_SHARED_FOR_MATCH, type PublicProfile } from "@/lib/types";

/**
 * Reference implementation of the matching and search rules. The database
 * (`find_matches` RPC and the `public_profiles` view) is the source of truth in
 * production; these pure functions document the rules, validate form input and
 * are exercised by unit tests alongside the SQL tests.
 */

export type Matchable = {
  id: string;
  status?: "active" | "inactive" | "deleted";
  cityId?: number;
  knownDanceIds: readonly number[];
};

export type MatchResult = {
  profileId: string;
  sharedCount: number;
  sharedDanceIds: number[];
};

/** Dances present in both "I know" lists, ascending by id. */
export function sharedDances(a: readonly number[], b: readonly number[]): number[] {
  const bSet = new Set(b);
  return [...new Set(a)].filter((id) => bSet.has(id)).sort((x, y) => x - y);
}

export type MatchOptions = {
  /** Only match within the viewer's city (default true). */
  sameCity?: boolean;
  minShared?: number;
};

export function findMatches(
  me: Matchable,
  others: readonly Matchable[],
  { sameCity = true, minShared = MIN_SHARED_FOR_MATCH }: MatchOptions = {},
): MatchResult[] {
  if ((me.status ?? "active") !== "active") return [];
  const results: MatchResult[] = [];
  for (const other of others) {
    if (other.id === me.id) continue; // exclude own profile
    if ((other.status ?? "active") !== "active") continue; // inactive / deleted
    if (sameCity && other.cityId !== me.cityId) continue;
    const shared = sharedDances(me.knownDanceIds, other.knownDanceIds);
    if (shared.length < Math.max(minShared, MIN_SHARED_FOR_MATCH)) continue;
    results.push({ profileId: other.id, sharedCount: shared.length, sharedDanceIds: shared });
  }
  return results.sort((a, b) => b.sharedCount - a.sharedCount || a.profileId.localeCompare(b.profileId));
}

export type SearchFilters = {
  cityId: number;
  /** OR logic: profile knows at least one of these. Empty = no filter. */
  knownDanceIds?: readonly number[];
  /** OR logic: profile wants to learn at least one of these. Empty = no filter. */
  wantedDanceIds?: readonly number[];
};

const overlaps = (a: readonly number[], b: readonly number[]) => {
  const set = new Set(b);
  return a.some((x) => set.has(x));
};

export function filterProfiles(profiles: readonly PublicProfile[], filters: SearchFilters): PublicProfile[] {
  return profiles.filter((p) => {
    if (p.city_id !== filters.cityId) return false;
    if (filters.knownDanceIds?.length && !overlaps(p.known_dance_ids, filters.knownDanceIds)) return false;
    if (filters.wantedDanceIds?.length && !overlaps(p.wanted_dance_ids, filters.wantedDanceIds)) return false;
    return true;
  });
}
