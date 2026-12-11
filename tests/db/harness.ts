import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

/**
 * In-process Postgres (PGlite) running the REAL migrations, with a minimal stand-in
 * for the Supabase pieces they depend on (auth schema, auth.uid(), API roles).
 */
const STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;
  grant select on auth.users to service_role;
`;

const MIGRATIONS = path.resolve(__dirname, "../../supabase/migrations");

export async function createDb() {
  const db = new PGlite();
  await db.exec(STUB);
  // Apply every migration in order, exactly as `supabase db push` would.
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(path.join(MIGRATIONS, file), "utf8"));
  }
  return db;
}

export type Role = "anon" | "authenticated" | "service_role";

/** Run `fn` as a Supabase API role, optionally as a given signed-in user. */
export async function as<T>(db: PGlite, role: Role, userId: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${userId ?? ""}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}

export async function addUser(db: PGlite, email: string): Promise<string> {
  const res = await db.query<{ id: string }>(`insert into auth.users (email) values ($1) returning id`, [email]);
  return res.rows[0].id;
}

export type ProfileArgs = {
  name?: string;
  cityId?: number;
  role?: "lead" | "follow";
  proficiency?: "beginner" | "intermediate" | "advanced" | null;
  ageRange?: string | null;
  known: number[];
  wanted?: number[];
};

export async function saveProfile(db: PGlite, userId: string, a: ProfileArgs) {
  return as(db, "authenticated", userId, async () => {
    const r = await db.query<{ upsert_profile: string }>(
      `select public.upsert_profile($1, $2, $3::profile_role, $4::profile_proficiency, $5, $6::int[], $7::int[])`,
      [a.name ?? "Test Dancer", a.cityId ?? 1, a.role ?? "lead", a.proficiency === undefined ? "intermediate" : a.proficiency, a.ageRange ?? null, a.known, a.wanted ?? []],
    );
    return r.rows[0].upsert_profile;
  });
}
