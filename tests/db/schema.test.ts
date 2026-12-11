import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { addUser, as, createDb, saveProfile } from "./harness";

// Dance ids from data/dances.json: 1 Lindy, 2 Balboa, 3 WCS, 10 Blues, 12 Salsa, 14 Bachata, 19 Kizomba
let db: PGlite;

beforeAll(async () => {
  db = await createDb();
});
afterAll(async () => {
  await db.close();
});

describe("migrations", () => {
  it("seed partner dances and cities", async () => {
    const d = await db.query<{ n: number }>("select count(*)::int n from public.dances");
    const c = await db.query<{ n: number }>("select count(*)::int n from public.cities");
    expect(d.rows[0].n).toBeGreaterThanOrEqual(30);
    expect(c.rows[0].n).toBeGreaterThanOrEqual(1000);
  });

  it("excludes ballroom, solo and fitness styles", async () => {
    const r = await db.query<{ name: string }>(
      `select name from public.dances where name ~* '(waltz|foxtrot|quickstep|rumba|cha.?cha|paso|zumba|ballet|hip.?hop|tap|jazzercise|ballroom)'`,
    );
    expect(r.rows).toEqual([]);
  });
});

describe("profile creation rules", () => {
  it("requires at least 3 known dances", async () => {
    const u = await addUser(db, "few@example.com");
    await expect(saveProfile(db, u, { known: [1, 2] })).rejects.toThrow(/at least 3/i);
  });

  it("generates a short unique profile id and stores one profile per user", async () => {
    const u = await addUser(db, "one@example.com");
    const id1 = await saveProfile(db, u, { name: "Ada", known: [1, 2, 3] });
    const id2 = await saveProfile(db, u, { name: "Ada B", known: [1, 2, 3, 10] });
    expect(id1).toMatch(/^[a-z0-9]{8}$/);
    expect(id2).toBe(id1); // editing, not a second profile
    const n = await db.query<{ n: number }>("select count(*)::int n from public.profiles where user_id = $1", [u]);
    expect(n.rows[0].n).toBe(1);
  });

  it("removes known dances from the wanted list", async () => {
    const u = await addUser(db, "wanted@example.com");
    const id = await saveProfile(db, u, { known: [1, 2, 3], wanted: [3, 10, 19] });
    const r = await db.query<{ dance_id: number }>(
      "select dance_id from public.profile_wanted_dances where profile_id = $1 order by 1",
      [id],
    );
    expect(r.rows.map((x) => x.dance_id)).toEqual([10, 19]);
  });

  it("rejects an invalid age range but accepts all five bands", async () => {
    const u = await addUser(db, "age@example.com");
    await expect(saveProfile(db, u, { known: [1, 2, 3], ageRange: "10s-20s" })).rejects.toThrow();
    for (const band of ["20s-30s", "30s-40s", "40s-50s", "50s-60s", "60s-up"]) {
      await saveProfile(db, u, { known: [1, 2, 3], ageRange: band });
    }
  });

  it("does not require a proficiency level", async () => {
    const u = await addUser(db, "noprof@example.com");
    const id = await saveProfile(db, u, { known: [1, 2, 3], proficiency: null });
    const r = await db.query<{ proficiency: string | null }>(
      "select proficiency from public.public_profiles where id = $1", [id]);
    expect(r.rows[0].proficiency).toBeNull();
  });

  it("denies unauthenticated callers", async () => {
    await expect(
      as(db, "anon", null, () =>
        db.query(`select public.upsert_profile('X Y', 1, 'lead', 'beginner', null, '{1,2,3}', '{}')`),
      ),
    ).rejects.toThrow(/permission denied/i);
  });
});

describe("privacy", () => {
  let owner: string;
  let profileId: string;

  beforeAll(async () => {
    owner = await addUser(db, "private@example.com");
    profileId = await saveProfile(db, owner, { name: "PrivatePat", known: [1, 2, 3, 10], ageRange: "30s-40s" });
    await as(db, "authenticated", owner, () => db.query("select public.save_rankings('{3,1}')"));
  });

  it("anon can read the public view with public fields only", async () => {
    const r = await as(db, "anon", null, () =>
      db.query<Record<string, unknown>>("select * from public.public_profiles where id = $1", [profileId]),
    );
    expect(r.rows).toHaveLength(1);
    const row = r.rows[0];
    expect(Object.keys(row).sort()).toEqual(
      ["city_id", "city_name", "city_state", "created_at", "display_name", "id", "known_dance_ids",
        "primary_role", "proficiency", "wanted_dance_ids"].sort(),
    );
    expect(row.known_dance_ids).toEqual([1, 2, 3, 10]);
  });

  it("anon cannot read base tables (age range, rankings, email)", async () => {
    for (const table of ["profiles", "profile_rankings", "pending_profiles", "auth.users"]) {
      await expect(as(db, "anon", null, () => db.query(`select * from ${table}`))).rejects.toThrow(/permission denied/i);
    }
  });

  it("another signed-in user cannot see the owner's private rows", async () => {
    const other = await addUser(db, "nosy@example.com");
    const rows = await as(db, "authenticated", other, async () => ({
      profiles: (await db.query("select * from public.profiles where id = $1", [profileId])).rows,
      rankings: (await db.query("select * from public.profile_rankings")).rows,
    }));
    expect(rows.profiles).toHaveLength(0);
    expect(rows.rankings).toHaveLength(0);
  });

  it("owner can read own age range and ranking", async () => {
    const r = await as(db, "authenticated", owner, async () => ({
      p: (await db.query<{ age_range: string }>("select age_range from public.profiles")).rows,
      r: (await db.query<{ dance_id: number; position: number }>(
        "select dance_id, position from public.profile_rankings order by position",
      )).rows,
    }));
    expect(r.p[0].age_range).toBe("30s-40s");
    expect(r.r).toEqual([{ dance_id: 3, position: 1 }, { dance_id: 1, position: 2 }]);
  });

  it("direct table writes are denied to signed-in users", async () => {
    await expect(
      as(db, "authenticated", owner, () => db.query("update public.profiles set display_name = 'Hacked'")),
    ).rejects.toThrow(/permission denied/i);
    await expect(
      as(db, "authenticated", owner, () => db.query("insert into public.profile_known_dances values ('x', 1)")),
    ).rejects.toThrow(/permission denied/i);
  });

  it("claim_pending_profile is service-role only", async () => {
    await expect(
      as(db, "authenticated", owner, () => db.query("select public.claim_pending_profile($1)", [owner])),
    ).rejects.toThrow(/permission denied/i);
  });
});

describe("rankings", () => {
  it("allows only known dances, no duplicates, max 6", async () => {
    const u = await addUser(db, "rank@example.com");
    await saveProfile(db, u, { known: [1, 2, 3, 10, 12, 14, 19] });
    const rank = (ids: number[]) =>
      as(db, "authenticated", u, () => db.query("select public.save_rankings($1::int[])", [ids]));

    await expect(rank([1, 2, 3, 10, 12, 14, 19])).rejects.toThrow(/at most 6/);
    await expect(rank([1, 1])).rejects.toThrow(/duplicate/i);
    await expect(rank([4])).rejects.toThrow(/only rank dances you know/i);
    await rank([19, 1, 3, 2, 10, 12]);

    const r = await as(db, "authenticated", u, () =>
      db.query<{ dance_id: number }>("select dance_id from public.profile_rankings order by position"),
    );
    expect(r.rows.map((x) => x.dance_id)).toEqual([19, 1, 3, 2, 10, 12]);
  });

  it("drops ranked dances that are no longer known when the profile is edited", async () => {
    const u = await addUser(db, "rank2@example.com");
    await saveProfile(db, u, { known: [1, 2, 3, 10] });
    await as(db, "authenticated", u, () => db.query("select public.save_rankings('{10,2,1}')"));
    await saveProfile(db, u, { known: [1, 2, 3] }); // 10 removed
    const r = await as(db, "authenticated", u, () =>
      db.query<{ dance_id: number; position: number }>("select dance_id, position from public.profile_rankings order by position"),
    );
    expect(r.rows).toEqual([{ dance_id: 2, position: 1 }, { dance_id: 1, position: 2 }]);
  });
});

describe("pending draft claiming", () => {
  const payload = (known: number[]) => JSON.stringify({
    display_name: "DraftDana", city_id: 9, primary_role: "follow", proficiency: "advanced",
    age_range: "20s-30s", known, wanted: [10],
  });

  it("creates the profile for the verified email only", async () => {
    const u = await addUser(db, "draft@example.com");
    const stranger = await addUser(db, "stranger@example.com");
    await db.query("insert into public.pending_profiles (email, payload) values ($1, $2::jsonb)", ["draft@example.com", payload([1, 2, 3])]);

    const none = await as(db, "service_role", null, () => db.query("select public.claim_pending_profile($1) as id", [stranger]));
    expect((none.rows[0] as { id: string | null }).id).toBeNull();

    const claimed = await as(db, "service_role", null, () => db.query("select public.claim_pending_profile($1) as id", [u]));
    const id = (claimed.rows[0] as { id: string }).id;
    expect(id).toMatch(/^[a-z0-9]{8}$/);

    const pub = await db.query<{ display_name: string; known_dance_ids: number[] }>(
      "select display_name, known_dance_ids from public.public_profiles where id = $1", [id]);
    expect(pub.rows[0]).toEqual({ display_name: "DraftDana", known_dance_ids: [1, 2, 3] });
    const left = await db.query("select 1 from public.pending_profiles where email = 'draft@example.com'");
    expect(left.rows).toHaveLength(0);
  });

  it("claims a draft that has no proficiency", async () => {
    const u = await addUser(db, "noprofdraft@example.com");
    const p = JSON.stringify({
      display_name: "NoLevel", city_id: 9, primary_role: "lead", proficiency: null,
      age_range: "60s-up", known: [1, 2, 3], wanted: [],
    });
    await db.query("insert into public.pending_profiles (email, payload) values ($1, $2::jsonb)", ["noprofdraft@example.com", p]);
    const r = await as(db, "service_role", null, () => db.query("select public.claim_pending_profile($1) as id", [u]));
    expect((r.rows[0] as { id: string | null }).id).toMatch(/^[a-z0-9]{8}$/);
  });

  it("never overwrites an existing live profile from a draft", async () => {
    const u = await addUser(db, "live@example.com");
    const id = await saveProfile(db, u, { name: "Original", known: [1, 2, 3] });
    await db.query("insert into public.pending_profiles (email, payload) values ($1, $2::jsonb)", ["live@example.com", payload([4, 5, 6])]);
    const r = await as(db, "service_role", null, () => db.query("select public.claim_pending_profile($1) as id", [u]));
    expect((r.rows[0] as { id: string }).id).toBe(id);
    const name = await db.query<{ display_name: string }>("select display_name from public.profiles where id = $1", [id]);
    expect(name.rows[0].display_name).toBe("Original");
  });

  it("ignores expired drafts", async () => {
    const u = await addUser(db, "old@example.com");
    await db.query(
      "insert into public.pending_profiles (email, payload, created_at) values ($1, $2::jsonb, now() - interval '8 days')",
      ["old@example.com", payload([1, 2, 3])],
    );
    const r = await as(db, "service_role", null, () => db.query("select public.claim_pending_profile($1) as id", [u]));
    expect((r.rows[0] as { id: string | null }).id).toBeNull();
  });
});

describe("status", () => {
  it("inactive and deleted profiles vanish from the public view; delete wipes data", async () => {
    const u = await addUser(db, "status@example.com");
    const id = await saveProfile(db, u, { known: [1, 2, 3], ageRange: "20s-30s" });
    const visible = async () =>
      (await as(db, "anon", null, () => db.query("select 1 from public.public_profiles where id = $1", [id]))).rows.length;

    expect(await visible()).toBe(1);
    await as(db, "authenticated", u, () => db.query("select public.set_profile_status('inactive')"));
    expect(await visible()).toBe(0);
    // Editing an inactive profile keeps it inactive.
    await saveProfile(db, u, { known: [1, 2, 3, 10] });
    expect(await visible()).toBe(0);
    await as(db, "authenticated", u, () => db.query("select public.set_profile_status('active')"));
    expect(await visible()).toBe(1);

    await as(db, "authenticated", u, () => db.query("select public.set_profile_status('deleted')"));
    expect(await visible()).toBe(0);
    const left = await db.query<{ n: number; age: string | null }>(
      `select (select count(*)::int from public.profile_known_dances where profile_id = $1) n,
              (select age_range from public.profiles where id = $1) age`, [id]);
    expect(left.rows[0]).toEqual({ n: 0, age: null });

    // Re-creating after deletion reuses the one profile slot.
    const again = await saveProfile(db, u, { known: [1, 2, 3] });
    expect(again).toBe(id);
    expect(await visible()).toBe(1);
  });
});
