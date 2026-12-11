"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { STATE_NAMES, isStateCode } from "@/lib/states";

/** Same state filter as /browse: pick a state, go to browse results. */
export function HomeStatePicker({ activeStates = [] }: { activeStates?: string[] }) {
  const router = useRouter();
  const [selectedState, setSelectedState] = useState("");
  const stateOptions = Object.keys(STATE_NAMES).sort((a, b) => STATE_NAMES[a].localeCompare(STATE_NAMES[b]));

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!selectedState) return;
        router.push(`/browse?state=${selectedState}`);
      }}
    >
      <div>
        <label htmlFor="home-state" className="label">
          State
        </label>
        <select
          id="home-state"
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
      <button type="submit" className="btn-primary" disabled={!selectedState}>
        Search dancers
      </button>
    </form>
  );
}
