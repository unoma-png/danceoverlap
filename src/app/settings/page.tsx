import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAnonymousUser } from "@/lib/auth/user";
import { getOwnProfile, getUser } from "@/lib/session";
import { ChangeEmailForm } from "./ChangeEmailForm";
import { StatusControls } from "./StatusControls";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };

export default async function SettingsPage() {
  const user = await getUser();
  if (!user) redirect("/signin");
  const profile = await getOwnProfile();
  const anonymous = isAnonymousUser(user);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link href="/dashboard" className="text-sm font-semibold text-brand-700 underline">
          ← Dashboard
        </Link>
        <h1 className="mt-2 text-2xl font-extrabold">Settings</h1>
      </div>

      <section className="card space-y-3" aria-labelledby="email-heading">
        <h2 id="email-heading" className="text-lg font-bold">
          {anonymous ? "Save your list with email" : "Change email"}
        </h2>
        {anonymous ? (
          <p className="text-sm text-stone-600">
            Optional. Add an email so you can open this dance list on another device. Your email is never shown
            on your profile. We&apos;ll send a confirmation link.
          </p>
        ) : (
          <p className="text-sm text-stone-600">
            Signed in as <strong>{user.email}</strong>. Your email is never shown on your profile. To change
            it, we confirm the new address first, so nobody can take over a profile by guessing a name or link.
          </p>
        )}
        <ChangeEmailForm currentEmail={user.email ?? ""} mode={anonymous ? "add" : "change"} />
      </section>

      {profile && (
        <section className="card space-y-3" aria-labelledby="visibility-heading">
          <h2 id="visibility-heading" className="text-lg font-bold">
            Profile visibility
          </h2>
          <StatusControls status={profile.status} />
        </section>
      )}
    </div>
  );
}
