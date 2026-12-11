import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/ProfileForm";
import { getOwnProfile, getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Create your dance profile" };

export default async function CreatePage() {
  const user = await getUser();
  if (user && (await getOwnProfile())) redirect("/dashboard");

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Create your dance profile</h1>
        <p className="mt-1 text-stone-600">
          Takes about a minute. No password, no photo. Pick the partner dances you know and share your link.
        </p>
      </div>
      {user ? (
        <ProfileForm mode="save" submitLabel="Create profile" />
      ) : (
        <>
          <ProfileForm mode="create" />
          <p className="text-sm text-stone-600">
            Already have a profile?{" "}
            <Link href="/signin" className="font-semibold text-brand-700 underline">
              Sign in
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
