import citiesJson from "@data/us-cities.json";
import type { City } from "@/lib/types";

export const CITIES: City[] = citiesJson as City[];

export const CITIES_BY_ID: ReadonlyMap<number, City> = new Map(CITIES.map((c) => [c.id, c]));

export function cityLabel(city: Pick<City, "name" | "state">): string {
  return `${city.name}, ${city.state}`;
}

function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Standardized city search. Accepts "dallas", "dallas tx", "dallas, texas"-style
 * abbreviations (state code) and returns canonical `City, ST` entries only, so
 * variants can never become separate search locations. Ordered by population.
 */
export function searchCities(query: string, limit = 8, pool: readonly City[] = CITIES): City[] {
  const q = normalize(query);
  if (!q) return pool.slice(0, limit);
  const parts = q.split(" ");
  const last = parts[parts.length - 1];
  const hasState = parts.length > 1 && last.length === 2;
  const namePart = hasState ? parts.slice(0, -1).join(" ") : q;
  const statePart = hasState ? last : null;

  const starts: City[] = [];
  const contains: City[] = [];
  for (const c of pool) {
    if (statePart && c.state.toLowerCase() !== statePart) continue;
    const name = normalize(c.name);
    if (name.startsWith(namePart)) starts.push(c);
    else if (name.includes(namePart)) contains.push(c);
  }
  return [...starts, ...contains].slice(0, limit);
}
