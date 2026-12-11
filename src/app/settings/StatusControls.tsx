"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setProfileStatus } from "@/app/dashboard/actions";
import type { ProfileStatus } from "@/lib/types";

export function StatusControls({ status }: { status: ProfileStatus }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  function change(next: ProfileStatus) {
    setError(null);
    startTransition(async () => {
      const res = await setProfileStatus(next);
      if (!res.ok) return setError(res.message ?? "Something went wrong.");
      setConfirmingDelete(false);
      router.push(next === "deleted" ? "/" : "/dashboard");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-600">
        {status === "active"
          ? "Your profile is visible in search and matches."
          : "Your profile is hidden: nobody can find it, and it won't appear in matches."}
      </p>
      <div className="flex flex-wrap gap-3">
        {status === "active" ? (
          <button type="button" className="btn-secondary" disabled={pending} onClick={() => change("inactive")}>
            Hide my profile
          </button>
        ) : (
          <button type="button" className="btn-primary" disabled={pending} onClick={() => change("active")}>
            Make my profile visible
          </button>
        )}
        {!confirmingDelete && (
          <button type="button" className="btn-danger" onClick={() => setConfirmingDelete(true)}>
            Delete my profile
          </button>
        )}
      </div>
      {confirmingDelete && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4" role="alertdialog" aria-label="Confirm delete">
          <p className="text-sm font-medium text-red-900">
            This removes your dances and ranking and cannot be undone. Your sign-in stays so you can create a
            new profile later.
          </p>
          <div className="mt-3 flex gap-3">
            <button type="button" className="btn-danger" disabled={pending} onClick={() => change("deleted")}>
              Yes, delete it
            </button>
            <button type="button" className="btn-secondary" onClick={() => setConfirmingDelete(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
