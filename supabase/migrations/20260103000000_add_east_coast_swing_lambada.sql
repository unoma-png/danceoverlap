-- Additive dance list updates. Keep ids stable and match data/dances.json.
insert into public.dances (id, slug, name, category, aliases) values
  (33, 'east-coast-swing', 'East Coast Swing', 'Swing', array['ECS', 'Eastcoast Swing', 'Jitterbug']::text[]),
  (34, 'lambada', 'Lambada', 'Afro-Latin', array['Brazilian Lambada']::text[])
on conflict (id) do nothing;
