import { createClient } from "@/lib/supabase/server";
import { CITIES_BY_ID } from "@/lib/cities";
import { DANCES_BY_ID } from "@/lib/dances";
import { isStateCode } from "@/lib/states";
import type { PublicProfile } from "@/lib/types";

export const PAGE_SIZE = 12;

export type BrowseParams = {
  /** Preferred discovery unit for MVP. */
  state: string | null;
  /**
   * City filter kept for a future tighter search. Not used by the UI right now;
   * parseBrowseParams still accepts `?city=` so old links and a future toggle work.
   */
  cityId: number | null;
  known: number[];
  learn: number[];
  page: number;
};

function ids(raw: string | undefined, valid: (n: number) => boolean): number[] {
  if (!raw) return [];
  const out = raw
    .split(",")
    .map((s) => Number.parseInt(s, 10))
    .filter((n) => Number.isInteger(n) && valid(n));
  return [...new Set(out)];
}

export function parseBrowseParams(
  sp: Record<string, string | string[] | undefined>,
  fallbackState: string | null,
  fallbackCityId: number | null = null,
): BrowseParams {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]?.[0] : (sp[k] as string | undefined));
  const stateRaw = (one("state") ?? "").toUpperCase();
  const state = isStateCode(stateRaw) ? stateRaw : fallbackState && isStateCode(fallbackState) ? fallbackState : null;

  // City filter (commented out in the UI; still parsed for future use / deep links).
  const cityRaw = Number.parseInt(one("city") ?? "", 10);
  const cityId = CITIES_BY_ID.has(cityRaw) ? cityRaw : fallbackCityId;

  const pageRaw = Number.parseInt(one("page") ?? "1", 10);
  return {
    state,
    cityId,
    known: ids(one("dances"), (n) => DANCES_BY_ID.has(n)),
    learn: ids(one("learn"), (n) => DANCES_BY_ID.has(n)),
    page: Number.isInteger(pageRaw) && pageRaw > 0 ? Math.min(pageRaw, 500) : 1,
  };
}

/**
 * Search the public directory. State is the default discovery unit (fewer empty
 * result sets than tiny cities). City filter remains available for a future toggle.
 * Selected dances use OR logic; looking-to-learn works the same; both combine with AND.
 */
export async function searchProfiles(p: BrowseParams): Promise<{ profiles: PublicProfile[]; total: number }> {
  if (!p.state && !p.cityId) return { profiles: [], total: 0 };
  const supabase = await createClient();
  let q = supabase.from("public_profiles").select("*", { count: "exact" });
  // Prefer city when present (tighter filter); otherwise state.
  if (p.cityId) q = q.eq("city_id", p.cityId);
  else if (p.state) q = q.eq("city_state", p.state);
  if (p.known.length) q = q.overlaps("known_dance_ids", p.known);
  if (p.learn.length) q = q.overlaps("wanted_dance_ids", p.learn);
  const from = (p.page - 1) * PAGE_SIZE;
  const { data, count, error } = await q
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);
  if (error) throw error;
  return { profiles: (data ?? []) as PublicProfile[], total: count ?? 0 };
}

export async function getPublicProfile(id: string): Promise<PublicProfile | null> {
  if (!/^[a-z0-9]{8}$/.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("public_profiles").select("*").eq("id", id).maybeSingle();
  return (data as PublicProfile | null) ?? null;
}

/**
 * Distinct state codes that already have at least one active public profile.
 * Fine at MVP scale (one column scan). If this ever gets slow, replace with an
 * RPC (`select distinct city_state ...`) or a tiny cached table.
 */
export async function listActiveStates(): Promise<string[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("public_profiles").select("city_state");
    if (error) throw error;
    const set = new Set<string>();
    for (const row of data ?? []) {
      const s = String((row as { city_state?: string }).city_state ?? "").toUpperCase();
      if (isStateCode(s)) set.add(s);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  } catch (e) {
    console.error("listActiveStates failed", e);
    return [];
  }
}
