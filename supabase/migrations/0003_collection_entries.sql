-- Acervo de cada pessoa.
create table public.collection_entries (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid()
               references public.profiles (id) on delete cascade,
  item_id      uuid not null references public.items (id) on delete restrict,
  status       text check (status in ('quero', 'em_andamento', 'concluido', 'abandonado')),
  finished_on  date,
  rating       numeric(2, 1)
               check (rating between 0 and 5 and rating * 2 = trunc(rating * 2)),
  opinion      text check (char_length(opinion) <= 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, item_id)
);

-- Buscas por user_id já usam o índice do unique (user_id, item_id).
create index collection_entries_item_id_idx on public.collection_entries (item_id);

alter table public.collection_entries enable row level security;

revoke all on public.collection_entries from anon, authenticated;
grant select, insert, update, delete on public.collection_entries to authenticated;

create policy "entries: logados leem" on public.collection_entries
  for select to authenticated using (true);

create policy "entries: dono insere" on public.collection_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "entries: dono atualiza" on public.collection_entries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "entries: dono remove" on public.collection_entries
  for delete to authenticated using ((select auth.uid()) = user_id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

create trigger collection_entries_updated_at
  before update on public.collection_entries
  for each row execute function public.set_updated_at();
