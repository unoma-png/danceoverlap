import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Turns a verified user's saved draft (from /create) into their profile.
 * The draft is keyed by the verified email, so only the mailbox owner can claim it.
 * Returns the new profile id, or null when there was nothing to claim.
 */
export async function claimPendingProfile(userId: string): Promise<string | null> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("claim_pending_profile", { p_user_id: userId });
    if (error) throw error;
    return (data as string | null) ?? null;
  } catch (e) {
    console.error("claim_pending_profile failed", e);
    return null;
  }
}
