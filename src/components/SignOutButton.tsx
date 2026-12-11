"use client";

import { useState, useTransition } from "react";

/**
 * Sign out. If the user has no recovery email, confirm first: signing out clears the
 * HttpOnly session cookie and they cannot get this list back.
 */
export function SignOutButton({ needsEmail }: { needsEmail: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function signOut() {
    startTransition(() => {
      const form = document.createElement("form");
      form.method = "post";
      form.action = "/auth/signout";
      document.body.appendChild(form);
      form.submit();
    });
  }

  if (!needsEmail) {
    return (
      <form action="/auth/signout" method="post">
        <button type="submit" className="hover:text-brand-700">
          Sign out
        </button>
      </form>
    );
  }

  return (
    <>
      <button type="button" className="hover:text-brand-700" onClick={() => setOpen(true)}>
        Sign out
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/40 p-4 sm:items-center"
          role="presentation"
          onClick={() => setOpen(false)}
        >
          <div
            role="alertdialog"
            aria-labelledby="signout-title"
            aria-describedby="signout-desc"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="signout-title" className="text-lg font-bold">
              Add an email before you leave?
            </h2>
            <p id="signout-desc" className="mt-2 text-sm text-stone-600">
              You haven&apos;t saved a recovery email. Signing out clears this browser&apos;s access, and you
              won&apos;t be able to open this dance list again.
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <a href="/settings" className="btn-primary text-center">
                Add email to keep my list
              </a>
              <button type="button" className="btn-secondary" disabled={pending} onClick={signOut}>
                {pending ? "Signing out…" : "Sign out anyway"}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
