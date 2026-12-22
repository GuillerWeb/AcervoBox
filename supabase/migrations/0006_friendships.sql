-- Amizades (DEC-032). Quem adiciona confirma sozinho, e a amizade vale para os dois:
-- uma linha por par, em qualquer direção.
create table public.friendships (
  user_id     uuid not null default auth.uid()
              references public.profiles (id) on delete cascade,
  friend_id   uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

-- O mesmo par não entra duas vezes, nem invertido.
create unique index friendships_pair_idx on public.friendships (
  least(user_id, friend_id),
  greatest(user_id, friend_id)
);
create index friendships_friend_id_idx on public.friendships (friend_id);

alter table public.friendships enable row level security;

revoke all on public.friendships from anon, authenticated;
grant select, insert, delete on public.friendships to authenticated;

create policy "friendships: os dois leem" on public.friendships
  for select to authenticated
  using ((select auth.uid()) in (user_id, friend_id));

create policy "friendships: quem adiciona cria" on public.friendships
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "friendships: qualquer um dos dois desfaz" on public.friendships
  for delete to authenticated
  using ((select auth.uid()) in (user_id, friend_id));

-- O acervo deixa de ser aberto a todos: só o dono e os amigos dele leem.
-- As views de estatística usam security_invoker, então seguem esta regra.
drop policy "entries: logados leem" on public.collection_entries;

create policy "entries: dono e amigos leem" on public.collection_entries
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1
      from public.friendships f
      where (f.user_id = (select auth.uid()) and f.friend_id = collection_entries.user_id)
         or (f.friend_id = (select auth.uid()) and f.user_id = collection_entries.user_id)
    )
  );
