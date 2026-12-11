import type { Metadata } from "next";
import { safeNext } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Confirm email", robots: { index: false } };

const TYPES = ["email", "magiclink", "signup", "email_change"];

/**
 * Landing page for the emailed link. Verification happens on the button press
 * (POST), not on page load, so email link scanners that pre-fetch URLs cannot
 * use up the one-time token.
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string; next?: string }>;
}) {
  const { token_hash, type, next } = await searchParams;
  const valid = token_hash && type && TYPES.includes(type);

  if (!valid) {
    return (
      <div className="card mx-auto max-w-md text-center">
        <h1 className="text-xl font-bold">This link is not valid</h1>
        <p className="mt-2 text-stone-600">Request a new sign-in link and try again.</p>
        <a href="/signin" className="btn-primary mt-4">
          Get a new link
        </a>
      </div>
    );
  }

  return (
    <div className="card mx-auto max-w-md text-center">
      <h1 className="text-xl font-bold">
        {type === "email_change" ? "Confirm your new email" : "You're almost in"}
      </h1>
      <p className="mt-2 text-stone-600">
        {type === "email_change"
          ? "Confirm to finish changing the email on your profile."
          : "Confirm to finish signing in to Dance Overlap."}
      </p>
      <form action="/auth/verify" method="post" className="mt-5">
        <input type="hidden" name="token_hash" value={token_hash} />
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="next" value={safeNext(next)} />
        <button type="submit" className="btn-primary w-full">
          Continue
        </button>
      </form>
    </div>
  );
}
