"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CitySelect } from "@/components/CitySelect";
import { DanceMultiSelect } from "@/components/DanceMultiSelect";
import { InfoTip } from "@/components/InfoTip";

export function BrowseFilters({
  cityId,
  known,
  learn,
}: {
  cityId: number | null;
  known: number[];
  learn: number[];
}) {
  const router = useRouter();
  const [city, setCity] = useState<number | null>(cityId);
  const [dances, setDances] = useState<number[]>(known);
  const [learning, setLearning] = useState<number[]>(learn);

  function apply(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (city) params.set("city", String(city));
    if (dances.length) params.set("dances", dances.join(","));
    if (learning.length) params.set("learn", learning.join(","));
    router.push(`/browse?${params.toString()}`);
  }

  return (
    <form onSubmit={apply} className="card space-y-4">
      <CitySelect label="City" value={city} onChange={setCity} hint='' />
      <DanceMultiSelect
        label="Dances they know"
        value={dances}
        onChange={setDances}
        hint="Pick one or several: shows people who know at least one."
      />
      <DanceMultiSelect
        label="Looking to learn"
        value={learning}
        onChange={setLearning}
        hint=''
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary" disabled={!city}>
          Search dancers
        </button>
        {/* Overlap finder lives here (not on the landing page) so it reads as a way to find
            dance partners in your own scene rather than a dating feature. */}
        <span className="flex items-center gap-2">
          <Link href="/match" className="btn-secondary">
            Find dancers who share my styles
          </Link>
          <InfoTip
            label="About finding dancers who share your styles"
            text="Uses your own dance list: shows dancers in your city who know at least 3 of the same styles you do. Needs a dance list of your own."
          />
        </span>
      </div>
    </form>
  );
}
