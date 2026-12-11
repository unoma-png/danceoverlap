import type { User } from "@supabase/supabase-js";

/** True when this session is anonymous (no verified email linked yet). */
export function isAnonymousUser(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.is_anonymous === true) return true;
  // Fallback for older payloads: anonymous users have no email.
  return !user.email;
}

export function hasRecoverableEmail(user: User | null | undefined): boolean {
  return Boolean(user?.email && !isAnonymousUser(user));
}
