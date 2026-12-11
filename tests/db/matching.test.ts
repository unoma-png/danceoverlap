import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { addUser, as, createDb, saveProfile } from "./harness";
import { findMatches, type Matchable } from "@/lib/matching";
import type { MatchRow } from "@/lib/types";

// City ids: 1 New York, 2 Los Angeles, 3 Chicago.
// Dance ids: 1 Lindy, 2 Balboa, 3 WCS, 10 Blues, 12 Salsa, 14 Bachata, 19 Kizomba.
let db: PGlite;
const users: Record<string, string> = {};
const profiles: Record<string, string> = {};
const world: Array<{ key: string; city: number; known: number[] }> = [
  { key: "me", city: 1, known: [1, 2, 3, 10] },
  { key: "three", city: 1, known: [1, 2, 3] }, // exactly 3 shared
  { key: "four", city: 1, known: [1, 2, 3, 10, 12] }, // 4 shared
  { key: "two", city: 1, known: [1, 2, 14] }, // only 2 shared
  { key: "far", city: 2, known: [1, 2, 3, 10] }, // other city
  { key: "inactive", city: 1, known: [1, 2, 3, 10] },
  { key: "deleted", city: 1, known: [1, 2, 3, 10] },
  { key: "unrelated", city: 1, known: [12, 14, 19] },
];

async function matches(userKey: string, sameCity = true) {
  return as(db, "authenticated", users[userKey], async () =>
    (await db.query<MatchRow>("select * from public.find_matches($1)", [sameCity])).rows,
  );
}

beforeAll(async () => {
  db = await createDb();
  for (const p of world) {
    users[p.key] = await addUser(db, `${p.key}@example.com`);
    profiles[p.key] = await saveProfile(db, users[p.key], {
      name: `Dancer ${p.key}`,
      cityId: p.city,
      known: p.known,
      // proficiency deliberately varies: a shared dance is not shared proficiency
      proficiency: p.key === "me" ? "advanced" : "beginner",
    });
  }
  await as(db, "authenticated", users.inactive, () => db.query("select public.set_profile_status('inactive')"));
  await as(db, "authenticated", users.deleted, () => db.query("select public.set_profile_status('deleted')"));
});
afterAll(async () => {
  await db.close();
});

describe("find_matches (SQL)", () => {
  it("requires at least 3 shared known dances and excludes self, inactive, deleted", async () => {
    const rows = await matches("me");
    const ids = rows.map((r) => r.profile_id);
    expect(ids).toContain(profiles.three);
    expect(ids).toContain(profiles.four);
    expect(ids).not.toContain(profiles.me); // self
    expect(ids).not.toContain(profiles.two); // only 2 shared
    expect(ids).not.toContain(profiles.unrelated);
    expect(ids).not.toContain(profiles.inactive);
    expect(ids).not.toContain(profiles.deleted);
  });

  it("returns shared counts and dance ids, best match first", async () => {
    const rows = await matches("me");
    expect(rows.map((r) => [r.profile_id, r.shared_count])).toEqual([
      [profiles.four, 4],
      [profiles.three, 3],
    ]);
    expect(rows[0].shared_dance_ids).toEqual([1, 2, 3, 10]);
    expect(rows[1].shared_dance_ids).toEqual([1, 2, 3]);
  });

  it("is city-specific by default and can expand", async () => {
    expect((await matches("me")).map((r) => r.profile_id)).not.toContain(profiles.far);
    expect((await matches("me", false)).map((r) => r.profile_id)).toContain(profiles.far);
  });

  it("matches regardless of proficiency", async () => {
    const rows = await matches("me");
    const three = rows.find((r) => r.profile_id === profiles.three)!;
    expect(three.proficiency).toBe("beginner"); // viewer is advanced
  });

  it("only compares dances marked as known, not wanted", async () => {
    const u = await addUser(db, "wantsonly@example.com");
    await saveProfile(db, u, { cityId: 1, known: [12, 14, 19], wanted: [1, 2, 3, 10] });
    const rows = await matches("me");
    expect(rows.map((r) => r.profile_id)).not.toContain(
      (await db.query<{ id: string }>("select id from public.profiles where user_id = $1", [u])).rows[0].id,
    );
  });

  it("returns nothing for a user without an active profile", async () => {
    expect(await matches("inactive")).toEqual([]);
    const nobody = await addUser(db, "nobody@example.com");
    const rows = await as(db, "authenticated", nobody, async () => (await db.query("select * from public.find_matches()")).rows);
    expect(rows).toEqual([]);
  });

  it("is not callable anonymously", async () => {
    await expect(as(db, "anon", null, () => db.query("select * from public.find_matches()"))).rejects.toThrow(/permission denied/i);
  });

  it("agrees with the TypeScript reference implementation", async () => {
    const status: Record<string, "active" | "inactive" | "deleted"> = { inactive: "inactive", deleted: "deleted" };
    const people: (Matchable & { key: string })[] = world.map((p) => ({
      key: p.key, id: profiles[p.key], cityId: p.city, knownDanceIds: p.known, status: status[p.key] ?? "active",
    }));
    const me = people.find((p) => p.key === "me")!;
    for (const sameCity of [true, false]) {
      const ts = findMatches(me, people, { sameCity }).map((m) => [m.profileId, m.sharedCount, m.sharedDanceIds]);
      const sql = (await matches("me", sameCity)).map((r) => [r.profile_id, r.shared_count, r.shared_dance_ids]);
      // ties are ordered by created_at in SQL and by id in TS: compare as sets of tuples
      expect(sql.sort()).toEqual(ts.sort());
    }
  });
});

describe("search view (SQL): OR logic over public_profiles", () => {
  async function search(cityId: number, known: number[] = [], wanted: number[] = []) {
    return as(db, "anon", null, async () => {
      const r = await db.query<{ id: string }>(
        `select id from public.public_profiles
          where city_id = $1
            and (cardinality($2::int[]) = 0 or known_dance_ids && $2::int[])
            and (cardinality($3::int[]) = 0 or wanted_dance_ids && $3::int[])`,
        [cityId, known, wanted],
      );
      return r.rows.map((x) => x.id);
    });
  }

  it("multiple dances means knows at least one", async () => {
    const ids = await search(1, [12, 19]);
    expect(ids).toContain(profiles.four); // knows Salsa
    expect(ids).toContain(profiles.unrelated); // Salsa + Kizomba
    expect(ids).not.toContain(profiles.three); // knows neither
  });

  it("is limited to one city and hides inactive/deleted", async () => {
    const ids = await search(1, [1]);
    expect(ids).not.toContain(profiles.far);
    expect(ids).not.toContain(profiles.inactive);
    expect(ids).not.toContain(profiles.deleted);
  });

  it("finds people who want to learn a dance", async () => {
    const u = await addUser(db, "learner@example.com");
    const id = await saveProfile(db, u, { cityId: 1, known: [1, 2, 3], wanted: [19] });
    expect(await search(1, [], [19])).toEqual([id]);
  });
});
