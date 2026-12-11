"use client";

import { useId, useMemo, useState } from "react";
import { CITIES_BY_ID, cityLabel, searchCities } from "@/lib/cities";

type Props = {
  label: string;
  /** Selected city id, or null. */
  value: number | null;
  onChange: (id: number | null) => void;
  hint?: string;
  error?: string;
  /** Form field name; renders a hidden input with the city id for plain GET/POST forms. */
  name?: string;
};

/** Standardized city picker: only canonical "City, ST" entries can be selected. */
export function CitySelect({ label, value, onChange, hint, error, name }: Props) {
  const baseId = useId();
  const selectedCity = value ? CITIES_BY_ID.get(value) : undefined;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const results = useMemo(() => searchCities(query, 8), [query]);

  function choose(id: number) {
    onChange(id);
    setQuery("");
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      if (open) {
        e.preventDefault();
        if (results[active]) choose(results[active].id);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <label htmlFor={`${baseId}-input`} className="label">
        {label}
      </label>
      {name && <input type="hidden" name={name} value={value ?? ""} />}

      {selectedCity && !open ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-stone-300 bg-white px-3 py-2.5">
          <span className="font-medium">{cityLabel(selectedCity)}</span>
          <button
            type="button"
            className="text-sm font-semibold text-brand-700 underline"
            onClick={() => {
              onChange(null);
              setOpen(true);
              requestAnimationFrame(() => document.getElementById(`${baseId}-input`)?.focus());
            }}
          >
            Change
          </button>
        </div>
      ) : (
        <div className="relative">
          <input
            id={`${baseId}-input`}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={`${baseId}-list`}
            aria-autocomplete="list"
            aria-activedescendant={open && results[active] ? `${baseId}-opt-${results[active].id}` : undefined}
            aria-invalid={error ? true : undefined}
            autoComplete="off"
            className="input"
            placeholder="Start typing a city (e.g. Dallas)"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              setOpen(true);
            }}
            onKeyDown={onKeyDown}
          />
          {open && (
            <ul
              id={`${baseId}-list`}
              role="listbox"
              aria-label={label}
              className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-stone-200 bg-white shadow-lg"
            >
              {results.length === 0 && <li className="px-3 py-2 text-sm text-stone-500">No matching city</li>}
              {results.map((c, i) => (
                <li
                  key={c.id}
                  id={`${baseId}-opt-${c.id}`}
                  role="option"
                  aria-selected={c.id === value}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(c.id)}
                  onMouseEnter={() => setActive(i)}
                  className={`cursor-pointer px-3 py-2 text-sm ${i === active ? "bg-stone-100" : ""}`}
                >
                  {cityLabel(c)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {hint && !error && <p className="hint">{hint}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
