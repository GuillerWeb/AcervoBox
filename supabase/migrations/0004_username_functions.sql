-- O visitante não lê profiles; no cadastro ele só descobre se o nome está livre (DEC-017).
create function public.username_available(p_username text)
returns boolean
language sql
security definer set search_path = ''
stable
as $$
  select not exists (
    select 1 from public.profiles p where p.username = lower(p_username)
  );
$$;

revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- Login por nome de usuário. Expõe o e-mail de quem tem o username conhecido:
-- risco aceito para um grupo de amigos (DEC-006).
create function public.email_for_username(p_username text)
returns text
language sql
security definer set search_path = ''
stable
as $$
  select u.email
  from auth.users u
  join public.profiles p on p.id = u.id
  where p.username = lower(p_username);
$$;

revoke all on function public.email_for_username(text) from public;
grant execute on function public.email_for_username(text) to anon, authenticated;
