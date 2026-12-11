import type { Metadata } from "next";
import Link from "next/link";
import { ProfileCard } from "@/components/ProfileCard";
import { CITIES_BY_ID, cityLabel } from "@/lib/cities";
import { danceName } from "@/lib/dances";
import { PAGE_SIZE, parseBrowseParams, searchProfiles } from "@/lib/queries";
import { getOwnProfile } from "@/lib/session";
import { BrowseFilters } from "./BrowseFilters";

export const metadata: Metadata = { title: "Browse dancers" };

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const own = await getOwnProfile(); // signed-in visitors default to their own city
  const params = parseBrowseParams(sp, own?.city_id ?? null);
  const { profiles, total } = await searchProfiles(params);
  const city = params.cityId ? CITIES_BY_ID.get(params.cityId) : undefined;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (page: number) => {
    const q = new URLSearchParams();
    if (params.cityId) q.set("city", String(params.cityId));
    if (params.known.length) q.set("dances", params.known.join(","));
    if (params.learn.length) q.set("learn", params.learn.join(","));
    q.set("page", String(page));
    return `/browse?${q.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Browse dancers</h1>
        <p className="mt-1 text-stone-600">No account needed. Search by city, then by the dances you care about.</p>
      </div>

      <BrowseFilters cityId={params.cityId} known={params.known} learn={params.learn} />

      {!city ? (
        <p className="card text-stone-600">Choose a city to see dancers nearby.</p>
      ) : (
        <section aria-live="polite" className="space-y-4">
          <h2 className="text-lg font-bold">
            {total} {total === 1 ? "dancer" : "dancers"} in {cityLabel(city)}
            {params.known.length > 0 && <> who know {params.known.map(danceName).join(" or ")}</>}
            {params.learn.length > 0 && <> and want to learn {params.learn.map(danceName).join(" or ")}</>}
          </h2>

          {profiles.length === 0 ? (
            <div className="card text-stone-600">
              <p>No dancers match yet.</p>
              <p className="mt-2">
                Be the first:{" "}
                <Link href="/create" className="font-semibold text-brand-700 underline">
                  create your profile
                </Link>{" "}
                and share your link.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {profiles.map((p) => (
                <ProfileCard key={p.id} profile={p} highlightKnown={params.known} highlightWanted={params.learn} />
              ))}
            </div>
          )}

          {pages > 1 && (
            <nav aria-label="Pagination" className="flex items-center justify-between">
              {params.page > 1 ? (
                <Link href={pageHref(params.page - 1)} className="btn-secondary">
                  ← Previous
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm text-stone-600">
                Page {params.page} of {pages}
              </span>
              {params.page < pages ? (
                <Link href={pageHref(params.page + 1)} className="btn-secondary">
                  Next →
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </section>
      )}
    </div>
  );
}
