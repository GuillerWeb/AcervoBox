# AcervoBox

Site para um grupo de amigos registrar o acervo pessoal de livros e filmes, com notas, opiniões e estatísticas.

Em desenvolvimento. O plano está no [`CLAUDE.md`](./CLAUDE.md) e as decisões no [`DECISOES.md`](./DECISOES.md).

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

| Comando            | O que faz                       |
| ------------------ | ------------------------------- |
| `npm start`        | Site e `/api` no computador     |
| `npm run lint`     | Verifica o código               |
| `npm test`         | Testes unitários                |
| `npm run test:api` | Testa as funções de `/api`      |
| `npm run test:db`  | Testa as migrações em memória   |
| `npm run db:push`  | Aplica as migrações no Supabase |
| `npm run build`    | Build de produção em `dist/`    |
