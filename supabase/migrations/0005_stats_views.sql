-- Estatísticas por usuário. security_invoker faz a view respeitar o RLS de quem consulta.
create view public.user_stats with (security_invoker = true) as
select
  e.user_id,
  count(*)                                               as total_items,
  count(*) filter (where i.type = 'book')                as total_books,
  count(*) filter (where i.type = 'film')                as total_films,
  round(avg(e.rating), 2)                                as avg_rating,
  round(avg(e.rating) filter (where i.type = 'book'), 2) as avg_rating_books,
  round(avg(e.rating) filter (where i.type = 'film'), 2) as avg_rating_films
from public.collection_entries e
join public.items i on i.id = e.item_id
group by e.user_id;

create view public.user_items_per_year with (security_invoker = true) as
select
  e.user_id,
  extract(year from e.finished_on)::int as year,
  i.type,
  count(*)                              as total,
  round(avg(e.rating), 2)               as avg_rating
from public.collection_entries e
join public.items i on i.id = e.item_id
where e.finished_on is not null
-- Não usar "year" aqui: o Postgres leria items.year.
group by e.user_id, extract(year from e.finished_on)::int, i.type;

create view public.user_rating_distribution with (security_invoker = true) as
select e.user_id, e.rating, count(*) as total
from public.collection_entries e
where e.rating is not null
group by e.user_id, e.rating;

revoke all on public.user_stats, public.user_items_per_year, public.user_rating_distribution
  from anon, authenticated;
grant select on public.user_stats, public.user_items_per_year, public.user_rating_distribution
  to authenticated;
