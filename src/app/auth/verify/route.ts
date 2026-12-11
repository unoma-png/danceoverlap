import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { claimPendingProfile } from "@/lib/auth/claim";
import { safeNext } from "@/lib/safe-redirect";

const TYPES: EmailOtpType[] = ["email", "magiclink", "signup", "email_change"];

function redirectTo(request: NextRequest, path: string) {
  const url = request.nextUrl.clone();
  const [pathname, search = ""] = path.split("?");
  url.pathname = pathname;
  url.search = search ? `?${search}` : "";
  // 303: turn the POST into a GET on the destination.
  return NextResponse.redirect(url, 303);
}

/** Token-hash flow (custom email templates): works even in a different browser. */
export async function POST(request: NextRequest) {
  const form = await request.formData();
  const tokenHash = String(form.get("token_hash") ?? "");
  const type = String(form.get("type") ?? "") as EmailOtpType;
  const next = safeNext(String(form.get("next") ?? ""));

  if (!tokenHash || !TYPES.includes(type)) {
    return redirectTo(request, "/signin?error=invalid_link");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error || !data.user) {
    return redirectTo(request, "/signin?error=expired_link");
  }

  if (type !== "email_change" && (await claimPendingProfile(data.user.id))) {
    return redirectTo(request, "/dashboard?welcome=1");
  }
  return redirectTo(request, next);
}
