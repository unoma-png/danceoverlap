import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileForm, type ProfileFormValues } from "@/components/ProfileForm";
import { getOwnProfile, getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Edit profile", robots: { index: false } };

export default async function EditPage() {
  if (!(await getUser())) redirect("/signin");
  const profile = await getOwnProfile();
  if (!profile) redirect("/create");

  const initial: ProfileFormValues = {
    displayName: profile.display_name,
    cityId: profile.city_id,
    ageRange: profile.age_range ?? "",
    knownDanceIds: profile.known_dance_ids,
    primaryRole: profile.primary_role,
    proficiency: profile.proficiency ?? "", // preserved on save if an older profile has one
    wantedDanceIds: profile.wanted_dance_ids,
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <Link href="/dashboard" className="text-sm font-semibold text-brand-700 underline">
          ← Dashboard
        </Link>
        <h1 className="mt-2 text-2xl font-extrabold">Edit your profile</h1>
      </div>
      <ProfileForm mode="save" initial={initial} submitLabel="Save changes" />
    </div>
  );
}
