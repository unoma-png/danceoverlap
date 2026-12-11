import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { claimPendingProfile } from "@/lib/auth/claim";
import { safeNext } from "@/lib/safe-redirect";

/**
 * Landing route for Supabase's DEFAULT email templates ({{ .ConfirmationURL }}).
 * Supabase verifies the link and redirects here with a one-time `code`, which is
 * exchanged for a session using the PKCE verifier cookie set when the link was
 * requested. That cookie lives in one browser, so the link must be opened on the
 * same device. (Custom templates using /auth/confirm work across devices.)
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  const go = (path: string) => {
    const url = request.nextUrl.clone();
    const [pathname, search = ""] = path.split("?");
    url.pathname = pathname;
    url.search = search ? `?${search}` : "";
    return NextResponse.redirect(url);
  };

  if (!code) {
    // Supabase reports link problems (expired, already used) as error params.
    return go("/signin?error=" + (searchParams.get("error") ? "expired_link" : "invalid_link"));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return go("/signin?error=expired_link");

  if (await claimPendingProfile(data.user.id)) return go("/dashboard?welcome=1");
  return go(next);
}
