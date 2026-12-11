import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DanceChips } from "@/components/ProfileCard";
import { danceNames } from "@/lib/dances";
import { getPublicProfile } from "@/lib/queries";
import { PROFICIENCIES, ROLES } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const p = await getPublicProfile(id);
  if (!p) return { title: "Profile not found", robots: { index: false } };
  return {
    title: `${p.display_name} in ${p.city_name}`,
    description: `${p.display_name} dances ${danceNames(p.known_dance_ids).slice(0, 4).join(", ")} in ${p.city_name}, ${p.city_state}.`,
  };
}

export default async function PublicProfilePage({ params }: Props) {
  const { id } = await params;
  const p = await getPublicProfile(id);
  if (!p) notFound();

  const role = ROLES.find((r) => r.value === p.primary_role)?.label;
  // const level = PROFICIENCIES.find((x) => x.value === p.proficiency)?.label; // proficiency no longer shown

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <article className="card space-y-5">
        <header>
          <h1 className="text-2xl font-extrabold">{p.display_name}</h1>
          <p className="text-stone-600">
            {p.city_name}, {p.city_state}
          </p>
          <p className="mt-1 text-sm font-medium text-stone-700">
            {role}
            {/* Proficiency is optional and no longer shown. {level ? ` · ${level}` : ""} */}
          </p>
        </header>
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-stone-500">
            Dances I know ({p.known_dance_ids.length})
          </h2>
          <DanceChips ids={p.known_dance_ids} />
        </section>
        {p.wanted_dance_ids.length > 0 && (
          <section>
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-stone-500">Want to learn</h2>
            <DanceChips ids={p.wanted_dance_ids} />
          </section>
        )}
        <p className="text-xs text-stone-500">Profile ID: {p.id}</p>
      </article>

      <div className="card flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">See how many dances you share with {p.display_name}.</p>
        <Link href="/match" className="btn-primary">
          Find my matches
        </Link>
      </div>
    </div>
  );
}
