"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/env";
import { generateHandle } from "@/lib/handle";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { createProfileSchema, fieldErrors } from "@/lib/validation";

export type StartProfileResult =
  | { ok: true; email: string }
  | { ok: false; errors: Record<string, string>; message?: string };

/**
 * Step 1 of "no traditional registration": store the draft against the email and
 * send a magic link. The profile only exists (and only becomes public) once the
 * owner opens the link, see /auth/verify.
 */
export async function startProfile(input: unknown): Promise<StartProfileResult> {
  const parsed = createProfileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const v = parsed.data;

  const ip = await clientIp();
  if (!rateLimit(`start:ip:${ip}`, 10, 60 * 60_000) || !rateLimit(`start:email:${v.email}`, 3, 60 * 60_000)) {
    console.warn("[auth] startProfile rate limited");
    return { ok: false, errors: {}, message: "Too many attempts. Please try again in a little while." };
  }

  const payload = {
    display_name: v.displayName,
    city_id: v.cityId,
    primary_role: v.primaryRole,
    proficiency: v.proficiency,
    age_range: v.ageRange,
    known: v.knownDanceIds,
    wanted: v.wantedDanceIds,
  };

  try {
    const admin = createAdminClient();
    const { error: draftError } = await admin
      .from("pending_profiles")
      .upsert({ email: v.email, payload, created_at: new Date().toISOString() });
    if (draftError) throw draftError;

    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: v.email,
      options: { shouldCreateUser: true, emailRedirectTo: `${siteUrl()}/auth/callback` },
    });
    if (error) throw error;
  } catch (e) {
    const err = e as { message?: string; status?: number; code?: string };
    console.error(`[auth] startProfile failed: status=${err.status} code=${err.code} message=${err.message}`);
    const hint =
      err.status === 429 || /rate limit|only request this after/i.test(err.message ?? "")
        ? "Too many emails requested. Wait a minute and try again."
        : /timeout|gateway|sending/i.test(err.message ?? "")
          ? "The email server didn't respond. Check the SMTP settings in Supabase."
          : "We couldn't send your link. Please try again.";
    return { ok: false, errors: {}, message: hint };
  }

  return { ok: true, email: v.email };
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
