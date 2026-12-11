import Link from "next/link";

/** Soft, non-blocking prompt for anonymous owners. Keep it quiet so it doesn't distract. */
export function EmailRecoveryNag() {
  return (
    <p className="text-sm text-stone-500">
      Tip:{" "}
      <Link href="/settings" className="font-medium text-stone-700 underline decoration-stone-300 underline-offset-2 hover:text-brand-700 hover:decoration-brand-600">
        add an email
      </Link>{" "}
      so you can reopen this list later or on another device.
    </p>
  );
}
