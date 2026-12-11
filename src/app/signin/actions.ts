"use server";

import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/env";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { emailSchema } from "@/lib/validation";

export type SignInResult = { ok: true } | { ok: false; error: string };

/**
 * Sends a sign-in link to an existing profile owner. The response is identical
 * whether or not an account exists, so this cannot be used to look up emails.
 */
export async function requestSignIn(rawEmail: string): Promise<SignInResult> {
  const parsed = emailSchema.safeParse(rawEmail);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const email = parsed.data;

  const ip = await clientIp();
  if (!rateLimit(`signin:ip:${ip}`, 10, 60 * 60_000) || !rateLimit(`signin:email:${email}`, 3, 60 * 60_000)) {
    return { ok: false, error: "Too many attempts. Please try again in a little while." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${siteUrl()}/auth/callback` },
  });
  // The user always sees the same message (no email enumeration); the reason is logged.
  if (error) console.warn(`[auth] sign-in link not sent: status=${error.status} message=${error.message}`);
  return { ok: true };
}
