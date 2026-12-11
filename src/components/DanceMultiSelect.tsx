"use client";

import { useId, useMemo, useRef, useState } from "react";
import { DANCES, DANCES_BY_ID, searchDances } from "@/lib/dances";

type Props = {
  label: string;
  value: number[];
  onChange: (ids: number[]) => void;
  hint?: string;
  error?: string;
  /** Dances that cannot be picked here (e.g. already marked as known). */
  disabledIds?: number[];
  placeholder?: string;
};

/**
 * Searchable multi-select over the canonical dance list. Free text is only a
 * search box: values are always dance ids, so "WCS" and "West Coast Swing" can
 * never become separate entries.
 */
export function DanceMultiSelect({
  label,
  value,
  onChange,
  hint,
  error,
  disabledIds = [],
  placeholder = "Search dances (e.g. WCS, Kizomba)",
}: Props) {
  const baseId = useId();
  const listId = `${baseId}-list`;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchDances(query, DANCES), [query]);
  const selected = new Set(value);
  const disabled = new Set(disabledIds);

  function toggle(id: number) {
    if (disabled.has(id)) return;
    onChange(selected.has(id) ? value.filter((v) => v !== id) : [...value, id]);
  }

  /** Pick (or unpick) from the list, then reset the search box so a new search can start. */
  function pick(id: number) {
    toggle(id);
    setQuery("");
    setActive(0);
  }

  function clearQuery() {
    setQuery("");
    setActive(0);
    inputRef.current?.focus();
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
      e.preventDefault(); // never submit the surrounding form from here
      if (open && results[active]) pick(results[active].id);
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Backspace" && !query && value.length) {
      onChange(value.slice(0, -1));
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

      {value.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2" aria-label={`Selected: ${label}`}>
          {value.map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => toggle(id)}
                className="chip-brand gap-1.5 hover:bg-brand-50"
                aria-label={`Remove ${DANCES_BY_ID.get(id)?.name}`}
              >
                {DANCES_BY_ID.get(id)?.name}
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative">
        <input
          ref={inputRef}
          id={`${baseId}-input`}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `${baseId}-opt-${results[active].id}` : undefined}
          aria-invalid={error ? true : undefined}
          autoComplete="off"
          className="input !pr-10"
          placeholder={placeholder}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            title="Clear search"
            onMouseDown={(e) => e.preventDefault()}
            onClick={clearQuery}
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-lg leading-none text-stone-500 hover:bg-stone-100 hover:text-stone-800"
          >
            <span aria-hidden="true">×</span>
          </button>
        )}
        {open && (
          <ul
            id={listId}
            role="listbox"
            aria-multiselectable="true"
            aria-label={label}
            className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-stone-200 bg-white shadow-lg"
          >
            {results.length === 0 && <li className="px-3 py-2 text-sm text-stone-500">No dances found</li>}
            {results.map((d, i) => {
              const isSelected = selected.has(d.id);
              const isDisabled = disabled.has(d.id);
              return (
                <li
                  key={d.id}
                  id={`${baseId}-opt-${d.id}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={isDisabled || undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(d.id)}
                  onMouseEnter={() => setActive(i)}
                  className={[
                    "flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm",
                    i === active ? "bg-stone-100" : "",
                    isDisabled ? "cursor-not-allowed text-stone-400" : "",
                  ].join(" ")}
                >
                  <span>
                    {d.name}
                    <span className="ml-2 text-xs text-stone-400">{d.category}</span>
                  </span>
                  <span aria-hidden="true" className="text-brand-600">
                    {isSelected ? "✓" : isDisabled ? "known" : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {hint && !error && <p className="hint">{hint}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
