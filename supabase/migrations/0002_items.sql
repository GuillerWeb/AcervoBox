-- Catálogo compartilhado: cada livro ou filme é salvo uma vez.
create table public.items (
  id              uuid primary key default gen_random_uuid(),
  type            text not null check (type in ('book', 'film')),
  source          text not null check (source in ('tmdb', 'google_books', 'open_library')),
  external_id     text not null,
  title           text not null,
  original_title  text,
  creators        text[] not null default '{}', -- autores (livro) ou diretores (filme)
  year            int,
  cover_url       text check (cover_url like 'https://%'), -- null = capa padrão
  genres          text[] not null default '{}',
  created_at      timestamptz not null default now(),
  unique (source, external_id)
);

alter table public.items enable row level security;

-- Sem update nem delete pela API: o catálogo é de todos.
revoke all on public.items from anon, authenticated;
grant select, insert on public.items to authenticated;

create policy "items: logados leem" on public.items
  for select to authenticated using (true);

create policy "items: logados inserem" on public.items
  for insert to authenticated with check (true);
