import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { BOOK_LISTS } from '../../api/_lib/book-lists.js';
import { findGoogleBook } from '../../api/_lib/google-books.js';
import { GET as getFeaturedBooks } from '../../api/featured/books.js';
import { GET as getFeaturedFilms } from '../../api/featured/films.js';
import { GET as getBooks } from '../../api/search/books.js';
import { GET as getFilms } from '../../api/search/films.js';

type Reply = { status?: number; body?: unknown } | Error;

const OPEN_LIBRARY = {
  numFound: 45,
  docs: [
    {
      key: '/works/OL1W',
      title: 'The Little Prince',
      author_name: ['Antoine de Saint-Exupéry'],
      first_publish_year: 1943,
      cover_i: 1,
      editions: { docs: [{ title: 'O pequeno príncipe', cover_i: 2 }] },
    },
    { key: '/works/OL2W', title: 'Sem capa' },
  ],
};

let requests: URL[] = [];

/** Troca a rede por respostas prontas, escolhidas pelo começo do endereço. */
function reply(replies: Record<string, Reply>): void {
  mock.method(globalThis, 'fetch', async (url: URL) => {
    requests.push(url);
    const key = Object.keys(replies).find((start) => (url.host + url.pathname).startsWith(start));
    const found = key ? replies[key] : undefined;
    if (!found || found instanceof Error) throw found ?? new Error(`sem resposta para ${url}`);
    return Response.json(found.body ?? {}, { status: found.status ?? 200 });
  });
}

async function call(get: typeof getBooks, query: string) {
  const response = await get(new Request(`http://localhost/api?${query}`));
  return { status: response.status, headers: response.headers, body: await response.json() };
}

beforeEach(() => {
  requests = [];
  process.env['TMDB_API_TOKEN'] = 'token-secreto';
  process.env['GOOGLE_BOOKS_API_KEY'] = 'chave-secreta';
  mock.method(console, 'error', () => undefined);
});
afterEach(() => mock.restoreAll());

test('filmes: junta diretor e gêneros e monta a capa', async () => {
  reply({
    'api.themoviedb.org/3/search/movie': {
      body: {
        page: 1,
        total_pages: 2,
        results: [
          { id: 603, title: 'Matrix' },
          { id: 9, title: 'Sem detalhes', release_date: '', poster_path: null },
        ],
      },
    },
    'api.themoviedb.org/3/movie/603': {
      body: {
        id: 603,
        title: 'Matrix',
        original_title: 'The Matrix',
        release_date: '1999-03-31',
        poster_path: '/m.jpg',
        genres: [{ name: 'Ação' }],
        credits: {
          crew: [
            { job: 'Director', name: 'Lana Wachowski' },
            { job: 'Director', name: 'Lilly Wachowski' },
            { job: 'Writer', name: 'Outra pessoa' },
          ],
        },
      },
    },
    'api.themoviedb.org/3/movie/9': { status: 500 },
  });
  const { status, headers, body } = await call(getFilms, 'q=matrix&year=1999');
  assert.equal(status, 200);
  assert.match(headers.get('cache-control') ?? '', /s-maxage=86400/);
  assert.equal(body.hasMore, true);
  assert.deepEqual(body.results[0], {
    type: 'film',
    source: 'tmdb',
    externalId: '603',
    title: 'Matrix',
    originalTitle: 'The Matrix',
    creators: ['Lana Wachowski', 'Lilly Wachowski'],
    year: 1999,
    coverUrl: 'https://image.tmdb.org/t/p/w342/m.jpg',
    genres: ['Ação'],
  });
  assert.deepEqual([body.results[1].year, body.results[1].coverUrl], [null, null]);
  assert.equal(requests[0].searchParams.get('language'), 'pt-BR');
  assert.equal(requests[0].searchParams.get('primary_release_year'), '1999');
});

/** Uma página de filmes do TMDB, com códigos seguidos a partir de `first`. */
const filmPage = (first: number, genres: (id: number) => number[], total_pages = 1) => ({
  page: 1,
  total_pages,
  results: Array.from({ length: 20 }, (_, index) => ({
    id: first + index,
    title: `Filme ${first + index}`,
    genre_ids: genres(first + index),
  })),
});
const detailRequests = () => requests.filter((url) => /\/movie\/\d+$/.test(url.pathname));

test('filmes: só o gênero lista os populares dele, com ou sem ano', async () => {
  reply({
    'api.themoviedb.org/3/discover/movie': { body: filmPage(1, () => [27], 400) },
    'api.themoviedb.org/3/movie/': { status: 500 },
  });
  const { status, headers, body } = await call(getFilms, 'genre=27&page=2');
  assert.deepEqual([status, body.results.length, body.page, body.hasMore], [200, 20, 2, true]);
  assert.match(headers.get('cache-control') ?? '', /s-maxage=86400/);
  assert.deepEqual(Object.fromEntries(requests[0].searchParams), {
    with_genres: '27',
    sort_by: 'popularity.desc',
    'vote_count.gte': '200',
    language: 'pt-BR',
    page: '2',
    include_adult: 'false',
  });

  requests = [];
  await call(getFilms, 'genre=27&year=1999');
  assert.equal(requests[0].searchParams.get('primary_release_year'), '1999');
  assert.equal(requests[0].searchParams.get('vote_count.gte'), '20');
});

test('filmes: não oferece página além da última que a API aceita', async () => {
  reply({
    'api.themoviedb.org/3/discover/movie': { body: filmPage(1, () => [27], 400) },
    'api.themoviedb.org/3/search/movie': { body: filmPage(1, () => [27], 400) },
    'api.themoviedb.org/3/movie/': { status: 500 },
  });
  for (const query of ['genre=27', 'q=a']) {
    assert.equal((await call(getFilms, `${query}&page=49`)).body.hasMore, true);
    assert.equal((await call(getFilms, `${query}&page=50`)).body.hasMore, false);
  }
});

test('filmes: texto e gênero filtram antes de dividir em páginas', async () => {
  // Só os filmes pares são de terror: 50 nas cinco páginas lidas, de nove que existem.
  mock.method(globalThis, 'fetch', async (url: URL) => {
    requests.push(url);
    if (!url.pathname.endsWith('/search/movie')) return Response.json({}, { status: 500 });
    const page = Number(url.searchParams.get('page'));
    return Response.json(filmPage((page - 1) * 20 + 1, (id) => (id % 2 ? [18] : [27, 53]), 9));
  });
  const ids = async (page: number) => {
    requests = [];
    const { body } = await call(getFilms, `q=casa&genre=27&year=1999&page=${page}`);
    return {
      hasMore: body.hasMore,
      ids: body.results.map((film: Film) => Number(film.externalId)),
    };
  };
  interface Film {
    externalId: string;
  }
  const evens = Array.from({ length: 50 }, (_, index) => (index + 1) * 2);

  assert.deepEqual(await ids(1), { hasMore: true, ids: evens.slice(0, 20) });
  const searches = requests.filter((url) => url.pathname.endsWith('/search/movie'));
  assert.deepEqual(
    searches.map((url) => url.searchParams.get('page')),
    ['1', '2', '3', '4', '5'],
  );
  assert.ok(searches.every((url) => url.searchParams.get('primary_release_year') === '1999'));
  assert.equal(detailRequests().length, 20);
  assert.deepEqual(await ids(2), { hasMore: true, ids: evens.slice(20, 40) });
  assert.deepEqual(await ids(3), { hasMore: false, ids: evens.slice(40) });
  assert.equal(detailRequests().length, 10);
});

test('filmes: texto e gênero não repetem filme nem leem páginas que não existem', async () => {
  reply({
    'api.themoviedb.org/3/search/movie': { body: filmPage(1, () => [27], 2) },
    'api.themoviedb.org/3/movie/': { status: 500 },
  });
  const { body } = await call(getFilms, 'q=casa&genre=27');
  assert.deepEqual([body.results.length, body.hasMore], [20, false]);
  assert.equal(requests.length - detailRequests().length, 2);
});

test('filmes: recusa gênero desconhecido e busca sem texto nem gênero', async () => {
  reply({});
  for (const genre of ['1', 'terror', '027']) {
    for (const [get, query] of [
      [getFilms, `q=a&genre=${genre}`],
      [getFeaturedFilms, `genre=${genre}`],
    ] as const) {
      const { status, body } = await call(get, query);
      assert.deepEqual([status, body.error], [400, 'invalid-param']);
    }
  }
  const { status, body } = await call(getFilms, 'q=&genre=&year=1999');
  assert.deepEqual([status, body.error], [400, 'empty']);
  assert.equal(requests.length, 0);
});

test('filmes: avisa quando a chave falta ou é recusada', async () => {
  reply({ 'api.themoviedb.org': { status: 401 } });
  assert.deepEqual((await call(getFilms, 'q=a')).body, { error: 'missing-key' });
  delete process.env['TMDB_API_TOKEN'];
  const { status, headers, body } = await call(getFilms, 'q=a');
  assert.deepEqual([status, body.error], [503, 'missing-key']);
  assert.equal(headers.get('cache-control'), 'no-store');
});

test('livros: usa o Google, com filtros e capa em https', async () => {
  reply({
    'www.googleapis.com/books': {
      body: {
        totalItems: 1,
        items: [
          {
            id: 'g1',
            volumeInfo: {
              title: 'Dom Casmurro',
              authors: ['Machado de Assis'],
              publishedDate: '1899',
              categories: ['Fiction / Classics', 'Fiction', 'England', 'Poesia'],
              imageLinks: { thumbnail: 'http://books.google.com/c?id=g1&zoom=1&edge=curl' },
            },
          },
          {
            id: 'g2',
            volumeInfo: {
              title: 'Helena',
              industryIdentifiers: [{ type: 'ISBN_13', identifier: '9788535910663' }],
            },
          },
          { id: 'g3' },
        ],
      },
    },
  });
  const { body } = await call(getBooks, 'title=dom "casmurro"&author=machado&lang=pt');
  assert.equal(body.source, 'google_books');
  assert.deepEqual(
    body.results.map((book: { coverUrl: string }) => book.coverUrl),
    [
      'https://books.google.com/c?id=g1&zoom=1',
      'https://covers.openlibrary.org/b/isbn/9788535910663-M.jpg?default=false',
    ],
  );
  assert.deepEqual(body.results[0].genres, ['Ficção', 'Poesia']);
  const { searchParams } = requests[0];
  assert.equal(searchParams.get('q'), 'intitle:"dom  casmurro " inauthor:"machado"');
  assert.equal(searchParams.get('langRestrict'), 'pt');
});

test('livros: usa a Open Library se o Google falhar, vier vazio ou não tiver chave', async () => {
  const google = 'www.googleapis.com/books';
  for (const answer of [{ status: 429 }, new Error('sem rede'), { body: { totalItems: 0 } }]) {
    reply({ [google]: answer, 'openlibrary.org': { body: OPEN_LIBRARY } });
    const { status, body } = await call(getBooks, 'q=principe');
    assert.deepEqual([status, body.source, body.hasMore], [200, 'open_library', true]);
  }
  delete process.env['GOOGLE_BOOKS_API_KEY'];
  requests = [];
  const { body } = await call(getBooks, 'q=principe:(x)&lang=pt');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].searchParams.get('q'), 'principe x language:por');
  assert.deepEqual(body.results[0], {
    type: 'book',
    source: 'open_library',
    externalId: 'OL1W',
    title: 'O pequeno príncipe',
    originalTitle: 'The Little Prince',
    creators: ['Antoine de Saint-Exupéry'],
    year: 1943,
    coverUrl: 'https://covers.openlibrary.org/b/id/2-M.jpg',
    genres: [],
  });
  assert.equal(body.results[1].coverUrl, null);
});

test('livros: a segunda página continua na mesma fonte', async () => {
  reply({
    'www.googleapis.com/books': { status: 500 },
    'openlibrary.org': { body: OPEN_LIBRARY },
  });
  const pinned = await call(getBooks, 'q=a&page=2&source=open_library');
  assert.equal(pinned.body.source, 'open_library');
  assert.equal(requests[0].searchParams.get('offset'), '20');
  const google = await call(getBooks, 'q=a&page=2&source=google_books');
  assert.deepEqual([google.status, google.body.error], [502, 'upstream']);
});

test('recusa parâmetros inválidos sem consultar ninguém', async () => {
  reply({});
  const cases: [typeof getBooks, string, string][] = [
    [getFilms, 'q=+', 'empty'],
    [getBooks, 'lang=pt', 'empty'],
    [getFilms, `q=${'a'.repeat(101)}`, 'too-long'],
    [getFilms, 'q=a&year=99', 'invalid-year'],
    [getFilms, 'q=a&page=0', 'invalid-param'],
    [getFilms, 'q=a&lang=x', 'invalid-param'],
    [getBooks, 'isbn=123', 'invalid-isbn'],
  ];
  for (const [get, query, code] of cases) {
    const { status, body } = await call(get, query);
    assert.deepEqual([status, body.error], [400, code], query);
  }
  assert.equal(requests.length, 0);
});

test('não registra a chave quando a API externa falha', async () => {
  const log = mock.method(console, 'error', () => undefined);
  reply({ 'www.googleapis.com': { status: 403 }, 'openlibrary.org': { status: 500 } });
  const { status } = await call(getBooks, 'q=a');
  assert.equal(status, 502);
  assert.doesNotMatch(JSON.stringify(log.mock.calls.map((entry) => entry.arguments)), /secret/);
});

test('destaques: filmes da semana com diretor, só os primeiros', async () => {
  reply({
    'api.themoviedb.org/3/trending/movie/week': {
      body: { page: 1, total_pages: 9, results: Array.from({ length: 20 }, (_, id) => ({ id })) },
    },
    'api.themoviedb.org/3/movie/': { body: { id: 1, title: 'Filme', release_date: '2026-11-01' } },
  });
  const { status, body } = await call(getFeaturedFilms, '');
  assert.deepEqual([status, body.results.length, body.hasMore], [200, 14, false]);
  assert.equal(requests[0].searchParams.get('language'), 'pt-BR');
});

test('destaques: a faixa de um gênero traz 14 populares dele', async () => {
  reply({
    'api.themoviedb.org/3/discover/movie': { body: filmPage(1, () => [35], 9) },
    'api.themoviedb.org/3/movie/': { status: 500 },
  });
  const { status, headers, body } = await call(getFeaturedFilms, 'genre=35');
  assert.deepEqual([status, body.results.length, body.hasMore], [200, 14, false]);
  assert.match(headers.get('cache-control') ?? '', /s-maxage=86400/);
  assert.equal(requests[0].searchParams.get('with_genres'), '35');
  assert.equal(requests[0].searchParams.get('vote_count.gte'), '200');
  assert.equal(detailRequests().length, 14);
});

test('destaques: clássicos só pelo Google, com título e ano da lista', async () => {
  mock.method(globalThis, 'fetch', async (url: URL) => {
    requests.push(url);
    if (url.searchParams.get('q')?.includes('Dom Casmurro')) {
      return Response.json({
        items: [
          { id: 'sem-capa', volumeInfo: { title: 'Dom Casmurro: guia', publishedDate: '2019' } },
          {
            id: 'em-ingles',
            volumeInfo: {
              title: 'Dom Casmurro',
              language: 'en',
              imageLinks: { thumbnail: 'http://books.google.com/c?id=en' },
            },
          },
          {
            id: 'outro-livro',
            volumeInfo: {
              title: 'Quincas Borba',
              imageLinks: { thumbnail: 'http://books.google.com/c?id=qb' },
            },
          },
          {
            id: 'dc',
            volumeInfo: {
              title: 'Dom Casmurro',
              subtitle: 'Edição de bolso',
              publishedDate: '2016',
              imageLinks: { thumbnail: 'http://books.google.com/c?id=dc' },
            },
          },
        ],
      });
    }
    return url.searchParams.get('q')?.includes('Iracema')
      ? Response.json({}, { status: 500 })
      : Response.json({ totalItems: 0 });
  });
  const { body } = await call(getFeaturedBooks, '');
  assert.equal(requests.length, BOOK_LISTS.brasil.length);
  assert.ok(requests.every((url) => url.host === 'www.googleapis.com'));
  assert.deepEqual(body.results, [
    {
      type: 'book',
      source: 'google_books',
      externalId: 'dc',
      title: 'Dom Casmurro',
      originalTitle: null,
      creators: ['Machado de Assis'],
      year: 1899,
      coverUrl: 'https://books.google.com/c?id=dc',
      genres: [],
    },
  ]);
});

test('destaques: clássicos sem chave do Google avisam e não consultam nada', async () => {
  reply({});
  delete process.env['GOOGLE_BOOKS_API_KEY'];
  const { status, body } = await call(getFeaturedBooks, '');
  assert.deepEqual([status, body.error, requests.length], [503, 'missing-key', 0]);
});

const cover = { imageLinks: { thumbnail: 'http://books.google.com/c?id=1' } };

/** O Google responde a cada procura com um livro de título igual ao procurado. */
function echoBooks(extra: (title: string) => Response | undefined = () => undefined): void {
  mock.method(globalThis, 'fetch', async (url: URL) => {
    requests.push(url);
    const title = /intitle:"([^"]+)"/.exec(url.searchParams.get('q') ?? '')?.[1] ?? '';
    return (
      extra(title) ?? Response.json({ items: [{ id: title, volumeInfo: { title, ...cover } }] })
    );
  });
}

test('listas: cada uma responde os próprios livros, por sete dias', async () => {
  echoBooks();
  const lists = Object.entries(BOOK_LISTS);
  assert.deepEqual(
    lists.map(([list, books]) => [list, books.length]),
    [
      ['brasil', 14],
      ['mundo', 15],
      ['fantasia', 15],
      ['cinema', 15],
    ],
  );
  for (const [list, books] of lists) {
    const { status, headers, body } = await call(getFeaturedBooks, `lista=${list}`);
    assert.equal(status, 200);
    assert.deepEqual(
      body.results.map(({ title, creators, year }: Record<string, unknown>) => [
        title,
        creators,
        year,
      ]),
      books.map(({ title, author, year }) => [title, [author], year]),
    );
    assert.equal(headers.get('cache-control'), 's-maxage=604800, stale-while-revalidate');
  }
});

test('listas: sem parâmetro vem a brasileira, e lista desconhecida é recusada', async () => {
  echoBooks();
  const { body } = await call(getFeaturedBooks, '');
  assert.equal(body.results[0].title, 'Dom Casmurro');
  requests = [];
  for (const list of ['marte', '', 'toString']) {
    const { status, body } = await call(getFeaturedBooks, `lista=${list}`);
    assert.deepEqual([status, body.error], [400, 'invalid-param']);
  }
  assert.equal(requests.length, 0);
});

test('listas: a falha de um pedido guarda a resposta só por cinco minutos', async () => {
  echoBooks((title) =>
    title === 'Crime e Castigo' ? Response.json({}, { status: 500 }) : undefined,
  );
  const partial = await call(getFeaturedBooks, 'lista=mundo');
  assert.equal(partial.body.results.length, BOOK_LISTS.mundo.length - 1);
  assert.match(partial.headers.get('cache-control') ?? '', /s-maxage=300,/);

  // Livro que o Google não tem não é falha: tentar de novo daria no mesmo.
  echoBooks((title) => (title === 'Crime e Castigo' ? Response.json({}) : undefined));
  const complete = await call(getFeaturedBooks, 'lista=mundo');
  assert.equal(complete.body.results.length, BOOK_LISTS.mundo.length - 1);
  assert.match(complete.headers.get('cache-control') ?? '', /s-maxage=604800,/);
});

test('listas: a edição de título igual ganha das outras, e a capa só desempata', async () => {
  const find = async (...titles: [title: string, hasCover: boolean, subtitle?: string][]) => {
    const items = titles.map(([title, hasCover, subtitle], index) => ({
      id: String(index),
      volumeInfo: { title, subtitle, ...(hasCover ? cover : {}) },
    }));
    mock.method(globalThis, 'fetch', async () => Response.json({ items }));
    return (await findGoogleBook({ title: 'Duna', author: 'Frank Herbert' }, 'chave'))?.externalId;
  };
  assert.equal(await find(['Messias de Duna', true], ['Duna', true]), '1');
  assert.equal(await find(['Messias de Duna', true], ['Duna', false]), '1');
  assert.equal(await find(['Duna', true, 'Edição especial'], ['Duna', false]), '1');
  assert.equal(await find(['Messias de Duna', true], ['Duna', false, 'Livro um']), '1');
  assert.equal(await find(['Duna', false], ['Duna', true]), '1');
  assert.equal(await find(['Messias de Duna', true]), '0');
  assert.equal(await find(['Eu, Robô', true]), undefined);
});

/** Vinte livros da Open Library; os de número ímpar vêm sem capa. */
const shelf = (numFound: number) => ({
  numFound,
  docs: Array.from({ length: 20 }, (_, index) => ({
    key: `/works/OL${index}W`,
    title: `Book ${index}`,
    editions: { docs: [{ title: `Livro ${index}`, cover_i: index % 2 ? undefined : index + 1 }] },
  })),
});

test('livros por gênero: Open Library, em português, dos mais procurados, com páginas', async () => {
  delete process.env['GOOGLE_BOOKS_API_KEY'];
  reply({ 'openlibrary.org/search.json': { body: shelf(81) } });
  const { status, headers, body } = await call(getBooks, 'genre=terror&page=2');
  assert.deepEqual(
    [status, body.source, body.page, body.hasMore, body.results.length],
    [200, 'open_library', 2, true, 20],
  );
  assert.equal(body.results[0].title, 'Livro 0');
  assert.match(headers.get('cache-control') ?? '', /s-maxage=86400/);
  const params = requests[0].searchParams;
  assert.equal(params.get('q'), 'subject:"horror tales" language:por');
  assert.deepEqual(
    ['sort', 'lang', 'offset', 'limit'].map((name) => params.get(name)),
    ['readinglog', 'pt', '20', '20'],
  );
  assert.equal(requests.length, 1);

  reply({ 'openlibrary.org/search.json': { body: shelf(5000) } });
  assert.equal((await call(getBooks, 'genre=terror&page=49')).body.hasMore, true);
  assert.equal((await call(getBooks, 'genre=terror&page=50')).body.hasMore, false);
});

test('livros por gênero: recusa código desconhecido ou junto de outro campo', async () => {
  reply({});
  for (const [get, query] of [
    [getBooks, 'genre=27'],
    [getBooks, 'genre=toString'],
    [getBooks, 'genre=terror&q=drácula'],
    [getBooks, 'genre=terror&author=stoker'],
    [getFeaturedBooks, 'genre=27'],
  ] as const) {
    const { status, body } = await call(get, query);
    assert.deepEqual([status, body.error], [400, 'invalid-param']);
  }
  assert.equal(requests.length, 0);
});

test('destaques: a faixa de um gênero de livro só traz os que têm capa, sem chave', async () => {
  delete process.env['GOOGLE_BOOKS_API_KEY'];
  reply({ 'openlibrary.org/search.json': { body: shelf(81) } });
  const { status, body } = await call(getFeaturedBooks, 'genre=policial');
  assert.deepEqual([status, body.results.length, body.hasMore], [200, 10, false]);
  assert.ok(body.results.every((book: { coverUrl: string | null }) => book.coverUrl));

  reply({ 'openlibrary.org/search.json': { status: 500 } });
  const failed = await call(getFeaturedBooks, 'genre=policial');
  assert.deepEqual([failed.status, failed.body.error], [502, 'upstream']);
  assert.equal(failed.headers.get('cache-control'), 'no-store');
});
