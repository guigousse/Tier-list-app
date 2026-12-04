-- Public lists down to 12 cards (2026-12-04): the 9 best known, then 3 meant for the bottom
-- tiers, so a list is ranked in under a minute and players chain several. Fruits went to 10
-- the day before. Each list is cut only while it still has its former length, so the
-- migration changes nothing the second time. Translations are cut at the same positions.
with m(key, was, idx) as (values
  ('desserts', 24, array[2,3,4,7,8,9,10,11,13,15,21,24]),
  ('animals', 25, array[1,2,3,4,5,6,7,8,18,21,22,23]),
  ('sports', 20, array[1,2,3,4,6,7,8,9,10,16,19,20]),
  ('seasons', 22, array[1,2,3,4,5,6,7,9,16,17,21,22]),
  ('food', 24, array[1,2,3,4,5,9,11,12,18,21,22,24]),
  ('vegetables', 23, array[1,2,3,4,5,6,7,11,12,17,21,22]),
  ('drinks', 23, array[1,2,3,4,5,7,8,12,15,17,21,22]),
  ('cheeses', 22, array[1,2,3,4,5,6,7,8,14,10,21,22]),
  ('breakfast', 22, array[1,2,3,5,6,7,8,13,14,15,21,22]),
  ('destinations', 24, array[1,2,3,5,6,7,8,9,10,12,14,16]),
  ('boardgames', 23, array[1,2,3,4,5,8,10,16,19,21,22,23]),
  ('movie-genres', 22, array[1,2,3,4,5,6,7,9,13,20,21,22]),
  ('music-genres', 22, array[1,2,3,4,5,6,9,10,14,7,21,22]),
  ('instruments', 24, array[1,2,3,4,5,6,9,12,18,21,22,23]),
  ('transport', 23, array[1,2,3,4,5,7,8,9,12,21,22,23]),
  ('superpowers', 25, array[1,2,3,4,5,6,10,11,14,21,23,25]),
  ('weekend', 23, array[1,2,3,4,5,6,7,9,12,16,22,23]),
  ('school', 22, array[1,2,3,4,5,6,7,8,10,20,21,22]),
  ('cities-fr', 20, array[1,2,3,4,5,6,7,8,9,10,13,18]),
  ('pastries', 22, array[1,2,3,4,5,6,7,10,16,17,21,22]),
  ('video-game-genres', 22, array[1,2,3,4,5,6,7,8,10,18,21,22])
),
tr as (
  update public.content_translations c
  set items = array(select c.items[i] from unnest(m.idx) with ordinality u(i, o) order by o), updated_at = now()
  from m where c.kind = 'template' and c.key = m.key and cardinality(c.items) = m.was
  returning c.key
)
update public.templates t
set items = array(select t.items[i] from unnest(m.idx) with ordinality u(i, o) order by o),
    concepts = array(select t.concepts[i] from unnest(m.idx) with ordinality u(i, o) order by o)
from m where t.key = m.key and cardinality(t.items) = m.was;

-- The cards kept that have no drawing yet join the wishlist (label = what the sheet draws).
insert into public.icon_wishlist (concept, label)
select distinct c, replace(c, '-', ' ') from public.templates t, unnest(t.concepts) c
where t.published and c is not null
  and not exists (select 1 from public.card_icons i where i.concept = c and i.image is not null)
  and not exists (select 1 from public.icon_wishlist w where w.concept = c);
