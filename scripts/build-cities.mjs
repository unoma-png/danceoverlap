// Builds data/us-cities.json from the US Census "Subcounty Resident Population
// Estimates" CSV (public domain).
//
//   node scripts/build-cities.mjs path/to/sub-est2024.csv [limit]
//
// Source: https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/cities/totals/sub-est2024.csv
// Only incorporated places (SUMLEV 162) are used. The largest `limit` places
// (default 1500) are kept. City ids are assigned by descending population and are
// stable once committed; do not regenerate casually, since profiles reference them.
import { readFileSync, writeFileSync } from "node:fs";

const [, , input, limitArg] = process.argv;
if (!input) {
  console.error("usage: node scripts/build-cities.mjs <sub-est.csv> [limit]");
  process.exit(1);
}
const LIMIT = Number(limitArg ?? 1500);

const STATES = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA",
  Colorado: "CO", Connecticut: "CT", Delaware: "DE", "District of Columbia": "DC",
  Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL",
  Indiana: "IN", Iowa: "IA", Kansas: "KS", Kentucky: "KY", Louisiana: "LA",
  Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI",
  Minnesota: "MN", Mississippi: "MS", Missouri: "MO", Montana: "MT",
  Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ",
  "New Mexico": "NM", "New York": "NY", "North Carolina": "NC",
  "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR",
  Pennsylvania: "PA", "Rhode Island": "RI", "South Carolina": "SC",
  "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT", Vermont: "VT",
  Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI",
  Wyoming: "WY",
};

// Consolidated city-county governments with unwieldy census names.
const OVERRIDES = [
  [/^Nashville-Davidson/, "Nashville"],
  [/^Louisville\/Jefferson County/, "Louisville"],
  [/^Lexington-Fayette/, "Lexington"],
  [/^Athens-Clarke County/, "Athens"],
  [/^Augusta-Richmond County/, "Augusta"],
  [/^Macon-Bibb County/, "Macon"],
  [/^Urban Honolulu/, "Honolulu"],
  [/^Butte-Silver Bow/, "Butte"],
  [/^Anaconda-Deer Lodge County/, "Anaconda"],
  [/^Indianapolis city/, "Indianapolis"],
];

// Case-sensitive on purpose so that "Carson City" and "Salt Lake City" survive.
const SUFFIX =
  /\s+(city and borough|consolidated government|metropolitan government|metro government|unified government|urban county|municipality|city|town|village|borough|CDP|plantation|township)$/;

function cleanName(raw) {
  let name = raw.replace(/\s*\(balance\)\s*$/, "").trim();
  for (const [re, replacement] of OVERRIDES) {
    if (re.test(name)) return replacement;
  }
  // Strip repeatedly: "Foo city and borough" etc.
  for (let i = 0; i < 3; i++) {
    const next = name.replace(SUFFIX, "");
    if (next === name) break;
    name = next;
  }
  return name.trim();
}

function slugify(s) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Census CSVs are ISO-8859-1 encoded.
const text = readFileSync(input, "latin1");
const lines = text.split(/\r?\n/);
const header = lines[0].split(",");
const col = (n) => header.indexOf(n);
const iLev = col("SUMLEV");
const iName = col("NAME");
const iState = col("STNAME");
const iPop = col("POPESTIMATE2024") >= 0 ? col("POPESTIMATE2024") : col("POPESTIMATE2023");

const places = [];
for (const line of lines.slice(1)) {
  if (!line) continue;
  // NAME fields in this file do not contain commas, so a plain split is safe.
  const f = line.split(",");
  if (f[iLev] !== "162") continue;
  const state = STATES[f[iState]];
  if (!state) continue;
  const pop = Number(f[iPop]);
  if (!Number.isFinite(pop)) continue;
  places.push({ name: cleanName(f[iName]), state, pop });
}

places.sort((a, b) => b.pop - a.pop || a.name.localeCompare(b.name));

const seen = new Set();
const cities = [];
for (const p of places) {
  const slug = `${slugify(p.name)}-${p.state.toLowerCase()}`;
  if (seen.has(slug)) continue; // e.g. "Franklin town" vs "Franklin city"
  seen.add(slug);
  cities.push({ id: cities.length + 1, name: p.name, state: p.state, slug, pop: p.pop });
  if (cities.length >= LIMIT) break;
}

writeFileSync(
  new URL("../data/us-cities.json", import.meta.url),
  JSON.stringify(cities) + "\n",
);
console.log(`wrote ${cities.length} cities; smallest pop ${cities.at(-1).pop}`);
