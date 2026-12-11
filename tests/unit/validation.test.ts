import { describe, expect, it } from "vitest";
import { createProfileSchema, emailSchema, profileInputSchema } from "@/lib/validation";
import { DANCES, groupByCategory, searchDances } from "@/lib/dances";
import { CITIES, searchCities } from "@/lib/cities";
import { generateHandle } from "@/lib/handle";
import { rateLimit, resetRateLimits } from "@/lib/rate-limit";
import { safeNext } from "@/lib/safe-redirect";

const valid = {
  displayName: "JD",
  cityId: 1,
  ageRange: "",
  knownDanceIds: [1, 2, 3],
  primaryRole: "lead",
  proficiency: "advanced",
  wantedDanceIds: [10],
};

describe("profile validation", () => {
  it("accepts a valid profile and normalizes the age range", () => {
    const r = profileInputSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.ageRange).toBeNull();
  });

  it("requires at least 3 known dances", () => {
    const r = profileInputSchema.safeParse({ ...valid, knownDanceIds: [1, 2] });
    expect(r.success).toBe(false);
    // duplicates do not count twice
    expect(profileInputSchema.safeParse({ ...valid, knownDanceIds: [1, 1, 2] }).success).toBe(false);
  });

  it("rejects unknown dances and cities (no free text)", () => {
    expect(profileInputSchema.safeParse({ ...valid, knownDanceIds: [1, 2, 9999] }).success).toBe(false);
    expect(profileInputSchema.safeParse({ ...valid, cityId: 99999 }).success).toBe(false);
  });

  it("does not require proficiency", () => {
    const { proficiency: _omit, ...withoutLevel } = valid;
    const r = profileInputSchema.safeParse(withoutLevel);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.proficiency).toBeNull();
    const blank = profileInputSchema.parse({ ...valid, proficiency: "" });
    expect(blank.proficiency).toBeNull();
    expect(profileInputSchema.safeParse({ ...valid, proficiency: "expert" }).success).toBe(false);
  });

  it("accepts the 50s and 60s, and 60s and up age ranges", () => {
    expect(profileInputSchema.safeParse({ ...valid, ageRange: "50s-60s" }).success).toBe(true);
    expect(profileInputSchema.safeParse({ ...valid, ageRange: "60s-up" }).success).toBe(true);
  });

  it("only allows the broad age ranges", () => {
    expect(profileInputSchema.safeParse({ ...valid, ageRange: "30s-40s" }).success).toBe(true);
    expect(profileInputSchema.safeParse({ ...valid, ageRange: "25" }).success).toBe(false);
  });

  it("drops known dances from the wanted list", () => {
    const r = profileInputSchema.parse({ ...valid, wantedDanceIds: [1, 10] });
    expect(r.wantedDanceIds).toEqual([10]);
  });

  it("creates a profile without an email (anonymous session)", () => {
    expect(createProfileSchema.safeParse(valid).success).toBe(true);
    expect(emailSchema.parse(" Me@Example.COM ")).toBe("me@example.com");
    expect(emailSchema.safeParse("nope").success).toBe(false);
  });

  it("limits display name length and characters", () => {
    expect(profileInputSchema.safeParse({ ...valid, displayName: "x" }).success).toBe(false);
    expect(profileInputSchema.safeParse({ ...valid, displayName: "a".repeat(31) }).success).toBe(false);
    expect(profileInputSchema.safeParse({ ...valid, displayName: "<script>" }).success).toBe(false);
  });
});

describe("dance list", () => {
  it("is partner dances only", () => {
    const banned = /waltz|foxtrot|quickstep|rumba|cha.?cha|zumba|ballet|hip.?hop|tap dance|ballroom/i;
    expect(DANCES.filter((d) => banned.test(d.name))).toEqual([]);
  });

  it("includes East Coast Swing and Lambada", () => {
    expect(DANCES.find((d) => d.slug === "east-coast-swing")).toMatchObject({
      id: 33,
      name: "East Coast Swing",
      category: "Swing",
    });
    expect(DANCES.find((d) => d.slug === "lambada")).toMatchObject({
      id: 34,
      name: "Lambada",
      category: "Afro-Latin",
    });
  });

  it("resolves aliases to one canonical dance (no duplicates)", () => {
    for (const q of ["WCS", "westcoast swing", "West Coast Swing", "westie"]) {
      expect(searchDances(q)[0].name).toBe("West Coast Swing");
    }
    expect(searchDances("kiz").map((d) => d.name)).toContain("Kizomba");
  });

  it("groups dances by category in canonical order, skipping empty categories", () => {
    // 12 Salsa (Latin), 1 Lindy Hop (Swing), 19 Kizomba (Afro-Latin), 2 Balboa (Swing)
    const groups = groupByCategory([12, 1, 19, 2]);
    expect(groups.map((g) => g.category)).toEqual(["Swing", "Latin", "Afro-Latin"]);
    expect(groups[0].ids).toEqual([1, 2]);
    expect(groupByCategory([])).toEqual([]);
    expect(groups.flatMap((g) => g.ids).sort((a, b) => a - b)).toEqual([1, 2, 12, 19]);
  });

  it("has unique ids and slugs", () => {
    expect(new Set(DANCES.map((d) => d.id)).size).toBe(DANCES.length);
    expect(new Set(DANCES.map((d) => d.slug)).size).toBe(DANCES.length);
  });
});

describe("city list", () => {
  it("has about a thousand+ standardized cities with unique slugs", () => {
    expect(CITIES.length).toBeGreaterThanOrEqual(1000);
    expect(new Set(CITIES.map((c) => c.slug)).size).toBe(CITIES.length);
  });

  it("finds Dallas whichever way it is typed, always as the canonical entry", () => {
    for (const q of ["dallas", "Dallas TX", "dallas, tx", "DALLAS"]) {
      const first = searchCities(q)[0];
      expect([first.name, first.state]).toEqual(["Dallas", "TX"]);
    }
  });

  it("narrows by state code", () => {
    const res = searchCities("portland or");
    expect(res.every((c) => c.state === "OR")).toBe(true);
    expect(res[0].name).toBe("Portland");
  });
});

describe("handle generator", () => {
  it("makes memorable handles that pass display-name validation", () => {
    for (let i = 0; i < 50; i++) {
      const h = generateHandle();
      expect(h).toMatch(/^[A-Z][a-z]+[A-Z][a-z]+\d{2}$/);
      expect(profileInputSchema.safeParse({ ...valid, displayName: h }).success).toBe(true);
    }
  });
  it("is deterministic given a random source", () => {
    expect(generateHandle(() => 0)).toBe(generateHandle(() => 0));
  });
});

describe("rate limiter", () => {
  it("allows up to the limit within the window, then blocks, then recovers", () => {
    resetRateLimits();
    expect(rateLimit("k", 2, 1000, 0)).toBe(true);
    expect(rateLimit("k", 2, 1000, 10)).toBe(true);
    expect(rateLimit("k", 2, 1000, 20)).toBe(false);
    expect(rateLimit("other", 2, 1000, 20)).toBe(true);
    expect(rateLimit("k", 2, 1000, 1500)).toBe(true);
  });
});

describe("safeNext", () => {
  it("only allows same-site paths", () => {
    expect(safeNext("/dashboard")).toBe("/dashboard");
    expect(safeNext("//evil.com")).toBe("/dashboard");
    expect(safeNext("https://evil.com")).toBe("/dashboard");
    expect(safeNext("/\\evil.com")).toBe("/dashboard");
    expect(safeNext(null)).toBe("/dashboard");
  });
});
