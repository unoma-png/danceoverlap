-- Dance Overlap: schema, row level security, public view and RPC functions.
--
-- Privacy model
--   * Email lives only in auth.users. It is never copied to a public table.
--   * Anonymous visitors can read only the `public_profiles` view
--     (display name, city, role, proficiency, known + wanted dances).
--   * age_range, rankings and the owner's own rows are readable only by the owner.
--   * All writes go through SECURITY DEFINER functions below, so direct table
--     writes are denied to anon/authenticated.

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
create table public.dances (
  id        smallint primary key,
  slug      text not null unique,
  name      text not null,
  category  text not null,
  aliases   text[] not null default '{}'
);

create table public.cities (
  id         integer primary key,
  name       text not null,
  state      text not null,
  slug       text not null unique,
  population integer
);

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create type public.profile_role        as enum ('lead', 'follow');
create type public.profile_proficiency as enum ('beginner', 'intermediate', 'advanced');
create type public.profile_status      as enum ('active', 'inactive', 'deleted');

-- Short, non-secret public identifier used in share links (/p/<id>).
create function public.generate_profile_slug()
returns text
language plpgsql
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  candidate text;
  i integer;
begin
  loop
    candidate := '';
    for i in 1..8 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where id = candidate);
  end loop;
  return candidate;
end;
$$;

create table public.profiles (
  id            text primary key,
  -- unique(user_id) = one profile per verified email (auth.users has unique emails)
  user_id       uuid not null unique references auth.users (id) on delete cascade,
  display_name  text not null check (char_length(btrim(display_name)) between 2 and 30),
  city_id       integer not null references public.cities (id),
  primary_role  public.profile_role not null,
  proficiency   public.profile_proficiency not null,
  age_range     text check (age_range in ('20s-30s', '30s-40s', '40s-50s')),
  status        public.profile_status not null default 'active',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
alter table public.profiles alter column id set default public.generate_profile_slug();

create index profiles_active_city_idx on public.profiles (city_id) where status = 'active';

create table public.profile_known_dances (
  profile_id text not null references public.profiles (id) on delete cascade,
  dance_id   smallint not null references public.dances (id),
  primary key (profile_id, dance_id)
);
create index profile_known_dances_dance_idx on public.profile_known_dances (dance_id);

create table public.profile_wanted_dances (
  profile_id text not null references public.profiles (id) on delete cascade,
  dance_id   smallint not null references public.dances (id),
  primary key (profile_id, dance_id)
);
create index profile_wanted_dances_dance_idx on public.profile_wanted_dances (dance_id);

-- Private "how much do I enjoy this dance" ranking, top 6 only.
create table public.profile_rankings (
  profile_id text not null references public.profiles (id) on delete cascade,
  dance_id   smallint not null references public.dances (id),
  position   smallint not null check (position between 1 and 6),
  primary key (profile_id, position),
  unique (profile_id, dance_id)
);

-- Profile drafts waiting for the owner to verify their email (magic link).
-- Only the service role touches this table; RLS is on with no policies.
create table public.pending_profiles (
  email      text primary key,
  payload    jsonb not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row level security + grants
-- ---------------------------------------------------------------------------
alter table public.dances               enable row level security;
alter table public.cities               enable row level security;
alter table public.profiles             enable row level security;
alter table public.profile_known_dances enable row level security;
alter table public.profile_wanted_dances enable row level security;
alter table public.profile_rankings     enable row level security;
alter table public.pending_profiles     enable row level security;

revoke all on public.dances, public.cities, public.profiles,
              public.profile_known_dances, public.profile_wanted_dances,
              public.profile_rankings, public.pending_profiles
  from anon, authenticated;

grant select on public.dances, public.cities to anon, authenticated;
grant select on public.profiles, public.profile_known_dances,
                public.profile_wanted_dances, public.profile_rankings
  to authenticated;

create policy "dances are public"  on public.dances for select using (true);
create policy "cities are public"  on public.cities for select using (true);

create policy "owner reads own profile" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));

create policy "owner reads own known dances" on public.profile_known_dances
  for select to authenticated using (
    exists (select 1 from public.profiles p
            where p.id = profile_id and p.user_id = (select auth.uid())));

create policy "owner reads own wanted dances" on public.profile_wanted_dances
  for select to authenticated using (
    exists (select 1 from public.profiles p
            where p.id = profile_id and p.user_id = (select auth.uid())));

create policy "owner reads own rankings" on public.profile_rankings
  for select to authenticated using (
    exists (select 1 from public.profiles p
            where p.id = profile_id and p.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Public view: the ONLY thing anonymous visitors can read about people.
-- Runs with the view owner's rights on purpose (it bypasses RLS) and exposes
-- only public columns for active profiles. No email, age range or ranking.
-- ---------------------------------------------------------------------------
create view public.public_profiles as
select
  p.id,
  p.display_name,
  p.city_id,
  c.name  as city_name,
  c.state as city_state,
  p.primary_role,
  p.proficiency,
  coalesce((select array_agg(k.dance_id::integer order by k.dance_id)
            from public.profile_known_dances k where k.profile_id = p.id), '{}'::integer[])
    as known_dance_ids,
  coalesce((select array_agg(w.dance_id::integer order by w.dance_id)
            from public.profile_wanted_dances w where w.profile_id = p.id), '{}'::integer[])
    as wanted_dance_ids,
  p.created_at
from public.profiles p
join public.cities c on c.id = p.city_id
where p.status = 'active';

comment on view public.public_profiles is
  'Public, anonymous-readable projection of active profiles. Intentionally runs as owner.';

grant select on public.public_profiles to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Internal save routine shared by upsert_profile() and claim_pending_profile()
-- ---------------------------------------------------------------------------
create function public._save_profile(
  p_user_id      uuid,
  p_display_name text,
  p_city_id      integer,
  p_role         public.profile_role,
  p_proficiency  public.profile_proficiency,
  p_age_range    text,
  p_known        integer[],
  p_wanted       integer[]
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id     text;
  v_known  smallint[];
  v_wanted smallint[];
  v_rank   smallint[];
begin
  select coalesce(array_agg(distinct d::smallint), '{}')
    into v_known from unnest(coalesce(p_known, '{}')) as d;
  if coalesce(array_length(v_known, 1), 0) < 3 then
    raise exception 'Select at least 3 dances you know' using errcode = 'P0001';
  end if;

  -- A dance you already know does not belong in "want to learn".
  select coalesce(array_agg(distinct d::smallint), '{}')
    into v_wanted from unnest(coalesce(p_wanted, '{}')) as d
   where d::smallint <> all (v_known);

  insert into public.profiles
    (user_id, display_name, city_id, primary_role, proficiency, age_range, status)
  values
    (p_user_id, btrim(p_display_name), p_city_id, p_role, p_proficiency, p_age_range, 'active')
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    city_id      = excluded.city_id,
    primary_role = excluded.primary_role,
    proficiency  = excluded.proficiency,
    age_range    = excluded.age_range,
    -- editing never reactivates an inactive profile, but re-creating after delete does
    status       = case when public.profiles.status = 'deleted' then 'active'
                        else public.profiles.status end,
    updated_at   = now()
  returning id into v_id;

  delete from public.profile_known_dances  where profile_id = v_id;
  delete from public.profile_wanted_dances where profile_id = v_id;
  insert into public.profile_known_dances  select v_id, d from unnest(v_known)  as d;
  insert into public.profile_wanted_dances select v_id, d from unnest(v_wanted) as d;

  -- Keep the private ranking consistent: only known dances, positions 1..n.
  select coalesce(array_agg(dance_id order by position), '{}')
    into v_rank from public.profile_rankings
   where profile_id = v_id and dance_id = any (v_known);
  delete from public.profile_rankings where profile_id = v_id;
  insert into public.profile_rankings (profile_id, dance_id, position)
    select v_id, t.d, t.ord::smallint from unnest(v_rank) with ordinality as t(d, ord);

  return v_id;
end;
$$;

revoke all on function public._save_profile(uuid, text, integer, public.profile_role,
  public.profile_proficiency, text, integer[], integer[]) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Owner API (authenticated)
-- ---------------------------------------------------------------------------
create function public.upsert_profile(
  p_display_name text,
  p_city_id      integer,
  p_role         public.profile_role,
  p_proficiency  public.profile_proficiency,
  p_age_range    text,
  p_known        integer[],
  p_wanted       integer[]
)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  return public._save_profile((select auth.uid()), p_display_name, p_city_id, p_role,
                              p_proficiency, p_age_range, p_known, p_wanted);
end;
$$;

create function public.save_rankings(p_dance_ids integer[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile text;
  v_ids     smallint[];
begin
  select id into v_profile from public.profiles
   where user_id = (select auth.uid()) and status <> 'deleted';
  if v_profile is null then
    raise exception 'No profile' using errcode = 'P0002';
  end if;

  v_ids := array(select d::smallint from unnest(coalesce(p_dance_ids, '{}')) as d);
  if coalesce(array_length(v_ids, 1), 0) > 6 then
    raise exception 'You can rank at most 6 dances' using errcode = 'P0001';
  end if;
  if (select count(distinct d) from unnest(v_ids) as d) <> coalesce(array_length(v_ids, 1), 0) then
    raise exception 'Duplicate dances in ranking' using errcode = 'P0001';
  end if;
  if exists (select 1 from unnest(v_ids) as d
              where d not in (select dance_id from public.profile_known_dances
                               where profile_id = v_profile)) then
    raise exception 'You can only rank dances you know' using errcode = 'P0001';
  end if;

  delete from public.profile_rankings where profile_id = v_profile;
  insert into public.profile_rankings (profile_id, dance_id, position)
    select v_profile, t.d, t.ord::smallint from unnest(v_ids) with ordinality as t(d, ord);
end;
$$;

-- 'active' | 'inactive' | 'deleted'. Deleting wipes personal data but keeps the row
-- so the account's one-profile slot stays consistent (re-creating reactivates it).
create function public.set_profile_status(p_status public.profile_status)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile text;
  v_current public.profile_status;
begin
  select id, status into v_profile, v_current from public.profiles
   where user_id = (select auth.uid());
  if v_profile is null then
    raise exception 'No profile' using errcode = 'P0002';
  end if;

  if p_status = 'deleted' then
    delete from public.profile_known_dances  where profile_id = v_profile;
    delete from public.profile_wanted_dances where profile_id = v_profile;
    delete from public.profile_rankings      where profile_id = v_profile;
    update public.profiles
       set status = 'deleted', display_name = 'Deleted', age_range = null, updated_at = now()
     where id = v_profile;
  else
    if v_current = 'deleted' then
      raise exception 'Profile was deleted; create a new one' using errcode = 'P0001';
    end if;
    update public.profiles set status = p_status, updated_at = now() where id = v_profile;
  end if;
end;
$$;

-- Matching: other active dancers who share at least 3 dances you BOTH marked
-- "I know". Proficiency is returned for context but never part of the match.
create function public.find_matches(p_same_city boolean default true)
returns table (
  profile_id      text,
  display_name    text,
  city_name       text,
  city_state      text,
  primary_role    public.profile_role,
  proficiency     public.profile_proficiency,
  shared_count    integer,
  shared_dance_ids integer[]
)
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    select id, city_id from public.profiles
     where user_id = (select auth.uid()) and status = 'active'
  )
  select
    p.id,
    p.display_name,
    c.name,
    c.state,
    p.primary_role,
    p.proficiency,
    count(*)::integer,
    array_agg(theirs.dance_id::integer order by theirs.dance_id)
  from me
  join public.profile_known_dances mine   on mine.profile_id = me.id
  join public.profile_known_dances theirs on theirs.dance_id = mine.dance_id
                                         and theirs.profile_id <> me.id
  join public.profiles p on p.id = theirs.profile_id and p.status = 'active'
  join public.cities c   on c.id = p.city_id
  where (not p_same_city) or p.city_id = me.city_id
  group by p.id, p.display_name, c.name, c.state, p.primary_role, p.proficiency, p.created_at
  having count(*) >= 3
  order by count(*) desc, p.created_at, p.id
  limit 100
$$;

-- ---------------------------------------------------------------------------
-- Service-role only: turn a verified user's pending draft into a profile.
-- ---------------------------------------------------------------------------
create function public.claim_pending_profile(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email   text;
  v_payload jsonb;
  v_existing text;
  v_id      text;
begin
  select lower(email) into v_email from auth.users where id = p_user_id;
  if v_email is null then
    return null;
  end if;

  select payload into v_payload from public.pending_profiles
   where email = v_email and created_at > now() - interval '7 days';
  delete from public.pending_profiles
   where email = v_email or created_at <= now() - interval '7 days';
  if v_payload is null then
    return null;
  end if;

  -- One profile per verified email: never overwrite a live profile from a draft.
  select id into v_existing from public.profiles
   where user_id = p_user_id and status <> 'deleted';
  if v_existing is not null then
    return v_existing;
  end if;

  v_id := public._save_profile(
    p_user_id,
    v_payload ->> 'display_name',
    (v_payload ->> 'city_id')::integer,
    (v_payload ->> 'primary_role')::public.profile_role,
    (v_payload ->> 'proficiency')::public.profile_proficiency,
    nullif(v_payload ->> 'age_range', ''),
    array(select x::integer from jsonb_array_elements_text(v_payload -> 'known')  as x),
    array(select x::integer from jsonb_array_elements_text(v_payload -> 'wanted') as x)
  );
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges: nothing is callable by default.
-- ---------------------------------------------------------------------------
revoke all on function public.upsert_profile(text, integer, public.profile_role,
  public.profile_proficiency, text, integer[], integer[]) from public, anon;
revoke all on function public.save_rankings(integer[])          from public, anon;
revoke all on function public.set_profile_status(public.profile_status) from public, anon;
revoke all on function public.find_matches(boolean)             from public, anon;
revoke all on function public.claim_pending_profile(uuid)       from public, anon, authenticated;

grant execute on function public.upsert_profile(text, integer, public.profile_role,
  public.profile_proficiency, text, integer[], integer[]) to authenticated;
grant execute on function public.save_rankings(integer[])          to authenticated;
grant execute on function public.set_profile_status(public.profile_status) to authenticated;
grant execute on function public.find_matches(boolean)             to authenticated;
grant execute on function public.claim_pending_profile(uuid)       to service_role;
