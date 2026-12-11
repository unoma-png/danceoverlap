import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DanceChips } from "@/components/ProfileCard";
import { CITIES_BY_ID, cityLabel } from "@/lib/cities";
import { getOwnProfile, getUser } from "@/lib/session";
import { AGE_RANGES, MAX_RANKED_DANCES, PROFICIENCIES, ROLES } from "@/lib/types";
import { CopyLink } from "./CopyLink";
import { RankingEditor } from "./RankingEditor";

export const metadata: Metadata = { title: "My dashboard", robots: { index: false } };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  if (!(await getUser())) redirect("/signin");
  const profile = await getOwnProfile();
  if (!profile) redirect("/create");
  const { welcome } = await searchParams;

  const city = CITIES_BY_ID.get(profile.city_id);
  const role = ROLES.find((r) => r.value === profile.primary_role)?.label;
  const level = PROFICIENCIES.find((p) => p.value === profile.proficiency)?.label;
  const age = AGE_RANGES.find((a) => a.value === profile.age_range)?.label;

  return (
    <div className="space-y-6">
      {welcome && (
        <p className="rounded-lg bg-emerald-50 px-4 py-3 font-medium text-emerald-900" role="status">
          Your profile is live. Share your link below, then see who you overlap with.
        </p>
      )}

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">{profile.display_name}</h1>
          <p className="text-stone-600">
            {city ? cityLabel(city) : ""} · {role} · {level}
            {age ? ` · ${age}` : ""}
          </p>
          {profile.status !== "active" && (
            <p className="mt-1 text-sm font-semibold text-amber-700">Hidden: nobody can find your profile.</p>
          )}
        </div>
        <div className="flex gap-2">
          <Link href="/edit" className="btn-secondary">
            Edit profile
          </Link>
          <Link href="/settings" className="btn-secondary">
            Settings
          </Link>
        </div>
      </header>

      <section className="card flex flex-wrap items-center justify-between gap-4 !border-brand-100 !bg-brand-50">
        <div>
          <h2 className="text-lg font-extrabold">Find dancers who share 3+ of your dances</h2>
          <p className="text-sm text-stone-600">See who in your city overlaps with you, and which dances.</p>
        </div>
        <Link href="/match" className="btn-primary !px-6">
          Find my matches
        </Link>
      </section>

      <section className="grid grid-cols-2 gap-4" aria-label="Your statistics">
        <div className="card text-center">
          <p className="text-4xl font-extrabold text-brand-600">{profile.known_dance_ids.length}</p>
          <p className="text-sm font-medium text-stone-600">dances known</p>
        </div>
        <div className="card text-center">
          <p className="text-4xl font-extrabold text-brand-600">{profile.wanted_dance_ids.length}</p>
          <p className="text-sm font-medium text-stone-600">dances to learn</p>
        </div>
      </section>
      <section className="card space-y-4" aria-labelledby="list-heading">
        <h2 id="list-heading" className="text-lg font-bold">
          Full dance list
        </h2>
        <div>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-stone-500">I know</h3>
          <DanceChips ids={profile.known_dance_ids} />
        </div>
        <div>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-stone-500">I want to learn</h3>
          {profile.wanted_dance_ids.length ? (
            <DanceChips ids={profile.wanted_dance_ids} />
          ) : (
            <p className="text-sm text-stone-500">
              Nothing yet.{" "}
              <Link href="/edit" className="font-semibold text-brand-700 underline">
                Add dances
              </Link>
            </p>
          )}
        </div>
      </section>
      <section className="card space-y-3" aria-labelledby="ranking-heading">
        <div>
          <h2 id="ranking-heading" className="text-lg font-bold">
            My top {MAX_RANKED_DANCES} dances
          </h2>
          <p className="text-sm text-stone-600">
            How much you enjoy each dance, favorite first. Drag to reorder. This is separate from your level,
            so your favorite doesn&apos;t have to be the dance you&apos;re best at.
          </p>
        </div>
        <RankingEditor knownIds={profile.known_dance_ids} initialRanked={profile.ranked_dance_ids} />
      </section>

      <section className="card space-y-3" aria-labelledby="share-heading">
        <h2 id="share-heading" className="text-lg font-bold">
          Share your profile
        </h2>
        <p className="text-sm text-stone-600">
          Your link shows only your display name, city, role, level and dances. Your age range, ranking and email
          stay private.
        </p>
        <CopyLink path={`/p/${profile.id}`} />
      </section>
    </div>
  );
}
