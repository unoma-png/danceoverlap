// Sends one magic link straight to Supabase (bypassing the app) and prints exactly what
// Supabase answers, so you can tell an app problem from an email/SMTP problem.
//
//   node --env-file=.env.local scripts/debug-auth.mjs you@example.com
//
// Uses shouldCreateUser=false, so it only emails an address that already has an account
// (for example the one you used before) and never creates users.
import { createClient } from "@supabase/supabase-js";

const email = process.argv[2];
if (!email) {
  console.error("usage: node --env-file=.env.local scripts/debug-auth.mjs <email>");
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const started = Date.now();
const { error } = await supabase.auth.signInWithOtp({
  email,
  options: { shouldCreateUser: false, emailRedirectTo: `${site}/auth/callback` },
});
const ms = Date.now() - started;

if (error) {
  console.log(`FAILED after ${ms}ms`);
  console.log({ status: error.status, code: error.code, message: error.message });
  console.log(
    "\nCommon causes:\n" +
      " - 504 / Gateway Timeout / 'Error sending ... email': SMTP host, port or credentials are wrong or blocked\n" +
      " - 429 / 'rate limit': wait, or raise the limit in Authentication > Rate Limits\n" +
      " - 'Signups not allowed for otp': that address has no account yet (use /create instead)",
  );
  process.exit(2);
}
console.log(`Supabase accepted the request in ${ms}ms (it reports the email as sent).`);
console.log(
  "If nothing arrives: check spam, then Dashboard > Logs > Auth logs, and your SMTP provider's activity log.\n" +
    "Also confirm Authentication > URL Configuration has this in Redirect URLs: " +
    `${site}/**`,
);
