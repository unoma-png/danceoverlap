-- Proficiency is no longer collected (it was a single level per profile; per-dance levels
-- were scrapped for simplicity). Existing values are kept, new profiles may leave it empty.
alter table public.profiles alter column proficiency drop not null;

-- Add "50s and 60s" and "60s and up". Ranges intentionally overlap so people can pick
-- whichever bucket they identify with.
alter table public.profiles drop constraint if exists profiles_age_range_check;
alter table public.profiles
  add constraint profiles_age_range_check
  check (age_range in ('20s-30s', '30s-40s', '40s-50s', '50s-60s', '60s-up'));
