"use client";

import { useState, useTransition } from "react";
import { changeEmail } from "@/app/dashboard/actions";

export function ChangeEmailForm({
  currentEmail,
  mode = "change",
}: {
  currentEmail: string;
  /** "add" = first recovery email for an anonymous session; "change" = replace an existing one. */
  mode?: "add" | "change";
}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const adding = mode === "add";

  if (sent) {
    return (
      <div className="rounded-lg bg-emerald-50 p-4 text-emerald-900" role="status">
        <p className="font-semibold">Check your inbox</p>
        <p className="mt-1 text-sm">
          We sent a confirmation link to <strong>{email}</strong>. Your list is linked to that address only
          after you confirm.
          {!adding && (
            <>
              {" "}
              Until then, keep signing in with <strong>{currentEmail}</strong>.
            </>
          )}
        </p>
      </div>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const res = await changeEmail(email);
          if (res.ok) setSent(true);
          else setError(res.errors.email ?? res.message ?? "Something went wrong.");
        });
      }}
    >
      <div>
        <label htmlFor="new-email" className="label">
          {adding ? "Email" : "New email"}
        </label>
        <input
          id="new-email"
          type="email"
          required
          autoComplete="email"
          className="input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
      <button type="submit" className="btn-secondary" disabled={pending}>
        {pending ? "Sending…" : adding ? "Send confirmation link" : "Send confirmation link"}
      </button>
    </form>
  );
}
