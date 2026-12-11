import { cache } from "react";
import { cookies } from "next/headers";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { OwnProfile } from "@/lib/types";

/** Verified user (or null). Uses getUser(), which validates the token with Supabase. */
export const getUser = cache(async () => {
  // Reading cookies opts every page into per-request rendering (never cached across users).
  const cookieStore = await cookies();
  if (!isSupabaseConfigured()) return null;
  // Anonymous visitors have no auth cookie: skip the network round trip.
  if (!cookieStore.getAll().some((c) => c.name.startsWith("sb-"))) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
});

/** The signed-in user's own profile including private fields, or null. */
export const getOwnProfile = cache(async (): Promise<OwnProfile | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, city_id, primary_role, proficiency, age_range, status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!profile || profile.status === "deleted") return null;

  const [known, wanted, ranked] = await Promise.all([
    supabase.from("profile_known_dances").select("dance_id").eq("profile_id", profile.id),
    supabase.from("profile_wanted_dances").select("dance_id").eq("profile_id", profile.id),
    supabase
      .from("profile_rankings")
      .select("dance_id, position")
      .eq("profile_id", profile.id)
      .order("position"),
  ]);

  return {
    ...(profile as Omit<OwnProfile, "known_dance_ids" | "wanted_dance_ids" | "ranked_dance_ids">),
    known_dance_ids: (known.data ?? []).map((r) => r.dance_id as number).sort((a, b) => a - b),
    wanted_dance_ids: (wanted.data ?? []).map((r) => r.dance_id as number).sort((a, b) => a - b),
    ranked_dance_ids: (ranked.data ?? []).map((r) => r.dance_id as number),
  };
});
