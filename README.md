# Dance Overlap

A lightweight, privacy-conscious directory for **partner dancers**: list the dances you know, find dancers
in your city who share them, and see where you overlap. No app, no photos, no password, no messaging.

Built with Next.js (App Router, TypeScript, Tailwind) and Supabase (Postgres, passwordless email auth,
Row Level Security).

## How it works

| Feature | Notes |
| --- | --- |
| Create profile | Display name (or "Generate username"), email, city, optional private age range, 3+ dances known, role, dances to learn, and email last. A magic link verifies the email and publishes the profile. (Proficiency is optional and no longer collected.) |
| Browse / search | No account needed. Filter by city, dances (OR logic) and "looking to learn". City-level only. Each card shows how many dances the person knows. |
| Shared-styles finder | Reached from the Browse page. Other active dancers in your city who share **at least 3 dances you both marked "I know"**. Shows the count and the dance names. |
| Dashboard (private) | Dances known / to learn, full list, drag-to-reorder **top 6 ranking** (enjoyment, independent of proficiency), share link, edit, hide or delete profile. |
| Email change | Authenticated: a confirmation link goes to the new address. Profiles are tied to the verified auth user, never to a display name or URL, so they cannot be claimed by guessing. One profile per verified email. |

Public vs private: display name, city, dances known, proficiency, role and dances wanted are public. Age
range, personal statistics, ranking and email are private. This is enforced in the database (see below), not
just in the UI.

## Setup

### 1. Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. Apply the migrations in `supabase/migrations/` (in order):
   - CLI: `supabase link --project-ref <ref>` then `supabase db push`
   - or paste `20260101000000_schema.sql` and then `20260101000001_seed.sql` into the SQL editor.
3. **Email templates (optional).** The app works with Supabase's *default* templates out of the box: the link
   goes through Supabase and lands on `/auth/callback`. That flow only works if the link is opened in the **same
   browser** that requested it (PKCE). For links that also work on another device (e.g. request on desktop, open
   on phone), and that email scanners can't burn, edit the templates in the dashboard under **Authentication >
   Emails > Templates** (pick a template, then use the **Source** tab, not the preview). Replace the
   `{{ .ConfirmationURL }}` link with the URL below:

   - **Magic Link** and **Confirm signup**:
     ```
     {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
     ```
   - **Change Email Address**:
     ```
     {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email_change
     ```

   The link opens a page with a *Continue* button; verification happens on the button press (POST), so email
   security scanners that pre-fetch links cannot burn the one-time token. Because it uses token hashes, links also
   work when opened in a different browser than the one that requested them.
4. **Authentication > URL Configuration**: set *Site URL* to your deployed URL (and add
   `http://localhost:3000/**` to the *Redirect URLs* allow-list for development). This is required for the
   default-template flow.
5. Optional but recommended: configure a custom SMTP provider (Supabase's built-in email is heavily rate limited).
6. Keep **Enable email provider** on and leave *Confirm email* on.
7. **Stay signed in until Sign out** (Authentication > Sessions / Providers):
   - Turn **off** *Time-box user sessions* and *Inactivity timeout* (or set them very high). Those are the
     usual reason people get kicked out and have to request a new email link.
   - Under Email OTP / Magic Link, set **OTP expiry** to something comfortable for opening the email
     (e.g. 3600–86400 seconds). The link is still one-time; this only affects how long you have to open it.
   - The app stores auth cookies for up to 400 days and refreshes them on each visit.

### 2. Environment variables

Copy `.env.example` to `.env.local`:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL (Project Settings > API) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The anon key, or the newer **publishable** key (`sb_publishable_...`). Safe for the browser. |
| `SUPABASE_SERVICE_ROLE_KEY` | The `service_role` key, or the newer **secret** key (`sb_secret_...`). **Server only.** Stores and claims profile drafts while the email is verified. Never expose it to the browser or commit it. |
| `NEXT_PUBLIC_SITE_URL` | Public base URL used for magic-link redirects |

### 3. Run

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests + SQL tests (runs the real migrations in an in-process Postgres)
npm run typecheck
npm run build
```

### Deploy (Vercel)

1. Import the repo in Vercel; the framework preset is detected automatically.
2. Add the four environment variables above (set `NEXT_PUBLIC_SITE_URL` to the production URL).
3. Update the Supabase *Site URL* to the production URL, then deploy.

## Architecture notes

- **Single source of truth for reference data**: `data/dances.json` and `data/us-cities.json`. The app bundles
  them for the searchable selectors, and `npm run seed:generate` turns them into the seed migration, so ids always
  match. Dances are **partner dances only** (no traditional ballroom, solo or fitness styles). Selections are by id,
  never free text, so "WCS", "Westcoast Swing" and "West Coast Swing" are one dance (aliases only help search).
  Cities come from US Census population estimates (1,500 largest incorporated places; `scripts/build-cities.mjs`).
- **Privacy at the database level** (`supabase/migrations/20260101000000_schema.sql`):
  - Email only ever lives in `auth.users`.
  - Anonymous visitors can read only the `public_profiles` view (active profiles, public columns only).
  - `age_range`, rankings and a user's own rows are readable only by that user through RLS.
  - Tables cannot be written directly. Writes go through `SECURITY DEFINER` functions
    (`upsert_profile`, `save_rankings`, `set_profile_status`) that derive the user from `auth.uid()`.
  - `claim_pending_profile` (turns a verified draft into a profile) is callable only with the service role.
- **Create flow**: `/create` stores the draft in `pending_profiles` keyed by email and sends a magic link. Opening
  the link verifies the mailbox, then the draft becomes the profile. Unverified drafts are never public, and a draft
  never overwrites an existing live profile.
- **Matching** is the `find_matches` SQL function (joins known dances, `HAVING count(*) >= 3`, excludes self and
  inactive/deleted). `src/lib/matching.ts` is a pure TypeScript reference implementation that the tests compare against
  the SQL results.
- **Abuse protection**: zod validation on all inputs, a best-effort in-memory rate limiter on magic-link, username
  and email-change actions (state is per server instance; Supabase Auth also rate limits), and identical responses
  for known/unknown emails on sign-in.

## Troubleshooting sign-in emails

- Server logs print `[auth] ...` lines when a link can't be sent (rate limit, SMTP failure).
- To test Supabase email delivery without the app, run (for an email that already has an account):
  `node --env-file=.env.local scripts/debug-auth.mjs you@example.com`. It prints exactly what Supabase answers.
- If a link lands on the home page with `?code=...`, the redirect URL isn't in Supabase's allow-list
  (Authentication > URL Configuration). The app forwards it to `/auth/callback`, but add the URL anyway.

## Known follow-ups

- Age ranges ("20s and 30s", "30s and 40s", "40s and 50s", "50s and 60s", "60s and up") overlap on purpose so people
  can pick the bucket they identify with. They are optional and private.
- Proficiency is nullable in the database and hidden in the UI (commented out in the form and cards), so it can be
  brought back without a migration.
- Wider-area matching is a disabled placeholder in the UI (the `find_matches(p_same_city)` function already supports it).
- Rankings are private; a future per-user toggle can make them public.
- Replace the in-memory rate limiter with a shared store (e.g. Upstash Redis) for stricter limits on serverless.
- Out of scope for this release: events, school directories, messaging, profile photos.
