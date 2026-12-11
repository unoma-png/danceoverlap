import type { CookieOptions } from "@supabase/ssr";

/**
 * Keep the signed-in session across browser restarts until the user signs out.
 * Chrome caps cookie lifetime at ~400 days; the refresh token is what actually
 * keeps the session alive. JWT/access-token expiry is separate (see README).
 */
export const AUTH_COOKIE_OPTIONS: CookieOptions = {
  path: "/",
  sameSite: "lax",
  // 400 days in seconds (browser upper bound for persistent cookies)
  maxAge: 60 * 60 * 24 * 400,
};
