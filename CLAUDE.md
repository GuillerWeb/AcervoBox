# CLAUDE.md — AcervoBox

Este arquivo é o guia do projeto para o Claude Code. Leia-o inteiro antes de qualquer tarefa.
O registro de decisões fica em [`DECISOES.md`](./DECISOES.md).

---

## ⚠️ Regra permanente: manter o DECISOES.md atualizado

**Sempre que uma escolha de projeto, tecnologia, biblioteca, serviço, regra de negócio ou convenção for tomada ou alterada, atualize o `DECISOES.md` na mesma tarefa, antes de encerrar.**

- Decisão nova → adicione uma entrada nova no formato ADR (número sequencial, data, contexto, decisão, motivos, alternativas rejeitadas, consequências).
- Decisão alterada → **não apague** a antiga: marque-a como `Substituída por DEC-XXX` e crie a nova entrada.
- Item da seção "Decisões pendentes" resolvido → mova para uma entrada ADR.
- Se a mudança afetar este `CLAUDE.md` (stack, modelo de dados, estrutura, plano), atualize-o também para que os dois fiquem coerentes.
- Exemplos que exigem registro: adicionar uma dependência relevante (ex.: biblioteca de UI), mudar o limite de caracteres da opinião, trocar provedor de e-mail, criar/alterar tabela ou política RLS, mudar hospedagem.
- Ao terminar, cite na resposta qual entrada do `DECISOES.md` foi criada ou alterada.

---

## 1. Objetivo

**AcervoBox** é um site para um pequeno grupo de amigos registrar o seu acervo pessoal de **livros e filmes** (sem séries). Cada pessoa:

1. Cria conta (usuário, e-mail e senha) e faz login.
2. Busca livros e filmes em APIs públicas, com filtros.
3. Adiciona itens ao seu acervo com data de término, nota de 0 a 5 (com meia estrela) e uma opinião curta.
4. Vê as próprias estatísticas e o acervo dos amigos.
5. Exporta o próprio acervo em CSV.

Também é um projeto de portfólio: o código deve ser limpo, tipado e bem organizado.

## 2. Stack

| Camada | Tecnologia |
|---|---|
| Frontend | Angular (versão estável mais recente), componentes standalone, signals, TypeScript estrito |
| Hospedagem do front | Vercel (plano Hobby, gratuito) |
| Proxy das APIs externas | Vercel Functions (pasta `/api`, Node/TypeScript) |
| Banco, autenticação e autorização | Supabase (plano gratuito): Postgres, Supabase Auth, Row Level Security |
| Cliente do banco | `@supabase/supabase-js` |
| Cena 3D das telas de auth | Three.js 0.187 (`three@0.187.0`), carregado sob demanda (DEC-016) |
| APIs de catálogo | TMDB (filmes), Google Books (livros), Open Library (livros, fallback e capas) |

**Não existe backend próprio.** O Angular conversa direto com o Supabase (protegido por RLS) e com as Vercel Functions (que escondem as chaves das APIs externas).

## 3. Funcionalidades

### 3.1 Conta
- Cadastro com **apenas** nome de usuário, e-mail e senha.
- Nome de usuário único, minúsculo, regex `^[a-z0-9_]{3,20}$`.
- Senha com no mínimo 8 caracteres (validar na UI e configurar o mesmo mínimo no Supabase Auth).
- Login por e-mail **ou** por nome de usuário (via função SQL que resolve o e-mail).
- Logout. Rota protegida por guard.
- Redefinição de senha pelo e-mail, com SMTP do Gmail (DEC-036, DEC-039): "Esqueci a senha" no login leva a `/esqueci-senha`, que sempre dá a mesma resposta. O link do e-mail abre `/redefinir-senha?token_hash=…`, e o código só é gasto quando a senha nova é enviada.
- E-mail único: o cadastro recusa e-mail que já tem conta. Sem confirmação por e-mail (DEC-025).
- "Manter conectado" no login: marcado, a sessão fica no `localStorage`; desmarcado, no `sessionStorage`, e termina ao fechar a aba (DEC-026).

### 3.2 Busca
- Seletor de tipo: **Livro** ou **Filme**.
- Filmes (TMDB): texto, gênero, ano de lançamento, idioma dos resultados (padrão `pt-BR`), paginação. Basta o texto ou o gênero (DEC-042): só o gênero lista os populares dele, com um título como "Filmes de terror"; os dois juntos filtram os 100 primeiros resultados do texto. Os gêneros ficam em `src/app/shared/models/film-genres.ts`, usado pela tela e por `/api`. Livros não têm campo de gênero nos filtros.
- Livros (Google Books): texto, filtro por título (`intitle:`), autor (`inauthor:`), ISBN (`isbn:`), idioma (`langRestrict`), paginação. Se o Google Books falhar ou não retornar nada, consultar a Open Library.
- Resultado mostra capa, título, ano e autor/diretor. Sem capa → imagem padrão `public/assets/capa-padrao.svg`.
- Antes de buscar, a aba Filmes mostra os 14 mais vistos da semana no TMDB (DEC-028) e uma faixa com 14 populares de cada gênero: Ação, Comédia, Drama, Terror, Ficção científica e Animação, com um link "Ver mais" para a busca do gênero (DEC-042). A aba Livros mostra quatro, de listas fixas em `api/_lib/book-lists.ts`, procuradas só no Google Books (DEC-041): "Clássicos da literatura brasileira" (14), "Clássicos do mundo", "Fantasia e ficção científica" e "Livros que viraram filme" (15 cada). Abaixo delas, seis faixas por gênero, da Open Library: Romance, Fantasia, Terror, Ficção científica, Policial e Biografia, com "Ver mais" para a lista completa do gênero, em páginas (DEC-043). As de baixo só carregam quando chegam perto da tela, e cada uma trata o próprio erro.
- Indicar quando o item já está no acervo do usuário: fita marcadora na capa e o botão "No seu acervo", que abre a ficha para editar.

### 3.3 Acervo
- Adicionar item com: status (opcional), data de término (opcional), nota 0–5 em passos de 0,5 (opcional), opinião curta (opcional, **máx. 500 caracteres** com contador).
- Editar e remover entradas.
- Listagem com filtros (tipo, status, nota mínima, ano de término) e ordenação (data de término, nota, título, data de inclusão).
- Componente de estrelas com meia estrela, acessível por teclado.
- Adicionar e editar usam a mesma ficha (`<dialog>`), aberta pela busca ou pelo botão "Editar" da ficha do acervo. Remover pede confirmação na própria ficha (DEC-029).
- A ficha mostra até três gêneros numa frase ("Ficção científica, drama e ação"). Filmes trazem os gêneros do TMDB; livros, a categoria do Google Books traduzida (DEC-030). Livros da Open Library ficam sem gênero.
- A situação muda de nome conforme o tipo: "Quero ler" ou "Quero ver", "Lendo" ou "Vendo", "Lido" ou "Visto", "Abandonado".

### 3.4 Amigos
- Em `/amigos`, busca por nome de usuário ("Adicionar amigo") e a lista "Seus amigos". Quem entrou não aparece em nenhuma das duas.
- Adicionar pede dois cliques ("Adicionar" e "Confirmar") e vale na hora para os dois, sem aprovação da outra pessoa (DEC-032). Qualquer um dos dois pode desfazer.
- Só o dono e os amigos leem o acervo e as estatísticas (garantido por RLS). Ninguém edita o acervo de outra pessoa.
- Cada amigo aparece com quantos livros e filmes tem e uma prateleira com os 6 últimos itens (DEC-031).
- `/u/:username` usa a mesma tela de "Meu acervo" (estante, ficha e índice), sem o botão "Editar". De quem não é amigo, mostra só o convite para adicionar. Com o próprio nome, vira o acervo editável.

### 3.5 Estatísticas (por usuário)
- Total de itens, total de livros, total de filmes.
- Nota média geral e por tipo.
- Itens concluídos por ano (e por tipo).
- Distribuição de notas (0, 0,5, … 5).
- Visíveis na seção "Em números", no fim de `/acervo` e de `/u/:username` (só para o dono e os amigos). Gráficos em HTML e CSS, sem biblioteca (DEC-033).

### 3.6 Exportação
- Botão "Exportar CSV" no próprio acervo, gerado **no navegador** (sem servidor).
- Colunas: `tipo, titulo, autor_ou_diretor, ano, status, data_termino, nota, opiniao, adicionado_em`.
- Separador `;`, UTF-8 com BOM (abre direito no Excel em PT-BR), aspas escapadas.
- Exporta o acervo inteiro, sem os filtros da tela. Valores no formato brasileiro ("Lido", "20/12/2026", "4,5"), e texto que começa com `=`, `+`, `-` ou `@` ganha apóstrofo para não virar fórmula (DEC-034).

## 4. Modelo de dados (Supabase / Postgres)

Todas as tabelas no schema `public`, **RLS habilitado em todas**. Migrações versionadas em `supabase/migrations/`.

### 4.1 `profiles`
Um registro por usuário do Auth.

```sql
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  username    text not null unique
              check (username ~ '^[a-z0-9_]{3,20}$'),
  created_at  timestamptz not null default now()
);
```

Criado automaticamente por trigger no cadastro, lendo `username` do `raw_user_meta_data` (enviado em `supabase.auth.signUp({ email, password, options: { data: { username } } })`):

```sql
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, lower(new.raw_user_meta_data ->> 'username'));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

Antes do `signUp`, a UI checa se o username está livre com `supabase.rpc('username_available', { p_username })` (ver 4.5). Não usar `select` em `profiles`: o visitante anônimo não lê a tabela por causa do RLS, e todo nome pareceria livre. A constraint `unique` é a garantia final (se falhar, o cadastro inteiro falha e a UI mostra "usuário já existe").

### 4.2 `items` (catálogo compartilhado)
Cache dos dados vindos das APIs. Um mesmo livro/filme é salvo uma vez e referenciado por várias pessoas.

```sql
create table public.items (
  id            uuid primary key default gen_random_uuid(),
  type          text not null check (type in ('book', 'film')),
  source        text not null check (source in ('tmdb', 'google_books', 'open_library')),
  external_id   text not null,
  title         text not null,
  original_title text,
  creators      text[] not null default '{}',   -- autores (livro) ou diretores (filme)
  year          int,
  cover_url     text check (cover_url like 'https://%'), -- null = usar capa padrão
  genres        text[] not null default '{}',
  created_at    timestamptz not null default now(),
  unique (source, external_id)
);
```

Inserção ao adicionar ao acervo, em dois passos: `upsert` com `{ onConflict: 'source,external_id', ignoreDuplicates: true }` e depois `select` do `id` por `source` + `external_id`. Sem `ignoreDuplicates`, o upsert tentaria um `update`, que o RLS de `items` não permite.

### 4.3 `collection_entries` (acervo de cada usuário)

```sql
create table public.collection_entries (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid()
               references public.profiles(id) on delete cascade,
  item_id      uuid not null references public.items(id) on delete restrict,
  status       text check (status in ('quero', 'em_andamento', 'concluido', 'abandonado')),
  finished_on  date,
  rating       numeric(2,1)
               check (rating between 0 and 5 and rating * 2 = trunc(rating * 2)),
  opinion      text check (char_length(opinion) <= 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, item_id)
);

-- user_id já é coberto pelo índice do unique (user_id, item_id)
create index collection_entries_item_id_idx on public.collection_entries (item_id);
```

Trigger simples para manter `updated_at` em `before update`.

### 4.4 Políticas RLS
Regra geral: **todo usuário logado lê perfis e catálogo; o acervo, só o dono e os amigos (DEC-032); cada um só escreve o que é seu.** Visitante anônimo não lê nada.

Além do RLS, cada migração zera os privilégios de `anon` e `authenticated` e libera só o necessário (`revoke all` + `grant`). Em `profiles`, só a coluna `username` pode ser alterada (DEC-023).

```sql
alter table public.profiles           enable row level security;
alter table public.items              enable row level security;
alter table public.collection_entries enable row level security;

-- profiles
create policy "profiles: logados leem"   on public.profiles
  for select to authenticated using (true);
create policy "profiles: dono atualiza"  on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
-- insert é feito só pelo trigger (security definer); sem política de insert/delete.

-- items
create policy "items: logados leem"      on public.items
  for select to authenticated using (true);
create policy "items: logados inserem"   on public.items
  for insert to authenticated with check (true);
-- sem update/delete pela API.

-- collection_entries
-- 0003 criou "entries: logados leem"; a 0006 trocou por esta (DEC-032).
create policy "entries: dono e amigos leem" on public.collection_entries
  for select to authenticated
  using ((select auth.uid()) = user_id or exists (
    select 1 from public.friendships f
    where (f.user_id = (select auth.uid()) and f.friend_id = collection_entries.user_id)
       or (f.friend_id = (select auth.uid()) and f.user_id = collection_entries.user_id)));
create policy "entries: dono insere"     on public.collection_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "entries: dono atualiza"   on public.collection_entries
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "entries: dono remove"     on public.collection_entries
  for delete to authenticated using ((select auth.uid()) = user_id);
```

### 4.4.1 `friendships` (DEC-032)

```sql
create table public.friendships (
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  friend_id   uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
-- o mesmo par não entra duas vezes, nem invertido
create unique index on public.friendships (least(user_id, friend_id), greatest(user_id, friend_id));
```

Políticas: os dois lados leem (`auth.uid() in (user_id, friend_id)`), só se cria em nome próprio (`auth.uid() = user_id`), qualquer um dos dois desfaz. Sem `update`.

### 4.5 Funções de nome de usuário

Disponibilidade no cadastro (devolve só verdadeiro ou falso, DEC-017):

```sql
create or replace function public.username_available(p_username text)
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
```

Login por nome de usuário:

```sql
create or replace function public.email_for_username(p_username text)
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
```

Fluxo no front: se o campo de login não contém `@`, chamar `supabase.rpc('email_for_username', { p_username })` e depois `signInWithPassword` com o e-mail retornado. Mensagem de erro sempre genérica ("usuário ou senha inválidos").
Atenção: isso permite descobrir o e-mail de quem tem um username conhecido. Aceitável para um grupo de amigos; registrado em DEC-006.

### 4.6 Views de estatísticas
Criadas com `security_invoker = true` para respeitar o RLS de quem consulta.

```sql
create view public.user_stats with (security_invoker = true) as
select
  e.user_id,
  count(*)                                            as total_items,
  count(*) filter (where i.type = 'book')             as total_books,
  count(*) filter (where i.type = 'film')             as total_films,
  round(avg(e.rating), 2)                             as avg_rating,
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
  count(*)                               as total,
  round(avg(e.rating), 2)                as avg_rating
from public.collection_entries e
join public.items i on i.id = e.item_id
where e.finished_on is not null
group by e.user_id, extract(year from e.finished_on)::int, i.type;  -- não usar "year": seria items.year

create view public.user_rating_distribution with (security_invoker = true) as
select e.user_id, e.rating, count(*) as total
from public.collection_entries e
where e.rating is not null
group by e.user_id, e.rating;
```

### 4.7 Tipos TypeScript
Gerar com `npx supabase gen types --remote --schema public > src/app/core/supabase/database.types.ts` após cada migração. Não editar esse arquivo à mão.

## 5. Vercel Functions (proxy das APIs)

Ficam em `/api`, rodam no servidor da Vercel e leem as chaves de variáveis de ambiente.

| Rota | Função | API externa |
|---|---|---|
| `GET /api/search/films?q=&genre=&year=&page=&lang=` | busca filmes por texto, por gênero ou pelos dois, já com diretor e gêneros; gênero fora da lista responde 400 (DEC-042) | TMDB `/3/search/movie`, `/3/discover/movie` (só gênero) e `/3/movie/{id}?append_to_response=credits` |
| `GET /api/search/books?q=&title=&author=&isbn=&lang=&page=&source=` | busca livros | Google Books `/books/v1/volumes`, fallback Open Library `/search.json` |
| `GET /api/search/books?genre=&page=` | livros de um gênero com edição em português, dos mais procurados para os menos; junto de outro campo responde 400 (DEC-043) | Open Library `/search.json`, sem chave |
| `GET /api/featured/books?genre=` | os 14 primeiros do gênero que têm capa (DEC-043) | Open Library `/search.json`, sem chave |
| `GET /api/featured/films?genre=` | 14 filmes, com diretor: os populares do gênero ou, sem ele, os mais vistos da semana | TMDB `/3/discover/movie` ou `/3/trending/movie/week` |
| `GET /api/featured/books?lista=` | uma lista fixa: `brasil` (padrão), `mundo`, `fantasia` ou `cinema`; outra responde 400 | só Google Books, um pedido por livro; cache de 7 dias, ou 5 minutos se algum pedido falhar (DEC-041) |

Regras (DEC-027):
- A resposta é `{ source, page, hasMore, results }`; o erro é `{ error: código }`. Os tipos ficam em `src/app/shared/models/search-result.ts`, usado pelos dois lados.
- Da segunda página em diante, a tela manda `source`, para a lista continuar na mesma API.
- Livro sem capa no Google Books tenta a capa da Open Library pelo ISBN.
- As categorias do Google Books vêm em inglês e são traduzidas em `api/_lib/book-genres.ts`; o que não é categoria da lista (ex.: "England") é descartado (DEC-030).
- Os imports dentro de `/api` terminam em `.js`, e os testes ficam em `tests/api/`: todo arquivo em `/api` fora de `_lib` vira uma função na Vercel.
- Respostas **normalizadas** para um formato único (`SearchResult`): `{ type, source, externalId, title, originalTitle, creators, year, coverUrl, genres }`.
- Capas: TMDB `https://image.tmdb.org/t/p/w342{poster_path}`; Google Books `imageLinks.thumbnail` trocando `http:` por `https:`; Open Library `https://covers.openlibrary.org/b/id/{cover_i}-M.jpg`. Sem capa → `coverUrl: null`.
- Validar parâmetros, limitar `q` (ex.: 100 caracteres), responder erros em JSON com status correto.
- Cache: header `Cache-Control: s-maxage=86400, stale-while-revalidate` (resultados de catálogo mudam pouco).
- Open Library pede um `User-Agent` identificando a aplicação: usar `AcervoBox/1.0` (sem dados pessoais).
- Nunca expor chaves no bundle do Angular.

## 6. Variáveis de ambiente

| Nome | Onde | Pública? |
|---|---|---|
| `SUPABASE_URL` | Angular (`environment.ts`) | Sim |
| `SUPABASE_PUBLISHABLE_KEY` (antiga *anon key*) | Angular | Sim (segura por causa do RLS) |
| `TMDB_API_TOKEN` (token de leitura v4 / Bearer) | Vercel (Functions) | **Não** |
| `GOOGLE_BOOKS_API_KEY` | Vercel (Functions) | **Não** |

No computador, as chaves do TMDB e do Google Books ficam no `.env.local`, com os nomes da tabela acima. Não há arquivo de modelo (DEC-029).

Nunca usar a `service_role`/secret key no front nem commitá-la. `.env*` no `.gitignore`.

## 7. Estrutura de pastas

```
acervobox/
├── CLAUDE.md
├── DECISOES.md
├── README.md
├── vercel.json                   # rewrite de SPA, CSP e cache (DEC-037)
├── docs/
│   └── prints/                   # telas usadas no README
├── api/                          # Vercel Functions
│   ├── _lib/                     # http, tmdb, google-books, open-library, book-lists
│   ├── featured/                 # faixas antes da busca
│   │   ├── films.ts
│   │   └── books.ts
│   └── search/
│       ├── films.ts
│       └── books.ts
├── scripts/                      # npm start: sobe /api e Angular juntos
├── tests/
│   ├── api/                      # testes das funções (npm run test:api)
│   └── site/                     # vercel.json x index.html (npm run test:site)
├── supabase/
│   ├── migrations/               # 0001_profiles.sql, 0002_items.sql, ...
│   └── tests/                    # schema.test.mjs (npm run test:db)
├── public/
│   └── assets/
│       ├── capa-padrao.svg
│       ├── cena/                 # fotos do primeiro quadro da cena 3D (DEC-040)
│       └── logo/
├── src/
│   ├── environments/
│   ├── testing/                  # Supabase simulado, acervo de exemplo e <dialog> para o jsdom
│   └── app/
│       ├── app.config.ts
│       ├── app.routes.ts
│       ├── core/
│       │   ├── layout/           # shell: menu e rodapé das telas com login
│       │   ├── supabase/         # supabase.ts (client), session-storage.ts, database.types.ts
│       │   ├── auth/             # auth.service.ts, auth.guard.ts
│       │   ├── theme/            # theme.service.ts (claro/escuro)
│       │   ├── collection/       # collection.service.ts (acervo de quem entrou e leitura dos outros)
│       │   ├── users/            # users.service.ts (busca por nome, amizades, totais e últimos itens)
│       │   ├── stats/            # stats.service.ts (lê as views de estatística)
│       │   └── api/              # search-api.service.ts (chama /api)
│       ├── shared/
│       │   ├── components/       # rating-stars, rating-input, cover-image, theme-toggle, confirm-button
│       │   ├── models/           # SearchResult, CollectionEntry, ...
│       │   └── utils/            # csv.ts, format.ts
│       └── features/
│           ├── auth/             # login, cadastro, senha esquecida, layout e biblioteca-3d/
│           ├── search/           # busca + filtros
│           ├── collection/       # meu acervo, estante, ficha, collection-csv.ts e entry-dialog/
│           ├── users/            # lista de amigos, perfil /u/:username
│           └── stats/            # painel "Em números" (totais, por ano e notas)
└── .github/
    └── workflows/
        ├── ci.yml                # lint, testes e build
        └── supabase-ping.yml     # ping 2x por semana (evita pausa do Supabase, DEC-035)
```

## 8. Rotas do front

| Rota | Tela | Protegida |
|---|---|---|
| `/entrar` | Login (e-mail ou usuário) | Não |
| `/cadastro` | Cadastro | Não |
| `/esqueci-senha` | Pedir o link para criar senha nova (DEC-036) | Não |
| `/redefinir-senha` | Criar senha nova pelo link do e-mail; abre também com sessão (DEC-036) | Não |
| `/buscar` | Busca de livros/filmes | Sim |
| `/acervo` | Meu acervo + exportar CSV | Sim |
| `/amigos` | Lista de usuários | Sim |
| `/u/:username` | Acervo e estatísticas de alguém | Sim |

Rotas com `loadComponent` (lazy). Sem sessão → redireciona para `/entrar`.

## 9. Plano de implementação

Marque `[x]` conforme avançar. Faça uma etapa por vez e confirme que funciona antes de seguir. O trabalho é feito direto na `develop` (DEC-020).

As referências visuais ficam **fora do repositório**, na pasta acima dele: `../login-3d/` (entrar e cadastro) e o projeto "AcervoBox — Livros e Filmes" no Google Stitch (demais telas). Servem de base, não de cópia literal.

### Etapa 0 — Documentação
- [x] Criar repositório no GitHub com `main` e `develop`
- [x] `CLAUDE.md` revisado e `DECISOES.md` criado

### Etapa 1 — Base do projeto
- [x] Criar projeto Angular (SCSS, rotas, sem SSR), standalone, TS estrito
- [x] Configurar lint, testes e `.gitignore` (incluindo `.env*`)
- [x] CI no GitHub Actions: lint, testes e build
- [x] `vercel.json` com rewrite de SPA (todas as rotas → `index.html`, exceto `/api`)
- [ ] Conectar o repositório à Vercel

### Etapa 2 — Base visual
- [x] Tokens de cor (claro e escuro) e fontes Libre Caslon Text, Literata e Courier Prime, baseados no style guide do Stitch (DEC-022)
- [x] `ThemeService` e script que aplica o tema antes de o Angular subir
- [x] Logo, favicon e `public/assets/capa-padrao.svg`
- [x] Layout com menu e rodapé (texto de atribuição do TMDB)
- [x] Tela "Meu acervo" com estante, ficha e índice, usando dados de exemplo (`sample-entries.ts`)

### Etapa 3 — Banco de dados
- [x] Criar projeto no Supabase (São Paulo, `sa-east-1`) e instalar a CLI (dev dependency)
- [x] Migração `profiles` + trigger `handle_new_user`
- [x] Migração `items`
- [x] Migração `collection_entries` + trigger `updated_at`
- [x] Políticas RLS das três tabelas
- [x] Funções `username_available` e `email_for_username`
- [x] Views de estatísticas
- [x] Testar RLS com dois usuários e como anônimo, em Postgres em memória (`npm run test:db`)
- [x] Aplicar as migrações no Supabase (`npm run db:push`)
- [x] Gerar `database.types.ts`
- [x] Conferir no Supabase real que o visitante não lê as tabelas

### Etapa 4 — Entrar e cadastro, visual
- [x] Portar os módulos da cena para TypeScript estrito
- [x] Refazer o livro: lombada que deita, miolo que se divide folha a folha e papel que curva (DEC-024)
- [x] `dispose()` liberando também geometrias, materiais e texturas
- [x] `AuthSceneComponent` com import dinâmico (Three.js fora do bundle inicial)
- [x] `AuthLayoutComponent` compartilhado; a cena não é remontada ao trocar de tela
- [x] Telas `/entrar` e `/cadastro` com validação dos campos (o envio entra na etapa 5)
- [x] Conferir desktop, celular, temas e `prefers-reduced-motion`

### Etapa 5 — Autenticação
- [x] Cliente Supabase único e `AuthService` com signals (`session`, `user`, `profile`)
- [x] Cadastro com checagem de username livre e recusa de e-mail repetido
- [x] Login por e-mail ou username
- [x] "Manter conectado" (DEC-026)
- [x] Logout, `authGuard` e `guestGuard`
- [ ] No painel do Supabase: desligar a confirmação de e-mail e exigir senha de 8 caracteres (DEC-025)
- [ ] Conferir no Supabase real: cadastro, e-mail repetido, login e RLS com duas contas

### Etapa 6 — Busca
- [ ] Criar as chaves do TMDB e do Google Books e configurá-las na Vercel
- [x] `api/_lib`: normalização para `SearchResult`, validação, erros
- [x] `api/search/films.ts` (TMDB, já com diretor e gêneros)
- [x] `api/search/books.ts` (Google Books + fallback Open Library)
- [x] `npm start` roda `/api` junto com o Angular no ambiente local
- [x] `SearchApiService` no Angular
- [x] Tela de busca: tipo, texto, filtros, paginação, estados de carregando/vazio/erro
- [x] Logo do TMDB no rodapé, junto do texto de atribuição
- [x] Faixas antes da busca: filmes da semana e clássicos brasileiros (DEC-028)
- [x] Mais três faixas de livros, carregadas sob demanda: mundo, fantasia e cinema (DEC-041)
- [x] Filmes por gênero: filtro na busca e seis faixas com "Ver mais" (DEC-042)
- [x] Livros por gênero: seis faixas da Open Library com "Ver mais" (DEC-043)
- [x] Conferir filmes e Google Books com as chaves reais no computador
- [ ] Conferir as funções na Vercel
- [x] `CoverImageComponent` com fallback para capa padrão (também no `(error)` da imagem)

### Etapa 7 — Acervo
- [x] `RatingInputComponent` (0–5, meia estrela, teclado, `ControlValueAccessor`)
- [x] Ficha de entrada: situação, data de término, nota, opinião (contador 0/500)
- [x] Adicionar: gravar em `items` (ver 4.2) + insert em `collection_entries`
- [x] Editar e remover
- [x] Tela "Meu acervo" com dados do Supabase no lugar dos de exemplo, e filtros de situação, nota mínima e ano
- [x] Marcar na busca os resultados que já estão no acervo
- [ ] Conferir no Supabase real: adicionar, editar e remover com uma conta de verdade

### Etapa 8 — Amigos
- [x] Tela `/amigos` com busca por nome e lista só dos amigos
- [x] Tabela `friendships` e acervo lido só pelo dono e pelos amigos (DEC-032)
- [x] Tela `/u/:username` com acervo (somente leitura quando não é o dono; fechado para quem não é amigo)
- [ ] Aplicar a migração 0006 (`npm run db:push`) e gerar de novo o `database.types.ts`
- [ ] Conferir no Supabase real com duas contas

### Etapa 9 — Estatísticas
- [x] Serviço consultando `user_stats`, `user_items_per_year`, `user_rating_distribution`
- [x] Totais e médias
- [x] Gráficos de itens por ano e distribuição de notas, sem biblioteca (DEC-033)
- [ ] Conferir no Supabase real, com o próprio acervo e o de um amigo

### Etapa 10 — Exportação CSV
- [x] `utils/csv.ts` (escape de aspas, `;`, BOM UTF-8)
- [x] Botão "Exportar CSV" em `/acervo` (DEC-034)
- [x] Testes unitários do gerador de CSV
- [ ] Abrir no Excel um arquivo baixado do Supabase real

### Etapa 11 — Lançamento
- [x] Telas "Esqueci a senha" e "Nova senha" (DEC-036)
- [ ] No painel do Supabase: SMTP do Gmail com senha de app (DEC-039), modelo do e-mail "Reset Password", Site URL e Redirect URLs com o endereço da Vercel (DEC-036)
- [x] Workflow `supabase-ping.yml` 2 vezes por semana, fazendo uma consulta leve (DEC-035)
- [x] Revisão de acessibilidade, desempenho e segurança, com CSP e cabeçalhos na Vercel (DEC-037)
- [x] README com prints, stack e como rodar localmente
- [ ] Conferir na Vercel: CSP sem bloqueios, busca, senha esquecida com um e-mail de verdade
- [ ] PR de `develop` para `main` e convite aos amigos

## 10. Convenções

### Código
- Identificadores (variáveis, funções, classes, tabelas, colunas) em **inglês**; textos da interface, docs e mensagens de commit em **português**.
- Angular: só componentes **standalone**, sem NgModules; `ChangeDetectionStrategy.OnPush`; estado com **signals** (`signal`, `computed`, `effect` com moderação); `input()`/`output()`/`model()` em vez de decorators; novo control flow (`@if`, `@for`, `@switch`); `inject()` em vez de injeção por construtor.
- Serviços acessam o Supabase; componentes não chamam o Supabase direto.
- TypeScript estrito, sem `any`. Usar os tipos gerados do Supabase.
- Nomes de arquivos em kebab-case (`star-rating.component.ts`).
- Datas: armazenar `date`/`timestamptz`; exibir em `pt-BR` (`registerLocaleData` + `LOCALE_ID`).
- Nota: tratar como `number | null`; exibir com vírgula (`4,5`).

### Visual (DEC-022)
- Cores só pelos tokens de `src/styles.scss`, com os dois temas conferidos.
- Libre Caslon Text nos títulos, Literata no texto e na interface, Courier Prime **só** no número da ficha.
- Sem texto em caixa alta, sem etiquetas coloridas de tipo e sem `A · B · C`: usar frases ("Filme de Orson Welles, 1941").
- A cor de encadernação do item (`bindingFor`) é a mesma na estante, na capa e no índice.

### Cena 3D (DEC-024)
- O livro tem a geometria em `book-shape.ts` (cálculo puro, com testes) e as malhas em `book.ts`.
- Movimento sempre em função do tempo, nunca por quadro.
- Textura, material ou malha nova precisa estar na cena, para o `dispose()` liberar.
- A página escondida do livro é surpresa: sem dica na interface e sem explicação no README.

### Banco
- Toda alteração de schema vira um arquivo novo em `supabase/migrations/` (nunca editar migração já aplicada).
- Toda tabela nova nasce com RLS habilitado e políticas explícitas.
- Mudança no banco exige teste em `supabase/tests/`, e `npm run test:db` deve passar antes do `db:push`.
- Funções `security definer` sempre com `set search_path = ''`.

### Git
- Commits no padrão Conventional Commits em português: `feat: busca de filmes`, `fix: capa padrão quando imagem falha`, `docs: atualiza DECISOES`.
- `main` guarda as versões prontas; `develop` é a branch de trabalho. Há um só desenvolvedor, então as etapas são commitadas direto na `develop`, sem branch por etapa. Versão pronta: `develop` vai para a `main` (DEC-020).
- **O versionamento é feito pelo dono do projeto.** O Claude não faz commit, push, branch nem PR sem pedido explícito: edita os arquivos e, no fim da etapa, sugere a mensagem de commit.

### Qualidade
- Testes unitários com o runner padrão do Angular CLI para utilitários e serviços (CSV, normalização, validação de nota).
- Mudança em `/api` exige teste em `tests/api/` (`npm run test:api`).
- `ng lint` e build sem erros antes de cada commit.
- Mudou o script embutido do `index.html` ou o projeto do Supabase: atualizar o CSP do `vercel.json` (`npm run test:site` avisa, DEC-037).
- Mudou o visual do primeiro quadro da biblioteca 3D (câmera, cores, objetos, painel de 460 px): tirar de novo as fotos de `public/assets/cena/` (DEC-040).
- Acessibilidade: labels em todos os campos, foco visível, contraste adequado, `alt` nas capas.

## 11. Limitações conhecidas do plano gratuito

- **Supabase pausa o projeto após 7 dias sem atividade.** O workflow de ping roda 2 vezes por semana para evitar isso (semanal ficaria no limite). O repositório é privado (DEC-038), então o GitHub não desativa o agendamento por inatividade.
- **E-mails do Supabase sem SMTP próprio** são muito limitados (poucas mensagens por hora e, por padrão, só para endereços da equipe do projeto). A redefinição de senha usa o SMTP de uma conta do Gmail só do projeto (DEC-039), com cerca de 500 e-mails por dia. O e-mail pode cair no spam de vez em quando. A confirmação de cadastro continua desligada (DEC-025).
- Vercel Hobby: uso pessoal/não comercial, limites de execução das Functions suficientes para o projeto.
- TMDB exige atribuição: mostrar "Este produto usa a API do TMDB, mas não é endossado ou certificado pelo TMDB" e o logo no rodapé.
