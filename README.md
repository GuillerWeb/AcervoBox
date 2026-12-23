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

