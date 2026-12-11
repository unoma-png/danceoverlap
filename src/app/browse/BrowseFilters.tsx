"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CitySelect } from "@/components/CitySelect";
import { DanceMultiSelect } from "@/components/DanceMultiSelect";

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
        hint="Find people who want to learn a particular dance."
      />
      <button type="submit" className="btn-primary" disabled={!city}>
        Search dancers
      </button>
    </form>
  );
}
