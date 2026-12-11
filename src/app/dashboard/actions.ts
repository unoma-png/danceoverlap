"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/env";
import { rateLimit } from "@/lib/rate-limit";
import { emailSchema, fieldErrors, profileInputSchema, rankingSchema } from "@/lib/validation";
import { getUser } from "@/lib/session";

export type ActionResult = { ok: true } | { ok: false; errors: Record<string, string>; message?: string };

const NOT_SIGNED_IN: ActionResult = { ok: false, errors: {}, message: "Please sign in again." };

/** Create (when signed in without a profile) or edit the signed-in user's profile. */
export async function saveOwnProfile(input: unknown): Promise<ActionResult> {
  if (!(await getUser())) return NOT_SIGNED_IN;
  const parsed = profileInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const v = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("upsert_profile", {
    p_display_name: v.displayName,
    p_city_id: v.cityId,
    p_role: v.primaryRole,
    p_proficiency: v.proficiency,
    p_age_range: v.ageRange,
    p_known: v.knownDanceIds,
    p_wanted: v.wantedDanceIds,
  });
  if (error) {
    console.error("upsert_profile", error);
    return { ok: false, errors: {}, message: error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Persist the private top-6 ranking (called on every drag-and-drop). */
export async function saveRanking(danceIds: unknown): Promise<ActionResult> {
  if (!(await getUser())) return NOT_SIGNED_IN;
  const parsed = rankingSchema.safeParse(danceIds);
  if (!parsed.success) return { ok: false, errors: {}, message: "Invalid ranking" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_rankings", { p_dance_ids: parsed.data });
  if (error) return { ok: false, errors: {}, message: error.message };
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function setProfileStatus(status: "active" | "inactive" | "deleted"): Promise<ActionResult> {
  if (!(await getUser())) return NOT_SIGNED_IN;
  if (!["active", "inactive", "deleted"].includes(status)) {
    return { ok: false, errors: {}, message: "Invalid status" };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_profile_status", { p_status: status });
  if (error) return { ok: false, errors: {}, message: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Authenticated email change. Supabase emails a confirmation to the new address
 * (and the old one when "secure email change" is on); the profile is tied to the
 * auth user, so it follows the email once confirmed.
 */
export async function changeEmail(rawEmail: string): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return NOT_SIGNED_IN;
  const parsed = emailSchema.safeParse(rawEmail);
  if (!parsed.success) return { ok: false, errors: { email: parsed.error.issues[0].message } };
  if (user.email && parsed.data === user.email.toLowerCase()) {
    return { ok: false, errors: { email: "That is already your email." } };
  }
  if (!rateLimit(`email-change:${user.id}`, 3, 60 * 60_000)) {
    return { ok: false, errors: {}, message: "Too many attempts. Please try again later." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser(
    { email: parsed.data },
    { emailRedirectTo: `${siteUrl()}/auth/callback?next=/settings` },
  );
  if (error) {
    // Don't reveal whether the address belongs to another profile.
    console.warn("changeEmail:", error.message);
    if (/rate limit/i.test(error.message)) {
      return { ok: false, errors: {}, message: "Too many emails sent. Please try again later." };
    }
  }
  return { ok: true };
}
