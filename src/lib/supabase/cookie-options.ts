import type { CookieOptions } from "@supabase/ssr";

/**
 * Keep the signed-in session across browser restarts until the user signs out.
 * HttpOnly cookies (set via the server/middleware) keep the refresh token out of
 * JavaScript (OWASP session guidance). Chrome caps lifetime at ~400 days.
 */
export const AUTH_COOKIE_OPTIONS: CookieOptions = {
  path: "/",
  sameSite: "lax",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  // 400 days in seconds (browser upper bound for persistent cookies)
  maxAge: 60 * 60 * 24 * 400,
};
