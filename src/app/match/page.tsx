import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DanceChips } from "@/components/ProfileCard";
import { cityLabel, CITIES_BY_ID } from "@/lib/cities";
import { createClient } from "@/lib/supabase/server";
import { getOwnProfile, getUser } from "@/lib/session";
import { MIN_SHARED_FOR_MATCH, PROFICIENCIES, ROLES, type MatchRow } from "@/lib/types";

export const metadata: Metadata = { title: "Your dance matches" };

const roleLabel = (r: string) => ROLES.find((x) => x.value === r)?.label ?? r;
const levelLabel = (p: string) => PROFICIENCIES.find((x) => x.value === p)?.label ?? p;

export default async function MatchPage() {
  const user = await getUser();

  if (!user) {
    return (
      <div className="mx-auto max-w-xl space-y-4 text-center">
        <h1 className="text-3xl font-extrabold">Find your dance overlap</h1>
        <p className="text-stone-600">
          Matching compares the dances you know with other dancers. Create a profile (or sign in) and we&apos;ll
          show everyone in your city who shares at least {MIN_SHARED_FOR_MATCH} of your dances.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/create" className="btn-primary">
            Create dance list
          </Link>
          <Link href="/signin" className="btn-secondary">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  const profile = await getOwnProfile();
  if (!profile) redirect("/create");

  const city = CITIES_BY_ID.get(profile.city_id);

  let matches: MatchRow[] = [];
  if (profile.status === "active") {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("find_matches", { p_same_city: true });
    if (error) throw error;
    matches = (data ?? []) as MatchRow[];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Your matches</h1>
        <p className="mt-1 text-stone-600">
          Dancers who share at least {MIN_SHARED_FOR_MATCH} dances with you
          {city ? <> in {cityLabel(city)}</> : null}. Only dances you both marked &ldquo;I know&rdquo; count.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-white px-4 py-3 text-sm shadow-sm ring-1 ring-stone-200">
        <span className="font-semibold">Area:</span>
        <span>{city ? `${cityLabel(city)} only` : "Your city only"}</span>
        <button type="button" disabled className="chip cursor-not-allowed opacity-60" title="Coming later">
          Wider area (coming soon)
        </button>
      </div>

      {/* Proficiency is no longer collected, so this note is hidden.
      <p className="text-sm text-stone-500">
        A shared dance doesn&apos;t mean a shared level. An advanced dancer and a beginner can both list Balboa,
        so each person&apos;s level is shown.
      </p>
      */}

      {profile.status !== "active" ? (
        <div className="card">
          Your profile is hidden, so matching is paused.{" "}
          <Link href="/settings" className="font-semibold text-brand-700 underline">
            Make it visible
          </Link>
        </div>
      ) : matches.length === 0 ? (
        <div className="card space-y-2">
          <p className="font-semibold">No matches yet.</p>
          <p className="text-stone-600">
            Nobody in your city shares {MIN_SHARED_FOR_MATCH}+ dances with you yet. Add more dances you know,
            or share your profile link so friends can join.
          </p>
          <div className="flex gap-3 pt-1">
            <Link href="/edit" className="btn-secondary">
              Edit my dances
            </Link>
            <Link href="/browse" className="btn-secondary">
              Discover dancers
            </Link>
          </div>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {matches.map((m) => (
            <li key={m.profile_id} className="card space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">
                    <Link href={`/p/${m.profile_id}`} className="hover:text-brand-700 hover:underline">
                      {m.display_name}
                    </Link>
                  </h2>
                  <p className="text-sm text-stone-600">
                    {m.city_name}, {m.city_state}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-extrabold leading-none text-brand-600">{m.shared_count}</p>
                  <p className="text-xs text-stone-500">shared dances</p>
                </div>
              </div>
              <p className="text-sm font-medium text-stone-700">
                {roleLabel(m.primary_role)}
                {/* Proficiency no longer shown: {m.proficiency ? ` · ${levelLabel(m.proficiency)}` : ""} */}
              </p>
              <DanceChips ids={m.shared_dance_ids} highlight={m.shared_dance_ids} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
