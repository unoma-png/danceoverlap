import { describe, expect, it } from "vitest";
import { filterProfiles, findMatches, sharedDances, type Matchable } from "@/lib/matching";
import type { PublicProfile } from "@/lib/types";

const person = (id: string, known: number[], extra: Partial<Matchable> = {}): Matchable => ({
  id,
  cityId: 1,
  status: "active",
  knownDanceIds: known,
  ...extra,
});

describe("sharedDances", () => {
  it("returns the intersection, sorted, ignoring duplicates", () => {
    expect(sharedDances([3, 1, 2, 2], [2, 3, 9])).toEqual([2, 3]);
    expect(sharedDances([], [1])).toEqual([]);
  });
});

describe("findMatches", () => {
  const me = person("me", [1, 2, 3, 4]);

  it("requires at least three shared dances", () => {
    const res = findMatches(me, [person("a", [1, 2]), person("b", [1, 2, 3]), person("c", [1, 2, 3, 4])]);
    expect(res.map((r) => r.profileId)).toEqual(["c", "b"]);
  });

  it("reports counts and shared dance ids, best first", () => {
    const [first, second] = findMatches(me, [person("b", [1, 2, 3]), person("c", [1, 2, 3, 4, 5])]);
    expect(first).toEqual({ profileId: "c", sharedCount: 4, sharedDanceIds: [1, 2, 3, 4] });
    expect(second.sharedCount).toBe(3);
  });

  it("excludes the user's own profile", () => {
    expect(findMatches(me, [me])).toEqual([]);
  });

  it("excludes inactive and deleted profiles", () => {
    const res = findMatches(me, [
      person("i", [1, 2, 3], { status: "inactive" }),
      person("d", [1, 2, 3], { status: "deleted" }),
    ]);
    expect(res).toEqual([]);
  });

  it("returns nothing when the viewer's own profile is not active", () => {
    expect(findMatches(person("me", [1, 2, 3], { status: "inactive" }), [person("a", [1, 2, 3])])).toEqual([]);
  });

  it("is city-specific by default and can expand", () => {
    const far = person("far", [1, 2, 3], { cityId: 2 });
    expect(findMatches(me, [far])).toEqual([]);
    expect(findMatches(me, [far], { sameCity: false })).toHaveLength(1);
  });

  it("cannot be lowered below three", () => {
    expect(findMatches(me, [person("a", [1, 2])], { minShared: 1 })).toEqual([]);
  });

  it("only compares known dances (wanted dances are not part of the input)", () => {
    // The type accepts known dances only; a person who merely WANTS dances 1-3 has known = [].
    expect(findMatches(me, [person("learner", [])])).toEqual([]);
  });
});

describe("filterProfiles (search)", () => {
  const profile = (id: string, city: number, known: number[], wanted: number[] = []): PublicProfile => ({
    id,
    display_name: id,
    city_id: city,
    city_name: "X",
    city_state: "TX",
    primary_role: "lead",
    proficiency: "beginner",
    known_dance_ids: known,
    wanted_dance_ids: wanted,
    created_at: "2026-01-01",
  });
  const all = [
    profile("a", 1, [1, 2]),
    profile("b", 1, [3], [19]),
    profile("c", 1, [4]),
    profile("d", 2, [1]),
  ];

  it("filters by city only by default", () => {
    expect(filterProfiles(all, { cityId: 1 }).map((p) => p.id)).toEqual(["a", "b", "c"]);
  });

  it("uses OR logic across selected dances", () => {
    expect(filterProfiles(all, { cityId: 1, knownDanceIds: [1, 3] }).map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("finds people looking to learn a dance", () => {
    expect(filterProfiles(all, { cityId: 1, wantedDanceIds: [19] }).map((p) => p.id)).toEqual(["b"]);
  });

  it("combines known and wanted filters with AND", () => {
    expect(filterProfiles(all, { cityId: 1, knownDanceIds: [3], wantedDanceIds: [19] }).map((p) => p.id)).toEqual(["b"]);
    expect(filterProfiles(all, { cityId: 1, knownDanceIds: [1], wantedDanceIds: [19] })).toEqual([]);
  });
});
