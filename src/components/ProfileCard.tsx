import Link from "next/link";
import { danceName, groupByCategory } from "@/lib/dances";
import { PROFICIENCIES, ROLES, type PublicProfile } from "@/lib/types";

const roleLabel = (r: string) => ROLES.find((x) => x.value === r)?.label ?? r;
const levelLabel = (p: string) => PROFICIENCIES.find((x) => x.value === p)?.label ?? p;

export function DanceChips({
  ids,
  highlight = [],
  max,
}: {
  ids: readonly number[];
  highlight?: readonly number[];
  max?: number;
}) {
  const shown = max ? ids.slice(0, max) : ids;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {shown.map((id) => (
        <li key={id} className={highlight.includes(id) ? "chip-brand" : "chip"}>
          {danceName(id)}
        </li>
      ))}
      {max && ids.length > max && <li className="chip">+{ids.length - max} more</li>}
    </ul>
  );
}

/** Dance pills grouped under category labels (Latin, Country & Roots, ...). Easier to scan on long lists. */
export function GroupedDanceChips({ ids, highlight = [] }: { ids: readonly number[]; highlight?: readonly number[] }) {
  return (
    <div className="space-y-3">
      {groupByCategory(ids).map((group) => (
        <div key={group.category}>
          <p className="mb-1.5 text-xs font-semibold text-stone-500">
            {group.category}
            {/* Per-group count: <span className="font-normal">({group.ids.length})</span> */}
          </p>
          <DanceChips ids={group.ids} highlight={highlight} />
        </div>
      ))}
    </div>
  );
}

export function ProfileCard({
  profile,
  highlightKnown = [],
  highlightWanted = [],
}: {
  profile: PublicProfile;
  highlightKnown?: readonly number[];
  highlightWanted?: readonly number[];
}) {
  return (
    <article className="card space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">
            <Link href={`/p/${profile.id}`} className="hover:text-brand-700 hover:underline">
              {profile.display_name}
            </Link>
          </h3>
          <p className="text-sm text-stone-600">
            {profile.city_name}, {profile.city_state}
          </p>
        </div>
        <p className="text-right text-sm font-medium text-stone-700">
          {roleLabel(profile.primary_role)}
          {/* Proficiency is optional and no longer shown.
          <br />
          {profile.proficiency && <span className="text-stone-500">{levelLabel(profile.proficiency)}</span>}
          */}
        </p>
      </div>
      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-500">
          Knows ({profile.known_dance_ids.length})
        </p>
        <DanceChips ids={profile.known_dance_ids} highlight={highlightKnown} max={8} />
      </div>
      {profile.wanted_dance_ids.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-500">Wants to learn</p>
          <DanceChips ids={profile.wanted_dance_ids} highlight={highlightWanted} max={6} />
        </div>
      )}
    </article>
  );
}
