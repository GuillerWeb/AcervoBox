-- O login passa a ser só por e-mail (DEC-044). Esta função deixava qualquer visitante
-- descobrir o e-mail de quem tem um nome de usuário conhecido.
drop function public.email_for_username(text);
