"use client";

import { useState, useTransition } from "react";
import { requestSignIn } from "./actions";

export function SignInForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  if (sent) {
    return (
      <div className="card" role="status">
        <h2 className="text-lg font-bold">Check your email</h2>
        <p className="mt-2 text-stone-600">
          If <strong>{email}</strong> has a Dance Overlap profile, a sign-in link is on its way. Open
          it in this browser. After that you stay signed in until you sign out.
        </p>
      </div>
    );
  }

  return (
    <form
      className="card space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const res = await requestSignIn(email);
          if (res.ok) setSent(true);
          else setError(res.error);
        });
      }}
    >
      <div>
        <label htmlFor="signin-email" className="label">
          Email
        </label>
        <input
          id="signin-email"
          type="email"
          required
          autoComplete="email"
          className="input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
