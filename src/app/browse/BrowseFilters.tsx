"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
// import { CitySelect } from "@/components/CitySelect"; // city filter paused; state is the MVP discovery unit
import { DanceMultiSelect } from "@/components/DanceMultiSelect";
import { InfoTip } from "@/components/InfoTip";
import { STATE_NAMES, isStateCode } from "@/lib/states";

export function BrowseFilters({
  state,
  // cityId, // kept for a future city-level filter
  known,
  learn,
  activeStates = [],
}: {
  state: string | null;
  cityId?: number | null;
  known: number[];
  learn: number[];
  /** States that already have dancers (shown first / as quick picks). */
  activeStates?: string[];
}) {
  const router = useRouter();
  const [selectedState, setSelectedState] = useState<string>(state ?? "");
  // const [city, setCity] = useState<number | null>(cityId ?? null);
  const [dances, setDances] = useState<number[]>(known);
  const [learning, setLearning] = useState<number[]>(learn);

  function apply(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedState) params.set("state", selectedState);
    // if (city) params.set("city", String(city));
    if (dances.length) params.set("dances", dances.join(","));
    if (learning.length) params.set("learn", learning.join(","));
    router.push(`/browse?${params.toString()}`);
  }

  const stateOptions = Object.keys(STATE_NAMES).sort((a, b) => STATE_NAMES[a].localeCompare(STATE_NAMES[b]));

  return (
    <form onSubmit={apply} className="card space-y-4">
      <div>
        <label htmlFor="browse-state" className="label">
          State
        </label>
        <select
          id="browse-state"
          className="input"
          value={selectedState}
          onChange={(e) => setSelectedState(e.target.value)}
        >
          <option value="">Choose a state</option>
          {activeStates.length > 0 && (
            <optgroup label="With dancers">
              {activeStates.filter(isStateCode).map((code) => (
                <option key={`active-${code}`} value={code}>
                  {STATE_NAMES[code]}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="All states">
            {stateOptions.map((code) => (
              <option key={code} value={code}>
                {STATE_NAMES[code]}
              </option>
            ))}
          </optgroup>
        </select>
      </div>

      {/* City-level filter (paused). Profile creation stays city-specific.
      <CitySelect label="City" value={city} onChange={setCity} hint="Optional tighter filter." />
      */}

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
        hint=""
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary" disabled={!selectedState}>
          Search dancers
        </button>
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
