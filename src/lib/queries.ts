import { createClient } from "@/lib/supabase/server";
import { CITIES_BY_ID } from "@/lib/cities";
import { DANCES_BY_ID } from "@/lib/dances";
import type { PublicProfile } from "@/lib/types";

export const PAGE_SIZE = 12;

export type BrowseParams = {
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

export function parseBrowseParams(sp: Record<string, string | string[] | undefined>, fallbackCityId: number | null): BrowseParams {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]?.[0] : (sp[k] as string | undefined));
  const cityRaw = Number.parseInt(one("city") ?? "", 10);
  const cityId = CITIES_BY_ID.has(cityRaw) ? cityRaw : fallbackCityId;
  const pageRaw = Number.parseInt(one("page") ?? "1", 10);
  return {
    cityId,
    known: ids(one("dances"), (n) => DANCES_BY_ID.has(n)),
    learn: ids(one("learn"), (n) => DANCES_BY_ID.has(n)),
    page: Number.isInteger(pageRaw) && pageRaw > 0 ? Math.min(pageRaw, 500) : 1,
  };
}

/**
 * Search the public directory. City is required (city-level discovery by default).
 * Selected dances use OR logic (knows at least one); the "looking to learn" filter
 * works the same way, and the two filters combine with AND.
 */
export async function searchProfiles(p: BrowseParams): Promise<{ profiles: PublicProfile[]; total: number }> {
  if (!p.cityId) return { profiles: [], total: 0 };
  const supabase = await createClient();
  let q = supabase.from("public_profiles").select("*", { count: "exact" }).eq("city_id", p.cityId);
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
