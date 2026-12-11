import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmailRecoveryNag } from "@/components/EmailRecoveryNag";
import { DanceChips, GroupedDanceChips } from "@/components/ProfileCard";
import { isAnonymousUser } from "@/lib/auth/user";
import { CITIES_BY_ID, cityLabel } from "@/lib/cities";
import { getOwnProfile, getUser } from "@/lib/session";
import { AGE_RANGES, MAX_RANKED_DANCES, ROLES } from "@/lib/types";
import { CopyLink } from "./CopyLink";
import { RankingEditor } from "./RankingEditor";

export const metadata: Metadata = { title: "My dashboard", robots: { index: false } };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/signin");
  const profile = await getOwnProfile();
  if (!profile) redirect("/create");
  const { welcome } = await searchParams;
  const needsEmail = isAnonymousUser(user);

  const city = CITIES_BY_ID.get(profile.city_id);
  const role = ROLES.find((r) => r.value === profile.primary_role)?.label;
  // const level = PROFICIENCIES.find((p) => p.value === profile.proficiency)?.label; // no longer shown
  const age = AGE_RANGES.find((a) => a.value === profile.age_range)?.label;

  return (
    <div className="space-y-6">
      {welcome && (
        <p className="rounded-lg bg-emerald-50 px-4 py-3 font-medium text-emerald-900" role="status">
          Your profile is live. Share your link below, then see who you overlap with.
        </p>
      )}

      {needsEmail && <EmailRecoveryNag />}

      <header className="space-y-3">
        {/* Name, city and role on the left; compact counts inline on the right (stays on one row on phones). */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-extrabold">{profile.display_name}</h1>
            <p className="text-stone-600">
              {city ? cityLabel(city) : ""} · {role}
              {/* Proficiency no longer shown: {level ? ` · ${level}` : ""} */}
              {/* {age ? ` · ${age}` : ""} */}
            </p>
            {profile.status !== "active" && (
              <p className="mt-1 text-sm font-semibold text-amber-700">Hidden: nobody can find your profile.</p>
            )}
          </div>
          <dl className="flex shrink-0 gap-2" aria-label="Your statistics">
            <div className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-center shadow-sm">
              <dd className="text-xl font-extrabold leading-tight text-brand-600">{profile.known_dance_ids.length}</dd>
              <dt className="text-[11px] font-medium text-stone-600">Dances</dt>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-center shadow-sm">
              <dd className="text-xl font-extrabold leading-tight text-brand-600">{profile.wanted_dance_ids.length}</dd>
              <dt className="text-[11px] font-medium text-stone-600">To learn</dt>
            </div>
          </dl>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/edit" className="btn-secondary flex-1 sm:flex-none">
            Edit profile
          </Link>
          <Link href="/settings" className="btn-secondary !px-2.5" aria-label="Settings" title="Settings">
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
            </svg>
          </Link>
        </div>
      </header>

      {/* <section className="card flex flex-wrap items-center justify-between gap-4 !border-brand-100 !bg-brand-50">
        <div>
          <h2 className="text-lg font-extrabold">Find dancers who share 3+ of your dances</h2>
          <p className="text-sm text-stone-600">See who in your city overlaps with you, and which dances.</p>
        </div>
        <Link href="/match" className="btn-primary !px-6">
          Find my matches
        </Link>
      </section> */}

      <section className="card space-y-4" aria-labelledby="list-heading">
        <h2 id="list-heading" className="text-lg font-bold">
          Full dance list
        </h2>
        <div>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-stone-500">I know</h3>
          <GroupedDanceChips ids={profile.known_dance_ids} />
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
            How much you enjoy each dance, favorite first. Drag to reorder.
          </p>
        </div>
        <RankingEditor knownIds={profile.known_dance_ids} initialRanked={profile.ranked_dance_ids} />
      </section>

      <section className="card space-y-3" aria-labelledby="share-heading">
        <h2 id="share-heading" className="text-lg font-bold">
          Share your profile
        </h2>
        <p className="text-sm text-stone-600">
          Your link shows only your display name, city, role and dances. Your age range, ranking and email
          stay private.
        </p>
        <CopyLink path={`/p/${profile.id}`} />
      </section>
    </div>
  );
}
