"use server";

import { createClient } from "@/lib/supabase/server";
import { generateHandle } from "@/lib/handle";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { fieldErrors, profileInputSchema } from "@/lib/validation";

export type StartProfileResult =
  | { ok: true }
  | { ok: false; errors: Record<string, string>; message?: string };

/**
 * Create a dance list with no email: start (or reuse) an anonymous Supabase
 * session, then write the profile for that auth user. Email can be linked later
 * from the dashboard for recovery on another device.
 */
export async function startProfile(input: unknown): Promise<StartProfileResult> {
  const parsed = profileInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const v = parsed.data;

  const ip = await clientIp();
  if (!rateLimit(`start:ip:${ip}`, 20, 60 * 60_000)) {
    console.warn("[auth] startProfile rate limited");
    return { ok: false, errors: {}, message: "Too many attempts. Please try again in a little while." };
  }

  try {
    const supabase = await createClient();
    const { data: existing } = await supabase.auth.getUser();
    if (!existing.user) {
      const { error: anonError } = await supabase.auth.signInAnonymously();
      if (anonError) throw anonError;
    }

    const { error } = await supabase.rpc("upsert_profile", {
      p_display_name: v.displayName,
      p_city_id: v.cityId,
      p_role: v.primaryRole,
      p_proficiency: v.proficiency,
      p_age_range: v.ageRange,
      p_known: v.knownDanceIds,
      p_wanted: v.wantedDanceIds,
    });
    if (error) throw error;
  } catch (e) {
    const err = e as { message?: string; status?: number; code?: string };
    console.error(`[auth] startProfile failed: status=${err.status} code=${err.code} message=${err.message}`);
    const hint = /anonymous|signups not allowed|disabled/i.test(err.message ?? "")
      ? "Anonymous sign-in isn't enabled yet. Turn it on in Supabase (Authentication → Providers → Anonymous)."
      : "We couldn't create your list. Please try again.";
    return { ok: false, errors: {}, message: hint };
  }

  return { ok: true };
}

/** Fun, easy-to-remember handle that is not already a display name. */
export async function generateUsername(): Promise<string> {
  const ip = await clientIp();
  if (!rateLimit(`handle:${ip}`, 60, 10 * 60_000)) return generateHandle();

  const supabase = await createClient();
  for (let i = 0; i < 5; i++) {
    const handle = generateHandle();
    const { data } = await supabase
      .from("public_profiles")
      .select("id")
      .ilike("display_name", handle)
      .limit(1);
    if (!data || data.length === 0) return handle;
  }
  return generateHandle();
}
