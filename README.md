# AcervoBox

Site para um grupo de amigos registrar o acervo pessoal de livros e filmes, com notas, opiniões e estatísticas. Cada pessoa vê o próprio acervo e o dos amigos.

O plano do projeto está no [`CLAUDE.md`](./CLAUDE.md) e as decisões no [`DECISOES.md`](./DECISOES.md).

![Acervo de uma amiga: estante por ano, ficha do item e índice](docs/prints/acervo.png)

| Entrar                                                                 | Em números                                                                |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| ![Tela de entrar, com a biblioteca em 3D](docs/prints/entrar.png)      | ![Totais, terminados por ano e notas dadas](docs/prints/estatisticas.png) |
| **Amigos**                                                             | **Tema escuro**                                                           |
| ![Lista de amigos com a prateleira de cada um](docs/prints/amigos.png) | ![Acervo no tema escuro](docs/prints/escuro.png)                          |

<img src="docs/prints/celular.png" alt="Acervo no celular" width="260" />

## Stack

- **Angular 22**, com componentes standalone, signals e TypeScript estrito. Sem biblioteca de interface: os gráficos são feitos em HTML e CSS.
- **Three.js** só na cena das telas de entrar e de cadastro, carregado sob demanda.
- **Supabase**: Postgres, login e RLS. O acervo só é lido pelo dono e pelos amigos, e a regra fica no banco.
- **Vercel**: hospeda o site e as funções de `/api`, que guardam as chaves do TMDB e do Google Books.
- **TMDB** para filmes, **Google Books** para livros e **Open Library** como reserva e fonte de capas.
- **Gmail** (uma conta só do projeto) como SMTP do Supabase, para o e-mail de senha esquecida.
- Testes com Vitest e jsdom; migrações testadas em Postgres em memória (PGlite).

## Como rodar

Precisa do Node.js 24.

```bash
npm install
npm start
```

Antes, crie na pasta do projeto um arquivo `.env.local` com as chaves do TMDB e do Google Books:

```
TMDB_API_TOKEN=
GOOGLE_BOOKS_API_KEY=
```

O arquivo não vai para o Git. Sem elas, só a busca de livros funciona, pela Open Library.

Abra `http://localhost:4200`.

| Comando             | O que faz                       |
| ------------------- | ------------------------------- |
| `npm start`         | Site e `/api` no computador     |
| `npm run lint`      | Verifica o código               |
| `npm test`          | Testes unitários                |
| `npm run test:api`  | Testa as funções de `/api`      |
| `npm run test:db`   | Testa as migrações em memória   |
| `npm run test:site` | Confere o CSP do `vercel.json`  |
| `npm run db:push`   | Aplica as migrações no Supabase |
| `npm run build`     | Build de produção em `dist/`    |

## Como publicar

### Vercel

1. Importe o repositório na Vercel. As configurações de build já estão no `vercel.json`.
2. Em **Settings → Environment Variables**, crie `TMDB_API_TOKEN` e `GOOGLE_BOOKS_API_KEY`.
3. Publique e anote o endereço do site, por exemplo `https://acervobox.vercel.app`.

### Supabase

Em **Authentication**:

1. **Sign In / Providers → Email**: desligue _Confirm email_ e defina a senha mínima em 8 caracteres.
2. **URL Configuration**: _Site URL_ com o endereço da Vercel. Em _Redirect URLs_, o mesmo endereço e `http://localhost:4200`.
3. **Emails → SMTP Settings**: ligue o SMTP próprio com os dados do Gmail (veja abaixo).
4. **Emails → Templates → Reset Password**: troque o assunto e o corpo pelo modelo abaixo.

Depois de mudar as migrações, rode `npm run db:push` e gere os tipos de novo:

```bash
npx supabase gen types --remote --schema public > src/app/core/supabase/database.types.ts
```

### Gmail

Use uma conta do Gmail criada só para o AcervoBox, não a pessoal.

1. Na conta do Google, em **Segurança**, ative a **Verificação em duas etapas**. Sem ela, o Google não deixa criar a senha de app.
2. Em **Senhas de app** (`myaccount.google.com/apppasswords`), crie uma senha com o nome `Supabase`. O Google mostra 16 letras uma única vez; copie sem os espaços.
3. No Supabase, preencha: _Sender email_ com o endereço do Gmail, _Sender name_ `AcervoBox`, host `smtp.gmail.com`, porta `587`, _Username_ com o endereço do Gmail completo e _Password_ com a senha de app. A senha de app fica só no painel do Supabase.

O remetente precisa ser o próprio endereço do Gmail; com outro, o Google troca pelo da conta. Se a senha normal da conta for trocada, o Google apaga as senhas de app e é preciso criar outra.

Modelo do e-mail de senha esquecida. Assunto: `Crie uma senha nova no AcervoBox`.

```html
<h2>Senha nova no AcervoBox</h2>
<p>
  Alguém pediu para trocar a senha da sua conta. Se foi você, clique no link abaixo. Ele vale por
  uma hora e só funciona uma vez.
</p>
<p>
  <a href="{{ .SiteURL }}/redefinir-senha?token_hash={{ .TokenHash }}&type=recovery"
    >Criar senha nova</a
  >
</p>
<p>Se não foi você, ignore este e-mail: a senha continua a mesma.</p>
```

### Ping do Supabase

O plano gratuito pausa o projeto depois de 7 dias sem uso. O workflow `supabase-ping.yml` faz uma consulta leve toda segunda e quinta e não precisa de configuração. Para testar, abra **Actions → Ping do Supabase → Run workflow**.
