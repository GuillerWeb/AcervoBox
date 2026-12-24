# DECISOES.md — AcervoBox

Registro das decisões do projeto, citado no [`CLAUDE.md`](./CLAUDE.md).

- Decisão nova: próximo número da sequência, no mesmo formato.
- Decisão alterada: não apagar. Marcar como `Substituída por DEC-XXX` e criar outra entrada.

> As entradas DEC-001 a DEC-015 foram montadas em 2026-12-18 a partir do `CLAUDE.md`. A data é a do registro, e motivos que não estavam escritos devem ser conferidos pelo dono do projeto.

## Decisões pendentes

| Tema | Quando | Sugestão |
|---|---|---|
| Nenhuma no momento | | |

## Decisões

### DEC-001 — Supabase no lugar de backend próprio

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** É preciso banco, login e autorização para um grupo pequeno, no plano gratuito.
- **Decisão:** Usar Supabase (Postgres, Auth e RLS). O Angular fala direto com ele.
- **Motivos:** Menos código e infraestrutura para manter.
- **Alternativas rejeitadas:** Backend próprio.
- **Consequências:** A segurança dos dados depende do RLS, que precisa ser testado.

### DEC-002 — Angular com standalone, signals e TypeScript estrito

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** O projeto também é peça de portfólio.
- **Decisão:** Angular estável mais recente, componentes standalone, `OnPush`, signals, sem `any`.
- **Motivos:** Código atual, tipado e organizado.
- **Alternativas rejeitadas:** Não registradas.
- **Consequências:** Sem NgModules; ver convenções no `CLAUDE.md`, seção 10.

### DEC-003 — Vercel para o front e para o proxy das APIs

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** As chaves do TMDB e do Google Books não podem ir para o navegador.
- **Decisão:** Hospedar o front na Vercel (Hobby) e usar Vercel Functions em `/api` como proxy.
- **Motivos:** Gratuito, e as chaves ficam no servidor.
- **Alternativas rejeitadas:** Chamar as APIs direto do navegador (exporia as chaves).
- **Consequências:** Uso pessoal, não comercial. O ambiente local precisa rodar `/api` além do Angular.

### DEC-004 — TMDB, Google Books e Open Library como catálogo

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** A busca precisa de dados e capas de livros e filmes.
- **Decisão:** TMDB para filmes; Google Books para livros, com Open Library como fallback.
- **Motivos:** APIs públicas e com uso gratuito.
- **Alternativas rejeitadas:** Não registradas.
- **Consequências:** Respostas normalizadas em `SearchResult`. O TMDB exige atribuição no rodapé.

### DEC-005 — Somente livros e filmes

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** Definir o escopo do acervo.
- **Decisão:** Registrar livros e filmes, sem séries.
- **Motivos:** Manter o projeto pequeno.
- **Alternativas rejeitadas:** Incluir séries.
- **Consequências:** `items.type` aceita só `book` e `film`.

### DEC-006 — Login por e-mail ou nome de usuário

- **Data:** 2026-12-18
- **Status:** Substituída por DEC-044
- **Contexto:** O Supabase Auth entra por e-mail, mas o grupo pode preferir o nome de usuário.
- **Decisão:** Função SQL `email_for_username` resolve o e-mail antes do login.
- **Motivos:** Login mais prático.
- **Alternativas rejeitadas:** Login só por e-mail.
- **Consequências:** Quem souber um username descobre o e-mail dele. Aceitável para um grupo de amigos. O erro de login é sempre genérico.

### DEC-007 — Logados leem tudo; cada um escreve só o seu

- **Data:** 2026-12-18
- **Status:** Substituída em parte por DEC-032 (o acervo passou a ser lido só pelo dono e pelos amigos)
- **Contexto:** Os amigos veem o acervo uns dos outros, mas não podem editá-lo.
- **Decisão:** RLS em todas as tabelas, com leitura para `authenticated` e escrita só do dono.
- **Motivos:** A regra vale no banco, não só na interface.
- **Alternativas rejeitadas:** Não registradas.
- **Consequências:** Visitante anônimo não lê nenhuma tabela.

### DEC-008 — Catálogo compartilhado em `items`

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** Várias pessoas registram o mesmo livro ou filme.
- **Decisão:** Salvar cada item uma vez, único por `source` + `external_id`. Gravar com `ignoreDuplicates: true` e depois buscar o `id`.
- **Motivos:** Evita repetição. Um upsert comum tentaria `update`, que o RLS não permite.
- **Alternativas rejeitadas:** Liberar `update` em `items` para todos os logados.
- **Consequências:** Os dados salvos não se atualizam sozinhos quando a API muda.

### DEC-009 — Nota de 0 a 5 com meia estrela e opinião de até 500 caracteres

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** Padronizar a avaliação.
- **Decisão:** `rating numeric(2,1)` em passos de 0,5 e `opinion` com até 500 caracteres, ambos opcionais.
- **Motivos:** Avaliação rápida e opinião curta.
- **Alternativas rejeitadas:** Não registradas.
- **Consequências:** Limites garantidos por `check` no banco e repetidos na interface.

### DEC-010 — Exportação CSV gerada no navegador

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** Cada pessoa pode levar o próprio acervo.
- **Decisão:** Gerar o CSV no front, com `;` e UTF-8 com BOM.
- **Motivos:** Não precisa de servidor e abre certo no Excel em PT-BR.
- **Alternativas rejeitadas:** Gerar no servidor.
- **Consequências:** Precisa de testes do escape de aspas e quebras de linha.

### DEC-011 — Estatísticas em views do Postgres

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** Totais, médias e distribuição de notas por usuário.
- **Decisão:** Views com `security_invoker = true`. Em `user_items_per_year`, agrupar pela expressão do ano de término.
- **Motivos:** Respeitam o RLS. `group by year` seria lido como `items.year` e a view falharia.
- **Alternativas rejeitadas:** Calcular no navegador.
- **Consequências:** Mudanças nas estatísticas exigem migração.

### DEC-012 — Capa padrão quando não há imagem

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** Nem todo item tem capa, e a imagem pode falhar.
- **Decisão:** Guardar `cover_url` nulo e mostrar `public/assets/capa-padrao.svg`.
- **Motivos:** Visual consistente.
- **Alternativas rejeitadas:** Não registradas.
- **Consequências:** O componente de capa trata também o erro de carregamento.

### DEC-013 — Schema versionado e tipos gerados

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** O banco e o código precisam andar juntos.
- **Decisão:** Migrações em `supabase/migrations/` e tipos gerados pela CLI.
- **Motivos:** Histórico do schema e tipos corretos.
- **Alternativas rejeitadas:** Alterar o banco só pelo painel.
- **Consequências:** Nunca editar migração já aplicada nem `database.types.ts` à mão.

### DEC-014 — Ping no Supabase 2 vezes por semana

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** O plano gratuito pausa o projeto após 7 dias sem atividade.
- **Decisão:** Workflow agendado no GitHub Actions, 2 vezes por semana.
- **Motivos:** Uma vez por semana ficaria no limite dos 7 dias.
- **Alternativas rejeitadas:** Ping semanal (plano original).
- **Consequências:** Em repositório público, o GitHub desativa agendamentos após 60 dias sem atividade.

### DEC-015 — E-mails de confirmação e redefinição de senha

- **Data:** 2026-12-18
- **Status:** Substituída por DEC-025
- **Contexto:** Sem SMTP próprio, o envio de e-mails do Supabase é muito limitado.
- **Decisão:** A definir: (a) configurar um SMTP gratuito ou (b) desativar a confirmação de e-mail.
- **Motivos:** —
- **Alternativas rejeitadas:** —
- **Consequências:** Até decidir, o link "Esqueci a senha" fica oculto.

### DEC-016 — Entrar e cadastro com cena 3D em Three.js

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** Já existe um protótipo aprovado para as duas telas.
- **Decisão:** Portar a cena para TypeScript com `three@0.187.0`, carregada por import dinâmico.
- **Motivos:** Identidade visual forte sem pesar no restante do site.
- **Alternativas rejeitadas:** Não registradas.
- **Consequências:** Cores e fontes do protótipo viram a base visual do site. O `dispose()` precisa liberar geometrias, materiais e texturas.

### DEC-017 — Função `username_available` no cadastro

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** O cadastro checava o nome com `select` em `profiles`, mas o RLS não deixa o anônimo ler a tabela: todo nome pareceria livre.
- **Decisão:** Função SQL `security definer` que devolve só verdadeiro ou falso.
- **Motivos:** Responde à pergunta sem abrir a tabela.
- **Alternativas rejeitadas:** Liberar leitura de `profiles` para anônimos.
- **Consequências:** A constraint `unique` continua sendo a garantia final.

### DEC-018 — `main` e `develop`, com versionamento feito pelo dono

- **Data:** 2026-12-18
- **Status:** Substituída por DEC-020
- **Contexto:** Organizar o GitHub por etapas.
- **Decisão:** `main` com versões prontas; `develop` para o trabalho; uma branch por etapa, com PR para `develop`. Commits, push, branches e PRs são do dono do projeto.
- **Motivos:** Histórico claro e controlado por uma pessoa.
- **Alternativas rejeitadas:** PR direto para `main` (plano original).
- **Consequências:** Conferir o destino (base) de cada PR. O Claude só mexe no git com pedido explícito.

### DEC-019 — Deploy no começo e login em duas etapas

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** O plano original deixava o deploy para o fim.
- **Decisão:** Conectar a Vercel na etapa 1 e separar o visual do login (etapa 4) da autenticação (etapa 5).
- **Motivos:** Cada PR ganha um link de teste e fica menor.
- **Alternativas rejeitadas:** Deploy só no fim (plano original).
- **Consequências:** Plano atualizado no `CLAUDE.md`, seção 9.

### DEC-020 — Desenvolvimento direto na `develop`

- **Data:** 2026-12-18
- **Status:** Aceita (substitui DEC-018)
- **Contexto:** Só uma pessoa desenvolve o projeto.
- **Decisão:** Trabalhar direto na `develop`, sem branch por etapa. A `main` recebe as versões prontas. Commits, push, branches e PRs continuam sendo do dono do projeto.
- **Motivos:** Menos trabalho com branches que ninguém mais revisaria.
- **Alternativas rejeitadas:** Uma branch por etapa, com PR para `develop` (DEC-018).
- **Consequências:** O CI roda a cada push na `develop`. O Claude só mexe no git com pedido explícito.

### DEC-021 — Ferramentas da base do projeto

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** Criação do projeto Angular.
- **Decisão:** Angular 22 sem `zone.js`, Node 24, npm, Vitest para testes, `angular-eslint` para lint e GitHub Actions para CI. Arquivos com o tipo no nome (`nome.component.ts`).
- **Motivos:** São os padrões atuais do Angular CLI; o nome com tipo segue a convenção já definida no `CLAUDE.md`.
- **Alternativas rejeitadas:** Karma (em descontinuação no CLI) e nomes curtos do guia de 2025 (`nome.ts`).
- **Consequências:** Sem `zone.js`, a tela atualiza por signals. `NgZone.runOutsideAngular`, citado no guia do login 3D, deixa de ser necessário.

### DEC-022 — Identidade visual: estante, ficha catalográfica e cinemateca

- **Data:** 2026-12-18
- **Status:** Aceita
- **Contexto:** O dono do projeto tem um style guide e telas no Google Stitch e pediu algo semelhante, sem cópia literal e sem aparência de tela gerada por IA.
- **Decisão:** Manter do Stitch a paleta (papel, bordô, verde, ouro velho) e as fontes Libre Caslon Text e Literata. O elemento central é a estante: cada item é uma lombada, com livros em tecido e filmes com perfuração de película, separados por ano de término. A lombada escolhida abre a ficha. Tema escuro em verde de biblioteca. Fontes servidas pelo próprio site (`@fontsource`).
- **Motivos:** Liga o site à biblioteca 3D do login e mostra o acervo como objeto, não como lista de cartões. Fontes locais evitam chamadas ao Google.
- **Alternativas rejeitadas:** Copiar as telas do Stitch; Courier em caixa alta no menu, nos botões e nos rótulos; etiquetas LIVRO/FILME; Schibsted Grotesk como fonte da interface.
- **Consequências:** As telas de entrar e cadastro (etapa 4) mantêm o protótipo 3D, e as fontes do formulário serão alinhadas a esta decisão. Com acervo grande, a estante rola para o lado.

### DEC-023 — Privilégios mínimos e testes do banco em memória

- **Data:** 2026-12-19
- **Status:** Aceita
- **Contexto:** A segurança do projeto depende do banco (DEC-001), e os privilégios padrão do Supabase podem ser amplos.
- **Decisão:** Cada migração zera os acessos de `anon` e `authenticated` e libera só o necessário. Em `profiles`, só `username` pode ser alterado. `items.cover_url` só aceita `https`. As migrações são testadas com PGlite (Postgres em memória) no CI, com dois usuários e um visitante.
- **Motivos:** Duas barreiras (privilégio e RLS) em vez de uma. O teste não precisa de Docker nem toca no banco real.
- **Alternativas rejeitadas:** Testar só à mão no SQL Editor; pgTAP com o Supabase local, que exige Docker.
- **Consequências:** Tabela ou view nova precisa de `grant` explícito para aparecer na API. O PGlite simula só uma parte do Supabase, então o banco real ainda precisa de uma conferência após aplicar as migrações.

### DEC-024 — Livro do login refeito e telas de auth com a identidade do site

- **Data:** 2026-12-19
- **Status:** Aceita (altera parte da DEC-016)
- **Contexto:** No protótipo, o livro abria como dois blocos rígidos, a lombada ficava em pé entre as páginas e as folhas trocavam de conteúdo. O dono do projeto pediu a melhor animação possível.
- **Decisão:** Refazer o livro com geometria calculada: a lombada deita conforme as folhas passam, cada pilha engrossa ou afina e cada folha curva sem esticar. A câmera começa perto e recua. Os shaders são compilados em paralelo antes do primeiro quadro. O formulário usa a ficha e as fontes da DEC-022. A dedicatória escondida traz só o primeiro nome.
- **Motivos:** O defeito estava no modelo do livro, não nos tempos. A compilação em paralelo evita travar o formulário. O nome completo não deve ficar em código que pode ser público.
- **Alternativas rejeitadas:** Ajustar só os tempos do protótipo; modelo pronto em glTF, mais pesado e sem controle por folha; vídeo, sem interação.
- **Consequências:** A cena não é mais igual ao protótipo. "Manter conectado", "Esqueci a senha" e o aviso de nome disponível só aparecem quando funcionarem (etapa 5). Até lá, `/entrar` e `/cadastro` validam os campos, mas não enviam nada.

### DEC-025 — Cadastro sem confirmação por e-mail, com e-mail único

- **Data:** 2026-12-19
- **Status:** Aceita (substitui a DEC-015). A redefinição de senha veio depois, na DEC-036; o cadastro continua sem confirmação.
- **Contexto:** Sem SMTP próprio, o Supabase quase não envia e-mails. O dono do projeto quer cadastro sem confirmação, mas com a verificação de e-mails já existentes.
- **Decisão:** Desligar a confirmação no Supabase. Quem se cadastra entra na hora. O e-mail vai em minúsculas e sem espaços, e o Supabase Auth recusa o que já tem conta; a tela marca o campo e oferece entrar. O formulário exige domínio completo. Senha de 8 a 72 caracteres.
- **Motivos:** Cadastro simples para o grupo. A garantia de e-mail único fica no servidor, não na tela.
- **Alternativas rejeitadas:** SMTP agora, por exigir mais um serviço; consulta pública de e-mail antes do envio, que deixaria testar endereços sem tentar o cadastro.
- **Consequências:** Ninguém prova que é dono do e-mail: dá para usar um endereço que não existe ou de outra pessoa. O aviso de e-mail repetido revela que ele tem conta. Quem esquecer a senha depende do dono do projeto até haver SMTP.

### DEC-026 — Sessão no navegador e proteção das rotas

- **Data:** 2026-12-19
- **Status:** Aceita
- **Contexto:** O login precisa de "Manter conectado", e as páginas do acervo só podem abrir para quem entrou.
- **Decisão:** Marcado (padrão), a sessão fica no `localStorage`; desmarcado, no `sessionStorage`, e termina ao fechar a aba. `authGuard` leva o visitante a `/entrar` e guarda a página pedida em `?voltar=`, que só aceita caminhos do próprio site. `guestGuard` tira das telas de auth quem já entrou. "Sair" encerra só o aparelho em uso. Token vindo na URL é ignorado. O limite de aviso do pacote inicial sobe de 500 kB para 600 kB.
- **Motivos:** Comportamento conhecido pelas pessoas, sem servidor próprio. O cliente do Supabase é necessário já na primeira tela.
- **Alternativas rejeitadas:** Cookie `HttpOnly`, que exigiria um servidor; sair de todos os aparelhos de uma vez.
- **Consequências:** As guardas são conveniência da tela; quem protege os dados é o RLS. Cada aba sem "Manter conectado" tem a própria sessão. O pacote inicial tem cerca de 126 kB transferidos.

### DEC-027 — Busca: funções próprias, fontes e ambiente local

- **Data:** 2026-12-20
- **Status:** Aceita, alterada em parte pela DEC-042 (busca de filmes por gênero)
- **Contexto:** O TMDB e o Google Books exigem chave, que não pode ir para o navegador. A busca do TMDB não traz o diretor, e a Open Library funciona sem chave.
- **Decisão:** Duas funções em `/api/search`, com resposta em formato único. A de filmes completa diretor e gêneros no servidor; a rota `/api/films/:id` deixa de existir. A de livros usa o Google Books e passa para a Open Library se ele falhar, vier vazio ou estiver sem chave. A busca fica na URL da tela. No computador, `npm start` sobe um servidor simples de `/api` junto com o Angular e lê as chaves do `.env.local`. Nova dependência de desenvolvimento: `@types/node`.
- **Motivos:** Uma chamada do navegador por busca, com cache de um dia na Vercel. O Node 24 roda TypeScript direto, sem ferramenta extra.
- **Alternativas rejeitadas:** `vercel dev`, que exige login e projeto vinculado; pedir os detalhes de cada filme pelo navegador, com até 20 chamadas por busca; exigir login em `/api`, que impediria o cache compartilhado.
- **Consequências:** Cada busca nova de filmes faz até 21 chamadas ao TMDB. As rotas são públicas: alguém de fora pode gastar a cota, mas não vê as chaves. Livros da Open Library vêm sem gênero, porque os assuntos dela são livres demais.

### DEC-028 — Faixas na tela de busca antes de buscar

- **Data:** 2026-12-21
- **Status:** Aceita, alterada em parte pela DEC-041 (quatro listas de livros, escolha da edição e cache) e pela DEC-042 (faixas de filmes por gênero)
- **Contexto:** Com o campo vazio, a tela de busca não mostrava nada. O Google Books não tem lista de mais procurados, e a da Open Library é quase toda em inglês.
- **Decisão:** Cada aba mostra uma faixa. Em Filmes, os 14 filmes mais vistos da semana no TMDB, com diretor. Em Livros, 14 clássicos da literatura brasileira de uma lista fixa em `api/_lib/classics.ts`, procurados só no Google Books, sem recorrer à Open Library. A capa e o código vêm do Google; título, autor e ano da primeira edição vêm da lista. Livro não achado fica de fora. Rotas novas: `/api/featured/films` e `/api/featured/books`, com cache de um dia como a busca. Sem a chave do Google Books, a faixa de livros mostra um aviso.
- **Motivos:** Dá o que olhar antes da primeira busca e combina com o público do grupo. Guardar só o código do Google mantém um formato único para a etapa 7.
- **Alternativas rejeitadas:** Lista de mais procurados da Open Library, com livros quase todos em inglês; capas da Open Library para os clássicos sem capa no Google, porque a escolha foi usar só o Google Books.
- **Consequências:** Cada carga da faixa faz até 15 chamadas ao TMDB e 14 ao Google Books, uma vez por dia na Vercel; no computador, toda vez. A lista do TMDB pode trazer itens que não são filmes comuns, como a gravação de uma pré-estreia. Na etapa 7, as capas das faixas passam a ser clicáveis como os resultados, e pode entrar a faixa "Adicionados recentemente pelos amigos".

### DEC-029 — Acervo: ficha única, estado no serviço e nota como controle deslizante

- **Data:** 2026-12-21
- **Status:** Aceita
- **Contexto:** A etapa 7 liga a busca e a tela "Meu acervo" ao Supabase. Adicionar e editar pedem os mesmos campos, e as duas telas precisam saber o que já está no acervo.
- **Decisão:**
  - Uma só ficha, `EntryDialogComponent`, num `<dialog>` nativo aberto com `showModal()`, para adicionar (pela busca) e editar (pela busca ou pela ficha do acervo). Remover pede um segundo clique em "Confirmar remoção".
  - `CollectionService` guarda o acervo de quem entrou num `resource` ligado ao usuário. Depois de adicionar, editar ou remover, atualiza a lista com a linha que o Supabase devolve, sem recarregar tudo.
  - O número da ficha segue a ordem de inclusão; remover um item renumera os seguintes.
  - Campo de nota próprio (`RatingInputComponent`) com `role="slider"`: setas andam meia estrela, Home e End vão a 0 e 5, Delete tira a nota; clicar na metade esquerda de uma estrela dá meia. Implementa `ControlValueAccessor`.
  - A situação muda de nome pelo tipo ("Quero ler"/"Quero ver", "Lendo"/"Vendo", "Lido"/"Visto"); sem tipo definido, "Quero ler ou ver" etc.
  - Data de término não pode ser depois de hoje.
  - Na faixa de clássicos (DEC-028), só vale o resultado do Google cujo título contém o título procurado: antes, "O Ateneu" vinha com a capa de outro livro.
  - Não há `.env.example`, por escolha do dono do projeto; o README e a seção 6 do `CLAUDE.md` dão os dois nomes de variável.
- **Motivos:** O `<dialog>` nativo já prende o foco, fecha com Esc e escurece o fundo, sem biblioteca. Um serviço único deixa a busca e o acervo sempre de acordo. `slider` é o papel de acessibilidade que melhor descreve uma escala de 0 a 5.
- **Alternativas rejeitadas:** Página própria para a ficha (perderia a busca de vista); grupo de 11 botões de opção para a nota (lento no teclado); recarregar o acervo inteiro depois de cada mudança.
- **Consequências:** O jsdom não tem `showModal`, então os testes usam `src/testing/dialog.ts`. O acervo de exemplo saiu da tela e virou dado de teste em `src/testing/entries.ts`. Na etapa 8, a ficha do acervo de outra pessoa usa `editable` falso.

### DEC-030 — Gênero dos livros e filmes na ficha

- **Data:** 2026-12-21
- **Status:** Aceita
- **Contexto:** Os gêneros já eram gravados em `items.genres`, mas não apareciam. O TMDB devolve gêneros em português. O Google Books devolve só a categoria principal, em inglês e genérica ("Fiction"), às vezes com valores que não são gênero ("England"). A Open Library não tem gênero confiável (DEC-027).
- **Decisão:** A API traduz as categorias do Google pela lista de categorias principais do Google Books (BISAC), em `api/_lib/book-genres.ts`, e descarta o resto. A ficha do acervo e a ficha de adicionar mostram até três gêneros numa frase, sem etiquetas (DEC-022).
- **Motivos:** É a informação que as APIs oferecem, sem custo extra. Traduzir no servidor deixa o banco já em português.
- **Alternativas rejeitadas:** Mostrar a categoria em inglês; usar os assuntos da Open Library, livres demais; inventar gêneros mais finos ("Romance", "Realismo") que nenhuma API fornece.
- **Consequências:** A maioria dos romances aparece só como "Ficção". Itens gravados antes desta mudança mantêm a categoria em inglês, porque o RLS não deixa atualizar `items`; se houver algum, uma migração pode traduzi-los.

### DEC-031 — Amigos: lista com prateleira e acervo alheio na mesma tela

- **Data:** 2026-12-21
- **Status:** Substituída em parte por DEC-032 (a lista mostra só os amigos, sem quem entrou)
- **Contexto:** A etapa 8 pede a lista de usuários e a página `/u/:username`, só para ler quando a pessoa não é a dona.
- **Decisão:**
  - `/amigos` mostra cada pessoa numa linha: nome, "3 livros e 2 filmes no acervo.", "Desde novembro de 2026" e uma prateleira pequena com as lombadas dos 6 últimos itens, nas cores de `bindingFor`. Quem entrou vem primeiro, marcado "(você)", e o link leva a `/acervo`.
  - `UsersService.list()` faz três consultas em paralelo: `profiles`, a view `user_stats` e os 400 itens mais recentes de `collection_entries` (para as prateleiras).
  - `/u/:username` reaproveita `CollectionPageComponent`, que recebe `username` pela rota (`withComponentInputBinding`). Sem o nome, ou com o próprio, a tela é o acervo editável; com outro nome, lê o acervo por `CollectionService.entriesOf` e esconde o botão "Editar". Nome inexistente mostra "Ninguém usa o nome … no AcervoBox.".
  - No menu, "Amigos" fica marcado também em `/u/…`.
- **Motivos:** Uma só tela de acervo mantém estante, filtros e ficha iguais para todos. A prateleira mostra de relance o que cada um anda guardando, sem números grandes nem cartões.
- **Alternativas rejeitadas:** Uma tela própria para o perfil alheio (duplicaria filtros e ficha); contar os itens no navegador baixando o acervo inteiro de todos; mostrar o e-mail na lista.
- **Consequências:** Com mais de 400 itens somados, as prateleiras de quem guardou há mais tempo podem sair vazias; os totais continuam certos, porque vêm de `user_stats`. Ninguém edita o acervo alheio pela UI, e o RLS (DEC-023) continua sendo a garantia. As estatísticas da etapa 9 entram nessa mesma página.

### DEC-032 — Amizade confirmada por quem adiciona, e acervo só para amigos

- **Data:** 2026-12-21
- **Status:** Aceita
- **Contexto:** O dono do projeto pediu que a lista de amigos mostre só quem foi adicionado, que a pessoa seja encontrada pelo nome de usuário e que o acervo só fique visível depois da amizade. O próprio nome não faz sentido na lista.
- **Decisão:**
  - Tabela `friendships (user_id, friend_id)`, migração `0006_friendships.sql`. Quem adiciona confirma sozinho (dois cliques: "Adicionar" e "Confirmar"), sem aprovação da outra pessoa. Uma linha vale para os dois lados; um índice único em `least/greatest` impede o par repetido ou invertido.
  - RLS de `friendships`: cada um lê e desfaz as amizades de que faz parte; só cria em nome próprio; ninguém atualiza.
  - A leitura de `collection_entries` passa de "todos os logados" para "o dono e os amigos". As views de estatística seguem a mesma regra porque usam `security_invoker`. `profiles` e `items` continuam lidos por todos os logados, para a busca por nome funcionar.
  - `/amigos`: formulário "Adicionar amigo" que procura por parte do nome (`ilike`, com `_` tratado como caractere), sem mostrar quem entrou, e a lista "Seus amigos", também sem quem entrou.
  - `/u/:username` de quem não é amigo mostra "Você e … ainda não são amigos." com o botão "Adicionar aos amigos". No acervo de um amigo há "Desfazer amizade", também com confirmação.
  - Botão de dois cliques reutilizável: `ConfirmButtonComponent`.
- **Motivos:** A privacidade fica no banco, não só na tela. Confirmar sozinho é o mais simples para um grupo pequeno, que já se conhece.
- **Alternativas rejeitadas:** Pedido que a outra pessoa precisa aceitar (escolha do dono do projeto); seguir sem reciprocidade; esconder também os nomes de usuário, o que impediria a busca.
- **Consequências:** Qualquer pessoa logada pode adicionar outra e passar a ver o acervo dela sem aprovação; a outra pode desfazer a amizade a qualquer momento. Os nomes de usuário continuam visíveis para todos os logados. É preciso rodar `npm run db:push` e gerar de novo o `database.types.ts` (a tabela já foi escrita nele no mesmo formato do gerador).

### DEC-033 — Estatísticas no fim do acervo, com gráficos sem biblioteca

- **Data:** 2026-12-22
- **Status:** Aceita
- **Contexto:** A etapa 9 pedia totais, médias, itens terminados por ano e distribuição de notas, e deixava pendente a escolha da biblioteca de gráficos.
- **Decisão:**
  - Os números aparecem na seção "Em números", no fim de `/acervo` e de `/u/:username` (só para amigos, como o acervo). Não há rota nova.
  - `StatsService` (`core/stats`) lê as três views da 0005 filtrando pela pessoa; `buildStats` junta tudo, preenche os anos sem nada e as 11 notas de 0 a 5.
  - Gráficos feitos com HTML e CSS, sem dependência: colunas empilhadas por ano (livros em `--wine`, filmes em `--brass`, até os últimos 8 anos) e barras por nota numa `<table>`. O gráfico de anos tem uma tabela só para leitor de tela.
  - No próprio acervo, os números são lidos de novo depois de adicionar, editar ou remover.
- **Motivos:** Dois gráficos simples não justificam uma biblioteca de dezenas de kB; o CSS segue os tokens e os dois temas sem configuração extra. Ler as views mantém a conta igual à do banco e sob o mesmo RLS.
- **Alternativas rejeitadas:** Chart.js, ECharts ou ngx-charts (peso e visual genérico); calcular tudo no navegador a partir do acervo (duplicaria a regra das views); rota própria de estatísticas.
- **Consequências:** Cada abertura de acervo faz três consultas pequenas a mais. Gráficos mais complexos no futuro podem pedir rever esta decisão.

### DEC-034 — Formato do CSV exportado

- **Data:** 2026-12-22
- **Status:** Aceita
- **Contexto:** A etapa 10 pedia exportar o próprio acervo em CSV, gerado no navegador, com as colunas da seção 3.6 do `CLAUDE.md`, separador `;` e UTF-8 com BOM. Faltava definir como cada valor é escrito.
- **Decisão:**
  - Botão "Exportar CSV" no cabeçalho de `/acervo`, só no próprio acervo. Exporta o acervo inteiro, sem os filtros da tela, na ordem do número da ficha.
  - Valores pensados para abrir no Excel em português: tipo "Livro" ou "Filme"; situação pelo nome da tela ("Lido", "Quero ver"); datas em dia/mês/ano; nota com vírgula ("4,5"); autores ou diretores separados por vírgula; campo vazio quando não foi preenchido.
  - Linhas com CRLF; aspas em volta de texto com `;`, aspas ou quebra de linha, e aspas internas dobradas.
  - Texto que começa com `=`, `+`, `-` ou `@` ganha um apóstrofo na frente, para a planilha não executar fórmula.
  - Nome do arquivo: `acervobox-<usuário>-<aaaa-mm-dd>.csv`.
  - `CollectionEntry` passou a ter `addedAt` (o `created_at` da entrada), para a coluna `adicionado_em`.
- **Motivos:** Quem baixa vai abrir numa planilha, não importar num sistema; textos e números no formato brasileiro evitam conversão manual. A proteção contra fórmula vale porque títulos e opiniões são texto livre.
- **Alternativas rejeitadas:** Códigos do banco (`concluido`) e datas ISO, mais fáceis para máquina e piores para pessoas; exportar só o que está filtrado na tela; biblioteca de CSV (o formato é pequeno e está testado).
- **Consequências:** Quem reimportar o arquivo em outro sistema precisa tratar a vírgula decimal e as datas em dia/mês/ano. O apóstrofo aparece no começo dos textos protegidos.

### DEC-035 — Ping do Supabase duas vezes por semana

- **Data:** 2026-12-23
- **Status:** Aceita
- **Contexto:** O plano gratuito do Supabase pausa o projeto depois de 7 dias sem uso. Num grupo pequeno, uma semana sem ninguém entrar é comum.
- **Decisão:** Workflow `.github/workflows/supabase-ping.yml`, toda segunda e quinta às 12h UTC (9h em Brasília), e também sob demanda. Ele chama a função `username_available` com a chave publishable, que é pública e já está no `environment.ts`, então não há segredo para configurar no GitHub.
- **Motivos:** É a consulta mais leve que o visitante pode fazer: lê um índice e não grava nada. Duas vezes por semana deixa folga se uma execução falhar ou atrasar; uma vez por semana ficaria no limite dos 7 dias.
- **Alternativas rejeitadas:** Ler uma tabela (o visitante não lê nenhuma, por causa do RLS); usar a chave secreta num segredo do GitHub, que daria mais poder do que o ping precisa; serviço externo de cron.
- **Consequências:** O GitHub só agenda workflows da branch padrão do repositório, hoje a `develop`. Como o repositório é privado (DEC-038), o GitHub não desativa o agendamento por falta de atividade, e o gasto de minutos é de segundos por mês.

### DEC-036 — Redefinição de senha pelo e-mail, com SMTP do Brevo

- **Data:** 2026-12-23
- **Status:** Aceita, com o provedor de SMTP substituído pela DEC-039 (o resto continua valendo)
- **Contexto:** A DEC-025 deixou a troca de senha esquecida nas mãos do dono do projeto até haver SMTP. No lançamento, o dono escolheu o Brevo como serviço de e-mail.
- **Decisão:**
  - SMTP do Brevo (plano gratuito, 300 e-mails por dia) configurado no painel do Supabase, com um remetente verificado no Brevo.
  - Link "Esqueci a senha" no login. Em `/esqueci-senha`, a pessoa escreve o e-mail (antes da DEC-044, também servia o nome de usuário), e a tela sempre responde a mesma coisa, exista ou não a conta.
  - O modelo de e-mail "Reset Password" do Supabase aponta para `{{ .SiteURL }}/redefinir-senha?token_hash={{ .TokenHash }}&type=recovery`. Em `/redefinir-senha`, o código só é trocado por uma sessão quando a pessoa envia a senha nova (`verifyOtp` e depois `updateUser`), e ela já entra no acervo. A sessão fica só na aba, como sem "Manter conectado".
  - A senha nova segue as regras do cadastro (8 a 72 caracteres), e a tela avisa se ela é igual à atual ou fácil demais.
  - A rota `/redefinir-senha` abre também para quem já está conectado; as demais telas de conta continuam com a guarda de visitante.
- **Motivos:** O Brevo envia sem domínio próprio e sem usar a conta pessoal de Gmail como servidor. Com o `token_hash` na página do site, um leitor de e-mail que visita os links antes da pessoa não gasta o código, o que acontece com o link padrão do Supabase. A mesma resposta para qualquer conta evita usar a tela para descobrir quem está cadastrado.
- **Alternativas rejeitadas:** Gmail com senha de app (expõe a conta pessoal como servidor de envio); manter a troca manual pelo painel; o link padrão `{{ .ConfirmationURL }}` com a sessão lida da URL.
- **Consequências:** Sem domínio próprio, o e-mail pode cair no spam, e a tela avisa para olhar lá. A Site URL do Supabase precisa ser o endereço da Vercel, senão o link aponta para outro lugar. O limite de envios do Supabase com SMTP próprio continua valendo (30 por hora, ajustável no painel), e o Supabase recusa um segundo pedido para o mesmo e-mail em menos de um minuto.

### DEC-037 — Cabeçalhos de segurança e cache na Vercel

- **Data:** 2026-12-23
- **Status:** Aceita
- **Contexto:** A revisão de segurança do lançamento pediu limitar de onde a página carrega scripts e dados.
- **Decisão:**
  - `vercel.json` envia Content-Security-Policy: scripts só do próprio site mais o script do tema do `index.html`, liberado pelo hash; conexões só com o próprio site e com o Supabase do projeto; imagens de qualquer endereço HTTPS (as capas vêm de várias origens e redirecionamentos); a página não abre dentro de outro site.
  - Também `X-Content-Type-Options`, `Referrer-Policy` e `Permissions-Policy`, e cache de um ano para JS, CSS e fontes, que têm hash no nome.
  - O build de produção não embute o CSS crítico (`inlineCritical: false`), porque o Angular o ativa com um script embutido que o CSP barraria.
  - `npm run test:site` (também no CI) confere que o hash do CSP bate com o script do `index.html` e que o Supabase do CSP é o do `environment.ts`.
- **Motivos:** Sem `unsafe-inline` nos scripts, um texto injetado na página não roda. O CSS do site tem 7 kB, então carregá-lo antes da primeira pintura quase não pesa.
- **Alternativas rejeitadas:** `unsafe-inline` nos scripts; nonce, que pede servidor gerando cada página; lista fechada de domínios de capa, que quebraria a cada redirecionamento novo.
- **Consequências:** Mudou o script do tema, muda o hash no `vercel.json` (o teste avisa). Trocou o projeto do Supabase, muda o `connect-src`. Os estilos continuam com `unsafe-inline`, que o Angular usa nos componentes.

### DEC-038 — Repositório privado

- **Data:** 2026-12-23
- **Status:** Aceita
- **Contexto:** Estava pendente se o repositório no GitHub seria público ou privado.
- **Decisão:** Repositório privado. O README é curto, voltado a rodar e publicar o projeto.
- **Motivos:** Escolha do dono do projeto.
- **Alternativas rejeitadas:** Repositório público como vitrine de portfólio.
- **Consequências:** O CI e o ping gastam minutos da cota do GitHub para repositórios privados, bem abaixo do limite gratuito. A Vercel precisa de acesso ao repositório privado ao conectar.

### DEC-039 — SMTP do Gmail em vez do Brevo

- **Data:** 2026-12-23
- **Status:** Aceita
- **Contexto:** Antes de configurar o Brevo, o dono do projeto mudou de ideia e vai criar uma conta do Gmail só para o AcervoBox. Esta decisão substitui o provedor de SMTP da DEC-036; a tela, o modelo de e-mail com `token_hash` e as regras da senha nova continuam iguais.
- **Decisão:** O Supabase envia pelo `smtp.gmail.com`, porta 587, com o endereço da conta nova como usuário e remetente e uma senha de app como senha. A conta tem a verificação em duas etapas ligada, que o Google exige para criar a senha de app. A senha de app fica só no painel do Supabase.
- **Motivos:** É uma conta separada, então a objeção da DEC-036 (usar o Gmail pessoal como servidor) não vale mais. Não pede cadastro em outro serviço nem verificação de remetente, e o Gmail assina os e-mails do próprio domínio, o que ajuda a chegarem na caixa de entrada.
- **Alternativas rejeitadas:** Brevo, por ser mais um serviço para manter; a conta pessoal do Gmail.
- **Consequências:** O limite do Gmail é de cerca de 500 destinatários por dia, muito acima do uso esperado; o limite do Supabase (30 por hora) e o intervalo de um minuto por e-mail continuam. O remetente é sempre o endereço do Gmail. Trocar a senha normal da conta apaga a senha de app, e o envio para até criar outra e atualizar o painel. Nada muda no código.

### DEC-040 — Foto da cena 3D enquanto ela carrega

- **Data:** 2026-12-23
- **Status:** Aceita
- **Contexto:** Ao abrir as telas de entrar e de cadastro, ficava cerca de um segundo de fundo marrom liso, enquanto a biblioteca 3D baixava o código e preparava os shaders e as texturas, e só depois a cena aparecia esmaecendo.
- **Decisão:**
  - O fundo da cena mostra uma foto do primeiro quadro dela, uma para cada tema, e a cena viva entra por cima em 0,4 s. As fotos ficam em `public/assets/cena/`: `entrar-claro.webp` e `entrar-escuro.webp` (3000 x 1000) para telas largas, e as versões `-celular` (faixa de 719 x 380, em densidade 2) para telas estreitas.
  - Na tela larga, a foto acompanha a altura da tela e é posicionada pela mesma conta da câmera (campo de visão vertical fixo e centro no meio da área ao lado do formulário), então coincide com a cena em qualquer tamanho de janela. No celular, ela cobre a faixa da cena.
  - A cor de fundo, para o instante antes da foto chegar, é a do céu da cena em cada tema.
  - O código da cena começa a baixar assim que a tela é criada, sem esperar o primeiro quadro.
  - As fotos foram tiradas da própria cena, no Edge sem janela, com o relógio da animação parado no quadro 0 e o formulário escondido.
- **Motivos:** A espera vem da compilação dos shaders, que não dá para eliminar. Com a foto do mesmo quadro, quem abre a página já vê a biblioteca, e a troca pela cena viva quase não se percebe. Sem WebGL, a foto fica como fundo.
- **Alternativas rejeitadas:** Só trocar a cor de fundo (continuava um bloco liso, e no tema claro passava de bege para a madeira escura); tirar o esmaecimento (aparecia a tela vazia do canvas); mostrar a cena antes de compilar (a página travaria por segundos no primeiro quadro).
- **Consequências:** Mais 370 kB nas imagens, das quais cada visita baixa só a do seu tema e tamanho (de 33 a 175 kB). Se o primeiro quadro mudar (câmera, cores, objetos, ou a largura de 460 px do formulário), as fotos precisam ser tiradas de novo; senão a troca mostra a cena "pulando". Em tablets entre 720 e 959 px a câmera usa outro ponto de vista, e a troca fica um pouco visível.

### DEC-041 — Quatro faixas de livros, com listas fixas e carregamento sob demanda

- **Data:** 2026-12-23
- **Status:** Aceita. Altera em parte a DEC-028. Alterada em parte pela DEC-043 (faixas por gênero e aviso de chave).
- **Contexto:** A aba Livros tinha uma faixa só, de clássicos brasileiros. O dono do projeto pediu mais três, com títulos escolhidos por ele. A escolha da edição preferia qualquer uma com capa, então "Duna" podia trazer "Messias de Duna".
- **Decisão:**
  - Quatro listas fixas em `api/_lib/book-lists.ts` (antes `classics.ts`): `brasil`, `mundo`, `fantasia` e `cinema`, pedidas por `/api/featured/books?lista=`. Título, autor e ano vêm da lista; capa e código, do Google.
  - A edição é escolhida pelo título: igual, igual com subtítulo e, por último, o que só contém o procurado. A capa desempata dentro de cada grupo. Edições em outra língua ficam de fora, porque o `langRestrict` do Google as deixa passar.
  - O campo opcional `search` da lista troca o título ou o autor procurado, ou soma palavras como a editora, sem mudar o que a tela mostra. Os `search` de hoje foram conferidos no Google em 2026-12-23.
  - Trocas por reservas do pedido, só em `fantasia`: "Duna", "O Feiticeiro de Terramar" e "Kindred" saíram, porque o Google não tem capa do romance em português, e entraram "A Guerra dos Mundos", "O Leão, a Feiticeira e o Guarda-Roupa" e "O Último Desejo".
  - Cache de 7 dias, ou de 5 minutos quando algum pedido ao Google falha. Livro que o Google não tem não conta como falha.
  - Na tela, a primeira faixa carrega ao abrir e as outras com `@defer (on viewport)`, 600 px antes de aparecer. Prateleiras vazias do mesmo tamanho guardam o lugar. Cada faixa trata o próprio erro; a falta da chave vira um aviso só, no lugar das quatro.
- **Motivos:** Listas fixas dão controle do que aparece e podem ficar guardadas por muito tempo. Carregar sob demanda evita de 30 a 45 consultas para quem abre a tela e já busca. A folga de 600 px dá tempo de a faixa carregar para quem anda com Tab; com 400 px, o foco pulava faixas.
- **Alternativas rejeitadas:** Uma rota por lista; pedir as quatro de uma vez; guardar os códigos do Google na lista, que dispensaria a procura, mas quebraria quando uma edição saísse do catálogo; "Duna" sem capa.
- **Consequências:** Cada lista gasta de 14 a 15 consultas ao Google, 59 as quatro, de uma cota padrão de 1.000 por dia. Na Vercel isso acontece perto de uma vez por semana em cada região; no computador não há cache, e cada abertura da tela gasta de novo. O Google varia o que devolve, então uma capa pode mudar ou sumir com o tempo: o ajuste é no `search`. Alguns clássicos brasileiros passaram a usar outra edição (como "Os Sertões", "Grande Sertão: Veredas" e "O Ateneu", que vinha com a capa de outro livro), e quem já os tinha adicionado pela faixa pode vê-los de novo como "Adicionar".

### DEC-042 — Filmes por gênero: filtro na busca e faixas

- **Data:** 2026-12-23
- **Status:** Aceita. Altera em parte a DEC-027 e a DEC-028. Alterada em parte pela DEC-043 (livros também têm faixas por gênero).
- **Contexto:** A aba Filmes só buscava por texto e tinha uma faixa só. O dono do projeto pediu para achar filmes pelo gênero. A busca por texto do TMDB (`/3/search/movie`) não filtra por gênero.
- **Decisão:**
  - Os 19 gêneros de filme do TMDB ficam numa lista fixa, `src/app/shared/models/film-genres.ts`, usada pela tela e por `/api`. Os códigos foram conferidos no TMDB em 2026-12-23. Código fora da lista responde 400 na API e é ignorado na URL da tela (`genero=27`).
  - Só o gênero: `/3/discover/movie` por popularidade, com pelo menos 200 votos, ou 20 quando há ano.
  - Texto e gênero: a função lê até 5 páginas do TMDB de uma vez, filtra por `genre_ids`, tira repetidos e só então divide em páginas de 20. Diretor e gêneros são pedidos só para os filmes da página mostrada.
  - `hasMore` para na página 50, a última que a API aceita, em toda busca de filmes.
  - Faixas, abaixo de "Filmes mais vistos da semana": Ação, Comédia, Drama, Terror, Ficção científica e Animação, com 14 filmes cada, em `/api/featured/films?genre=`. Usam o componente e o carregamento sob demanda da DEC-041. "Ver mais" é um link para a busca do gênero.
  - Livros não ganham filtro de gênero: o TMDB não tem livros.
- **Motivos:** O corte de votos tira títulos quase desconhecidos; com ano há menos filmes, por isso o corte menor. Filtrar página por página deixaria páginas vazias no meio. Lista fixa evita uma consulta a mais, e esses gêneros quase não mudam.
- **Alternativas rejeitadas:** Buscar a lista de gêneros no TMDB a cada visita; filtrar por gênero no navegador; ler todas as páginas do texto, sem limite de chamadas.
- **Consequências:** Ao juntar texto e gênero, um filme além dos 100 primeiros resultados do texto não aparece, e cada página faz até 25 chamadas ao TMDB. Cada faixa faz 15, uma vez por dia na Vercel; no computador, toda vez que carrega. O mesmo filme pode aparecer em mais de uma faixa. Lançamentos com menos de 200 votos ficam fora das faixas de gênero, mas podem estar na da semana.

### DEC-043 — Livros por gênero, pela Open Library

- **Data:** 2026-12-23
- **Status:** Aceita. Altera em parte a DEC-041 e a DEC-042.
- **Contexto:** O dono do projeto quis nos livros o que os filmes têm: faixas por gênero com "Ver mais". O Google Books aceita busca por assunto, mas nos testes quase só trouxe livros em inglês, não ordena por popularidade, para perto de 200 livros e gasta a cota diária.
- **Decisão:**
  - Seis faixas abaixo das quatro listas fixas: Romance, Fantasia, Terror, Ficção científica, Policial e Biografia, em `/api/featured/books?genre=`. Cada uma mostra os 14 primeiros que têm capa.
  - "Ver mais" abre `/buscar?tipo=livro&genero=terror`, com a lista completa em páginas de 20 (`/api/search/books?genre=`).
  - A fonte é a Open Library: livros com edição em português, na ordem dos mais guardados pelos leitores dela (`sort=readinglog`). Um pedido por página, sem chave, com cache de um dia.
  - Os assuntos ficam em `api/_lib/open-library.ts` e foram comparados em 2026-12-23. Os mais específicos, como "horror tales", trouxeram bem menos livros de outro gênero que os curtos, como "horror".
  - O gênero não se junta a texto, título, autor nem ISBN: escrever algo na busca toma o lugar dele. A aba Livros não ganha campo de gênero nos filtros.
  - Sem a chave do Google Books, o aviso toma o lugar só das quatro listas fixas; as de gênero continuam.
- **Motivos:** Títulos conhecidos, quase todos em português e com capa, sem gastar cota. A lista de gêneros (`src/app/shared/models/book-genres.ts`) é da tela e de `/api`, como a dos filmes.
- **Alternativas rejeitadas:** Google Books por assunto, pelos motivos acima, ou com palavras em português para forçar o idioma, que trouxe livros pouco conhecidos; assuntos mais amplos para ter mais livros, que põem "Fahrenheit 451" em Terror e "Harry Potter" em Ficção científica.
- **Consequências:** A lista tem fim: de 81 livros em Terror a 279 em Romance, no dia do teste. Os assuntos são preenchidos por leitores, então ainda sobra livro no gênero errado, e alguns títulos vêm da edição de Portugal ("O Triunfo dos Porcos"). O código do livro é o da Open Library: quem o adicionou pelo Google Books não vê "No seu acervo" nessas faixas e pode adicioná-lo de novo. Os livros adicionados por elas ficam sem gênero na ficha (DEC-030).

### DEC-044 — Login só por e-mail

- **Data:** 2026-12-24
- **Status:** Aceita. Substitui a DEC-006 e altera em parte a DEC-036.
- **Contexto:** O login por nome usava a função `email_for_username`, que o visitante podia chamar. Com a chave publishable, que é pública, qualquer pessoa sem conta descobria o e-mail de quem tem um nome de usuário conhecido.
- **Decisão:**
  - A migração 0007 apaga a função. `username_available` continua pública, para o cadastro e o ping, porque só responde se o nome está livre.
  - `/entrar` e `/esqueci-senha` aceitam só e-mail, com a mesma regra do cadastro (`email-validators.ts`). Quem digita algo sem `@` em `/entrar` lê que a entrada agora é pelo e-mail.
  - O nome de usuário continua no cadastro, no perfil, em `/amigos` e em `/u/:username`.
- **Motivos:** Tirar só o campo da tela não bastava, porque a função continuaria aberta no banco. Sem ela, o e-mail de cada um deixa de ser consultável.
- **Alternativas rejeitadas:** Trocar o nome pelo e-mail numa função da Vercel com a chave secreta do Supabase, que manteria o login por nome, mas com mais código e mais um segredo para cuidar.
- **Consequências:** Quem entrava pelo nome precisa lembrar com qual e-mail se cadastrou. A versão nova do site deve ser publicada antes da migração: na ordem inversa, entrar pelo nome falha no site antigo até o deploy.
